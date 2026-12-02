# 15.1 Claude on Amazon Bedrock: access, identity, what differs from the direct API

**Outcome:** you can run your 2.2 agent through Amazon Bedrock and list what had to change.

**Maturity:** the idea of reaching Claude through a cloud provider's identity and billing is **Established**. The details are **Emerging**: there are two Bedrock endpoints, the docs for the `bedrock-runtime` one sit at a URL with "legacy" in it, and AWS and Anthropic point to different defaults. Model access, model IDs, regions and feature gaps are changing. Check the source pages each time you use this. (Maturity as stated in this topic's `resources.md`.)

**Date markers:** "(added 2026-11, deepening)" marks the first deepening pass. "(added 2026-12, deepening)" and "widened 2026-12" mark later review fixes (round 2).

**Account and cost note:** the hands-on part needs an AWS account with Bedrock model access. Bedrock model calls are billed by AWS per token. No price was verified for this lesson. Set the spending alert from topic 13.6 before you make any call. No route without an account was found in the docs. The offline fake client from 2.2 can show that your loop still runs after the client is swapped. It cannot show that Bedrock access works.

---

## 1. Why this matters

**In the job description**

- **P5** — "Experience with Claude via Amazon Bedrock or Google Cloud Vertex AI." This lesson covers the Bedrock half. Topic 15.2 covers Vertex AI.

**In real systems**

So far you have called Claude through Anthropic's own API with an Anthropic API key. This lesson calls that route the **direct API**. Many companies already run everything on AWS. They want the model call to use their AWS identities, their AWS bill and their AWS logs. Amazon Bedrock gives them that.

When you go through Bedrock:

- Data handling is governed by Amazon Bedrock. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- The service runs on AWS-managed infrastructure with zero operator access. Anthropic personnel have no access to the inference infrastructure. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- Calls are logged to AWS's own logging services, CloudWatch and CloudTrail. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

The price of this is a set of differences from the direct API. Some are small, such as a new model ID. Some force a redesign, such as features that do not exist on Bedrock. An engineer with real Bedrock experience can name those differences. That list is the outcome of this topic.

---

## 2. Prerequisites

You need two earlier topics.

- **2.2 Tool use and the hand-written agent loop.** You need your working loop: the `tools` list, the `run_tool` dispatcher, and the loop on `stop_reason`. This lesson changes how the client is built, not how the loop works. Keep that code open.
- **13.6 Cloud basics for agent engineers.** You must know what an AWS account, an IAM role, a permissions policy, a trust policy, temporary credentials, a Region and a spending alert are. You must also know the two evaluation rules: everything is denied unless allowed, and an explicit deny beats an allow.

Nothing else is assumed for the core sections. Sections 3.15 (streaming) and 3.17 (prompt caching), Sample 6 and Exercise Part B assume streaming (2.5) and prompt caching (2.6). If you have not done those topics, read 2.5 section 3 and 2.6 section 3 first, or skip 3.15, 3.17 and Part B and come back later.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What Amazon Bedrock is, for this lesson

**Amazon Bedrock** is the AWS service through which you call models, including Claude, from inside an AWS account. You do not use an Anthropic API key. You use AWS identity. AWS bills you, AWS sets your quotas and AWS gives you support. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**Inference** means one run of the model: you send a request and get a generated reply. An **inference endpoint** is the web address that accepts those requests.

### 3.2 Two endpoints, not one

Bedrock has two inference endpoints. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html))

| | `bedrock-mantle` | `bedrock-runtime` |
|---|---|---|
| Address | `bedrock-mantle.{region}.api.aws` | `bedrock-runtime.{region}.amazonaws.com` |
| APIs it serves | Responses, Chat Completions, Messages | InvokeModel, Converse, Chat Completions, Responses, Messages |
| Python SDK client | `AnthropicBedrockMantle` | `AnthropicBedrock` |
| IAM action for a call | `bedrock-mantle:CreateInference` | `bedrock:InvokeModel` (and `bedrock:InvokeModelWithResponseStream` for streaming) |

Sources: [AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html), [SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python).

Three facts keep this from being confusing.

- AWS says both endpoints use the same underlying engine, which it calls the Mantle inference engine. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html))
- AWS says the per-token price for the same model is identical on both. Choose by the APIs and capabilities you need, not by cost. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html))
- Both are installed by the same command and live in the same Python package. ([SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**Which one this lesson uses.** We use `bedrock-mantle`. Anthropic's docs call it "Claude in Amazon Bedrock". It offers the Messages API at `/anthropic/v1/messages`, "with the same Messages API shape you use with the Claude API". ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) That is the API your 2.2 loop already speaks, so the change is smallest.

**The two vendors disagree on the default.** AWS recommends `bedrock-runtime` for most new applications and says existing `bedrock-mantle` applications are fully supported. Anthropic's SDK docs simply say which client goes with which endpoint. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html), [SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) You should be able to name both routes and say why you picked one. Section 7 compares them.

### 3.3 Access: two separate gates

Having an AWS account is not enough. Two things must both be true. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

1. **Model access is enabled.** In the AWS console, under Bedrock > Model access, the account must have access to the Claude model you want. Bedrock sets the access criteria for each Claude model individually.
2. **Your identity has permission.** AWS says authentication does not grant access by itself. The IAM principal (the user or role making the call) must be allowed the action. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html))

Gate 1 is about the account and the model. Gate 2 is about who is calling. You met gate 2 in 13.6. Gate 1 is new.

Access differs by model. The MANTLE page lists these as "Open" to all Bedrock customers: Claude Fable 5.1, Fable 5, Opus 4.8, Sonnet 5, Opus 4.7 and Haiku 4.5. For Claude Opus 5.5, Opus 5, Sonnet 5.5 and Haiku 5.5 the table says "See Access", which means you check the console. Mythos models need verification. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) This list changes. Read the page and your own console before you rely on it.

**Warning for the Fable models.** Fable 5, 5.1 and 5.2 are Open for access, but they also need the account or project data retention mode set to `aws_review` (or zero data retention approval), as in section 3.12. Otherwise they show as "unavailable" on `bedrock-mantle` and return `ValidationException` on `bedrock-runtime`. Nothing in the access table tells you this. ([AWS data retention page](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html))

### 3.4 Identity: three ways to prove who you are

**Authentication** means proving who is calling. The MANTLE page lists three paths, in this order. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

| Path | What it is | Standing in the docs |
|---|---|---|
| (a) Bedrock service role | An administrator creates a role and grants developers `iam:PassRole` on that role's ARN. | Marked recommended. |
| (b) IAM assumed role | For identity-federated access. The session lasts 12 hours at most. The permissions policy grants `bedrock-mantle:CreateInference` only on the allowed model ARNs. STS (the AWS service that issues temporary credentials) issues the credentials. | Listed second. |
| (c) Bearer token | A single secret string, also called an "Amazon Bedrock API key". | Least preferred. |

Two terms in the table need a plain definition. `iam:PassRole` is the permission that lets a developer hand a named role to an AWS service. **Federated** means signing in through an outside identity provider, such as company single sign-on (SSO). Paths (a) and (b) build on the roles and temporary credentials you learned in 13.6, but 13.6 did not cover `iam:PassRole`. Path (a) is described in the docs and is not exercised in the lab. Path (c) is new, so here is more detail.

A **bearer token** is a secret that grants access to whoever holds it. It behaves like the API key from topic 1.6. There are two kinds. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

- A **short-term** token lasts up to 12 hours. It works only in the Region where you generated it.
- A **long-term** token lasts until its expiry date, or forever if it has none. AWS recommends it only for exploration.

The identity behind a token needs two permissions: `bedrock-mantle:CallWithBearerToken` and `bedrock-mantle:CreateInference`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

### 3.5 SigV4: how a request is signed without a token

When you do not use a bearer token, each request is signed with **AWS SigV4**. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) For this lesson, treat SigV4 as the name of the signature that AWS credentials put on a request. The SDK client does the signing for you. You only need to supply the credentials and the Region. The AWS IAM "Signature Version 4" page, which describes how the signature is computed (the hashing steps), was not opened for this lesson, so we do not cover that. What they do give is the signing scope and the failure names, in the next sub-section.

#### 3.5.1 SigV4 mechanics you can see and debug (added 2026-11, deepening)

- **Scope.** For the mantle endpoint the signing service name is `bedrock-mantle`, in the Region of the request. The cURL sample says it all: `--aws-sigv4 "aws:amz:us-east-1:bedrock-mantle"`, plus `-u "$AWS_ACCESS_KEY_ID:$AWS_SECRET_ACCESS_KEY"` and `-H "x-amz-security-token: $AWS_SESSION_TOKEN"`. With a bearer token you drop all three of those and send `x-api-key` or `Authorization: Bearer <token>`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- **Who signs.** The Anthropic Bedrock clients sign for you. The plain `Anthropic` client with a `base_url` cannot do SigV4, so it can only use a bearer token. `AnthropicBedrock` (runtime) accepts `aws_access_key`, `aws_secret_key`, `aws_session_token`, `aws_region`, or `api_key` for a bearer token. With none of them it uses the default AWS provider chain (`~/.aws/credentials`, environment variables). ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))
- **Signing-related errors.** AWS names these. `IncompleteSignature` (HTTP 400): the request "does not conform to AWS standards". `RequestExpired` (400): check your system clock. `InvalidClientTokenId` (403): the access key is unknown. `AccessDeniedException` (403): if you use temporary credentials, make sure they have not expired. ([AWS error codes page](https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html))
- **Practical reading.** A machine with a wrong clock fails with `RequestExpired`, not with a permissions error. Temporary credentials that have expired show up as `AccessDeniedException`, which is easy to mistake for a missing IAM action. Check expiry first.

### 3.6 Where the client finds credentials and the Region

The mantle client looks for credentials in this order. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

1. Values you pass when you create the client.
2. The `AWS_BEARER_TOKEN_BEDROCK` environment variable.
3. The AWS credential chain you met in 13.6: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_SESSION_TOKEN`.

Note step 2. If the bearer token variable is set, it takes priority over the AWS credential chain.

The Region comes from the `aws_region` argument or the `AWS_REGION` environment variable. Failing those, the Python SDK tries `AWS_DEFAULT_REGION`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

`ANTHROPIC_API_KEY` is not used by the Bedrock clients. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

### 3.7 Model IDs change

On the mantle endpoint, model IDs carry a provider prefix, `anthropic.`. The MANTLE page lists only prefixed IDs. The unprefixed direct-API ID in the table comes from the 2.2 lesson, not from that page. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

| Direct API (ID from the 2.2 lesson) | Bedrock (mantle) |
|---|---|
| `claude-sonnet-5-5` | `anthropic.claude-sonnet-5-5` |

Other mantle IDs on the page: `anthropic.claude-sonnet-5`, `anthropic.claude-opus-5-5`, `anthropic.claude-haiku-4-5`.

### 3.8 Regions and endpoint types

On the direct API you never chose a Region. On Bedrock you always do. The mantle endpoint is available in 27 listed AWS Regions, for example `us-east-1`, `us-west-2`, `eu-west-1` and `ap-northeast-1`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

There are two endpoint types. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

- **Global:** requests are routed dynamically. No price premium.
- **Regional:** requests stay in a single Region. This is for **data residency**, which means a rule that data must stay in a named place. It costs 10 percent more than global.

To route across one geography (US, EU, JP or AU), the page says to use an **inference profile**: a model ID with a geography prefix that tells Bedrock which set of Regions may serve the request. Section 7 shows one on the runtime route.

### 3.9 The feature gap

The request shape is the same, but not every feature of the direct API exists on Bedrock.

**Supported on Bedrock (mantle):** the Messages API, prompt caching, thinking, tool use (including the bash, browser use, computer use, memory and text editor tools), citations and structured outputs. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) Your 2.2 loop uses client tools only, so it is covered.

**Not supported on Bedrock:** ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

| Group | What is missing |
|---|---|
| Input sources | URL sources for images and documents; the Files API |
| Server-side tools | Code execution, web search, web fetch, advisor |
| Agent infrastructure | Agent Skills, the MCP connector, programmatic tool calling |
| API endpoints | Message Batches, Models, Admin, Compliance, Usage and Cost |
| Managed products | Claude Managed Agents |
| Fallback | The server-side `fallbacks` parameter. Use the client-side fallback pattern instead. |

Recall from 2.2 that a server tool runs on Anthropic's infrastructure and a client tool runs in your code. The gap is on the server-tool side. Tools you write and run yourself keep working.

### 3.10 Private networking: VPC interface endpoints (added 2026-11, deepening)

By default your code reaches Bedrock over the public internet. AWS PrivateLink lets a VPC (your private network in AWS) reach Bedrock "without the use of an internet gateway, NAT device, VPN connection, or Direct Connect connection". Instances need no public IPs. You create an **interface endpoint**, and AWS puts a network interface in each subnet you enable. ([AWS VPC endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html))

- **One endpoint per service name.** (FIPS endpoints use FIPS 140-validated cryptography.) The names are `com.amazonaws.{region}.bedrock` (control plane), `.bedrock-runtime`, `.bedrock-mantle`, `.bedrock-agent`, `.bedrock-agent-runtime`, `.bedrock-fips` and `.bedrock-runtime-fips`. FIPS services exist only in us-east-1, us-east-2, us-west-2, ca-central-1, us-gov-east-1 and us-gov-west-1. So the two Claude routes need two different endpoints: `bedrock-runtime` for InvokeModel and Converse, `bedrock-mantle` for `/anthropic/v1/messages`. ([AWS VPC endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html))
- **Private DNS.** If you enable it, "No code changes needed": the normal names (`bedrock-runtime.{region}.amazonaws.com`, `bedrock-mantle.{region}.api.aws`) resolve through the endpoint. If you do not, you must pass the endpoint URL yourself, `https://{vpce-id}.bedrock-runtime.{region}.vpce.amazonaws.com` (boto3 `endpoint_url=`, CLI `--endpoint-url`). ([AWS VPC endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html))
- **Endpoint policy.** This is a resource policy attached to the interface endpoint. It names principals, actions and resources. "The default endpoint policy allows full access". AWS's examples allow `bedrock:InvokeModel` and `bedrock:InvokeModelWithResponseStream` on runtime, and `bedrock-mantle:CreateInference` on mantle, with `"Principal": "*"` and `"Resource": "*"`. That is an example, not least privilege. ([AWS VPC endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html))
- **The 350-second trap.** NAT Gateways, interface VPC endpoints and Network Load Balancers have a fixed idle connection timeout of 350 seconds. A TCP connection that is idle longer is dropped silently. Symptoms: connection resets, or a first call after an idle period taking 70+ seconds. The fix needs two settings together: boto3 `Config(tcp_keepalive=True)` (default False) and an operating-system keep-alive below 350 seconds, for example `sysctl -w net.ipv4.tcp_keepalive_time=45` (the Linux default is 7200). ([AWS error codes page](https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html))
- **Source gap.** Anthropic's mantle page does not mention PrivateLink. These facts come only from the AWS page. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

### 3.11 Logging: invocation logging versus CloudTrail (added 2026-11, deepening)

"Logs go to CloudWatch and CloudTrail" is true but incomplete. There are two different AWS logging systems, and they cover the two endpoints differently. Learn the difference before you tell an auditor "it is all logged".

**Model invocation logging** records the full request and response bodies plus metadata. ([AWS invocation logging page](https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html))

- It is "disabled by default". When on, it writes to CloudWatch Logs and/or S3, in the same account and Region only. Logs "are stored until the logging configuration is deleted". The configuration APIs are `PutModelInvocationLoggingConfiguration`, `GetModelInvocationLoggingConfiguration` and `DeleteModelInvocationLoggingConfiguration`.
- **Coverage trap.** It is "only supported for calls made through the `bedrock-runtime` endpoint" (Converse, ConverseStream, InvokeModel, InvokeModelWithResponseStream and the OpenAI-compatible APIs on that endpoint). Calls through `bedrock-mantle`, including the Anthropic Messages path, "are not currently captured". If you turn this on and then call mantle, you get an empty log and no error.
- **Record fields:** `schemaType` (`ModelInvocationLog`), `schemaVersion`, `timestamp`, `accountId`, `region`, `requestId`, `operation`, `modelId`, `identity.arn`, `requestMetadata` (the only field the caller supplies), `input.inputBodyJson`, `input.inputTokenCount`, `output.outputBodyJson`, `output.outputTokenCount`. Bodies over 100 KB, and binary data, go to separate S3 objects.
- **Cost by caller.** Group by `identity.arn` in CloudWatch Logs Insights. AWS gives a query that uses `stats sum(inTokens) ... by principal`.
- **S3 destination setup.** A bucket policy lets the service principal `bedrock.amazonaws.com` do `s3:PutObject` on `.../AWSLogs/{account}/BedrockModelInvocationLogs/*`, with conditions `aws:SourceAccount` and `aws:SourceArn`. Bucket ACLs must be disabled. With SSE-KMS (S3 server-side encryption with a KMS key) the key policy must allow `bedrock.amazonaws.com` to `kms:GenerateDataKey` (same conditions). A CloudWatch destination needs a role trusted by `bedrock.amazonaws.com` with `logs:CreateLogStream` and `logs:PutLogEvents`.

**CloudTrail** records who called what, when, and from where. It does not record prompt text.

Two terms first. **Management events** are control-plane operations, logged by default at no cost. **Data events** are operations on resources that CloudTrail does not log by default and that incur additional CloudTrail charges ([AWS mantle CloudTrail page](https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html)). An **advanced event selector** is the trail filter that turns data events on.

- **On `bedrock-runtime`:** CloudTrail is on by default. InvokeModel, InvokeModelWithResponseStream, Converse and ConverseStream are logged as management events (logged by default). The sample InvokeModel event shows `requestParameters` with only `modelId`. ([AWS CloudTrail page](https://docs.aws.amazon.com/bedrock/latest/userguide/logging-using-cloudtrail.html))
- **On `bedrock-mantle`:** it is different. The `eventSource` is `bedrock-mantle.amazonaws.com`. Inference (`CreateInference`, route `POST /anthropic/v1/messages`, plus `CountTokens`) is a data event. It is "not logged by default" and costs extra. You must add advanced event selectors with `resources.type` equal to `AWS::BedrockMantle::Project`. A query or detective control that filters on `bedrock.amazonaws.com` misses mantle traffic. Request parameters for the Messages route are `model`, `stream` and `max_tokens`. ([AWS mantle CloudTrail page](https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html))
- **Do not put secrets in `metadata`.** On mantle, the `metadata` field of CreateInference is "logged verbatim in CloudTrail". ([AWS mantle CloudTrail page](https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html))
- **Streaming makes two events.** For InvokeModelWithResponseStream and ConverseStream there is a second event with `eventType` `AwsServiceEvent`. It carries `inputTokens`, `outputTokens`, `inferenceRegion` and `serviceEventDetails.parentRequestId`. Count invocations only where `eventType` is `AwsApiCall`. ([AWS CloudTrail page](https://docs.aws.amazon.com/bedrock/latest/userguide/logging-using-cloudtrail.html))
- **Where a cross-Region request ran.** `additionalEventData.inferenceRegion` shows it. CloudTrail logs cross-Region requests in the source Region. ([AWS cross-Region inference page](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html))

**Summary table**

| | `bedrock-runtime` | `bedrock-mantle` |
|---|---|---|
| Invocation logging (full bodies) | Supported, off by default | Not captured |
| CloudTrail inference events | Management events, on by default | Data events, off by default, extra cost, resource type `AWS::BedrockMantle::Project` |
| CloudTrail `eventSource` | `bedrock.amazonaws.com` | `bedrock-mantle.amazonaws.com` |

**Retention.** Anthropic recommends keeping activity logs on at least a 30-day rolling basis. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy)) AWS gives no fixed retention for invocation logs (they stay until the configuration is deleted). S3 and CloudWatch retention are your own settings, and the AWS pages above state no number for them. ([AWS invocation logging page](https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html)) Content team's advice: invocation logs hold full prompts and completions, so they are sensitive data. Encrypt the destination, limit who can read it, and set a retention period that matches policy.

### 3.12 Encryption, KMS and data retention (added 2026-11, deepening)

- **In transit and keys.** AWS's "Data encryption" page says TLS 1.2 in transit, with keys managed in AWS KMS (Key Management Service). The Bedrock resources you can encrypt with your own KMS key are model customization jobs and custom models, agents, knowledge-base ingestion jobs, OpenSearch vector stores and model evaluation jobs, plus S3 (SSE-KMS) and Secrets Manager. On-demand inference of a base Claude model is not in that list. ([AWS encryption page](https://docs.aws.amazon.com/bedrock/latest/userguide/data-encryption.html))
- **What this means for you.** For this topic, a customer-managed key matters at the logging destinations: an S3 bucket with SSE-KMS (key policy above) and CloudWatch Logs encryption. AWS links to a CloudWatch Logs encryption page; that page was not opened for this lesson. ([AWS invocation logging page](https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html))
- **Who can see your data.** The Model Deployment Account is "owned and operated by the Amazon Bedrock service team". "Model providers don't have any access to those accounts", so they "don't have access to Amazon Bedrock logs or to customer prompts and completions". TLS 1.2 is required and 1.3 is recommended. ([AWS data protection page](https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html))
- **Data retention modes.** `none` (zero retention), `default` (the model's own policy), `aws_review`, `provider_data_share` (legacy; "Amazon Bedrock does not share your content with model providers today") and `inherit` (defer to a wider scope). The order is `none < default < aws_review < provider_data_share`. The effective mode is the first non-`inherit` value of project, then account (per Region), then model default. ([AWS data retention page](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html))
- **Models that need human review.** Claude Fable 5, 5.1 and 5.2 (as that page names them) are "unavailable" on `bedrock-mantle` under mode `default` (`status_reason`: "This model is not available under data retention mode 'default'."). On `bedrock-runtime` they fail with `ValidationException` unless the mode is `aws_review` or higher, or zero data retention is approved. Retained content for those models is kept up to 30 days within the AWS boundary. "There is no data retention change to Claude models released before Claude Fable 5." ([AWS data retention page](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html))
- **Setting the mode.** `PUT https://bedrock-mantle.{region}.api.aws/v1/data_retention` with body `{ "mode": "aws_review" }` sets it for the account (per Region). It can also be set per project, or on runtime through the control plane `PUT https://bedrock.{region}.amazonaws.com/data-retention`. The condition keys `bedrock-mantle:DataRetentionMode` and `bedrock:DataRetentionMode` let an SCP deny any mode other than `none`. The page says there is no console UI at launch. ([AWS data retention page](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html))

### 3.13 Throttling, quotas, retries and capacity (added 2026-11, deepening)

**Two endpoints, two quota pools.** The endpoints keep separate quotas "even when calling the same underlying model". You see them in Service Quotas (Amazon Bedrock). Quota increases are not automatic. ([AWS quotas page](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas.html))

**Runtime: how tokens are counted against the quota.** ([AWS token burndown page](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html))

1. Tokens per minute (TPM) and per day (TPD) count input and output tokens together.
2. At the start of a request, `Total input tokens + max_tokens` is deducted. If that exceeds a quota, the request is throttled.
3. At the end, the charge is `InputTokenCount + CacheWriteInputTokenCount + (OutputTokenCount x burndown rate)`. Unused tokens are returned. `CacheReadInputTokenCount` does not count. You are billed only for actual tokens.
4. The **burndown rate** is a multiplier on output tokens. AWS lists 15x for Claude version 4.8; 10x for Claude Opus 5.5, Sonnet 5, Opus 5, Fable 5.1 and Fable 5.2; 2.5x for Mythos 5, 5.1 and 5.2; 5x for Fable 5 and other Anthropic models 4.7 and below. It applies only to `bedrock-runtime`. The global cross-Region inference page still lists an older, shorter list; the burndown page is the newer one. Check it.

AWS worked example (5x burndown): input 3,000, cache read 4,000, cache write 1,000, output 1,000. With `max_tokens` 32,000 the initial deduction is 36,000 and the final charge is 9,000. With `max_tokens` 1,250 the initial deduction is 5,250 and the final charge is the same 9,000. The lesson: an oversized `max_tokens` lowers how many requests you can run at once, even though you are billed the same.

**Mantle: a different model.** ([AWS mantle quotas page](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html))

- Quotas are per model, per Region: "input tokens per minute" and "output tokens per minute", shared across all APIs on the endpoint. Cached reads do not count against input TPM.
- Over the input quota gives HTTP 429. If the output quota is hit mid-generation, generation stops with a finish reason.
- **`max_tokens` counts on mantle too (added 2026-12, deepening).** Admission checks "the number of input tokens in the request, plus the value of `max_tokens` (or the model-specific maximum if `max_tokens` is not set)" against the input-tokens-per-minute quota. If admitting the request would exceed that quota, it gets HTTP 429. After the response completes, the unused part of the reservation (the gap between `max_tokens` and the output actually produced) is returned. So an oversized or unset `max_tokens` can throttle you on mantle as well. The burndown multipliers above still apply only to `bedrock-runtime`. ([AWS mantle quotas page](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html))
- **Source conflict on RPM.** The AWS page says the endpoint "does not enforce requests-per-minute (RPM) quotas". The Anthropic MANTLE page says AWS enforces RPM limits and you contact AWS Support to change them. Teach both, and check Service Quotas in your own account. ([AWS mantle quotas page](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html), [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- Other internal rate limiting "is not exposed in Service Quotas", so use exponential backoff.
- **Raising mantle quotas.** The quotas are visible in Service Quotas, but increases "are not currently processed through the Service Quotas console". Open an AWS Support limit-increase case (service Amazon Bedrock). Name the endpoint, Region, model, quota name and value, with recent usage. A quota increase "doesn't grant additional account-level access to a model".
- Global cross-Region quotas are managed in Service Quotas in the source Region ("Request increase at account level"). ([AWS global cross-Region page](https://docs.aws.amazon.com/bedrock/latest/userguide/global-cross-region-inference.html))

**Which retry layer?** Retries are client-side, and there are two layers. ([boto3 retries page](https://docs.aws.amazon.com/boto3/latest/guide/retries.html), [SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

| Layer | Default | Retries | Set with |
|---|---|---|---|
| boto3 (raw AWS SDK) | `standard` mode, 3 total attempts. Modes: `legacy`, `standard`, `adaptive` (adaptive is "experimental") | Throttling error names such as `ThrottlingException`, and HTTP 500, 502, 503, 504 | `Config(retries={'mode': 'standard', 'total_max_attempts': 10})`, or `AWS_RETRY_MODE` and `AWS_MAX_ATTEMPTS` |
| Anthropic SDK | `max_retries` 2 (three attempts); default timeout 10 minutes (`APITimeoutError`) | Connection errors, timeouts, 408, 409, 429 and 5xx; follows `x-should-retry` and `retry-after` | `max_retries` on the client |

Two details. `Config(retries={'max_attempts': n})` excludes the first try, while the environment variable includes it. And the SDK page does not state the Anthropic retry rules per client class; the Bedrock clients come from the same SDK, so they are assumed to share them. Put retry ownership in one layer: a custom loop on top multiplies attempts, and every retry reserves `max_tokens` again at the start (content team's advice).

**Capacity options.** Three modes to compare.

1. **On-demand**, in-Region or on the mantle endpoint. Quota-limited per model per Region.
2. **Cross-Region inference profile** (geographic or global). More routing capacity, with its own quotas ("Cross-region model inference tokens per minute"). No extra routing cost; the price is based on the Region you call from. A geographic profile keeps processing within the geography at standard price. A global profile routes worldwide with "approximately 10% savings". Prompts and outputs may leave the source Region (stored for abuse detection in the destination Region). ([AWS cross-Region page](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html), [AWS geographic page](https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html))
3. **Provisioned Throughput.** A fixed hourly cost for Model Units (a Model Unit is the unit of purchased Provisioned Throughput), with commitment "No commitment", "1 month" or "6 months". Billing continues until you delete it. You invoke it by passing the provisioned model ARN as `modelId` to InvokeModel, InvokeModelWithResponseStream, Converse or ConverseStream on a runtime endpoint. AWS says inference profiles "currently don't support Provisioned Throughput". AWS's supported-models table lists only Claude 3 Haiku and Claude 3 Sonnet (both `ap-south-1`), so no current Claude model (4.x or 5.x) appears on it. ([AWS Provisioned Throughput pages](https://docs.aws.amazon.com/bedrock/latest/userguide/prov-throughput.html), [supported models](https://docs.aws.amazon.com/bedrock/latest/userguide/prov-thru-supported.html), [use](https://docs.aws.amazon.com/bedrock/latest/userguide/prov-thru-use.html))

AWS also names Reserved Tier "depending on what your model supports" and says to contact the account manager. The Reserved Tier page was not opened, so no price or availability is given here. ([AWS error codes page](https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html))

### 3.14 IAM policy JSON with model and inference-profile ARNs (added 2026-11, deepening)

Earlier we described the policy in words. Here are the building blocks. ([AWS IAM examples](https://docs.aws.amazon.com/bedrock/latest/userguide/security_iam_id-based-policy-examples.html), [AWS geographic page](https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html))

**ARN forms**

- Foundation model: `arn:aws:bedrock:{region}::foundation-model/{model-id}` (no account number).
- Inference profile: `arn:aws:bedrock:{region}:{account}:inference-profile/{profile-id}`.
- Provisioned model: `arn:aws:bedrock:{region}:{account}:provisioned-model/{name}`.

**Runtime action list** ([AWS inference prerequisites](https://docs.aws.amazon.com/bedrock/latest/userguide/inference-prereq.html))

- `bedrock:InvokeModel` also covers Converse. `bedrock:InvokeModelWithResponseStream` also covers ConverseStream.
- `bedrock:GetInferenceProfile` is needed to run inference with an inference profile.
- `bedrock:GetProvisionedModelThroughput`, `bedrock:ApplyGuardrail` and `bedrock:GetGuardrail` cover the other cases.
- Denying `bedrock:InvokeModel` also blocks Converse. To deny explicitly use `bedrock:InvokeModel*`.

**Geographic cross-Region inference needs three things:** the inference profile, the foundation model in the source Region, and the foundation model in every destination Region in the profile. The `bedrock:InferenceProfileArn` condition is filled in for the model checks, not for the profile check. This is why the policy in Sample 4 has two statements.

**Global cross-Region inference needs a three-part policy:** the regional profile ARN, the regional foundation model, and the region-less global model ARN `arn:aws:bedrock:::foundation-model/MODEL-NAME` with `aws:RequestedRegion` equal to `unspecified`. A Region-allowlist SCP must therefore allow `unspecified`, or add a `bedrock:InferenceProfileArn` exception. A deny with `aws:RequestedRegion` `unspecified` plus `ArnLike` on `bedrock:InferenceProfileArn` `arn:aws:bedrock:*:*:inference-profile/global.*` switches global cross-Region inference off. ([AWS global cross-Region page](https://docs.aws.amazon.com/bedrock/latest/userguide/global-cross-region-inference.html))

**Mantle.** IAM authorizes `bedrock-mantle:CreateInference`, and Anthropic says to scope it "only on the allowed model ARNs". The exact mantle model-ARN format was not found on any page opened for this lesson, so no mantle `Resource` value is shown. Find it in the AWS Service Authorization Reference before you write the policy, and verify with a denial test. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**Observed mantle ARN example, not the model format (added 2026-12, deepening).** The AWS mantle CloudTrail page shows a CreateInference event whose resource is a project, type `AWS::BedrockMantle::Project`, with ARN `arn:aws:bedrock-mantle:us-east-1:111122223333:project/proj_abc123`. Its `requestParameters` carry `callWithBearerToken` and `bearerTokenType`. This is a project ARN from a log example. It is not the model-resource format you would put in a `CreateInference` policy. The AWS Service Authorization Reference page for bedrock-mantle was tried on 2026-12-01 but returned only its title, so the `CreateInference` resource types are still not verified. ([AWS mantle CloudTrail page](https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html))

**Identity paths.** (Terms as defined in 3.4: `iam:PassRole` lets a developer hand a named role to an AWS service; federated means signing in through an outside identity provider such as SSO.) IAM assumed roles (federated, 12-hour maximum session) and the service role with `iam:PassRole`, as in section 3.4. Bedrock's own service roles (batch, customization) trust `bedrock.amazonaws.com` with `aws:SourceAccount` and `aws:SourceArn` conditions, as the logging setup above shows. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**Cross-account access.** A shared platform account calling Bedrock for several workload accounts is a common design. No Bedrock page opened for this lesson documents a cross-account recipe, so none is taught here. Read the AWS IAM cross-account role documentation and mark your result as unverified in your notes.

### 3.15 Streaming on each route (added 2026-11, deepening)

- **Mantle route:** standard SSE streaming (SSE means server-sent events, the streaming format from 2.5) with the same body as the Claude API. With the SDK use `stream=True` or `client.messages.stream(...)`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock), [SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- **Runtime route:** AWS event-stream encoding, through `InvokeModelWithResponseStream` or `ConverseStream`. IAM needs `bedrock:InvokeModelWithResponseStream`. Anthropic's runtime page names the encoding but gives no streaming code sample. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))
- **Consequences:** on runtime, a stream produces a second `AwsServiceEvent` (3.11); on mantle, a stream is one `CreateInference` data event with `stream=true`, and only if the data-event selector is on; token counts known only after the stream ends; the 350-second idle timeout on NAT and VPC endpoints (section 3.10; the documented keep-alive fix is for boto3, and no opened page gives the equivalent setting for the Anthropic SDK clients. For the mantle route, stream long requests and rely on the OS keep-alive setting. This is unverified); and the Anthropic SDK warns you to stream long requests and raises `ValueError` for non-streaming requests expected to exceed about 10 minutes. ([SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- **Not verified:** how Guardrails behave with streaming. The pages opened give no streaming behaviour. ([AWS Guardrails page](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html))

### 3.16 Bedrock Guardrails (added 2026-11, deepening)

**Guardrails** is an AWS feature that checks prompts and answers against rules you set. Anthropic's pages do not mention it; only AWS pages cover it. ([AWS Guardrails page](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html))

- **Safeguards:** content filters (categories Hate, Insults, Sexual, Violence, Misconduct, Prompt Attack; strength configurable), denied topics, word filters (case-insensitive whole word or phrase), sensitive information filters (PII block or mask, custom regex), contextual grounding checks (hallucination detection for RAG) and Automated Reasoning checks. There are Classic and Standard safeguard tiers.
- **Versions.** A guardrail has a working draft. You create a numbered version to use.
- **Two ways to use it.** Pass the guardrail ID and version on inference, or call the `ApplyGuardrail` API on its own without a model. Guardrails evaluate input prompts and completions, "excluding reasoning content blocks".
- **IAM.** `bedrock:ApplyGuardrail` and `bedrock:GetGuardrail` are required to use a guardrail during invocation. ([AWS inference prerequisites](https://docs.aws.amazon.com/bedrock/latest/userguide/inference-prereq.html))
- **Audit.** `ApplyGuardrail` is a CloudTrail data event for resource type `AWS::Bedrock::Guardrail`, including evaluations during model invocation. Fields include `guardrailIdentifier`, `guardrailVersion`, `source` and `action` `GUARDRAIL_INTERVENED`. ([AWS CloudTrail page](https://docs.aws.amazon.com/bedrock/latest/userguide/logging-using-cloudtrail.html))
- **Route support.** The AWS endpoints page lists Guardrails on `bedrock-runtime` and not on `bedrock-mantle`. On the OpenAI-style Responses API on runtime, guardrails attach through the headers `X-Amzn-Bedrock-GuardrailIdentifier` and `X-Amzn-Bedrock-GuardrailVersion`. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html), [AWS Responses API page](https://docs.aws.amazon.com/bedrock/latest/userguide/inference-responses-api.html))
- **Not verified:** the exact Converse and InvokeModel parameter names for attaching a guardrail, whether Guardrails work for the Anthropic Messages route on mantle beyond the endpoints-page row, and streaming behaviour. Read the AWS Guardrails usage pages before you rely on them.

### 3.17 Prompt caching on Bedrock (added 2026-11, deepening)

Prompt caching (2.6) means the server reuses a repeated prompt prefix. On Bedrock, Anthropic models support Explicit Prompt Caching: "Requests without cache controls aren't cached." ([AWS prompt caching page](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html))

- **Two ways.** Cache checkpoints (`cachePoint` in Converse; `cache_control` on content blocks in InvokeModel and Messages), or automatic caching (one top-level `cache_control`, which uses one of the 4 slots).
- **Source conflict on automatic caching.** The AWS page lists it as supported on Claude Haiku 4.5, Sonnet 4.6, Opus 4.7, Opus 4.8, Opus 5, Opus 5.5, Sonnet 5, Sonnet 5.5 and Haiku 5.5, and says unsupported models "return a `ValidationException` for the top-level `cache_control` field". Anthropic's runtime page says it is not supported. They disagree. Test it. ([AWS prompt caching page](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html), [RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))
- **Limits for Claude.** Up to 4 checkpoints per request. Minimum tokens per checkpoint: 512 (Sonnet 5.5, Opus 5.5, Haiku 5.5, Opus 5, Fable and Mythos 5.x), 1,024 (Sonnet 5, Sonnet 4.6, Opus 4.8), 4,096 (Opus 4.7, 4.6, 4.5, Haiku 4.5). TTL is 5 minutes or 1 hour. If a checkpoint is set before the minimum is reached, "your inference still succeeds, but your prefix isn't cached". That is a silent failure.
- **1-hour TTL.** Converse: `"cachePoint": {"type": "default", "ttl": "1h"}`. InvokeModel: `"cache_control": {"type": "ephemeral", "ttl": "1h"}`. Omit `ttl` for models that support only 5 minutes, because including it "can result in a `ValidationException`". Longer-TTL entries must come before shorter ones.
- **Order.** Processing order is `tools`, then `system`, then `messages`. Changing `tools` invalidates the `system` and `messages` caches. The minimum is cumulative across the three. The lookback is about 20 content blocks before a checkpoint.
- **Reading usage.** Converse returns `cacheReadInputTokens`, `cacheWriteInputTokens` and `cacheDetails`. `inputTokens` then excludes cached tokens, so total input is `inputTokens + cacheReadInputTokens + cacheWriteInputTokens`. CloudWatch metrics are `CacheReadInputTokenCount` and `CacheWriteInputTokenCount`.
- **Caveats.** A cache entry lives on the server that handled it. A request served elsewhere (another Region), or sent before an identical request has begun responding, writes a new entry. With cross-Region inference "at times of high demand, these optimizations may lead to increased cache writes". Caching is on-demand only, "not supported with the batch inference API". Cache reads do not count against the rate limit; cache writes do (section 3.13).
- **On mantle.** Anthropic lists prompt caching as supported and mantle quotas exclude cached reads. The request shape is the Claude API shape; the Anthropic mantle page gives no caching specifics. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

### 3.18 Error mapping and the request ID (added 2026-11, deepening)

On Bedrock the errors come from AWS, with AWS names. All texts below are from the AWS error page. ([AWS error codes page](https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html))

| HTTP | Name | Usual cause |
|---|---|---|
| 403 | `AccessDeniedException` | IAM or SCP denial, or expired temporary credentials |
| 404 | `FTUFormNotFilled` | "Model use case details have not been submitted for this account" (the Anthropic use-case form) |
| 403 | `MPAgreementBeingCreated` | "Your AWS Marketplace subscription for this model is still being processed"; retry after 15 minutes |
| 400 | `ValidationError` | Bad input |
| 404 | `ResourceNotFound` | Wrong model ID or resource |
| 429 | `ThrottlingException` | "exceeding the account quotas" |
| 503 | `ServiceUnavailable` | Capacity, "not related to your account-level quotas" |
| 529 | `overloaded_error` | Transient capacity; honour `Retry-After` if present |
| 500 | `InternalFailure` | AWS-side failure |

Other AWS pages (data retention, prompt caching) call the runtime exception `ValidationException`, while the troubleshooting page heading says `ValidationError`. Expect both spellings.

For 429 and 503, AWS advises exponential backoff with jitter, trying another Region or cross-Region inference, and, for predictable sustained load, Reserved Tier or Provisioned Throughput "depending on what your model supports".

**Reading the error in code.**

- **boto3:** every service error is a `botocore.exceptions.ClientError`. Branch on `err.response['Error']['Code']`. Log `err.response['ResponseMetadata']['RequestId']` and `['HTTPStatusCode']`. AWS says the `Message` text "is subject to change and should not be relied upon in code". ([boto3 error handling](https://docs.aws.amazon.com/boto3/latest/guide/error-handling.html))
- **Anthropic SDK:** `APIStatusError` has `status_code` and `response` (the raw response with headers). `APIConnectionError` (and `APITimeoutError`) hold `__cause__`. Response objects expose `_request_id` from the `request-id` header; raw headers come from `.with_raw_response`. ([SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- **Open question:** whether the mantle Messages route returns a `request-id` header was not shown on any page. CloudTrail's `requestID` is the AWS-side ID. For support, Anthropic says to send the AWS account ID and the `request-id` from failed responses. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- **Sizes.** Bedrock limits request payloads to 20 MB. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))

**Which exact text is still unknown.** The AWS page gives causes, not message text, for "model access not enabled" or a missing IAM action. Paste the real message into your notes in the lab.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant U as Your code (the 2.2 loop)
    participant C as AnthropicBedrockMantle client
    participant E as bedrock-mantle endpoint (in your Region)
    participant A as AWS checks (IAM permission, model access, quotas)
    participant M as Claude (AWS-managed infrastructure)
    participant L as CloudWatch and CloudTrail

    U->>C: messages.create(model, tools, messages)
    Note over C: find credentials and Region (section 3.6)
    Note over C: attach bearer token, or sign with SigV4
    C->>E: POST /anthropic/v1/messages
    E->>A: is this caller allowed to use this model?
    A-->>E: allowed
    E->>M: run inference
    M-->>E: response
    E-->>C: same Messages API shape as the direct API
    C-->>U: response with stop_reason and content blocks
    E->>L: log entries
    Note over U: the loop continues exactly as in 2.2
```

The boxes for the AWS checks are a teaching picture. The brief for this lesson does not say in what order AWS performs them internally.

### What changes and what stays the same

```text
Direct API (2.2)                         Bedrock, mantle route (15.1)
---------------------------------------  ---------------------------------------------
client  = anthropic.Anthropic()          client = AnthropicBedrockMantle(aws_region=...)
secret  = ANTHROPIC_API_KEY              AWS credentials, or AWS_BEARER_TOKEN_BEDROCK
region  = none                           required
model   = "claude-sonnet-5-5"            "anthropic.claude-sonnet-5-5" (provider prefix)
access  = an API key                     model access enabled + IAM permission
tools, messages, stop_reason handling    unchanged
```

Sources: [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock), [SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python).

### Step by step

1. **Your loop calls `client.messages.create(...)`.** The arguments are the same as in 2.2: `model`, `max_tokens`, `tools` and `messages`. The docs say the request body has the same shape as the Claude API. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
2. **The client resolves credentials.** It uses values you passed, then `AWS_BEARER_TOKEN_BEDROCK`, then the AWS credential chain. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
3. **The client resolves the Region.** It uses `aws_region`, then `AWS_REGION`, then `AWS_DEFAULT_REGION`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
4. **The client authenticates the request.** With a bearer token, the token is sent with the request. Without one, the request is signed with SigV4. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
5. **The request goes to the endpoint in your Region.** The address pattern is `https://bedrock-mantle.{region}.api.aws/anthropic/v1/messages`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
6. **AWS checks permission.** The IAM principal must be allowed `bedrock-mantle:CreateInference`. A bearer-token caller also needs `bedrock-mantle:CallWithBearerToken`. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html), [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
7. **The account must have model access** for the model you named. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
8. **AWS applies quotas.** The default on the mantle endpoint is 2 million input tokens per minute, per the Anthropic page. AWS's mantle quotas page says values vary by model, account and Region; read the applied value in Service Quotas (search "Bedrock Mantle"). ([AWS mantle quotas page](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html)) The Anthropic page says AWS also enforces a requests-per-minute limit on the Bedrock side; the AWS mantle quotas page says that endpoint does not enforce RPM quotas (section 3.13). ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
9. **The model runs** on AWS-managed infrastructure. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
10. **The response comes back in the Messages API shape.** Your loop reads `stop_reason` and the content blocks as before. The docs state that the request shape is the same. The brief did not test whether any response field differs, so check this yourself in the lab.
11. **AWS writes logs** to CloudWatch and CloudTrail. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) Refinement (added 2026-11, deepening): on mantle, CloudTrail records inference only if you added a data-event selector, and model invocation logging does not capture mantle calls at all (section 3.11).
12. **Your loop repeats** from step 1 while `stop_reason` is `"tool_use"`, as in 2.2. Every turn of the loop passes through steps 2 to 11 again.

---

## 5. Small working example

Three samples. The first proves access. The second moves your 2.2 agent. The third shows the same call with no SDK, so you can see what the client does for you.

### Setup

- Python 3.10 or later. ([SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Install: `pip install -U "anthropic[bedrock]"`. The `[bedrock]` part is an **extra**: an optional set of dependencies that the base package does not install. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- Set `AWS_REGION`. Then set either `AWS_BEARER_TOKEN_BEDROCK`, or `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and, for temporary credentials, `AWS_SESSION_TOKEN`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- Optional check that your AWS credentials work at all: `aws sts get-caller-identity`. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))
- Enable model access in the console: https://console.aws.amazon.com/bedrock/home#/modelaccess . Model availability varies by Region. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))

### Sample 1 — first request on the mantle endpoint (learning prototype)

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

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs. One change: the docs sample uses `anthropic.claude-opus-5-5`. We use `anthropic.claude-sonnet-5` because the page lists Sonnet 5 as "Open" to all Bedrock customers, while Opus 5.5 is "See Access". Source: [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)

**What each important part does**

- `from anthropic import AnthropicBedrockMantle` imports the client for the `bedrock-mantle` endpoint. It comes from the same `anthropic` package as the `Anthropic` client you used in 2.2. ([SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- `AnthropicBedrockMantle(aws_region="us-east-1")` builds the client. No key is passed. The client finds credentials in the order from section 3.6. The Region is given in code here, so it does not depend on `AWS_REGION`.
- `model="anthropic.claude-sonnet-5"` carries the `anthropic.` prefix. A direct-API ID has no prefix. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- `client.messages.create(...)` is the same method with the same arguments as in 2.1 and 2.2.
- The last line prints the first `text` block, as in 2.2.

Run this first. If it fails, the problem is access or identity, not your agent. Fix it here before you touch the loop.

### Sample 2 — your 2.2 agent on Bedrock (learning prototype)

Open your 2.2 script. Change the top of the file to this. Everything below it stays as you wrote it: the `tools` list, `run_tool`, and the whole loop.

```python
import json
from anthropic import AnthropicBedrockMantle     # was: import anthropic

# was: client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
client = AnthropicBedrockMantle(aws_region="us-east-1")

# was: MODEL = "claude-sonnet-5-5"
MODEL = "anthropic.claude-sonnet-5"

# --- nothing below this line changes ---
# tools = [...]                      (same two tool definitions)
# def run_tool(name, tool_input):    (same dispatcher)
# for _ in range(MAX_TURNS):         (same loop)
#     response = client.messages.create(
#         model=MODEL, max_tokens=1024, tools=tools, messages=messages
#     )
#     ...
```

Not run by the content team — you will run and verify it in the lab.

Based on the docs' first-request sample, applied to the 2.2 lesson script. Source: [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)

**What each important part does**

- **The import changes.** You need the Bedrock client class instead of the `anthropic` module's default client.
- **The client construction changes.** This one line swaps the Anthropic API key for AWS identity plus a Region.
- **The model ID changes.** The 2.2 script used `claude-sonnet-5-5`. The like-for-like Bedrock ID is `anthropic.claude-sonnet-5-5`, but its access is "See Access", so your account may not be able to call it. `anthropic.claude-sonnet-5` is listed as Open. Use whichever your console's Model access page shows as available, and write down which one you used. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- **Nothing else changes, according to the docs.** The request body has the same shape, and tool use is supported. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) This is a claim to test, not to trust. Whether your loop needs any other change was not tested for this lesson.

**Content team's own advice, not from the docs:**

- If your 2.2 exercise code takes the client as a parameter, for example `run_agent(task, client)`, the change is only at the line where the client is built. That is the benefit of passing the client in.
- If you changed the model as well as the route, you changed two things at once. A different answer could come from either. Note this in your list.
- Run the same task on both routes. Compare the `usage` numbers, the stop reasons and the answers. Keep the 2.2 offline check running against the new client.
- Record what actually had to change, including environment variables, installs and console steps. That record is the outcome of this topic.

### Sample 3 — the same call with cURL and SigV4 (learning prototype)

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

Not run by the content team — you will run and verify it in the lab.

Copied unchanged from the docs. Source: [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock). The model here is `anthropic.claude-opus-5-5`, which is "See Access". Swap in a model your account can call.

**What each important part does**

- The URL follows the pattern `https://bedrock-mantle.{region}.api.aws/anthropic/v1/messages`. The Region is part of the address.
- `--aws-sigv4 "aws:amz:us-east-1:bedrock-mantle"` tells cURL to sign the request with SigV4, for Region `us-east-1` and service `bedrock-mantle`.
- `-u "$AWS_ACCESS_KEY_ID:$AWS_SECRET_ACCESS_KEY"` supplies the credentials used to sign. They come from environment variables, never typed into the command.
- `x-amz-security-token` carries the session token that comes with temporary credentials.
- `anthropic-version: 2026-10-21` is the API version header, as on the direct API.
- The JSON body is an ordinary Messages API request. Only the model ID shows that this is Bedrock.
- With a bearer token instead, you drop the signing options and send the token in an `x-api-key` header or as `Authorization: Bearer <token>`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

### Deepening samples (added 2026-11, deepening)

These four samples all use the `bedrock-runtime` route, because the features they show (cross-Region inference profiles, boto3 retries, Converse caching) live there.

### Sample 4 — IAM policy for a geographic inference profile (learning prototype)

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

Not run by the content team — you will run and verify it in the lab.

Source: the AWS geographic cross-Region page ([AWS geographic page](https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html)). Changed from the original: stray whitespace after `"Version"` removed. The model is a 4.5 model because that is what the page uses.

**What each part does**

- Statement 1 allows the call on the inference profile itself. This is the ARN with an account number.
- Statement 2 allows the foundation model in the source Region (`us-east-1`) and in each destination Region (`us-east-2`, `us-west-2`). Foundation-model ARNs have no account number.
- The `Condition` ties statement 2 to this one profile. Without that, the permission would cover calls to the model directly.
- To prove it, remove one destination Region and call again. Record the real error code and text. The docs give causes but not message text.
- A `bedrock-mantle` policy looks different (action `bedrock-mantle:CreateInference`). Its model ARN format is not verified here.

### Sample 5 — boto3 client with retries and keep-alive (learning prototype)

```python
import boto3
from botocore.config import Config

config = Config(
    tcp_keepalive=True,
    retries={"mode": "standard", "total_max_attempts": 10},
)
client = boto3.client("bedrock-runtime", config=config)
```

Not run by the content team — you will run and verify it in the lab.

Sources: [AWS error codes page](https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html) (`tcp_keepalive`) and [boto3 retries page](https://docs.aws.amazon.com/boto3/latest/guide/retries.html) (`retries`). Both keys are documented there. No page shows them together; combining them is the content team's assembly.

**What each part does**

- `tcp_keepalive=True` turns on TCP keep-alive in boto3 (default False). It is half of the fix for the 350-second idle drop. The other half is an operating-system setting below 350 seconds, such as `net.ipv4.tcp_keepalive_time=45`.
- `retries={"mode": "standard", "total_max_attempts": 10}` sets the retry mode and the total attempts, first try included. The default is `standard` with 3 total attempts.
- `boto3.client("bedrock-runtime", ...)` is the raw AWS SDK client. The Anthropic Bedrock clients are a different layer with their own `max_retries` (default 2). Choose one layer to own retries.
- If you use PrivateLink without private DNS, also pass `endpoint_url` with the `vpce` URL (section 3.10).

### Sample 6 — a Converse request with automatic caching (learning prototype)

```python
response = client.converse(
    modelId="us.anthropic.claude-sonnet-5-5",
    system=[{"text": "Long, unchanging system prompt..."}],
    messages=[{"role": "user", "content": [{"text": "First question"}]}],
    additionalModelRequestFields={"cache_control": {"type": "ephemeral"}}
)
```

Not run by the content team — you will run and verify it in the lab.

Source: [AWS prompt caching page](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html), unchanged. `client` is the `boto3.client("bedrock-runtime")` from Sample 5 (the page does not show how `client` is built; the other AWS samples use that). The profile ID `us.anthropic.claude-sonnet-5-5` is copied from the AWS page. Anthropic's runtime page omits 5.x profile IDs, so it is not confirmed there. Remember the source conflict on automatic caching (section 3.17).

**What each part does**

- `modelId` is an inference profile ID (`us.` prefix), as on the runtime route.
- `system` holds the long, stable text you want cached.
- `additionalModelRequestFields={"cache_control": ...}` is the one top-level `cache_control` that turns on automatic caching. It uses one of the 4 checkpoint slots.
- The system text must reach the model's minimum token count, or the call succeeds but nothing is cached.
- Check `cacheReadInputTokens` and `cacheWriteInputTokens` in the response `usage`. Run it twice within the TTL and compare.

### Sample 7 — reading an AWS error properly (learning prototype)

```python
from botocore.exceptions import ClientError

try:
    response = client.converse(
        modelId="us.anthropic.claude-sonnet-5-5",
        messages=[{"role": "user", "content": [{"text": "Hello"}]}],
    )
except ClientError as err:
    code = err.response["Error"]["Code"]
    meta = err.response["ResponseMetadata"]
    print(code, meta["HTTPStatusCode"], meta["RequestId"])
    raise
```

Not run by the content team — you will run and verify it in the lab.

Content team's sketch, built from the documented `ClientError` fields ([boto3 error handling](https://docs.aws.amazon.com/boto3/latest/guide/error-handling.html)). It is not copied from a page. `client` is the Sample 5 client.

**What each part does**

- All boto3 service errors arrive as `ClientError`.
- You branch on `Error.Code` (for example `ThrottlingException`, `AccessDeniedException`), never on the `Message` text, which AWS says can change.
- `RequestId` is what you log and give to AWS Support with your account ID.
- `raise` keeps the error visible. In a real loop you would retry only the throttling and capacity codes (section 3.18).

---

## 6. Real-world use

A production setup keeps the same three-line code change. The work is in identity, limits and logging.

**Identity**

- Workloads use a role and temporary credentials, not a long-lived secret. This is the 13.6 practice, and it matches the order of the auth paths on the MANTLE page: service role first, assumed role second, bearer token last. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- The permissions policy is narrow. The docs describe a policy that grants `bedrock-mantle:CreateInference` only on the allowed model ARNs. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) Content team's advice: allow one model, then test that a call to a second model is refused. This is the "prove a denied call is denied" habit from earlier topics.
- Administrators can block long-term bearer tokens. They write a Deny policy on the action `bedrock-mantle:CallWithBearerToken` with a `StringEquals` condition on the key `bedrock-mantle:bearerTokenType` equal to `LONG_TERM`. It can be attached to one IAM user, or applied as an SCP on a member account. On the runtime route the action is `bedrock:CallWithBearerToken` and the key is `bedrock:bearerTokenType`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) Recall from 13.6 that an explicit deny beats any allow, and that an SCP is a guardrail that grants nothing by itself.
- Content team's advice: never put a bearer token in code or logs. Treat it exactly like the API key in topic 1.6.

**Regions and residency**

- A team with a data residency rule picks a Regional endpoint and accepts the 10 percent premium. A team without one uses Global. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- A short-term bearer token works only in the Region where it was generated, so the token's Region and the client's Region must match. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**Quotas**

- The mantle default is 2 million input tokens per minute. You can go up to 5 million input tokens per minute and 500,000 output tokens per minute without extra Anthropic approval. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) AWS's mantle quotas page says values vary by model, account and Region; read the applied value in Service Quotas (search "Bedrock Mantle"). ([AWS mantle quotas page](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html))
- Requests-per-minute limits are enforced by AWS, says the Anthropic page. To change them you contact AWS Support, not Anthropic. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) The AWS mantle quotas page says that endpoint enforces no RPM quota, only input and output tokens per minute. Check Service Quotas in your account. See section 3.13 for the full mechanics.

**Logging, audit and support**

- Calls emit logs to CloudWatch and CloudTrail. Anthropic recommends keeping activity logs on at least a 30-day rolling basis. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- Refinement (added 2026-12, deepening): on mantle, inference reaches CloudTrail only after you add a data-event selector for `AWS::BedrockMantle::Project`, and invocation logging does not capture it (section 3.11).
- For support you contact AWS Support. Include your AWS account ID and the `request-id` from the failed response. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) So a production loop should log the `request-id` of every failed call.

**Cost**

- AWS bills the calls per token. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) The Anthropic Usage and Cost endpoints are not available on Bedrock, so cost reporting comes from AWS billing tools and from the token counts you record yourself. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- A spending alert is a warning, not a cap (13.6). Your loop's turn limit from 2.2 is still the control that stops a runaway run.

**Design**

- Content team's advice: treat the feature gap as a design input. An agent that relies on web search, web fetch, the Files API or Message Batches must be redesigned for Bedrock, not just re-pointed. For example, a web search server tool would have to become a client tool that your own code runs.

**Production checklist (added 2026-11, deepening)**

Sources are the sub-sections named in brackets. Items marked "advice" are the content team's.

1. **Pick the endpoint first** (3.2, 3.11, 3.13, 3.16). Logging, CloudTrail event type, quotas, Guardrails and retention controls all differ between `bedrock-runtime` and `bedrock-mantle`. Make one call, then look for it in each log you rely on (advice).
2. **Network.** If the workload must not use the internet, create an interface endpoint per service name (3.10). Enable private DNS so no code changes. Narrow the endpoint policy; do not ship the AWS example (`Principal: "*"`, `Resource: "*"`) as it is (advice). Set keep-alive for the 350-second idle drop.
3. **Identity.** A role with a narrow policy (3.14). Block long-term bearer tokens with the Deny policy. Test by denial: call a second model and record the real error.
4. **Audit.** Add the `AWS::BedrockMantle::Project` data-event selector if you use mantle (3.11). Keep logs at least 30 days rolling. Group by `identity.arn` for cost by caller. Do not put secrets in mantle `metadata`.
5. **Data.** Encrypt the log destinations with KMS. Decide the data retention mode, and know that Fable-class models need a mode above `default` (3.12). An SCP can deny any mode other than `none`.
6. **Capacity.** Set `max_tokens` close to the real answer size, because it is reserved against the quota at request start on both endpoints: against the combined token quota on runtime, and against input TPM on mantle (3.13). Burndown multipliers apply only to runtime. Own retries in one layer. Open a support case for mantle quota increases early. Plan around the absence of Provisioned Throughput for current Claude models.
7. **Errors.** Branch on error codes, log the request ID, retry only `ThrottlingException`, `ServiceUnavailable` and `overloaded_error` (3.18).
8. **Cache.** Check cache read and write token counts, not only that the call succeeded (3.17).

---

## 7. Limits, alternatives and trade-offs

**Limits of the Bedrock route**

- **Missing features.** See the table in section 3.9. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- **Per-model access.** A model existing on Bedrock does not mean your account can call it. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- **More moving parts.** A call can now fail because of credentials, Region, model access, IAM permission or AWS quotas, as well as for the reasons you already know.
- **The ground is moving.** Two endpoints, a "legacy" URL and two vendors with different defaults. Re-read the pages before each project.

**Alternative 1: the `bedrock-runtime` route**

This is the endpoint for InvokeModel and Converse. Anthropic documents it at a URL containing "legacy", and AWS recommends it for most new applications. It uses the `InvokeModel` and `Converse` APIs and AWS's own event-stream encoding for streaming, where the mantle route uses standard SSE streaming. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy), [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) With the Anthropic SDK you use the `AnthropicBedrock` client:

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

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Copied unchanged from the docs. Source: [RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy). Read the version warning below before you run it.

What is different on this route:

- **Model IDs are inference profile IDs.** Newer models are offered through **cross-region inference** (AWS may serve the request from one of several Regions), not on-demand throughput. Passing the base model ID fails with HTTP 400: `Invocation of model ID anthropic.claude-sonnet-4-5-20250929-v1:0 with on-demand throughput isn't supported. Retry your request with the ID or ARN of an inference profile that contains this model.` The fix is the base ID with a prefix: `global.`, `us.`, `eu.`, `jp.` or `apac.`. For example `us.anthropic.claude-sonnet-4-5-20250929-v1:0`. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))
- **The IAM actions are different.** `bedrock:InvokeModel`, plus `bedrock:InvokeModelWithResponseStream` for streaming. A policy written for mantle does not cover runtime. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html))
- **One more unsupported feature, according to Anthropic.** Automatic prompt caching (the top-level `cache_control` field) is not supported. Use explicit cache breakpoints. The `ant` CLI does not support Amazon Bedrock. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy)) The AWS prompt caching page disagrees and lists automatic caching as supported on several models (section 3.17). Test it.
- **A version trap.** The latest SDK sends API version `2026-10-21` by default, including through Bedrock. Models numbered 4.6 or lower in the RUNTIME page's table do not support that version on Bedrock, and requests to them can return a 400. For those models the page says to pin an older SDK, for example `pip install -U "anthropic[bedrock]<2"`. The sample above uses a 4.6 model, so this applies to it. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy)) The `<2` pin is for 4.6-or-lower models on runtime only. Whether the `<2` versions still ship `AnthropicBedrockMantle` was not checked. Keep the pinned install in a separate virtual environment from your mantle work (content team's advice).
- **Region is mandatory at construction.** `AnthropicBedrock` raises `ValueError` when no AWS Region can be resolved. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))
- **Raw AWS SDK use looks different again.** With Boto3 instead of the Anthropic SDK, the request body carries `"anthropic_version": "bedrock-2023-05-31"` and the model goes in `modelId`, not in the body. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))

**Choosing between the two endpoints**

| You need | Endpoint | Source |
|---|---|---|
| The Messages API with the smallest change from your 2.2 code | `bedrock-mantle` | [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock) |
| Guardrails, intelligent prompt routing, InvokeModel or Converse | `bedrock-runtime` | [AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html) |
| Projects, Workspaces or async inference | `bedrock-mantle` | [AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html) |
| To follow AWS's stated recommendation for most new applications | `bedrock-runtime` | [AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html) |

Price is not a reason to pick one. AWS says per-token pricing is identical. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html))

**Two places where the sources do not line up.** Do not resolve these from memory. Check the pages.

- The AWS page lists server-side tools as something `bedrock-mantle` alone offers. The Anthropic MANTLE page lists server-side tools (code execution, web search, web fetch, advisor) as not supported for Claude in Amazon Bedrock. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html), [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) The AWS page covers all models on Bedrock, not only Claude, which may explain it. The brief does not confirm that.
- The AWS page lists cross-region inference profiles as a `bedrock-runtime` feature that mantle lacks. The Anthropic MANTLE page says to use an inference profile to route across a geography. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html), [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**Alternative 2: the plain `Anthropic` client pointed at Bedrock**

You can keep the first-party `Anthropic` client. Set `base_url` to `https://bedrock-mantle.{region}.api.aws/anthropic` and pass a bearer token as `api_key`. This supports bearer-token authentication only. SigV4 needs `AnthropicBedrockMantle`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) The trade-off: the smallest code change, but it ties you to the least preferred auth path.

**More endpoint detail (added 2026-11, deepening).** AWS's Responses API page says "Use `bedrock-runtime` for new applications. Use `bedrock-mantle` only when a model or capability that you require isn't available on `bedrock-runtime`". That sentence is written in the context of the OpenAI-style Responses API, and it sits beside AWS's general recommendation. ([AWS Responses API page](https://docs.aws.amazon.com/bedrock/latest/userguide/inference-responses-api.html)) Anthropic's runtime page says Claude Fable 5.2 and Mythos 5.2 are served only on `bedrock-runtime` (inference profiles `global` and `us`), and its mantle page says they are "not available" there. Other 5.x models are reachable through InvokeModel on runtime too. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy)) The runtime inference profile IDs for the 5.x models are not confirmed in the sources.

**Capacity alternatives (added 2026-11, deepening).** If you hit throttling: on-demand with backoff; a cross-Region inference profile (more routing capacity, but data may leave the source Region); or Provisioned Throughput (fixed hourly cost, but no current Claude model appears on AWS's supported table, and inference profiles do not support it). See section 3.13.

**Guardrails and the mantle route (added 2026-11, deepening).** If you need Bedrock Guardrails, the AWS endpoints page lists them on `bedrock-runtime` only. That is a reason to use runtime even though mantle has the smaller code change from 2.2. Costs of runtime: a different client class, inference profile IDs, a different IAM action, and (per Anthropic) older SDK pins for 4.6-or-lower models.

**Limits of logging (added 2026-11, deepening).** Invocation logging does not capture mantle. Mantle CloudTrail inference events are off by default and cost extra. Invocation logs contain full prompts, so they raise your own data-protection duty. Retention is yours to set; AWS gives no fixed number.

**Alternative 3: stay on the direct API.** You keep every feature in the "not supported" table, and the Admin, Models and Usage endpoints. You give up AWS identity, AWS billing and AWS logging for the model call. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**Alternative 4: Google Cloud Vertex AI.** Topic 15.2 covers it.

**A decision rule (content team's advice, not from the docs)**

- Use the direct API for speed of setup and the newest features.
- Use Bedrock when identity, billing, network or data residency must stay inside AWS.

**When not to use Bedrock**

- Your agent depends on a feature in the "not supported" table and you cannot redesign around it. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- Your account cannot get access to the model you need. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))
- You have no requirement that ties you to AWS. Then Bedrock adds an account, IAM setup, a Region choice and a second vendor's limits for no gain. (Content team's judgement.)

---

## 8. Common mistakes

The exact error text for most of the first 13 mistakes was **not verified** for this lesson. When you hit one in the lab, paste the real message into your notes. The message in mistake 6 is quoted from the docs, and mistakes 14 to 20 (added 2026-11, deepening) give error names and texts from the AWS error page.

**1. Model access not enabled**

- *How to spot it:* credentials are valid (`aws sts get-caller-identity` works) but the first request is refused.
- *How to fix it:* open Bedrock > Model access in the console and check the model you named. Access criteria are set per model. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**2. Using a direct-API model ID on Bedrock**

- *How to spot it:* the `MODEL` string has no `anthropic.` prefix, for example `claude-sonnet-5-5`.
- *How to fix it:* use the provider-prefixed ID, for example `anthropic.claude-sonnet-5-5`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**3. Setting `ANTHROPIC_API_KEY` and expecting it to work**

- *How to spot it:* the key is set, the Bedrock client still fails to authenticate.
- *How to fix it:* the Bedrock clients do not use `ANTHROPIC_API_KEY`. Supply AWS credentials or `AWS_BEARER_TOKEN_BEDROCK`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**4. A leftover bearer token overrides your role**

- *How to spot it:* you set up a role with narrow permissions, but calls behave as if another identity is making them. Or calls fail although the role is correct. `AWS_BEARER_TOKEN_BEDROCK` is still set in the shell.
- *How to fix it:* unset the variable. The bearer token takes priority over the AWS credential chain. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**5. No Region, or the wrong one**

- *How to spot it:* on the runtime client, a `ValueError` at construction when no Region can be resolved. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy)) On either route, a model that works in one Region is refused in another, or a short-term token stops working when you change Region.
- *How to fix it:* pass `aws_region` or set `AWS_REGION`. Check the model is available in that Region. A short-term bearer token only works in the Region where it was generated. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock), [RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))

**6. Base model ID on the runtime route**

- *How to spot it:* HTTP 400 with `Invocation of model ID ... with on-demand throughput isn't supported. Retry your request with the ID or ARN of an inference profile that contains this model.`
- *How to fix it:* use the inference profile ID: the base ID with `global.`, `us.`, `eu.`, `jp.` or `apac.` in front. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))

**7. Expired short-term token**

- *How to spot it:* the agent worked this morning and fails this afternoon with no code change.
- *How to fix it:* generate a new token. Short-term tokens last up to 12 hours. An assumed-role session also has a 12-hour maximum. Better, move to a role so the SDK handles temporary credentials. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**8. Missing IAM permission, or the permission for the other endpoint**

- *How to spot it:* authentication succeeds but the call is denied. The policy allows `bedrock:InvokeModel` while the code calls mantle, or the other way round.
- *How to fix it:* mantle needs `bedrock-mantle:CreateInference`. Runtime needs `bedrock:InvokeModel`, plus `bedrock:InvokeModelWithResponseStream` for streaming. Bearer-token callers also need the matching `CallWithBearerToken` action. ([AWS endpoints page](https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html), [MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**9. Mixing the two clients**

- *How to spot it:* `AnthropicBedrock` used with a mantle-style ID, or `AnthropicBedrockMantle` used with an inference profile ID from the runtime docs.
- *How to fix it:* `AnthropicBedrockMantle` goes with `bedrock-mantle`. `AnthropicBedrock` goes with `InvokeModel` on `bedrock-runtime`. Pick one route and take the client, model ID format and IAM action from the same page. ([SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**10. A 400 on an older model with the latest SDK (runtime route)**

- *How to spot it:* a model numbered 4.6 or lower returns a 400 on the runtime route, with a current `anthropic` package installed.
- *How to fix it:* the page says to pin an older SDK for those models, for example `pip install -U "anthropic[bedrock]<2"`. Or use a newer model. ([RUNTIME page](https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy))

**11. Re-pointing an agent that uses an unsupported feature**

- *How to spot it:* the agent uses web search, web fetch, code execution, the Files API, Message Batches, the MCP connector or the `fallbacks` parameter. It worked on the direct API and fails on Bedrock.
- *How to fix it:* check the agent against the "not supported" table before you migrate. Redesign that part, for example as a client tool your code runs, or as a client-side fallback. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**12. Asking the wrong vendor for help or limits**

- *How to spot it:* you look for a rate-limit increase or a usage report in the Anthropic console for calls that went through Bedrock.
- *How to fix it:* quotas, billing and support are AWS's. Contact AWS Support with your account ID and the `request-id`. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock))

**13. A bearer token in code, in a commit or in a log**

- *How to spot it:* a token string appears in a source file, in shell history shared with others, or in log output.
- *How to fix it:* load it from the environment as in topic 1.6, and prefer a role. Ask your administrator about the Deny policy on `LONG_TERM` tokens. ([MANTLE page](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)) (Keeping tokens out of code and logs is the content team's advice.)

**14. Turning on invocation logging and calling mantle (added 2026-11, deepening)**

- *How to spot it:* logging is enabled, the agent works, and the log destination is empty. No error appears.
- *How to fix it:* invocation logging covers only `bedrock-runtime`. For mantle, add a CloudTrail data-event selector with `resources.type` `AWS::BedrockMantle::Project`, and filter on `eventSource` `bedrock-mantle.amazonaws.com`. ([AWS invocation logging page](https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html), [AWS mantle CloudTrail page](https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html))

**15. Calls hang or reset after an idle period behind a VPC endpoint or NAT (added 2026-11, deepening)**

- *How to spot it:* connection resets, or the first call after idle takes 70+ seconds.
- *How to fix it:* both `Config(tcp_keepalive=True)` in boto3 and an OS keep-alive below 350 seconds (for example `net.ipv4.tcp_keepalive_time=45`). One setting alone is not the documented fix. The boto3 setting does not apply to the `AnthropicBedrockMantle` client. No opened page gives the equivalent for the Anthropic SDK; for the mantle route, stream long requests and rely on the OS keep-alive setting (unverified). ([AWS error codes page](https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html))

**16. An oversized or unset `max_tokens` throttles you (added 2026-11, deepening; widened 2026-12)**

- *How to spot it:* `ThrottlingException` (429) at low real usage, while actual output is small. On mantle, a plain HTTP 429 for the same reason.
- *How to fix it:* on runtime, `Total input tokens + max_tokens` is deducted at request start. Set `max_tokens` near the real answer size. Remember output tokens are multiplied by the burndown rate. ([AWS token burndown page](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html)) On mantle, input tokens plus `max_tokens` (or the model maximum if unset) are checked against input TPM, and the unused part is returned afterwards. No burndown multiplier applies there. ([AWS mantle quotas page](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html))

**17. Stacked retries (added 2026-11, deepening)**

- *How to spot it:* far more requests in the logs than your code made, and quota pressure after the first throttle.
- *How to fix it:* the Anthropic SDK retries 2 times and boto3 up to 3 total attempts. Pick one layer, and do not add a hand-written loop on top. ([SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [boto3 retries page](https://docs.aws.amazon.com/boto3/latest/guide/retries.html))

**18. A cross-Region profile policy with only the profile ARN (added 2026-11, deepening)**

- *How to spot it:* `AccessDeniedException` (403) although the policy allows the inference profile.
- *How to fix it:* also allow the foundation model in the source Region and every destination Region. For global profiles, add the region-less model ARN with `aws:RequestedRegion` `unspecified`. Check that a Region-allowlist SCP does not block `unspecified`. ([AWS geographic page](https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html), [AWS global page](https://docs.aws.amazon.com/bedrock/latest/userguide/global-cross-region-inference.html)) The exact error text is not given in the docs; paste what you see.

**19. Cache checkpoint below the minimum, or `ttl` on a model that does not support it (added 2026-11, deepening)**

- *How to spot it:* below the minimum, the call succeeds and `cacheReadInputTokens` stays 0. With `ttl` on a 5-minute-only model, you get `ValidationException`.
- *How to fix it:* meet the model's minimum (512, 1,024 or 4,096 tokens), and omit `ttl` where only 5 minutes is supported. ([AWS prompt caching page](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html))

**20. Branching on error message text (added 2026-11, deepening)**

- *How to spot it:* `if "throttl" in str(err)` or similar.
- *How to fix it:* branch on `err.response['Error']['Code']`. AWS says message text can change. Log `RequestId`. ([boto3 error handling](https://docs.aws.amazon.com/boto3/latest/guide/error-handling.html))

**Also seen on the error page (added 2026-11, deepening).** `FTUFormNotFilled` (404): "Model use case details have not been submitted for this account". `MPAgreementBeingCreated` (403): the Marketplace subscription is still processing; retry after 15 minutes. These explain "valid credentials but still refused" cases that mistake 1 does not cover. ([AWS error codes page](https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your 2.2 agent works on the direct API. List everything that must change, in code and outside code, to run it on the `bedrock-mantle` endpoint. Then say what does not change, and why the docs say it does not.
2. A colleague has valid AWS credentials and still cannot call Claude on Bedrock. Name the two separate gates a call must pass, and say how you would check each one. Then explain what happens when both `AWS_BEARER_TOKEN_BEDROCK` and role credentials are present.
3. Bedrock has two endpoints. Name them, give the SDK client, the model ID format and the IAM action for each, and say which you would choose for a new agent and why. Then name three direct-API features that do not exist on Bedrock and what you would do about one of them.

Added 2026-11, deepening:

4. An auditor asks for proof of every prompt your agent sent through Bedrock last month. Explain the difference between model invocation logging and CloudTrail, which of them covers `bedrock-runtime` and `bedrock-mantle`, what is on by default, and what each does and does not contain.
5. Your agent is throttled on the runtime route although real output is small. Explain how `max_tokens` and the burndown rate enter the quota calculation, which retry layers exist and who should own retries, and what you would check on mantle instead.
6. Your company says traffic must not touch the internet and must stay in the EU. Name the AWS pieces you would use (interface endpoints per service name, private DNS, endpoint policy, Regional endpoint or geographic profile) and what each one does and does not guarantee. Say what the sources do not cover (for example cross-account access, the mantle model-ARN format).

---

## 10. Sources

All taken from this topic's `resources.md`.

- Claude in Amazon Bedrock (bedrock-mantle), "MANTLE page" — https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
- Claude on Amazon Bedrock (bedrock-runtime), "RUNTIME page" — https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
- Inference endpoints supported by Amazon Bedrock, "AWS endpoints page" — https://docs.aws.amazon.com/bedrock/latest/userguide/endpoints.html
- Python SDK, "SDK page" — https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Bedrock model access console (a task, not reading; needs an AWS login; not opened by the brief) — https://console.aws.amazon.com/bedrock/home#/modelaccess

Added 2026-11, deepening (AWS pages opened on 2026-11-27 through a processed fetch, per resources.md):

- Model invocation logging — https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html
- CloudTrail for Bedrock — https://docs.aws.amazon.com/bedrock/latest/userguide/logging-using-cloudtrail.html
- CloudTrail for bedrock-mantle — https://docs.aws.amazon.com/bedrock/latest/userguide/logging-cloudtrail-mantle.html
- Troubleshooting API error codes — https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html
- Quotas — https://docs.aws.amazon.com/bedrock/latest/userguide/quotas.html
- Token burndown — https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html
- Mantle quotas — https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html
- Cross-Region inference — https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html
- Geographic cross-Region inference — https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html
- Global cross-Region inference — https://docs.aws.amazon.com/bedrock/latest/userguide/global-cross-region-inference.html
- Interface VPC endpoints — https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html
- Data encryption — https://docs.aws.amazon.com/bedrock/latest/userguide/data-encryption.html
- Data protection — https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html
- Data retention — https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
- IAM policy examples — https://docs.aws.amazon.com/bedrock/latest/userguide/security_iam_id-based-policy-examples.html
- Inference prerequisites — https://docs.aws.amazon.com/bedrock/latest/userguide/inference-prereq.html
- Responses API — https://docs.aws.amazon.com/bedrock/latest/userguide/inference-responses-api.html
- Guardrails — https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html
- Prompt caching — https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html
- Provisioned Throughput — https://docs.aws.amazon.com/bedrock/latest/userguide/prov-throughput.html , https://docs.aws.amazon.com/bedrock/latest/userguide/prov-thru-supported.html , https://docs.aws.amazon.com/bedrock/latest/userguide/prov-thru-use.html
- boto3 retries — https://docs.aws.amazon.com/boto3/latest/guide/retries.html
- boto3 error handling — https://docs.aws.amazon.com/boto3/latest/guide/error-handling.html

The brief notes that pages were read through a tool that returns a processed version of each page.

**Not verified in the brief — check in the lab before relying on it**

- None of the code samples was run.
- The per-token price of any model on Bedrock. The AWS pricing page (https://aws.amazon.com/bedrock/pricing/) was not opened.
- Whether `anthropic.claude-sonnet-5-5` can be called from a new account. The page says "See Access".
- The exact error text for model access not enabled, wrong Region, expired token, or missing IAM permission.
- Whether your 2.2 loop needs any change beyond the client and the model ID, for example a difference in response fields.
- A complete IAM policy document for the mantle route, including the model ARN format. Section 3.14 now gives runtime and cross-Region policy JSON, but the mantle `Resource` format was not found on any opened page.
- How SigV4 computes its signature (the hashing steps), and what each of the three auth paths looks like step by step in the console. Scope, headers and error names are in section 3.5.1.
- Cross-account Bedrock access (role in another account, trust policy). No opened page documents it.
- Guardrails request parameter names for Converse and InvokeModel, Guardrails behaviour with streaming, and whether Guardrails work on the mantle Messages route.
- Reserved Tier (page not opened), the CloudWatch Logs encryption page, AWS pricing pages.
- Exact error message text for "model access not enabled" or a missing IAM action.
- Whether the mantle Messages route returns a `request-id` header.
- Whether automatic prompt caching works on Bedrock: the AWS and Anthropic pages disagree (section 3.17). Likewise RPM on mantle (section 3.13).
- No code in the deepening samples (4 to 7) was run.
- The inference profile IDs for the 5.x models on the runtime route.
- Whether the API-version warning for models 4.6 or lower also applies on the mantle route (for example to `anthropic.claude-haiku-4-5`). The brief records it for the runtime route only.
- The AWS "API keys" page and the Bedrock Messages API page were not opened. ("Data protection" was opened in the deepening pass; see section 3.12.)
- The `anthropic` package version (2.14.0, Python 3.10 or later, with a `bedrock` extra) came from a summary of https://pypi.org/project/anthropic/.
