# 16.3 Interview questions

Five questions on this topic. Answer each out loud in the four-part structure (decision, rejected alternative, evidence, cost), from your own projects. Then read the notes. Record your result in `INTERVIEW_NOTES.md`.

---

## 1. "A colleague wants to split one step of your project across four agents. What do you say?"

**What a strong answer contains**

- Starts from a named step in the candidate's own project and says what simple design it uses now (a single agent or a fixed workflow).
- Applies the poor-fit list: do all agents need shared context, are there many dependencies, is it a coding task, is it low value.
- Says the advice from "building effective agents": find the simplest solution possible, add complexity only when needed. Agents trade latency and cost for performance and their autonomy can compound errors.
- Quotes the cost as reported, not as their own: "Anthropic reports about 15 times the tokens of chat for multi-agent systems", and adds their own measured number if they have one.
- Names evidence that would change their mind, for example a measured quality gain on their eval set that justifies the cost.

**Common weak answer**

"Multi-agent is more powerful, so yes, more agents is better," or "Multi-agent is bad, never use it." The first ignores cost and the poor-fit list. The second states "15 times" as a law, and gives no project evidence.

---

## 2. "Your agent passes this task three times out of four. Is that good enough to ship?"

**What a strong answer contains**

- Separates pass@k (at least one success in k tries, rises with k) from pass^k (all k succeed, falls with k).
- Gives the source's example: 75% per trial is about 42% for three out of three.
- Says the answer depends on whether the user needs it to work once or every time, and relates it to a real task.
- Says capability evals start with low pass rates and regression evals sit near 100%, so which kind this is matters.
- Mentions grading the outcome rather than the path, and reading the transcripts of the failures.

**Common weak answer**

"75% is fine, and if we run it more times it gets more reliable." This mixes up pass@k and pass^k, and the Correct criterion is 0 for it.

---

## 3. "You built an MCP server. How does the agent find out what it can do, and which version of the protocol are you describing?"

**What a strong answer contains**

- Names the three participants: host, client, server, with one client per server.
- Says the client sends `tools/list`; the server replies with each tool's `name`, `title`, `description` and `inputSchema` (JSON Schema); later the client sends `tools/call`.
- States the transport chosen (stdio or Streamable HTTP), the rejected one, and the reason from their project. Mentions bearer tokens, API keys and OAuth for the HTTP case.
- Names the version they built against, and says the current architecture page shows `2026-07-28`, which is stateless, with roots, sampling and protocol logging deprecated.
- Can explain the cache-related fields in a `tools/list` reply: `resultType` `"complete"` marks the result, `ttlMs` is a freshness hint in milliseconds (`300000` means the list can be cached for five minutes), and `cacheScope` says who may reuse the response. Says the spec's caching utility holds the full rules, and does not guess beyond that.

**Common weak answer**

"MCP connects the model to tools and it worked well." Or describing sessions and sampling as current with no version. The first has no decision, no evidence and no cost. The second risks a wrong statement.

---

## 4. "An MCP server forwards the user's token to a downstream API. What is wrong, and what do you change?"

**What a strong answer contains**

- Names it: Token Passthrough. The rule says servers must not accept tokens that were not explicitly issued for the MCP server.
- Says to use a token issued for the server itself, with minimal scopes, and not wildcard scopes such as `*`.
- Can name one or two other attacks from the security best-practices page (Confused Deputy with a per-client consent fix, SSRF, Session Hijacking, Local MCP Server Compromise) and which one applied to their own server.
- Can place the problem in an OWASP LLM category using the lesson's section 6.6 opening lines: for example Excessive Agency (LLM06, "excessive permissions" is one root cause) for a token that can do more than it should. If the fit is another of the ten, says which and why, and says honestly if unsure instead of guessing.
- Describes a second layer of defence, such as a check at the server and a limit on what the token can do.

**Common weak answer**

"Encrypt the token" or "just validate the input". Neither names the problem, which is whose token it is and what it is allowed to do. Another weak answer claims a spec version for the security page that the lesson says is unclear.

---

## 5. "A junior engineer asks you to review their agent design. How do you run that review so they learn from it?"

This is the R9 skill (document patterns and mentor engineers). It is the Engineering Lead round's framing.

**What a strong answer contains**

- Asks the junior to explain each decision: what they chose, what they rejected, what evidence they have and what it costs. The same four parts.
- Asks one question at a time and follows up on the weakest part, rather than listing every problem at once.
- Points to the junior's own decision records, and, where there are none, asks them to write one.
- Uses their numbers and artefacts (evals, traces), and tells them to credit published figures ("Anthropic reports...") and not present them as their own.
- Gives specific feedback ("name the transport and the reason in the first sentence"), not general feedback ("be clearer"), and records it so progress can be compared.
- Notes the limit: it is one reviewer's judgement, and the rubric is a team tool, not a standard.

**Common weak answer**

"I would tell them what the right design is and send a link to the docs." That gives no practice in explaining decisions, and shows no sense of how to challenge a weak answer. Another weak answer is a long list of faults with no order, which hides the most important one.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 10 are pitched at senior and lead level. Each draws on the depth banks in lesson section 6. Answer them in the same four-part structure, and name the spec or doc version wherever it matters. Do not claim a fact the lesson lists as not verified.

---

## 6. "Your prompt-cache hit rate fell, the bill rose, and users report slower answers with some 429s. Walk me through the diagnosis." (added 2026-11, deepening)

**What a strong answer contains**

- Starts with the usage fields: `cache_creation_input_tokens`, `cache_read_input_tokens` and `input_tokens` (only the tokens after the last breakpoint). Total input is the sum of the three. A rising `cache_creation_input_tokens` with a falling `cache_read_input_tokens` says the prefix is being rewritten.
- Names the silent invalidators: a changed tool definition (invalidates tools, system and messages), a changed system prompt, `tool_choice`, images or thinking parameters. A hit needs a 100% identical prefix. Also the TTL: 5 minutes by default, refreshed on each use, 1 hour if requested.
- Gives the price effect with the right multipliers: 1.25 times base input for a 5-minute write, 0.1 times for a read (0.05 on Opus 5.5 and Sonnet 5.5). A prefix that is rewritten every turn pays the write premium over and over, so the bill rises.
- Links the 429s to the same cause: cache reads do not count toward ITPM, but `input_tokens` and `cache_creation_input_tokens` do. Losing the hit rate raises ITPM use. The 429 is then a rate limit. Says to read `error.details.error_code` first: `enforced_spend_limit_reached` (monthly tier cap, no `retry-after`) and `ramp_limit_exceeded` (growth cap) need different reactions from a plain rate limit.
- Gives a check order and labels it as their own suggestion, not from a source: status page and error type, `request_id`, the 429 `error_code`, the cache hit rate, recent prompt or tool-schema changes, then traces.
- Closes the loop: add the cache hit rate as a monitored number so the next silent edit is seen in hours, not at the invoice.

**Common weak answer**

"Add more retries and a bigger rate limit." It treats every 429 the same, never looks at the cache fields, and retries a spend-cap 429 that cannot recover. It also gives no cause for the cost rise.

---

## 7. "A remote MCP server returns 401, and later a 403. Walk me through what the client does, and where a secret must never go." (added 2026-11, deepening)

**What a strong answer contains**

- Names the spec version first (`2025-11-25` for the authorization page), and says HTTP authorization is optional. The server acts as an OAuth 2.1 resource server, the client as an OAuth client. Stdio servers should read credentials from the environment instead.
- 401: the server answers with `WWW-Authenticate: Bearer resource_metadata="..."`. The client fetches the protected resource metadata (RFC 9728, `authorization_servers` field, with the stated `/.well-known/oauth-protected-resource` fallbacks), then the authorization server metadata, then registers (pre-registered client first, then Client ID Metadata Documents, then Dynamic Client Registration, else prompt the user).
- PKCE is required (`S256`; refuse to proceed if `code_challenge_methods_supported` is absent). The `resource` parameter (RFC 8707) goes in both the authorization and token requests. The token goes in `Authorization: Bearer`, never in the query string.
- The server validates that the token was issued for it (audience) and must not accept or pass through other tokens. This is Token Passthrough.
- 403: the server SHOULD send `error="insufficient_scope"` with the needed `scope`. The client does a step-up authorization with a few retries at most, not a loop.
- Secrets: an elicitation form must not collect API keys or tokens. Use URL mode, where `accept` means only consent to open the URL. The Inspector stores secrets in the OS keychain or else in unencrypted `~/.mcp-inspector/secrets.json`.
- Is honest about limits: does not claim "tool poisoning" or details of the `2026-07-28` authorization design, which the lesson lists as not verified. Also good: states annotation hints as hints, untrusted unless the server is trusted.

**Common weak answer**

"The client gets a token and sends it. If it gets 403 it tries again." No discovery flow, no PKCE or `resource` parameter, no audience check, and an unbounded retry on 403. A second weak answer puts the API key in a form-mode elicitation.

---

## 8. "Two prompts score 78% and 81% on 40 cases. Your manager wants to ship B. What do you say, and what do you run?" (added 2026-11, deepening)

**What a strong answer contains**

- Says the gap is small against the noise on 40 items, and that the honest statement is "my interval is wide". This caution is team advice, and a strong answer says so.
- Reports an SEM with each score and a 95% confidence interval (mean plus or minus 1.96 times the SEM).
- Compares on the same cases with paired differences. Pairing removes variance caused by question difficulty, and a higher correlation between the two prompts' scores gives a smaller standard error of the difference. Reports mean difference, SE, CI and correlation. In the lab's synthetic data the paired SE was about 0.0565 against 0.0926 unpaired, and the interval still crossed zero.
- Clusters standard errors if the cases come in groups (several per document), since clustered errors can be over three times the naive ones. Uses a power analysis to decide how many cases a target gap needs. Says the article gives no numbers for that, so does not invent a sample size.
- Adds what the numbers cannot show: where the 40 came from (real failures, per the "20 to 50 tasks drawn from real failures" advice), whether a model judge was calibrated against human labels (known biases: position, verbosity, self-enhancement), and whether the check is capability or regression.
- Proposes a decision: ship B only if the interval supports it, or ship behind a flag with an online check, and says what would change the decision.

**Common weak answer**

"81 is higher than 78, so B is better," or "run it three more times and average." The first ignores uncertainty. The second does not fix a paired comparison problem, and says nothing about the interval or where the cases came from.

---

## 9. "Your lead agent spawns workers, and workers can spawn workers. Design the controls so one run cannot spend $500, and tell me what the lead receives when a worker fails." (added 2026-11, deepening)

**What a strong answer contains**

- Uses the Claude Agent SDK facts: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3) for depth, `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20) for fan-out, and `max_budget_usd` for spend. The depth and concurrency caps are set through `env`, and the spend cap is an option. Each subagent makes its own API requests and all count toward `total_cost_usd`. When the budget cap fires, the error text is `Budget limit reached` and the result subtype is `error_max_budget_usd`. Check the result subtype in code, and log it.
- Gives the isolation contract: a subagent starts with a fresh context, only the Agent tool's prompt string reaches it, intermediate tool calls stay inside it, and only its final message returns. An API error that ends it early, such as a rate limit, is never delivered as its result. So the lead's prompt and code must treat a missing or thin report as possible failure. The page says no more than that, and a strong answer does not invent a status channel.
- Limits what each worker can do: `tools` restricted to read-only tools, `maxTurns` for partial output that can be resumed.
- Anchors the cost in sources: Anthropic reports about 4 times the tokens for agents and about 15 times for multi-agent systems. Says these are Anthropic's numbers, and gives their own measured number if they have one.
- Says when not to use it: shared context, many dependencies, most coding tasks, and low-value tasks are a poor fit. Names the simpler alternative.
- Adds the operational side: full production tracing, resume from checkpoints, and rainbow deployments.

**Common weak answer**

"Set a budget and trust the workers." No depth or concurrency cap, no plan for a worker that fails silently, and no view of what the lead receives. Another weak answer states "15 times" as a law.

---

## 10. "Users say quality dropped, but no errors fire and the dashboards are green. Lead the incident, and tell me what goes in the postmortem." (added 2026-11, deepening)

**What a strong answer contains**

- Treats silent degradation as a real class of incident, and cites Anthropic's September 2025 postmortem as a published case: three infrastructure bugs, symptoms that looked like random degradation, privacy controls that limited access to interactions, and reliance on noisy evals. Its fixes were more sensitive evals, continuous production evals and faster privacy-preserving debugging tools.
- Describes a practical path: reproduce from real transcripts, check recent prompt, tool-schema and model changes (which also invalidate caches), run the eval set with several trials per task since results vary (pass@k and pass^k), and read traces. Notes that OpenTelemetry detail is from topic 9.5 and not from the sources of this lesson.
- Releases the fix gradually (rainbow deployment), and resumes long runs from checkpoints rather than restarting them.
- Runs the postmortem as blameless, using the Google SRE wording: a written record of the incident, its impact, the actions taken, the root causes and the follow-up actions. "Writing a postmortem is not punishment." It focuses on contributing causes and does not name a person or team as the cause. Defines triggers before incidents: user-visible degradation past a threshold, data loss, an on-call rollback, long resolution time and a monitoring failure.
- Names the follow-up that closes the gap found here: an online eval on sampled production traffic and an alert on it, so the next quiet drop is seen.
- Says the structure beyond those sources (the exact sections, the STAR framing for telling the story) is team advice.

**Common weak answer**

"Check the logs for errors and restart the service." There are no errors to find, so it gives no path. A second weak answer blames the engineer who shipped the change, which breaks the blameless rule and teaches the team to hide changes.
