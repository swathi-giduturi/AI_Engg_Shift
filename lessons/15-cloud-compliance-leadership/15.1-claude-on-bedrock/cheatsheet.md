# 15.1 Cheat sheet: Claude on Amazon Bedrock

## What it is

Calling Claude through AWS (AWS identity, bill, quotas, logs, support) instead of an Anthropic API key. Maturity: idea **Established**; details **Emerging** (two endpoints, a "legacy" URL, AWS and Anthropic disagree on the default). Re-check the pages each time. Code samples are learning prototypes, "not run by the content team".

## Key terms

| Term | Meaning |
|---|---|
| Direct API | Anthropic's own API, used with `ANTHROPIC_API_KEY` |
| `bedrock-mantle` | Endpoint `bedrock-mantle.{region}.api.aws`; Responses, Chat Completions, Messages APIs; client `AnthropicBedrockMantle`; the lesson's route |
| `bedrock-runtime` | Endpoint `bedrock-runtime.{region}.amazonaws.com`; InvokeModel, Converse and more; client `AnthropicBedrock` |
| Model access | Per-model switch in console (Bedrock > Model access); gate 1 |
| IAM permission | The caller (principal) must be allowed the action; gate 2 |
| Bearer token | Secret string ("Amazon Bedrock API key"); least preferred auth |
| SigV4 | AWS request signature used when there is no bearer token; the SDK does it |
| Inference profile | Model ID with geography prefix (`global.`, `us.`, `eu.`, `jp.`, `apac.`). Source mismatch: the MANTLE page and resources.md name the geographies as US, EU, JP or AU, while the RUNTIME page lists these prefixes. Check the pages. |
| Global vs Regional | Global: dynamic routing, no premium. Regional: one Region, for data residency, 10% more |

## How it works (mantle route)

1. Loop calls `client.messages.create(model, max_tokens, tools, messages)` (same as 2.2).
2. Client resolves credentials: passed values, then `AWS_BEARER_TOKEN_BEDROCK`, then AWS chain.
3. Client resolves Region: `aws_region`, then `AWS_REGION`, then `AWS_DEFAULT_REGION`.
4. Request gets the bearer token, or is signed with SigV4.
5. POST to `https://bedrock-mantle.{region}.api.aws/anthropic/v1/messages`.
6. AWS checks IAM permission and model access, applies quotas.
7. Claude runs on AWS-managed infrastructure; response comes back in Messages API shape.
8. Logs go to CloudWatch and CloudTrail. Loop repeats while `stop_reason` is `"tool_use"`.

```text
Direct API (2.2)                  Bedrock mantle (15.1)
client = anthropic.Anthropic()    AnthropicBedrockMantle(aws_region=...)
ANTHROPIC_API_KEY                 AWS credentials or AWS_BEARER_TOKEN_BEDROCK
no region                         region required
"claude-sonnet-5-5"               "anthropic.claude-sonnet-5-5"
tools/messages/stop_reason        unchanged
```

## Syntax and commands

```bash
pip install -U "anthropic[bedrock]"          # Python 3.10+
aws sts get-caller-identity                   # are credentials valid at all?
# env: AWS_REGION, AWS_BEARER_TOKEN_BEDROCK  or  AWS_ACCESS_KEY_ID /
#      AWS_SECRET_ACCESS_KEY / AWS_SESSION_TOKEN
```

```python
from anthropic import AnthropicBedrockMantle
client = AnthropicBedrockMantle(aws_region="us-east-1")
message = client.messages.create(
    model="anthropic.claude-sonnet-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello, Claude"}],
)
print(next(block.text for block in message.content if block.type == "text"))
```

```python
# Runtime route (AnthropicBedrock), inference profile ID
client = AnthropicBedrock(aws_region="us-west-2")
model="us.anthropic.claude-opus-4-6-v1"   # regional prefix
```

```bash
curl https://bedrock-mantle.us-east-1.api.aws/anthropic/v1/messages \
  --aws-sigv4 "aws:amz:us-east-1:bedrock-mantle" \
  -u "$AWS_ACCESS_KEY_ID:$AWS_SECRET_ACCESS_KEY" \
  -H "x-amz-security-token: $AWS_SESSION_TOKEN" \
  -H "anthropic-version: 2026-10-21"
```

- Bearer over HTTP: `x-api-key` header or `Authorization: Bearer <token>`.
- Plain `Anthropic` client: `base_url="https://bedrock-mantle.{region}.api.aws/anthropic"`, token as `api_key`. Bearer only, no SigV4.
- IAM actions: mantle `bedrock-mantle:CreateInference`; runtime `bedrock:InvokeModel` (+ `bedrock:InvokeModelWithResponseStream`); bearer callers also `...:CallWithBearerToken`.
- Block long-term tokens: Deny `bedrock-mantle:CallWithBearerToken`, `StringEquals` `bedrock-mantle:bearerTokenType` = `LONG_TERM` (runtime: `bedrock:` names). Attach to a user or as an SCP.
- Console: https://console.aws.amazon.com/bedrock/home#/modelaccess

## Decision rules

- Use the direct API for speed of setup and newest features; use Bedrock when identity, billing, network or data residency must stay in AWS (content team's advice).
- Use mantle for the Messages API with the smallest change from 2.2 code, or Projects, Workspaces, async inference. Use runtime for Guardrails, intelligent prompt routing, InvokeModel or Converse. AWS recommends runtime for most new apps. Price is identical, so not a reason.
- Use Regional when data must stay in one Region (+10%); not when you have no residency rule (use Global).
- Prefer role (service role, then assumed role) over bearer token; a long-term token only for exploration.
- Do not use Bedrock when you depend on an unsupported feature you cannot redesign, cannot get model access, or have no AWS-tied requirement (content team's judgement).
- Source conflict (do not resolve from memory): the Anthropic MANTLE page lists server-side tools as unsupported, but the AWS endpoints page lists server-side tools as a `bedrock-mantle` feature, and lists cross-region inference profiles as runtime-only while the MANTLE page says to use an inference profile to route across a geography. The AWS page covers all Bedrock models, which may explain it (not confirmed). Check the pages.
- Not supported on Bedrock (mantle, per the MANTLE page): URL sources, Files API; code execution, web search, web fetch, advisor (server-side tools, see conflict above); Agent Skills, MCP connector, programmatic tool calling; Message Batches, Models, Admin, Compliance, Usage and Cost endpoints; Managed Agents; `fallbacks` (use client-side fallback). Supported: Messages API, prompt caching, thinking, tool use, citations, structured outputs.

## Common mistakes

- Model access not enabled (creds fine) → enable per model in Bedrock > Model access.
- Direct-API model ID → add `anthropic.` prefix.
- Relying on `ANTHROPIC_API_KEY` → unused; use AWS creds or `AWS_BEARER_TOKEN_BEDROCK`.
- Leftover `AWS_BEARER_TOKEN_BEDROCK` beats your role → unset it.
- No or wrong Region (runtime raises `ValueError`) → pass `aws_region` or set `AWS_REGION`; short-term token works only in its own Region.
- Base model ID on runtime (HTTP 400, "on-demand throughput isn't supported") → use `global.`/`us.`/`eu.`/`jp.`/`apac.` profile ID.
- Expired short-term token → regenerate, or move to a role.
- Policy for the other endpoint → match IAM action to endpoint.
- Mixing clients and ID formats → take client, ID and action from the same route.
- Models 4.6 or lower can return a 400 on runtime with the latest SDK (API version `2026-10-21`) → `pip install -U "anthropic[bedrock]<2"`.
- Token in code, commit or log → load from env; prefer a role.
- Looking to Anthropic for limits, usage or support → AWS Support, with account ID and `request-id`.
- Changing route and model together → change one at a time.

## Numbers and limits

Source: MANTLE page unless noted.
- Short-term bearer token and assumed-role session: up to 12 hours.
- Mantle default quota: 2M input tokens/min; up to 5M input and 500K output tokens/min without extra Anthropic approval. RPM set by AWS Support.
- Regional endpoint: 10% premium over Global.
- 27 listed Regions on mantle.
- Keep activity logs at least 30 days rolling (Anthropic's recommendation).
- API version `2026-10-21`; Python 3.10+ (SDK page, resources.md).
- Not verified: any Bedrock per-token price; error text for access, Region, token or IAM failures; whether `anthropic.claude-sonnet-5-5` is callable from a new account ("See Access"; `anthropic.claude-sonnet-5` is "Open").

## Interview one-liners

- **What changes moving an agent to Bedrock?** Client class, Region, `anthropic.` model ID, AWS creds, model access plus IAM permission; tools and loop stay the same (verify by running both routes).
- **Two gates?** Model access enabled in the account, and IAM permission for the action. (`aws sts get-caller-identity` is only an optional check that credentials work at all.)
- **Auth paths?** Service role (recommended), assumed role (12h max), bearer token (least preferred). Lookup: passed values, bearer env var, AWS chain.
- **Mantle or runtime?** Same price; mantle for Messages API with least change, runtime for Guardrails and Converse. AWS and Anthropic defaults differ, so say why you chose.
- **When not Bedrock?** Unsupported feature you cannot redesign, no model access, or no AWS requirement.

## Deepening facts (added 2026-11, deepening)

**Logging (the biggest trap)**

| | runtime | mantle |
|---|---|---|
| Invocation logging (full bodies, S3/CloudWatch, off by default) | yes | NOT captured |
| CloudTrail inference | management events, on | data events, off, extra cost; selector `resources.type` = `AWS::BedrockMantle::Project`; `eventSource` `bedrock-mantle.amazonaws.com` |

- Streaming adds a CloudTrail `AwsServiceEvent`; count only `AwsApiCall`. Mantle `metadata` is logged verbatim: no secrets. Cost by caller: group by `identity.arn`. Keep logs 30+ days (Anthropic advice).

**Network (PrivateLink)**: one interface endpoint per service name (`com.amazonaws.{region}.bedrock-runtime`, `.bedrock-mantle`). Private DNS on = no code change; off = `https://{vpce-id}.bedrock-runtime.{region}.vpce.amazonaws.com`. Default endpoint policy = full access; narrow it. Idle drop after 350 s: boto3 `Config(tcp_keepalive=True)` AND OS keep-alive < 350 s.

**Quotas and retries**
- Runtime: start deducts `input + max_tokens`; final = `input + cache write + output x burndown`; cache reads free. Burndown e.g. 5x (Fable 5, models 4.7 and below), 10x (Opus 5.5, Sonnet 5, Opus 5), 15x (4.8). Big `max_tokens` = less concurrency.
- Mantle: per-model input/output TPM, cache reads free, 429 over input quota. RPM: AWS page says none, Anthropic page says AWS enforces; check Service Quotas. Increase = AWS Support case, not Service Quotas console.
- Retries: Anthropic SDK 2 retries (3 attempts), boto3 standard 3 total attempts. Own retries in ONE layer.
- Capacity: on-demand, cross-Region profile (data may leave source Region), Provisioned Throughput (no current Claude on AWS table; not for profiles).

**IAM**: foundation model ARN `arn:aws:bedrock:{region}::foundation-model/{id}`; profile ARN `arn:aws:bedrock:{region}:{acct}:inference-profile/{id}`. Geographic profile needs profile + model in source + model in every destination Region (condition `bedrock:InferenceProfileArn`). Global profile adds `arn:aws:bedrock:::foundation-model/{id}` with `aws:RequestedRegion` = `unspecified`. `bedrock:InvokeModel` also covers Converse. Mantle model ARN format: not verified. Cross-account: not verified.

**Data**: retention modes `none < default < aws_review < provider_data_share`, `inherit`; Fable 5 / 5.1 / 5.2 need `aws_review` or higher (or ZDR); `PUT .../v1/data_retention`. Invocation logs hold full prompts: encrypt (SSE-KMS), restrict, set retention.

**Guardrails**: runtime only (per AWS endpoints page). IAM `bedrock:ApplyGuardrail`, `bedrock:GetGuardrail`. Parameter names and streaming behaviour: not verified.

**Prompt caching**: checkpoints max 4; minimum 512 / 1,024 / 4,096 tokens by model; below minimum = call succeeds, nothing cached. TTL 5 min or 1 h (omit `ttl` where unsupported). Order tools, system, messages. Usage: `cacheReadInputTokens`, `cacheWriteInputTokens`. Automatic caching: AWS page says supported, Anthropic runtime page says not; test.

**Errors**: 403 `AccessDeniedException`; 404 `FTUFormNotFilled`; 403 `MPAgreementBeingCreated` (retry after 15 min); 400 `ValidationError`/`ValidationException`; 404 `ResourceNotFound`; 429 `ThrottlingException`; 503 `ServiceUnavailable`; 529 `overloaded_error`; 400 `RequestExpired` (clock); 400 `IncompleteSignature`; 403 `InvalidClientTokenId`. boto3: branch on `err.response['Error']['Code']`, log `ResponseMetadata.RequestId`; never on message text. Anthropic SDK: `APIStatusError.status_code`, `_request_id`.

**Streaming**: mantle = SSE (`stream=True`); runtime = event-stream (`InvokeModelWithResponseStream`, `ConverseStream`, needs `bedrock:InvokeModelWithResponseStream`).

**SigV4**: scope `aws:amz:{region}:bedrock-mantle`; plain `Anthropic` client cannot sign.

**Still unverified**: mantle IAM ARN format, cross-account recipe, Guardrails parameters, mantle `request-id` header, error message text, Reserved Tier, prices. No deepening code was run.

## Links

- https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock (mantle: auth, models, gaps, quotas)
- https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy (runtime, inference profiles, 400 error)
- https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html (AWS side-by-side of the endpoints)
- https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html and .../logging-cloudtrail-mantle.html (logging)
- https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html and .../quotas-mantle.html (quotas)
- https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html (errors, 350 s timeout)
- https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html (PrivateLink)
- https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html , .../data-retention.html , .../geographic-cross-region-inference.html , .../global-cross-region-inference.html
