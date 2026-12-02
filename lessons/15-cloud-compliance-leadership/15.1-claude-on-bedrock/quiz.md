# 15.1 Quiz — Claude on Amazon Bedrock

Ten questions, easy to hard, then six harder ones added 2026-11 (deepening). Answer in writing before you look at the answers at the end. The lesson's facts can change, so where a question depends on a table, the answer says which page to check.

---

**1.** Which environment variable does the Bedrock client NOT use: `AWS_REGION`, `AWS_BEARER_TOKEN_BEDROCK`, `ANTHROPIC_API_KEY` or `AWS_SECRET_ACCESS_KEY`?

**2.** Your 2.2 agent used the model ID `claude-sonnet-5-5` on the direct API. What is the ID format on the `bedrock-mantle` endpoint?

**3.** Which Python client class goes with `bedrock-mantle`, and which goes with `bedrock-runtime`?

**4.** True or false: if `aws sts get-caller-identity` works, your first Claude call on Bedrock will work. Explain in one or two sentences.

**5.** Name the IAM action that a plain call needs on each endpoint (`bedrock-mantle` and `bedrock-runtime`). Which extra action does a bearer-token caller need on mantle?

**6.** You moved your 2.2 agent to Bedrock. Which parts of the code stay the same, and what does the lesson say is the reason? Name one thing you should still test yourself.

**7.** A teammate has a role with narrow, correct permissions, but their calls fail as if they were a different identity. `AWS_BEARER_TOKEN_BEDROCK` is set in their shell. What is going on, and what is the fix?

**8.** Name four direct-API features that are not supported on Bedrock (mantle). For one that a server tool provided, say how you would handle it in an agent.

**9.** Your company must keep data in one Region. Which endpoint type do you choose, and what does it cost compared with the other? What does a short-term bearer token have to match in this case?

**10.** AWS and Anthropic's docs point to different default endpoints for a new application. State each vendor's position, give two reasons you might still choose `bedrock-mantle` for a Messages API agent, and give one reason you might choose `bedrock-runtime`. Then name the decision rule between Bedrock and the direct API.

---

### Questions 11 to 16 (added 2026-11, deepening)

Harder questions on logging, quotas, networking, IAM, caching and errors. They match lesson sections 3.10 to 3.18.

**11.** On `bedrock-runtime` with a 5x burndown, a request has 3,000 input tokens, 1,000 cache write tokens, 4,000 cache read tokens, 1,000 output tokens and `max_tokens` 32,000. What is deducted at the start and what is the final charge? What changes if `max_tokens` is 1,250, and what does it tell you about setting `max_tokens`?

**12.** You turn on model invocation logging, run your agent through `AnthropicBedrockMantle` for a day, and the log destination is empty. No error was shown. Why? Name the control you need instead, and the resource type and event source to look for.

**13.** An agent runs inside a VPC behind a NAT Gateway. The first request after a quiet period takes over 70 seconds, or the connection resets. What is the cause, and which two settings together are the documented fix?

**14.** A role is allowed `bedrock:InvokeModel` on the ARN of a US geographic inference profile, and nothing else. Calls through that profile get `AccessDeniedException` (403). What is missing? Which ARN form has no account number?

**15.** Which three error names does the lesson say are worth retrying, and what do you branch on in boto3? Give two reasons a text match such as `"throttl" in str(err)` is wrong.

**16.** You set a cache checkpoint on a long system prompt. The call succeeds but `cacheReadInputTokens` is 0 on every call. Name the most likely cause if `cacheWriteInputTokens` is 0 too, and then two other causes the lesson gives for a cache miss, which would show non-zero `cacheWriteInputTokens`.

---

## Answers

**1.** `ANTHROPIC_API_KEY`. The Bedrock clients do not use it. They use AWS credentials or `AWS_BEARER_TOKEN_BEDROCK`, and a Region.

**2.** `anthropic.claude-sonnet-5-5`: the same ID with an `anthropic.` provider prefix. Your account must also have access to that model. The lesson lists it as "See Access", so check the console. `anthropic.claude-sonnet-5` is listed as Open.

**3.** `AnthropicBedrockMantle` for `bedrock-mantle`, `AnthropicBedrock` for `bedrock-runtime`. Both come from `pip install "anthropic[bedrock]"`.

**4.** False. `get-caller-identity` only shows that your credentials are valid. A call needs two more things: model access enabled for that model in the account, and an IAM permission for the action. They are separate gates.

**5.** Mantle: `bedrock-mantle:CreateInference`. Runtime: `bedrock:InvokeModel` (and `bedrock:InvokeModelWithResponseStream` for streaming). A bearer-token caller on mantle also needs `bedrock-mantle:CallWithBearerToken`. A policy written for one endpoint does not cover the other.

**6.** The `tools` list, the dispatcher, the `tool_use` and `tool_result` handling and the loop on `stop_reason` stay the same. The docs say the request body has the same shape as the Claude API and that client tool use is supported. Changes are the client class, credentials, Region and model ID. You should still test it yourself: the lesson did not test whether any response field differs. Good tests are running the same task on both routes and comparing stop reasons and `usage`.

**7.** The bearer token takes priority over the AWS credential chain, so the SDK uses the token's identity, not the role. Unset `AWS_BEARER_TOKEN_BEDROCK`. Better still, stop using bearer tokens for workloads and use a role.

**8.** Any four of: URL sources for images and documents, the Files API, code execution, web search, web fetch, advisor, Agent Skills, the MCP connector, programmatic tool calling, Message Batches, the Models, Admin, Compliance and Usage and Cost endpoints, Claude Managed Agents, the `fallbacks` parameter. For web search, redesign it as a client tool that your own code runs and returns to the model. For `fallbacks`, use the client-side fallback pattern. Tools you write and run yourself keep working.

**9.** The Regional endpoint type, where requests stay in a single Region. It costs 10 percent more than Global (no premium). A short-term token works only in the Region where it was generated, so the token's Region must match the client's Region.

**10.** AWS recommends `bedrock-runtime` for most new applications and says existing `bedrock-mantle` apps are fully supported. Anthropic's SDK docs just pair each client with its endpoint, and the Anthropic page "Claude in Amazon Bedrock" is about mantle. Reasons for mantle: it serves the Messages API with the same shape as your 2.2 code, so the change is smallest; it offers Projects, Workspaces and async inference (per the AWS page). Reason for runtime: you need Guardrails, intelligent prompt routing, or InvokeModel or Converse. Price is not a reason, since AWS says per-token price is identical. Decision rule: direct API for speed of setup and the newest features; Bedrock when identity, billing, network or data residency must stay inside AWS.

**Answers to questions 11 to 16 (added 2026-11, deepening)**

**11.** Start deduction: 36,000 (3,000 input + 1,000 cache write + 32,000 `max_tokens`). Final charge: 9,000 (3,000 + 1,000 + 1,000 x 5). Cache reads do not count. With `max_tokens` 1,250 the start deduction is 5,250 and the final charge is still 9,000. You are billed for actual tokens either way, but an oversized `max_tokens` reserves quota at the start and so lowers how many requests can run at once. Set it near the real answer size. (The 36,000 figure comes from AWS's worked example; the page's sentence says "total input tokens plus `max_tokens`", so check the burndown page.)

**12.** Invocation logging is supported only for calls through `bedrock-runtime`. Calls through `bedrock-mantle`, including the Anthropic Messages path, are not captured, and there is no error. On mantle, CloudTrail records inference as a data event that is off by default and costs extra: add advanced event selectors with `resources.type` `AWS::BedrockMantle::Project`, and filter on `eventSource` `bedrock-mantle.amazonaws.com`.

**13.** NAT Gateways, interface VPC endpoints and Network Load Balancers drop a TCP connection that has been idle for more than 350 seconds, silently. The fix needs both boto3 `Config(tcp_keepalive=True)` (the default is False) and an operating-system keep-alive below 350 seconds, for example `net.ipv4.tcp_keepalive_time=45` (the Linux default is 7200). One alone is not the documented fix.

**14.** The policy also needs `bedrock:InvokeModel` on the foundation model in the source Region and in every destination Region of the profile, with the `bedrock:InferenceProfileArn` condition tying it to that profile. The foundation-model ARN, `arn:aws:bedrock:{region}::foundation-model/{model-id}`, has no account number. The inference-profile ARN does have one. (For a global profile there is also a region-less model ARN with `aws:RequestedRegion` set to `unspecified`.)

**15.** `ThrottlingException`, `ServiceUnavailable` and `overloaded_error`. In boto3 every service error is a `ClientError`: branch on `err.response['Error']['Code']` and log `ResponseMetadata.RequestId`. A text match is wrong because AWS says the `Message` text can change, and because the same words can appear in a different kind of error (a permission denial that mentions throttling would be retried for nothing).

**16.** Most likely the cached prefix is below the model's minimum token count for a checkpoint (512, 1,024 or 4,096 depending on the model). The call still succeeds, but the prefix is not cached, so nothing is written and nothing is read. Other causes (each of these would show non-zero `cacheWriteInputTokens`, because a new entry is written) from the lesson: `tools` changed, which invalidates the `system` and `messages` caches; the TTL ran out (5 minutes or 1 hour); the request was served on another server or Region, or sent before an identical request had begun responding, so it wrote a new entry; or the lookback window of about 20 content blocks was passed. (Any two of these.)
