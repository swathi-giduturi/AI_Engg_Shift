# 15.1 Interview questions — Claude on Amazon Bedrock

Five questions an interviewer may ask for an agent engineering role. They map to JD line P5 (experience with Claude via Amazon Bedrock or Google Cloud Vertex AI). This topic covers the Bedrock half.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Where you can, use your own lab: "when I moved my agent I had to change ..." is stronger than a general statement. Use your `what-changed.md`.

---

## Question 1 — You have a working agent on the Claude API. What did you have to change to run it on Bedrock?

**A strong answer contains**

- Code: a different client class (`AnthropicBedrockMantle`), a Region, and a model ID with the `anthropic.` prefix.
- Environment: the `anthropic[bedrock]` install; AWS credentials or a Bedrock bearer token, not `ANTHROPIC_API_KEY`.
- Console and IAM: model access enabled for the model, and an identity allowed `bedrock-mantle:CreateInference`.
- What stayed the same: tools, `tool_use` and `tool_result` handling, the loop and stop reasons, because the request shape is the same. And how you checked that, for example the same task on both routes, or an offline fake client.
- A feature check: your agent used client tools only, so the feature gap did not hit it.
- A real error you met in the lab, with what it looked like.

**A common weak answer**

"Just change the client and it works." This hides the model access gate, the IAM permission and the Region, and shows no one has done it. It also says nothing about what to test.

---

## Question 2 — Explain how a call to Claude on Bedrock is authenticated and authorised.

**A strong answer contains**

- Authentication is proving who is calling. Three paths in the docs' order: a Bedrock service role (recommended), an assumed IAM role with temporary credentials (12-hour maximum session), and a bearer token (least preferred).
- Without a bearer token, requests are signed with SigV4. The SDK does it for you.
- Authorisation is separate: the identity needs the IAM action (`bedrock-mantle:CreateInference`), and the account needs model access for that model. Authentication alone grants nothing.
- Credential lookup order: values passed in code, then `AWS_BEARER_TOKEN_BEDROCK`, then the AWS credential chain. A leftover token beats a role.
- Least privilege: allow one model, then test that a second one is refused. Explicit deny beats allow, and a Deny on `LONG_TERM` bearer tokens can block long-lived tokens.
- Never a token in code or logs.

**A common weak answer**

"You use an AWS key instead of the Anthropic key." This ignores roles and temporary credentials, the second gate (permission and model access), and the bearer-token trap.

---

## Question 3 — Name the two Bedrock endpoints and tell me which you would pick for a new agent.

**A strong answer contains**

- `bedrock-mantle` (`bedrock-mantle.{region}.api.aws`): Responses, Chat Completions and Messages APIs; client `AnthropicBedrockMantle`; action `bedrock-mantle:CreateInference`.
- `bedrock-runtime` (`bedrock-runtime.{region}.amazonaws.com`): InvokeModel, Converse and the others; client `AnthropicBedrock`; action `bedrock:InvokeModel`; inference profile model IDs (`us.`, `eu.`, `global.` and so on).
- Price is the same on both, so choose by APIs and capabilities: Guardrails and intelligent prompt routing on runtime; the Messages API with the smallest change from direct-API code on mantle.
- The vendors disagree on the default: AWS recommends runtime for most new applications, Anthropic's "Claude in Amazon Bedrock" page describes mantle. A strong candidate says which they picked and why, and that the docs are changing and need a re-check.
- A policy for one endpoint does not cover the other, and the clients are not interchangeable.

**A common weak answer**

"They're the same thing." Or picking one by saying it is cheaper. Both miss that the IDs, IAM actions and clients differ and that price is identical.

---

## Question 4 — Your agent works on the direct API but fails on Bedrock. Walk me through how you debug it.

**A strong answer contains**

- Separate the layers before touching agent code. Run one plain request first (identity, access, Region, model ID).
- Check in order: credentials valid (`aws sts get-caller-identity`); Region set and the model available there; model access enabled in the console; the IAM action allowed for that endpoint; the model ID format for that endpoint; a stray `AWS_BEARER_TOKEN_BEDROCK` overriding a role; an expired short-term token.
- Check the agent for features Bedrock does not support (web search, web fetch, Files API, Message Batches, MCP connector, `fallbacks`).
- Record the exact error text and the `request-id` of a failed call. Support is AWS Support, with the account ID and request ID.
- Run the loop against a fake client to show the loop is not the cause.
- Do not change two things at once (the route and the model).

**A common weak answer**

"I'd check the logs and try a different model." No order, no idea of the gates, and it ignores the feature gap. It also changes the model, which hides the cause.

---

## Question 5 — When would you not use Bedrock for an agent?

**A strong answer contains**

- It depends on the requirement. Use Bedrock when identity, billing, network or data residency must stay inside AWS, or when the company already runs on AWS and wants AWS logging (CloudWatch and CloudTrail) and AWS support.
- Do not use it when the agent depends on a feature in the unsupported list and you cannot redesign around it.
- Do not use it when the account cannot get access to the model you need.
- Do not use it with no requirement that ties you to AWS: it adds an account, IAM setup, a Region choice and a second vendor's quotas for no gain (the content team's judgement, so say it as your own).
- Costs and operations: AWS bills per token and sets quotas (mantle default is 2 million input tokens per minute; on requests per minute the sources conflict: Anthropic's page says AWS enforces RPM, the AWS mantle quotas page says mantle enforces no RPM quota and throttles only on input and output tokens per minute, so check Service Quotas). Anthropic's Usage and Cost and Admin endpoints are not available.
- Residency costs more: the Regional endpoint type is 10 percent above Global.
- A maturity note: the details change, so re-check the pages before you commit.

**A common weak answer**

"Bedrock is always better because it is enterprise-grade", or "never, the direct API is simpler." Both are slogans with no requirement behind them, and neither names a trade-off.

---

## Senior-level questions (added 2026-11, deepening)

The next four are the kind asked for senior or lead roles. Answer them from your lab notes, including the "Unverified" list. Saying what you could not verify is part of a strong answer.

---

## Question 6 — An auditor asks for proof of every prompt your agent sent through Bedrock last month. What can you show?

**A strong answer contains**

- Two different systems. Model invocation logging records full request and response bodies plus metadata, and it is "disabled by default". It writes to CloudWatch Logs and/or S3 in the same account and Region. CloudTrail records who called what, when and from where, but not prompt text.
- The coverage trap: invocation logging works only for `bedrock-runtime`. Calls through `bedrock-mantle` are not captured. On mantle, CloudTrail inference events are data events, off by default and billed extra, enabled with a selector on `AWS::BedrockMantle::Project`, and the `eventSource` is `bedrock-mantle.amazonaws.com`. So for mantle there may be no prompt text anywhere unless the application logs it.
- Content team's reasoning (no page in resources.md states this): the logging page describes logs only from the time a configuration exists, so if logging was off last month there is probably nothing to show. The honest answer to the auditor depends on what was on.
- Details of a good setup: group cost by `identity.arn`; count invocations only where `eventType` is `AwsApiCall`; keep logs at least 30 days rolling (Anthropic's advice); the retention period is yours to set, because AWS gives no fixed number for invocation logs.
- The logs hold full prompts, so they are sensitive data: encrypt the destination (S3 SSE-KMS with a key policy for `bedrock.amazonaws.com`), restrict readers, and set retention to match policy. Never put secrets in mantle `metadata`, which is logged verbatim.

**A common weak answer**

"It's all in CloudWatch and CloudTrail." This repeats the headline and misses that the two systems hold different things, that mantle is not covered by invocation logging, and that logging is off by default.

---

## Question 7 — Your Bedrock agent is throttled although real usage is low. How do you diagnose it and plan capacity?

**A strong answer contains**

- First, which endpoint. They have separate quota pools, even for the same model.
- On `bedrock-runtime`: tokens per minute count input and output together. At the start of a request, input plus cache write plus `max_tokens` is deducted (the AWS worked example shows cache reads left out), and the final charge uses a burndown multiplier on output tokens (for example 5x or 10x, per model, from the AWS page). An oversized `max_tokens` reserves quota you never use. The fix is to set `max_tokens` near the real answer size. Cache reads do not count; cache writes do.
- On `bedrock-mantle`: per-model, per-Region input and output tokens per minute. Over input gives 429. Mantle also reserves at admission: input tokens plus `max_tokens` (or the model maximum if `max_tokens` is unset) are checked against input TPM, a request that would exceed the quota gets 429, and the unused part is returned after the response (AWS quotas-mantle page). So an oversized `max_tokens` matters on mantle too; the burndown multiplier is runtime only. The sources disagree on requests per minute (Anthropic says AWS enforces it; the AWS mantle quotas page says mantle enforces no RPM quota), so check Service Quotas in the account. Increases go through an AWS Support case, not the Service Quotas console, naming endpoint, Region, model, quota name and value, with recent usage.
- Retries: two layers exist (boto3 standard mode with 3 total attempts; the Anthropic SDK with `max_retries` 2). Choose one owner. Stacked layers multiply requests, and each runtime retry reserves `max_tokens` again. Use exponential backoff with jitter, and only for `ThrottlingException`, `ServiceUnavailable` and `overloaded_error`.
- Capacity options: on-demand; a cross-Region inference profile (more routing capacity, with its own quotas, but data may leave the source Region); Provisioned Throughput (a fixed hourly cost, but AWS's supported-models table lists no current Claude model, and inference profiles do not support it). Reserved Tier is named by AWS, but its page was not read for this lesson, so say you would ask the account team.
- Says what they would measure: throttle counts by caller, `max_tokens` against real output, retry multiplication.

**A common weak answer**

"Ask for a quota increase." That skips the diagnosis (`max_tokens` reservation, stacked retries, the endpoint) and misses that increases work differently on the two endpoints.

---

## Question 8 — Design a locked-down Bedrock deployment: no internet path, EU data residency, least privilege. What do you build, and what does it not guarantee?

**A strong answer contains**

- Network: an interface VPC endpoint (PrivateLink) per service name. The two Claude routes need two endpoints, `bedrock-runtime` and `bedrock-mantle`. Enable private DNS so the normal names resolve through the endpoint with no code change; otherwise pass the `vpce` endpoint URL. Narrow the endpoint policy: the default allows full access and AWS's examples use `"Principal": "*"`, `"Resource": "*"`. Set keep-alive for the 350-second idle drop.
- Residency: the Regional endpoint type keeps requests in one Region (10 percent more than Global), or a geographic inference profile keeps processing inside a geography at standard price. A global profile does not satisfy a residency rule. Prompts and outputs can leave the source Region with cross-Region profiles.
- Identity: a role with temporary credentials, a policy scoped to the allowed models (for runtime: profile ARN plus the foundation-model ARN in the source and every destination Region), a Deny on long-term bearer tokens, and a test that a second model is refused. Remember that a Region-allowlist SCP must allow `unspecified` for global profiles.
- Data and audit: decide the data retention mode and know that Fable-class models need a mode above `default`; an SCP can deny any mode other than `none`. Encrypt log destinations with KMS. Enable the right logs for the endpoint.
- What it does not guarantee, and what the sources do not cover: PrivateLink is documented only on the AWS page; the mantle model-ARN format and a cross-account recipe were not found, so they are marked unverified and tested rather than assumed; Anthropic's page says Anthropic has no access to the inference infrastructure, and AWS says model providers have no access to the deployment accounts, which is a statement about access, not a certification.

**A common weak answer**

"Put it in a VPC and turn on encryption." This does not say which endpoints, ignores that the default endpoint policy is wide open, confuses Global with Regional, and claims guarantees the docs do not give.

---

## Question 9 — The AWS docs and Anthropic's docs disagree in places, and some facts are not written down anywhere you can find. How do you handle that in a design review?

**A strong answer contains**

- Name real examples from the lesson: AWS recommends `bedrock-runtime` for new applications while Anthropic's page describes mantle; requests-per-minute on mantle (Anthropic says enforced, AWS says not); automatic prompt caching (AWS lists it as supported on several models, Anthropic's runtime page says not supported); whether server-side tools exist on mantle (the AWS endpoints page and Anthropic's page differ, perhaps because AWS covers all models).
- Open facts: the mantle `Resource` ARN format, the cross-account recipe, Guardrails parameters and streaming behaviour, whether mantle returns a `request-id` header, 5.x inference profile IDs on runtime.
- Method: do not pick a side silently. Write both claims with their sources and dates. Design so the answer is cheap to change (the client class and the model-ID format sit in one place). Run a small test in the real account and record the real result, for example a denial test for IAM, a two-call test for caching, a look at Service Quotas for RPM.
- Treat the Bedrock details as moving: models, access, Regions and feature gaps change, so schedule a re-check.
- Keep claims proportionate: say what is documented, what you tested, and what you are assuming.

**A common weak answer**

"I'd just trust the AWS docs" or "I'd trust the vendor's docs for their own model." Both pick a source without a test and hide the uncertainty from the people who sign off on the design.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own lab.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
