# Resource brief: 15.1 Claude on Amazon Bedrock: access, identity, what differs from the direct API

Outcome: run your 2.2 agent through Bedrock and list what had to change. Prerequisites: 13.6, 2.2. JD: P5. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed version. Pages were opened in full unless marked otherwise. Short names used below: "MANTLE page" = https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock ; "RUNTIME page" = https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy (the URL https://platform.claude.com/docs/en/api/claude-on-amazon-bedrock redirects to it) ; "SDK page" = https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (opened via https://platform.claude.com/docs/en/api/sdks/python) ; "AWS endpoints page" = https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html

## 1. Key facts

1. Bedrock has two inference endpoints. `bedrock-runtime.{region}.amazonaws.com` serves InvokeModel, Converse, Chat Completions, Responses and Messages APIs. `bedrock-mantle.{region}.api.aws` serves Responses, Chat Completions and Messages APIs. https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html
2. AWS says both endpoints use the same underlying Mantle inference engine, and that per-token pricing for the same model is identical on both. AWS says to choose an endpoint by the APIs and capabilities you need, not by cost. https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html
3. Anthropic docs describe "Claude in Amazon Bedrock" as the Messages API at `/anthropic/v1/messages` on the `bedrock-mantle` endpoint, "with the same Messages API shape you use with the Claude API". It runs on AWS-managed infrastructure with zero operator access: Anthropic personnel have no access to the inference infrastructure. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
4. Endpoint pattern: `https://bedrock-mantle.{region}.api.aws/anthropic/v1/messages`. It uses standard SSE streaming and the same request body shape as the Claude API. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
5. The `bedrock-runtime` route (the RUNTIME page does not call it "older"; "legacy" appears only in that page's URL slug, and AWS recommends runtime for most new applications, fact 28) uses `InvokeModel` and `Converse`, with AWS event-stream encoding. With a raw AWS SDK such as Boto3, the request body carries `"anthropic_version": "bedrock-2023-05-31"` and the model goes in `modelId`, not in the body. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
6. Python SDK clients: `AnthropicBedrockMantle` for the `bedrock-mantle` endpoint, and `AnthropicBedrock` for the `InvokeModel` API on `bedrock-runtime`. Both come from `pip install "anthropic[bedrock]"`. The first-party client is `Anthropic`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
7. Access is two steps. You need an AWS account with Amazon Bedrock model access enabled for the Claude models you want (console: Bedrock > Model access). Bedrock sets access criteria for each Claude model individually. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
8. Models listed as "Open" to all Bedrock customers on the MANTLE page: Claude Fable 5.1, Fable 5, Opus 4.8, Sonnet 5, Opus 4.7, Haiku 4.5. For Claude Opus 5.5, Opus 5, Sonnet 5.5 and Haiku 5.5 the table says "See Access" (check the console). Mythos models need verification. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
9. Model IDs on the mantle endpoint carry an `anthropic.` provider prefix, for example `anthropic.claude-sonnet-5-5`, `anthropic.claude-sonnet-5`, `anthropic.claude-opus-5-5`, `anthropic.claude-haiku-4-5`. The MANTLE page lists only prefixed IDs and does not show a direct-API ID. (Team note, not from that page: the unprefixed direct-API ID `claude-sonnet-5-5` is the one used in the 2.2 lesson.) https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
10. On the `bedrock-runtime` route, newer models are offered through cross-region inference, not on-demand throughput. Passing the base model ID fails with HTTP 400: `Invocation of model ID anthropic.claude-sonnet-4-5-20250929-v1:0 with on-demand throughput isn't supported. Retry your request with the ID or ARN of an inference profile that contains this model.` The fix is an inference profile ID: the base ID with a prefix (`global.`, `us.`, `eu.`, `jp.`, `apac.`), for example `us.anthropic.claude-sonnet-4-5-20250929-v1:0`. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
11. Three authentication paths on the MANTLE page, in the order the page lists them. (a) Bedrock service role, marked recommended: an admin provisions the role and grants developers `iam:PassRole` on the role ARN. (b) IAM assumed roles, for identity-federated access with a 12-hour maximum session; the permissions policy grants `bedrock-mantle:CreateInference` only on the allowed model ARNs, and STS issues temporary credentials. (c) Bearer tokens, the least preferred. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
12. Bearer token (an "Amazon Bedrock API key"): short-term lasts up to 12 hours and only works in the region where you generate it; long-term lasts until its expiry date (never if none) and AWS recommends it only for exploration. The identity needs `bedrock-mantle:CallWithBearerToken` and `bedrock-mantle:CreateInference`. With the SDK set the `AWS_BEARER_TOKEN_BEDROCK` environment variable. With direct HTTP send `x-api-key` or `Authorization: Bearer <token>`. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
13. Credential lookup order for the mantle client: values you pass when creating the client; otherwise `AWS_BEARER_TOKEN_BEDROCK` takes priority over the AWS credential chain (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`). Region: pass `aws_region` or set `AWS_REGION`; otherwise the Python SDK tries `AWS_DEFAULT_REGION`. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
14. Without a bearer token, requests are signed with AWS SigV4. The cURL sample uses `--aws-sigv4 "aws:amz:us-east-1:bedrock-mantle"`, `-u "$AWS_ACCESS_KEY_ID:$AWS_SECRET_ACCESS_KEY"` and `-H "x-amz-security-token: $AWS_SESSION_TOKEN"`, plus `-H "anthropic-version: 2026-10-21"`. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
15. Using the plain `Anthropic` client against Bedrock is possible by setting `base_url` to `https://bedrock-mantle.{region}.api.aws/anthropic` and passing a bearer token as `api_key`. That path supports bearer-token auth only; SigV4 needs `AnthropicBedrockMantle`. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
16. IAM actions differ per endpoint. `bedrock-mantle`: `bedrock-mantle:CreateInference`. `bedrock-runtime`: `bedrock:InvokeModel` on the inference target, and `bedrock:InvokeModelWithResponseStream` for streaming. AWS: authentication does not grant access by itself; the IAM principal must have permission for the action. https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html
17. Admins can block long-term bearer tokens with a Deny policy using `StringEquals` on the condition key `bedrock-mantle:bearerTokenType` (action `bedrock-mantle:CallWithBearerToken`) equal to `LONG_TERM`. For `bedrock-runtime` the action is `bedrock:CallWithBearerToken` and the key `bedrock:bearerTokenType`. Attach to one IAM user, or as an SCP on a member account. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
18. Supported on Bedrock (mantle): Messages API, prompt caching, thinking, tool use (including bash, browser use, computer use, memory, text editor tools), citations, structured outputs. This covers the client tools your 2.2 loop uses. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
19. Not supported on Bedrock: input sources (URL sources for images and documents, Files API); server-side tools (code execution, web search, web fetch, advisor); agent infrastructure (Agent Skills, MCP connector, programmatic tool calling); API endpoints (Message Batches, Models, Admin, Compliance, Usage and Cost); Claude Managed Agents; server-side fallback (the `fallbacks` parameter; use the client-side fallback pattern). https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
20. The `bedrock-runtime` page adds one more unsupported item: automatic prompt caching (the top-level `cache_control` field); use explicit cache breakpoints. It also says the `ant` CLI does not support Amazon Bedrock. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy . CONFLICT found 2026-11-27: the AWS prompt caching page says automatic caching (one top-level `cache_control`) is supported on Claude Haiku 4.5, Sonnet 4.6, Opus 4.7, Opus 4.8, Opus 5, Opus 5.5, Sonnet 5, Sonnet 5.5 and Haiku 5.5 on Bedrock, and shows it in an InvokeModel body and a Converse `additionalModelRequestFields` example. See section 9 fact H2. https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html
21. Regions: the mantle endpoint is available in 27 listed AWS regions (for example `us-east-1`, `us-west-2`, `eu-west-1`, `ap-northeast-1`). Two endpoint types: Global (dynamic routing, no premium) and Regional (single region for data residency, 10 percent price premium over global). To route across a geography use an inference profile (US, EU, JP or AU). https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
22. Quotas on the mantle endpoint: default 2 million input tokens per minute (TPM); up to 5 million input TPM and 500,000 output TPM without extra Anthropic approval. AWS enforces requests-per-minute (RPM) limits on the Bedrock side; contact AWS Support to change RPM. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock . CONFLICT found 2026-11-27: the AWS quotas page for `bedrock-mantle` says that endpoint "does not enforce requests-per-minute (RPM) quotas" and throttles only on input and output tokens per minute (see section 9, fact D-D5). Teach both and tell the learner to check Service Quotas. https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html
23. Logging and data: Claude in Amazon Bedrock emits logs to CloudWatch and CloudTrail. Anthropic recommends retaining activity logs on at least a 30-day rolling basis. Data handling is governed by Amazon Bedrock (see "Data protection in Amazon Bedrock"). For support, contact AWS Support and include your AWS account ID and the `request-id` from failed responses. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
24. The runtime-route page says the latest SDK sends API version `2026-10-21` by default, including through Bedrock, and that models numbered 4.6 or lower in its table don't support `2026-10-21` on Bedrock; requests to them can return a 400. For those models it says to pin an older SDK, for example `pip install -U "anthropic[bedrock]<2"`. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
25. Differences from the direct API that the docs name: a different client class, AWS credentials or a Bedrock bearer token instead of `ANTHROPIC_API_KEY`, a region, provider-prefixed model IDs (or inference profile IDs on runtime), model access enabled per model in the AWS console, a feature-support gap (fact 19), and AWS quotas, billing and support. The Anthropic Admin, Models and Usage endpoints are not available. Sources: https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
26. The Python SDK raises `ValueError` from `AnthropicBedrock` when no AWS region can be resolved (the runtime-page sample comment: reads `AWS_REGION` / `AWS_DEFAULT_REGION`, then the boto3 session or AWS profile, "and raises ValueError if no region can be resolved"). https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
27. Bedrock-only features exist on `bedrock-runtime` and not on `bedrock-mantle`: Guardrails, intelligent prompt routing, cross-region inference profiles (geographic and global), and InvokeModel/Converse. `bedrock-mantle` alone offers Projects, Workspaces, async inference and server-side tools. https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html
28. AWS recommends `bedrock-runtime` for most new applications and says existing `bedrock-mantle` applications are fully supported. Anthropic's SDK docs say to use `AnthropicBedrockMantle` for mantle and `AnthropicBedrock` for runtime. The two vendors' docs point to different defaults, so the lesson should name both. https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

## 2. Setup facts

- Account: an AWS account with Amazon Bedrock model access enabled for the Claude model you use. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
- Cost: Bedrock model calls are billed by AWS per token. Pricing pages: https://aws.amazon.com/bedrock/pricing/ (link only; not opened). The RUNTIME page says regional endpoints carry a 10 percent premium over global. A 2.2 agent run is a few short requests, so cost should be small, but no figure was verified. Set the spending alert from 13.6 first.
- Install: `pip install -U "anthropic[bedrock]"` (mantle page). https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock . The SDK page also lists `pip install "anthropic[bedrock]"` for Bedrock. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Legacy install for models 4.6 or lower on runtime: `pip install -U "anthropic[bedrock]<2"`. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
- Python 3.10 or later. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- AWS CLI (optional for the mantle route; the runtime page says version 2.13.23 or newer). Check credentials with `aws sts get-caller-identity`. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
- Environment variables: `AWS_REGION` (or `AWS_DEFAULT_REGION`); either `AWS_BEARER_TOKEN_BEDROCK`, or `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and optional `AWS_SESSION_TOKEN`. `ANTHROPIC_API_KEY` is not used by the Bedrock clients. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
- Model ID for the lab: `anthropic.claude-sonnet-5-5` is listed, but its access is "See Access". `anthropic.claude-sonnet-5` and `anthropic.claude-haiku-4-5` are listed as Open. Check the Bedrock console Model access page for what your account can call. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
- Model access console link: https://console.aws.amazon.com/bedrock/home#/modelaccess . Model availability varies by region. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
- List models on the runtime route: `aws bedrock list-foundation-models --region=us-west-2 --by-provider anthropic --query "modelSummaries[*].modelId"`. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
- No-account fallback: none was found in the docs. The 2.2 offline `fake_client.py` can only prove the loop still runs when the client is swapped; it cannot prove Bedrock access. Say so at the top of the lab.

## 3. Reference code

### A. First request on the mantle endpoint (Python)

Source: https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock

```python
from anthropic import AnthropicBedrockMantle

client = AnthropicBedrockMantle(aws_region="us-east-1")

message = client.messages.create(
    model="anthropic.claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello, Claude"}],
)

print(next(block.text for block in message.content if block.type == "text"))
```

Unchanged.

### B. cURL on the mantle endpoint, SigV4

Source: https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock

```bash
curl https://bedrock-mantle.us-east-1.api.aws/anthropic/v1/messages \
  --aws-sigv4 "aws:amz:us-east-1:bedrock-mantle" \
  -u "$AWS_ACCESS_KEY_ID:$AWS_SECRET_ACCESS_KEY" \
  -H "x-amz-security-token: $AWS_SESSION_TOKEN" \
  -H "content-type: application/json" \
  -H "anthropic-version: 2026-10-21" \
  -d '{
    "model": "anthropic.claude-opus-5-5",
    "max_tokens": 1024,
    "messages": [
      {"role": "user", "content": "Hello, Claude"}
    ]
  }'
```

Unchanged.

### C. Runtime route with `AnthropicBedrock` and an inference profile (Python)

Source: https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy (section "Global versus regional endpoints"; this page's samples use model `global.anthropic.claude-opus-4-6-v1`, a model the page says is on the 4.6-or-lower list)

```python
from anthropic import AnthropicBedrock

client = AnthropicBedrock(aws_region="us-west-2")

# Using US regional endpoint (CRIS)
message = client.messages.create(
    model="us.anthropic.claude-opus-4-6-v1",  # Regional prefix
    max_tokens=256,
    messages=[{"role": "user", "content": "Hello, world"}],
)
```

Unchanged. Note: the page says models 4.6 or lower may fail with a 400 under the latest SDK's default API version, and says to pin `anthropic[bedrock]<2`. This sample was not run.

## 4. Versions (checked 2026-11-25)

- Python package `anthropic`: 2.14.0, released 2026-11-24, Python >=3.10, has a `bedrock` extra. https://pypi.org/project/anthropic/
- API version: `2026-10-21`; the SDK says version 2.0.0 is the first to use it. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- `anthropic-version: 2026-10-21` in the mantle cURL sample. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
- Bedrock runtime request body version string for raw Boto3: `bedrock-2023-05-31`. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
- Legacy pins for the runtime route: `anthropic[bedrock]<2`, `boto3>=1.28.59`, AWS CLI >= 2.13.23. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Claude in Amazon Bedrock (bedrock-mantle) | https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock | Access, three auth paths, SDK install, first request, model IDs, features not supported, regions, quotas | 2.2, 13.6 | 30 min | Essential |
| Claude on Amazon Bedrock (bedrock-runtime) | https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy | InvokeModel/Converse route, inference profiles, global vs regional, the on-demand 400 error, version pin warning | 2.2, 13.6 | 30 min | Essential |
| Inference endpoints supported by Amazon Bedrock (AWS) | https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html | Side-by-side of the two endpoints: APIs, IAM actions, guardrails, quotas, pricing | 13.6 | 15 min | Essential |
| Python SDK (Anthropic) | https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python | Install extras, which client class for which route, retries, `_request_id`, `APIStatusError` | 2.2 | 20 min | Optional |
| Bedrock model access (AWS console) | https://console.aws.amazon.com/bedrock/home#/modelaccess | Where model access is enabled (needs an AWS login; not opened) | 13.6 | 10 min | Essential (as a task, not as reading) |

## 6. Maturity

Established for the idea of reaching Claude through a cloud provider's identity and billing. Emerging for the details: Anthropic's docs describe two Bedrock endpoints (`bedrock-mantle` and `bedrock-runtime`), use a URL slug containing "legacy" for the runtime page (the page text does not call the route older), and AWS and Anthropic point to different defaults (fact 28). Model access, model IDs, regions and feature gaps are changing. Check the pages each time.

## 7. Team advice, not from the docs

- Because the 2.2 exercise passes `client` into `run_agent(task, client)`, the minimal code change should be at the construction line: swap `anthropic.Anthropic()` for `AnthropicBedrockMantle(aws_region=...)` and change the `MODEL` string. Tools, `tool_use` and `tool_result` handling and stop reasons should be untouched, because the docs say the request shape is the same. The learner should record what actually had to change, which is the outcome.
- Run the same task on both routes and diff the `usage` numbers, stop reasons and answers. Keep the 2.2 offline check running against the new client.
- Expected learner failures to plant or explain: model access not enabled (access error), wrong region for the model, wrong model ID (direct ID on Bedrock), expired short-term token, missing IAM permission. The exact error text for these was not verified; have the learner paste the real message into their notes.
- Never put a bearer token in code or logs. Prefer temporary credentials or an assumed role (13.6 least-privilege identity). Create a policy that allows only `bedrock-mantle:CreateInference` on one model ARN, and test that a second model is refused.
- Treat the feature gap as a design input: an agent that relies on web search, web fetch, the Files API or Message Batches must be redesigned, not just re-pointed.
- Teach a decision rule: use direct API for speed and newest features; use Bedrock when identity, billing, network or data residency must stay inside AWS.

## 8. Could not verify

- Per-token price of any model on Bedrock; the AWS pricing page was not opened.
- Whether `anthropic.claude-sonnet-5-5` is callable from a new account (page says "See Access"). Not run: no AWS account was used in this job.
- None of the code samples was run.
- Exact error text for "model access not enabled", wrong region, or missing IAM permission.
- AWS pages "Prerequisites for running model inference" (IAM policy examples) and "Data protection in Amazon Bedrock" were opened on 2026-11-27 (see section 9). The "API keys" page was still not opened.
- Whether the learner's 2.2 loop needs any change beyond client and model ID (e.g. response field differences). The docs say the request shape is the same; this was not tested.
- The AWS "Messages API" page for Bedrock (inference-messages-api.md) was not opened.
- Runtime-route model ID format for the 5.x models: the RUNTIME page says they are reachable via InvokeModel but omits them from its table, so their inference profile IDs are not confirmed.
- The `https://pypi.org/project/anthropic/` result came from a summary of the page.

---

## 9. Key facts: deepening (added 2026-11-27, deepening)

Reading note: all AWS pages below were opened with WebFetch on 2026-11-27 (processed text). Short names: AWS = https://docs.aws.amazon.com/bedrock/latest/userguide/ (prefix for the page names given).

### 9A. Private networking: VPC interface endpoints (PrivateLink) and endpoint policies (added 2026-11, deepening)

- D-A1. AWS PrivateLink lets a VPC reach Bedrock "without the use of an internet gateway, NAT device, VPN connection, or Direct Connect connection"; instances need no public IPs. You create an interface endpoint; AWS creates a requester-managed network interface in each enabled subnet. https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html
- D-A2. Endpoint service names: `com.amazonaws.{region}.bedrock` (control plane), `.bedrock-runtime`, `.bedrock-mantle`, `.bedrock-agent`, `.bedrock-agent-runtime`, `.bedrock-fips`, `.bedrock-runtime-fips`. FIPS services are in us-east-1, us-east-2, us-west-2, ca-central-1, us-gov-east-1, us-gov-west-1. So the two Claude routes need two different endpoints: `bedrock-runtime` for InvokeModel/Converse and `bedrock-mantle` for `/anthropic/v1/messages`. https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html
- D-A3. Private DNS: if enabled, "No code changes needed"; default DNS names (`bedrock-runtime.{region}.amazonaws.com`, `bedrock-mantle.{region}.api.aws`) resolve through the endpoint. If not enabled, you must pass the endpoint URL yourself: `https://{vpce-id}.bedrock-runtime.{region}.vpce.amazonaws.com` (boto3 `endpoint_url=`, CLI `--endpoint-url`). https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html
- D-A4. Endpoint policy: a resource policy attached to the interface endpoint. "The default endpoint policy allows full access". It names principals, actions and resources. Two AWS examples: runtime allows `bedrock:InvokeModel` and `bedrock:InvokeModelWithResponseStream`; mantle allows `bedrock-mantle:CreateInference`; both with `"Principal": "*"` and `"Resource": "*"` (an example, not least privilege). https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html
- D-A5. Failure mode: NAT Gateways, interface VPC endpoints and Network Load Balancers have a fixed idle connection timeout of 350 seconds; a longer-idle TCP connection is dropped silently. Symptoms: connection resets, or a first call after idle taking 70+ seconds. Fix needs two settings: boto3 `Config(tcp_keepalive=True)` (default False) AND an OS keep-alive below 350 s, for example `sysctl -w net.ipv4.tcp_keepalive_time=45` (Linux default is 7200). https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html
- D-A6. Anthropic's mantle page does not mention PrivateLink; the PrivateLink facts come only from the AWS page. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock

### 9B. Logging: model invocation logging vs CloudTrail (added 2026-11-27, deepening)

- D-B1. Model invocation logging is "disabled by default". When on, it records full request and response bodies plus metadata to CloudWatch Logs and/or S3 (same account and Region only). Logs "are stored until the logging configuration is deleted". Config APIs: `PutModelInvocationLoggingConfiguration`, `GetModelInvocationLoggingConfiguration`, `DeleteModelInvocationLoggingConfiguration`. https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html
- D-B2. Coverage trap: invocation logging is "only supported for calls made through the `bedrock-runtime` endpoint" (Converse, ConverseStream, InvokeModel, InvokeModelWithResponseStream, and OpenAI-compatible APIs on that endpoint). Calls through `bedrock-mantle`, including the Anthropic Messages path, "are not currently captured". https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html
- D-B3. Log record fields: `schemaType` (`ModelInvocationLog`), `schemaVersion`, `timestamp`, `accountId`, `region`, `requestId`, `operation`, `modelId`, `identity.arn`, `requestMetadata` (only caller-supplied field), `input.inputBodyJson`, `input.inputTokenCount`, `output.outputBodyJson`, `output.outputTokenCount`. Bodies over 100 KB, and binary data, go to separate S3 objects under the data prefix. Console modality choices: Text, Image, Embedding, Video. https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html
- D-B4. Cost attribution by caller: group by `identity.arn` in CloudWatch Logs Insights (AWS gives a query using `stats sum(inTokens) ... by principal`). https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html
- D-B5. S3 destination needs a bucket policy letting service principal `bedrock.amazonaws.com` do `s3:PutObject` on `.../AWSLogs/{account}/BedrockModelInvocationLogs/*` with conditions `aws:SourceAccount` and `aws:SourceArn`; bucket ACLs must be disabled. For SSE-KMS the key policy must allow `bedrock.amazonaws.com` `kms:GenerateDataKey` (same conditions). CloudWatch destination needs a role trusted by `bedrock.amazonaws.com` with `logs:CreateLogStream` and `logs:PutLogEvents`. https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html
- D-B6. CloudTrail on `bedrock-runtime`: enabled on the account by default; InvokeModel, InvokeModelWithResponseStream, Converse, ConverseStream are logged as management events (logged by default). CloudTrail records who called, when, source IP and parameters such as `modelId`; the sample InvokeModel event shows `requestParameters` with only `modelId`, i.e. no prompt text. https://docs.aws.amazon.com/bedrock/latest/userguide/logging-using-cloudtrail.html
- D-B7. CloudTrail on `bedrock-mantle` is different: `eventSource` is `bedrock-mantle.amazonaws.com`; inference (`CreateInference`, route `POST /anthropic/v1/messages`, plus `CountTokens`) is a DATA event, "not logged by default" and billed extra. You must add advanced event selectors with `resources.type` = `AWS::BedrockMantle::Project`. Queries or detective controls filtering on `bedrock.amazonaws.com` miss mantle traffic. Request parameters for the Messages route: `model`, `stream`, `max_tokens`. https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html
- D-B8. Streaming adds a second CloudTrail event: for InvokeModelWithResponseStream and ConverseStream, an extra event with `eventType` `AwsServiceEvent` carries `inputTokens`, `outputTokens`, `inferenceRegion`, and `serviceEventDetails.parentRequestId`. Count invocations only where `eventType` is `AwsApiCall`. https://docs.aws.amazon.com/bedrock/latest/userguide/logging-using-cloudtrail.html
- D-B9. CloudTrail shows where a cross-Region request ran: `additionalEventData.inferenceRegion` (CRIS page) and the same name in the stream-completion event. CloudTrail logs cross-Region requests in the source Region. https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html
- D-B10. Mantle `metadata` on CreateInference is "logged verbatim in CloudTrail"; do not put secrets in it. https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html
- D-B11. Retention: Anthropic recommends keeping activity logs on at least a 30-day rolling basis (both Bedrock pages). AWS gives no fixed retention for invocation logs (they stay until the configuration is deleted); S3 and CloudWatch retention are your settings. The AWS pages above state no number for those. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy

### 9C. Encryption, KMS and data retention (added 2026-11-27, deepening)

- D-C1. AWS "Data encryption" page: TLS 1.2 in transit; keys managed with AWS KMS. Resources you can encrypt with a KMS key through Bedrock are listed: model customization jobs and output custom models (`customModelKmsKeyId`), agents (`customerEncryptionKeyArn`), knowledge base data source ingestion jobs (`kmsKeyArn`), OpenSearch vector stores, model evaluation jobs (`customerEncryptionKeyId`); plus S3 (SSE-KMS) and Secrets Manager. On-demand inference of a base Claude model is not in that list. https://docs.aws.amazon.com/bedrock/latest/userguide/data-encryption.html
- D-C2. So the places a customer-managed key matters for this topic are the logging destinations: S3 SSE-KMS bucket (key policy in D-B5) and CloudWatch Logs encryption (AWS links to "Encrypt log data in CloudWatch Logs using AWS Key Management Service"; that linked page was not opened). https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html
- D-C3. Data protection page: the Model Deployment Account is "owned and operated by the Amazon Bedrock service team"; "Model providers don't have any access to those accounts", so they "don't have access to Amazon Bedrock logs or to customer prompts and completions". TLS 1.2 required, 1.3 recommended. https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html
- D-C4. Data retention page: modes `none` (zero retention), `default` (the model's own policy), `aws_review`, `provider_data_share` (legacy; "Amazon Bedrock does not share your content with model providers today"), and `inherit` (defer to a wider scope). Ordering `none < default < aws_review < provider_data_share`. Effective mode is the first non-`inherit` of project, then account (per Region), then model default. https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
- D-C5. Models needing human review (Claude Fable 5, 5.1, 5.2 as named on that page) are "unavailable" on `bedrock-mantle` (`status_reason`: "This model is not available under data retention mode 'default'.") and fail with `ValidationException` on `bedrock-runtime` unless the mode is `aws_review` or higher, or ZDR is approved. Retained content for those models is kept up to 30 days within the AWS boundary. "There is no data retention change to Claude models released before Claude Fable 5." https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
- D-C6. Retention is set with `PUT https://bedrock-mantle.{region}.api.aws/v1/data_retention` body `{ "mode": "aws_review" }` (account, per Region), per project, or on runtime via control plane `PUT https://bedrock.{region}.amazonaws.com/data-retention`. Condition keys `bedrock-mantle:DataRetentionMode` and `bedrock:DataRetentionMode` let an SCP deny any mode other than `none`. There is no console UI at launch (page's wording). https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html

### 9D. Throttling, retries, quotas, and capacity options (added 2026-11-27, deepening)

- D-D1. Two endpoints, two separate quota pools, "even when calling the same underlying model". Quotas are visible in Service Quotas (Amazon Bedrock). Quota increases are not automatic. https://docs.aws.amazon.com/bedrock/latest/userguide/quotas.html
- D-D2. `bedrock-runtime` quota maths: TPM and TPD count input and output tokens together. At request start, `Total input tokens + max_tokens` is deducted; the request is throttled if that exceeds a quota. At the end the charge is `InputTokenCount + CacheWriteInputTokenCount + (OutputTokenCount x burndown rate)`; unused tokens are returned. `CacheReadInputTokenCount` does not count. You are billed only for actual tokens. https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html
- D-D3. Burndown for output tokens on `bedrock-runtime`, as listed on the AWS page: 15x for Claude version 4.8; 10x for Claude Opus 5.5, Sonnet 5, Opus 5, Fable 5.1, Fable 5.2; 2.5x for Mythos 5, 5.1, 5.2; 5x for Fable 5 and other Anthropic models 4.7 and below. Burndown applies only to `bedrock-runtime`; mantle-only models have separate input and output quotas. (The global CRIS page still lists an older, shorter burndown list; the token-burndown page is the newer.) https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html
- D-D4. Worked example from AWS: input 3,000, cache read 4,000, cache write 1,000, output 1,000, `max_tokens` 32,000, 5x burndown: initial deduction 36,000, final 9,000. With `max_tokens` 1,250: initial 5,250, final 9,000. Lesson: an oversized `max_tokens` lowers concurrency. https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html
- D-D5. `bedrock-mantle` quotas: per-model, per-Region "input tokens per minute" and "output tokens per minute", shared across all APIs on the endpoint. Cached reads do not count against input TPM. The endpoint "does not enforce requests-per-minute (RPM) quotas". Over the input quota gives HTTP 429; when output quota is hit mid-generation, generation stops with a finish reason. Other internal rate limiting "is not exposed in Service Quotas", so use exponential backoff. https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html
- D-D5b. Mantle admission check (fix, re-opened 2026-12-01): "The number of input tokens in the request, plus the value of `max_tokens` (or the model-specific maximum if `max_tokens` is not set), is checked against the input-tokens-per-minute quota". If admitting would exceed the quota, the request gets HTTP 429. After the response completes, the unused part of the initial reservation (difference between `max_tokens` and actual output) is replenished. So `max_tokens` size matters on mantle too; burndown multipliers (D-D3) still apply only to `bedrock-runtime`. https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html
- D-D6. Raising mantle quotas: the quotas show in Service Quotas, but increases "are not currently processed through the Service Quotas console"; open an AWS Support limit-increase case (service Amazon Bedrock) naming endpoint, Region, model, quota name and value, with recent usage. A quota increase "doesn't grant additional account-level access to a model". https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html
- D-D7. Global CRIS quotas are managed in the Service Quotas console in the source Region (steps: Amazon Bedrock, search the quota, "Request increase at account level"). Runtime custom-profile, batch and Provisioned Throughput allocations apply only to `bedrock-runtime`. https://docs.aws.amazon.com/bedrock/latest/userguide/global-cross-region-inference.html and https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html
- D-D8. Error table (AWS troubleshooting page): `ThrottlingException` HTTP 429, "exceeding the account quotas"; `ServiceUnavailable` 503, capacity, "not related to your account-level quotas"; `overloaded_error` 529, transient capacity, honour `Retry-After` if present; `InternalFailure` 500; `AccessDeniedException` 403; `ValidationError` 400; `ResourceNotFound` 404; `RequestExpired` 400 (clock skew); `IncompleteSignature` 400; `InvalidClientTokenId` 403; `NotAuthorized` 400; `FTUFormNotFilled` 404 "Model use case details have not been submitted for this account"; `MPAgreementBeingCreated` 403 "Your AWS Marketplace subscription for this model is still being processed", retry after 15 minutes. https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html
- D-D9. AWS advice for 429/503: exponential backoff with jitter; try another Region or cross-Region inference; for predictable sustained load consider Reserved Tier or Provisioned Throughput "depending on what your model supports"; contact the account manager for quota increases. https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html
- D-D10. Retries are client-side. boto3 default mode is `standard`, 3 total attempts; modes `legacy`, `standard`, `adaptive` (adaptive is "experimental"); set via `Config(retries={'mode': 'standard', 'total_max_attempts': 10})` or `AWS_RETRY_MODE`, `AWS_MAX_ATTEMPTS`. Standard mode retries throttling error names such as `ThrottlingException` and HTTP 500, 502, 503, 504. `Config(retries={'max_attempts': n})` excludes the first try; the env var includes it. https://docs.aws.amazon.com/boto3/latest/guide/retries.html
- D-D11. Anthropic SDK retries (applies to `AnthropicBedrockMantle` and `AnthropicBedrock` as part of the same SDK; the SDK page does not state this per class): default `max_retries` 2 (three attempts), retries connection errors, timeouts, 408, 409, 429 and 5xx; follows `x-should-retry` and `retry-after`; default timeout 10 minutes (`APITimeoutError`). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- D-D12. Provisioned Throughput: fixed hourly cost for Model Units (MU) with commitment "No commitment", "1 month" or "6 months"; billing continues until deleted. You invoke it by passing the provisioned model ARN as `modelId` to InvokeModel, InvokeModelWithResponseStream, Converse or ConverseStream on a runtime endpoint. AWS says inference profiles "currently don't support Provisioned Throughput". The AWS "supported models" table lists only Claude 3 Haiku (`anthropic.claude-3-haiku-20240307-v1:0:48k`) and Claude 3 Sonnet (`anthropic.claude-3-sonnet-20240229-v1:0:28k`), both `ap-south-1`, so no current Claude model (4.x or 5.x) appears on that table. https://docs.aws.amazon.com/bedrock/latest/userguide/prov-throughput.html , https://docs.aws.amazon.com/bedrock/latest/userguide/prov-thru-supported.html and https://docs.aws.amazon.com/bedrock/latest/userguide/prov-thru-use.html
- D-D13. Three capacity modes to compare: (1) on-demand in-Region or on the mantle endpoint, quota-limited per model per Region; (2) cross-Region inference profile (geographic or global), more routing capacity, own quotas ("Cross-region model inference tokens per minute"); (3) Provisioned Throughput (not available for current Claude per D-D12). Reserved Tier is named by AWS as an option "depending on what your model supports"; contact the AWS account team; the Reserved Tier page was not opened. https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html
- D-D14. Cross-Region inference facts: no extra routing cost; price is based on the Region you call from; geographic profile keeps processing within the geography and costs standard price; global profile routes worldwide with "approximately 10% savings". Prompts and outputs may leave the source Region (stored for abuse detection in the destination Region). https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html and https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html

### 9E. IAM policy JSON with model and inference-profile ARNs (added 2026-11-27, deepening)

- D-E1. ARN forms: foundation model `arn:aws:bedrock:{region}::foundation-model/{model-id}` (no account); inference profile `arn:aws:bedrock:{region}:{account}:inference-profile/{profile-id}`; provisioned model `arn:aws:bedrock:{region}:{account}:provisioned-model/{name}`. https://docs.aws.amazon.com/bedrock/latest/userguide/security_iam_id-based-policy-examples.html and https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html
- D-E2. Geographic CRIS needs three things: the inference profile, the foundation model in the source Region, and the foundation model in every destination Region in the profile. The `bedrock:InferenceProfileArn` condition is filled for the model evaluations, not for the profile evaluation. See reference code D and E below. https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html
- D-E3. Global CRIS needs a three-part policy: regional profile ARN, regional foundation model, and the region-less global model ARN `arn:aws:bedrock:::foundation-model/MODEL-NAME` with `aws:RequestedRegion` = `unspecified`. Region-allowlist SCPs must allow `unspecified` or add a `bedrock:InferenceProfileArn` exception. A deny with `aws:RequestedRegion` `unspecified` plus `ArnLike` `bedrock:InferenceProfileArn` `arn:aws:bedrock:*:*:inference-profile/global.*` disables global CRIS. https://docs.aws.amazon.com/bedrock/latest/userguide/global-cross-region-inference.html
- D-E4. Runtime inference action list from AWS: `bedrock:InvokeModel` (also covers Converse), `bedrock:InvokeModelWithResponseStream` (also ConverseStream), `bedrock:GetInferenceProfile` (needed to run inference with an inference profile), `bedrock:GetProvisionedModelThroughput`, `bedrock:ApplyGuardrail`, `bedrock:GetGuardrail`. Denying `bedrock:InvokeModel` also blocks Converse; to deny explicitly use `bedrock:InvokeModel*`. https://docs.aws.amazon.com/bedrock/latest/userguide/inference-prereq.html and https://docs.aws.amazon.com/bedrock/latest/userguide/security_iam_id-based-policy-examples.html
- D-E5. Mantle IAM: authorizes `bedrock-mantle:CreateInference`; Anthropic's page says scope it "only on the allowed model ARNs". The exact mantle model-ARN format was NOT found on any opened page (see section 10). https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
- D-E6. Responses API on runtime also checks the default project: create needs `bedrock:InvokeModel` on the project too; condition keys `bedrock:ProjectArn` and `bedrock:ModelArn`. (Only relevant to the OpenAI-style API, not to Claude Messages.) https://docs.aws.amazon.com/bedrock/latest/userguide/inference-responses-api.html
- D-E7. Identity paths: IAM assumed roles (federated, 12-hour max session) and the service role with `iam:PassRole`, per Anthropic's page. Bedrock's own service roles (batch, customization) trust `bedrock.amazonaws.com` with `aws:SourceAccount` / `aws:SourceArn` conditions, as the logging pages show. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
- D-E8. Cross-account access: no Bedrock page opened states a cross-account recipe (a search for it returned none). Do not teach one as documented; see section 7 and section 10. https://docs.aws.amazon.com/bedrock/latest/userguide/security_iam_id-based-policy-examples.html

### 9F. SigV4 and credential mechanics (added 2026-11-27, deepening)

- D-F1. SigV4 signing scope for mantle is service name `bedrock-mantle` in the Region: cURL `--aws-sigv4 "aws:amz:us-east-1:bedrock-mantle"` plus `-u "$AWS_ACCESS_KEY_ID:$AWS_SECRET_ACCESS_KEY"` and `-H "x-amz-security-token: $AWS_SESSION_TOKEN"`. With a bearer token you drop all three signing parts and send `x-api-key` or `Authorization: Bearer`. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
- D-F2. The Anthropic clients sign for you; the plain `Anthropic` client with a `base_url` cannot do SigV4. `AnthropicBedrock` (runtime) accepts `aws_access_key`, `aws_secret_key`, `aws_session_token`, `aws_region`, or `api_key` for a bearer token; with none it uses the default AWS provider chain (`~/.aws/credentials`, env vars). https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
- D-F3. Signing-related AWS error names: `IncompleteSignature` (400, "does not conform to AWS standards"), `RequestExpired` (400, check system clock), `InvalidClientTokenId` (403, access key unknown), `AccessDeniedException` (403, "If you are using temporary security credentials, make sure they haven't expired"). https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html
- D-F4. Block long-term keys: deny `bedrock-mantle:CallWithBearerToken` (or `bedrock:CallWithBearerToken`) with `StringEquals` on `bedrock-mantle:bearerTokenType` (or `bedrock:bearerTokenType`) = `LONG_TERM`. The CloudTrail mantle example records `callWithBearerToken` and `bearerTokenType` ("ABSK") per event. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock and https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html

### 9G. Streaming on each route (added 2026-11-27, deepening)

- D-G1. Mantle route: standard SSE streaming, same body as the Claude API; with the SDK use `stream=True` or `client.messages.stream(...)`. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- D-G2. Runtime route: AWS event-stream encoding via `InvokeModelWithResponseStream` or `ConverseStream`; IAM needs `bedrock:InvokeModelWithResponseStream` for these (D-E4). Anthropic's runtime page names the event-stream encoding but gives no streaming code sample. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
- D-G3. Streaming consequences in AWS terms: extra CloudTrail `AwsServiceEvent` (D-B8); token counts only known after the stream ends; idle-connection timeouts at 350 s on NAT/VPC endpoint (D-A5); Anthropic SDK warns to stream long requests and raises `ValueError` for non-streaming requests expected to exceed about 10 minutes. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- D-G4. Guardrails with streaming: the Guardrails page and the pages opened give no streaming behaviour; not verified. https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html

### 9H. Bedrock Guardrails (added 2026-11-27, deepening)

- D-H0. Safeguards: content filters (categories Hate, Insults, Sexual, Violence, Misconduct, Prompt Attack; strength configurable), denied topics, word filters (case-insensitive whole word/phrase), sensitive information filters (PII block or mask, custom regex), contextual grounding checks (hallucination detection for RAG), Automated Reasoning checks. Classic and Standard safeguard tiers. A guardrail has a working draft; you create a numbered version to use. https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html
- D-H1. Two ways to use: pass guardrail ID and version on inference, or call the `ApplyGuardrail` API on its own without a model. Guardrails evaluate input prompts and completions, "excluding reasoning content blocks". Evaluating only part of a prompt (tags) works through the SDK, not the console. https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html
- D-H1b. IAM: `bedrock:ApplyGuardrail` and `bedrock:GetGuardrail` are required to use a guardrail during invocation. https://docs.aws.amazon.com/bedrock/latest/userguide/inference-prereq.html
- D-H1c. CloudTrail: `ApplyGuardrail` is a data event for resource type `AWS::Bedrock::Guardrail`, including evaluations during model invocation; event fields include `guardrailIdentifier`, `guardrailVersion`, `source`, and `action` `GUARDRAIL_INTERVENED`. https://docs.aws.amazon.com/bedrock/latest/userguide/logging-using-cloudtrail.html
- D-H1d. Route support: the AWS endpoints page (fact 27) lists Guardrails on `bedrock-runtime` and not on `bedrock-mantle`. On the Responses API on runtime, guardrails are attached with request headers `X-Amzn-Bedrock-GuardrailIdentifier` and `X-Amzn-Bedrock-GuardrailVersion`. The exact Converse/InvokeModel parameter names (`guardrailConfig`, `guardrailIdentifier`) were not on any page opened; see section 10. https://docs.aws.amazon.com/bedrock/latest/userguide/inference-responses-api.html
- D-H2. Also noted by Anthropic's pages: Guardrails is not mentioned in the feature lists; only AWS pages cover it. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock

### 9I. Prompt caching on Bedrock (added 2026-11-27, deepening)

- H1. Anthropic models on Bedrock support Explicit Prompt Caching; "Requests without cache controls aren't cached." Two ways: cache checkpoints (`cachePoint` in Converse; `cache_control` on content blocks in InvokeModel/Messages) or automatic caching (one top-level `cache_control`, uses one of the 4 slots). https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html
- H2. Automatic caching is listed as supported on Claude Haiku 4.5, Sonnet 4.6, Opus 4.7, Opus 4.8, Opus 5, Opus 5.5, Sonnet 5, Sonnet 5.5, Haiku 5.5; unsupported models "return a `ValidationException` for the top-level `cache_control` field". (Anthropic's runtime page says automatic caching is not supported; they disagree. Test it.) https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html
- H3. Limits for Claude: up to 4 checkpoints per request; minimum tokens per checkpoint by model: 512 (Sonnet 5.5, Opus 5.5, Haiku 5.5, Opus 5, Fable and Mythos 5.x), 1,024 (Sonnet 5, Sonnet 4.6, Opus 4.8), 4,096 (Opus 4.7, 4.6, 4.5, Haiku 4.5). TTL 5 minutes or 1 hour. If a checkpoint is set before the minimum is reached, "your inference still succeeds, but your prefix isn't cached". https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html
- H4. 1-hour TTL: Converse `"cachePoint": {"type": "default", "ttl": "1h"}`; InvokeModel `"cache_control": {"type": "ephemeral", "ttl": "1h"}`. Omit `ttl` for models supporting only 5 minutes, since including it "can result in a `ValidationException`". Longer-TTL entries must come before shorter ones. https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html
- H5. Order of processing is `tools` then `system` then `messages`; changing `tools` invalidates `system` and `messages` caches. Minimum is cumulative across the three. Lookback is about 20 content blocks before a checkpoint. https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html
- H6. Reading usage: Converse returns `cacheReadInputTokens`, `cacheWriteInputTokens` and `cacheDetails`; `inputTokens` then excludes cached tokens, so total input = `inputTokens + cacheReadInputTokens + cacheWriteInputTokens`. CloudWatch metrics: `CacheReadInputTokenCount`, `CacheWriteInputTokenCount`. https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html
- H7. Caveats: a cache entry lives on the server that handled it; a request served elsewhere (another Region) or sent before an identical request has begun responding writes a new entry. With cross-Region inference "at times of high demand, these optimizations may lead to increased cache writes". Caching is on-demand only, "not supported with the batch inference API". Cache reads do not count against the rate limit (cache writes do count, D-D2). https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html
- H8. On the mantle route Anthropic lists prompt caching as supported and mantle quotas exclude cached reads (D-D5). The mantle-side request shape is the Claude API shape (same `cache_control` as direct); the Anthropic mantle page does not give caching specifics. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock

### 9J. Error mapping and request ID on Bedrock (added 2026-11-27, deepening)

- D-J1. Anthropic support instructions: include AWS account ID and the `request-id` from failed responses when contacting AWS Support. https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
- D-J2. With the Anthropic SDK, `APIStatusError` has `status_code` and `response` (raw response with headers); `APIConnectionError` (`APITimeoutError`) holds `__cause__`; object responses expose `_request_id` from the `request-id` header; raw headers via `.with_raw_response`. Whether Bedrock sends the same `request-id` header on mantle was not shown on any page; CloudTrail `requestID` is the AWS-side id. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- D-J3. With boto3, every service error is a `botocore.exceptions.ClientError`; branch on `err.response['Error']['Code']`; log `err.response['ResponseMetadata']['RequestId']` and `['HTTPStatusCode']`. AWS says the `Message` text "is subject to change and should not be relied upon in code". https://docs.aws.amazon.com/boto3/latest/guide/error-handling.html
- D-J4. Mapping table to teach (all texts from the AWS error page): 403 `AccessDeniedException` = IAM/SCP/expired temp credentials; 404 `FTUFormNotFilled` = Anthropic use-case form not submitted; 403 `MPAgreementBeingCreated` = Marketplace subscription still processing; 400 `ValidationError` = bad input; 404 `ResourceNotFound` = wrong model ID or resource; 429 `ThrottlingException` = quota; 503 `ServiceUnavailable` and 529 `overloaded_error` = capacity. Other AWS pages name the runtime exception as `ValidationException` (data retention, prompt caching); the troubleshooting page heading says `ValidationError`. Teach both spellings. https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html
- D-J5. Known exact error texts now verified: the on-demand 400 (fact 10); mantle wrong prefix on OpenAI routes: "model `<model-id>` isn't supported on this route" (OpenAI-style routes only); `FTUFormNotFilled` cause "Model use case details have not been submitted for this account"; `MPAgreementBeingCreated` cause "Your account is not authorized to access this model. Your AWS Marketplace subscription for this model is still being processed". https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html and https://docs.aws.amazon.com/bedrock/latest/userguide/inference-responses-api.html
- D-J6. Sizes: Bedrock limits request payloads to 20 MB (Anthropic runtime page); 1M-token context applies to models listed there. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy

### 9K. Endpoint choice detail (added 2026-11-27, deepening)

- D-K1. AWS "Responses API" page says "Use `bedrock-runtime` for new applications. Use `bedrock-mantle` only when a model or capability that you require isn't available on `bedrock-runtime`" (this sentence is on the OpenAI Responses page, in that context). It sits beside fact 28. https://docs.aws.amazon.com/bedrock/latest/userguide/inference-responses-api.html
- D-K2. Anthropic's runtime page says Claude Fable 5.2 and Mythos 5.2 are served only on `bedrock-runtime` (inference profiles `global`, `us`), and the mantle page says they are "not available" there. 5.x models other than those are reachable by InvokeModel on runtime too. https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy

## 10. Could not verify (deepening, 2026-11-27)

- Mantle IAM resource ARN format for models or projects (what to put in `Resource` for `bedrock-mantle:CreateInference`). The model-resource format is not on any opened page. Observed example only (not the model format): the mantle CloudTrail page's CreateInference event lists a project resource, type `AWS::BedrockMantle::Project`, ARN `arn:aws:bedrock-mantle:us-east-1:111122223333:project/proj_abc123`; its `requestParameters` carry `callWithBearerToken` and `bearerTokenType`. https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html . The same page's example also shows `"eventType": "AwsApiCall"`, `"eventCategory": "Data"`, `"managementEvent": false` (AwsApiCall does not mark a management event). The AWS Service Authorization Reference for bedrock-mantle was tried on 2026-12-01 (https://docs.aws.amazon.com/service-authorization/latest/reference/list_amazonbedrockmantle.html) but returned only the title, so CreateInference resource types remain not verified.
- Cross-account Bedrock access recipe (role in another account, trust policy, AssumeRole). A search of docs.aws.amazon.com found no Bedrock page; not verified.
- Guardrails request parameter names for Converse and InvokeModel (`guardrailConfig` and so on) and streaming behaviour: the Guardrails pages for those (guardrails-use, guardrails-test) were not opened.
- Whether Guardrails works for the Anthropic Messages route on mantle: not stated beyond the endpoints-page row (fact 27).
- Reserved Tier (service tiers) page not opened; no price or availability.
- Exact text of an `AccessDeniedException` message for "model access not enabled" or a missing IAM action: the AWS error page gives causes but not message text.
- Whether the mantle Messages route returns a `request-id` header: not shown.
- CloudWatch Logs encryption page, the AWS API keys pages, and AWS pricing pages: not opened.
- No code was run, including the code in section 11.

## 11. Reference code: deepening (added 2026-11-27, deepening)

### D. Geographic CRIS IAM policy (Claude Sonnet 4.5, US profile, source us-east-1)

Source: https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html

```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "GrantGeoCrisInferenceProfileAccess",
            "Effect": "Allow",
            "Action": "bedrock:InvokeModel",
            "Resource": [
                "arn:aws:bedrock:us-east-1:<ACCOUNT_ID>:inference-profile/us.anthropic.claude-sonnet-4-5-20250929-v1:0"
            ]
        },
        {
            "Sid": "GrantGeoCrisModelAccess",
            "Effect": "Allow",
            "Action": "bedrock:InvokeModel",
            "Resource": [
                "arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-sonnet-4-5-20250929-v1:0",
                "arn:aws:bedrock:us-east-2::foundation-model/anthropic.claude-sonnet-4-5-20250929-v1:0",
                "arn:aws:bedrock:us-west-2::foundation-model/anthropic.claude-sonnet-4-5-20250929-v1:0"
            ],
            "Condition": {
                "StringEquals": {
                    "bedrock:InferenceProfileArn": "arn:aws:bedrock:us-east-1:<ACCOUNT_ID>:inference-profile/us.anthropic.claude-sonnet-4-5-20250929-v1:0"
                }
            }
        }
    ]
}
```

Changed from the original: the page's JSON has stray whitespace characters after `"Version": "2012-10-17"` (a rendering artefact in the fetched text); I removed them. Nothing else changed. Not run.

### E. Global CRIS IAM policy (three parts)

Source: https://docs.aws.amazon.com/bedrock/latest/userguide/global-cross-region-inference.html

```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "GrantGlobalCrisInferenceProfileRegionAccess",
            "Effect": "Allow",
            "Action": "bedrock:InvokeModel",
            "Resource": [
                "arn:aws:bedrock:<REQUESTING REGION>:<ACCOUNT>:inference-profile/global.<MODEL NAME>"
            ],
            "Condition": {
                "StringEquals": {
                    "aws:RequestedRegion": "<REQUESTING REGION>"
                }
            }
        },
        {
            "Sid": "GrantGlobalCrisInferenceProfileInRegionModelAccess",
            "Effect": "Allow",
            "Action": "bedrock:InvokeModel",
            "Resource": [
                "arn:aws:bedrock:<REQUESTING REGION>::foundation-model/<MODEL NAME>"
            ],
            "Condition": {
                "StringEquals": {
                    "aws:RequestedRegion": "<REQUESTING REGION>",
                    "bedrock:InferenceProfileArn": "arn:aws:bedrock:<REQUESTING REGION>:<ACCOUNT>:inference-profile/global.<MODEL NAME>"
                }
            }
        },
        {
            "Sid": "GrantGlobalCrisInferenceProfileGlobalModelAccess",
            "Effect": "Allow",
            "Action": "bedrock:InvokeModel",
            "Resource": [
                "arn:aws:bedrock:::foundation-model/<MODEL NAME>"
            ],
            "Condition": {
                "StringEquals": {
                    "aws:RequestedRegion": "unspecified",
                    "bedrock:InferenceProfileArn": "arn:aws:bedrock:<REQUESTING REGION>:<ACCOUNT>:inference-profile/global.<MODEL NAME>"
                }
            }
        }
    ]
}
```

Changed from the original: removed the stray whitespace after the `"Version"` line (fetch artefact). Unchanged otherwise. Not run.

### F. Interface endpoint policy for the mantle endpoint

Source: https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html

```json
{
   "Version":"2012-10-17",
   "Statement": [
      {
         "Principal": "*",
         "Effect": "Allow",
         "Action": [
            "bedrock-mantle:CreateInference"
         ],
         "Resource":"*"
      }
   ]
}
```

Changed from the original: removed stray whitespace after `"Version"` (fetch artefact). Unchanged otherwise. Not run.

### G. Prompt caching in a Converse request, automatic mode (Python)

Source: https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html

```python
response = client.converse(
    modelId="us.anthropic.claude-sonnet-5-5",
    system=[{"text": "Long, unchanging system prompt..."}],
    messages=[{"role": "user", "content": [{"text": "First question"}]}],
    additionalModelRequestFields={"cache_control": {"type": "ephemeral"}}
)
```

Unchanged (the page does not show how `client` is built; it is a `boto3.client("bedrock-runtime")`, per the other AWS samples). Not run. Note the profile ID `us.anthropic.claude-sonnet-5-5` is copied from the page; the runtime page of Anthropic omits 5.x profile IDs.

### H. boto3 client with retries and keep-alive for a VPC endpoint (assembled from two AWS snippets)

Sources: https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html (`tcp_keepalive`) and https://docs.aws.amazon.com/boto3/latest/guide/retries.html (`retries`)

```python
import boto3
from botocore.config import Config

config = Config(
    tcp_keepalive=True,
    retries={"mode": "standard", "total_max_attempts": 10},
)
client = boto3.client("bedrock-runtime", config=config)
```

Changed from the original: this combines the two pages' `Config` examples into one `Config`; the boto3 retries page uses an `ec2` client and the error page uses `bedrock-runtime`; both keys are documented in those pages. The combination itself was not run and no page shows them together.

## 12. Setup facts: deepening (added 2026-11-27, deepening)

- To turn on model invocation logging you need: an S3 bucket (ACLs disabled) or CloudWatch log group in the same account and Region, the bucket policy or IAM role from D-B5, and a call to `PutModelInvocationLoggingConfiguration` (or console Bedrock > Settings > Model invocation logging). Source: https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html
- To record mantle inference in CloudTrail you need a trail or event data store with an advanced event selector for `AWS::BedrockMantle::Project` (extra CloudTrail charges). Source: https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html
- To use PrivateLink you need an interface endpoint per service name (D-A2) and, without private DNS, the `vpce` URL. Source: https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html
- Cost notes with sources: CloudTrail data events, invocation-log storage, and interface endpoints each cost extra (CloudTrail page says "Additional charges apply for data events"; no figure was opened for the others). Source: https://docs.aws.amazon.com/bedrock/latest/userguide/logging-using-cloudtrail.html
- All of section 9 can be learned by reading and by `aws cloudtrail`/`aws bedrock` CLI calls; the hands-on parts need an AWS account. No offline substitute was found.

## 13. Versions (deepening, checked 2026-11-27)

- Python SDK page still says API version `2026-10-21` is first used by SDK 2.0.0 and that Python 3.10 or later is required. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- boto3 retry default: `standard` mode, 3 total attempts. https://docs.aws.amazon.com/boto3/latest/guide/retries.html
- The PyPI `anthropic` version in section 4 (2.14.0) was not re-checked on 2026-11-27.

## 14. Resources: deepening (added 2026-11-27, deepening)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Model invocation logging (AWS) | https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html | What is logged, destinations, bucket and role policies, record fields, runtime-only coverage | 13.6 | 20 min | Essential |
| CloudTrail for bedrock-mantle (AWS) | https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html | Data vs management events, resource type, differences from runtime | 13.6 | 10 min | Essential |
| Troubleshooting API error codes (AWS) | https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html | Error names, HTTP codes, causes, retry advice, 350-second idle timeout | 2.4 | 15 min | Essential |
| How tokens are counted / quotas (AWS) | https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html and https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html | Burndown, max_tokens reservation, mantle quota rules and increase process | 2.4 | 20 min | Essential |
| Cross-Region inference with IAM (AWS) | https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html and https://docs.aws.amazon.com/bedrock/latest/userguide/global-cross-region-inference.html | Profile ARNs, policy JSON, SCP rules | 13.6 | 25 min | Essential |
| Interface VPC endpoints (AWS) | https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html | Service names, private DNS, endpoint policy | 13.6 | 10 min | Optional |
| Prompt caching on Bedrock (AWS) | https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html | Checkpoints, minimums, TTL, usage fields | 2.6 | 20 min | Optional |
| Data retention (AWS) | https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html | Retention modes, SCP condition keys | 15.3 | 15 min | Optional |

## 15. Maturity: deepening (added 2026-11-27, deepening)

Emerging for the new details. The two Bedrock endpoints have separate logging, quota, error and feature rules, several pages still disagree (RPM on mantle, automatic caching, burndown tables), and some model names and numbers change month to month. Established for the AWS building blocks themselves (IAM, PrivateLink, CloudTrail, KMS, boto3 retries).

## 16. Team advice, not from the docs (deepening)

- Treat "which endpoint" as the first design decision, because logging, CloudTrail event type, quotas, Guardrails and retention controls differ between `bedrock-runtime` and `bedrock-mantle` (D-B2, D-B7, D-D1, D-H1d). A learner who turns on invocation logging and then calls mantle will see an empty log and no error. Add that as a lab check: make one call, then look for it in each log.
- Put retry ownership in one layer. The Anthropic SDK retries 2 times, boto3 retries up to 3 total; stacking a custom retry loop on top multiplies attempts and quota use (every retry reserves `max_tokens` again at the start). Set `max_tokens` close to the real answer size.
- Test IAM by denial: with a role allowed on one model ARN, call a second model and record the actual error code and text. Do the same with a geographic profile and a missing destination-Region ARN. The docs do not give message text, so the learner should paste what they see.
- Do not ship the AWS example endpoint policies (`Principal: "*"`, `Resource: "*"`) as they are; narrow them to your roles and model ARNs.
- For compliance questions, log with care: invocation logs hold full prompts and completions, so they are sensitive data themselves. Encrypt the destination, limit read access, and set a retention period that matches policy.
- Cross-account design (a shared platform account calling Bedrock for several workload accounts) is common, but no opened page documents it; if a learner needs it, have them read AWS IAM cross-account role docs and mark the result as unverified in their notes.
