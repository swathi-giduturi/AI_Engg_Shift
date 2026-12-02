# Resource brief: 16.2 System design for agentic systems, with the interview notes pulled together

Outcome: design an agentic system on a whiteboard in 40 minutes and defend each trade-off. Prerequisite: 15.4. JD: R1, R9. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary, not raw text. Quotes below are as returned by that tool. Source quality: items 1-14 come from Anthropic engineering articles (maintainer). Items 15-18 come from a community article (KDnuggets), lower trust. (Superseded 2026-11-27: the 15.4 lesson now exists at lessons/15-cloud-compliance-leadership/15.4-enterprise-architecture/lesson.md and is linked in lesson 6.3. The terms "reference architecture" and "decision record" in section 2 should be checked against that lesson.)

## 1. Key facts

1. Workflows orchestrate LLMs and tools through "predefined code paths". Agents let the LLM dynamically direct its own process and tool use. https://www.anthropic.com/engineering/building-effective-agents
2. Building block: the augmented LLM, an LLM enhanced with retrieval, tools and memory. https://www.anthropic.com/engineering/building-effective-agents
3. Five workflow patterns, one line each. Prompt chaining: sequential LLM steps with optional programmatic checks between them. Routing: classify an input and send it to a specialised follow-up task or model. Parallelization: run subtasks at once (sectioning) or run the same task several times (voting). Orchestrator-workers: a central LLM decides subtasks at runtime, delegates, combines results. Evaluator-optimizer: one LLM generates, another critiques, in a refinement loop. https://www.anthropic.com/engineering/building-effective-agents
4. When to use an agent: open-ended problems where the number of steps cannot be predicted or hardcoded and you can trust the model's decisions. Workflows suit well-defined tasks. Find "the simplest solution possible" and add complexity only when needed. https://www.anthropic.com/engineering/building-effective-agents
5. Trade-off quotes: "Agentic systems often trade latency and cost for better task performance." and "The autonomous nature of agents means higher costs, and the potential for compounding errors." https://www.anthropic.com/engineering/building-effective-agents
6. Control: agents should have stopping conditions such as a maximum number of iterations. Test in sandboxed environments with guardrails. https://www.anthropic.com/engineering/building-effective-agents
7. Tool design (agent-computer interface, ACI) deserves as much effort as the main prompt. "Poka-yoke" tools: change arguments so mistakes are harder. Example given: requiring absolute file paths removed a relative-path error in the SWE-bench work. https://www.anthropic.com/engineering/building-effective-agents
8. Multi-agent research system uses an orchestrator-worker pattern: a lead agent plans and spawns subagents that search in parallel, each with its own context window. The lead saves its plan to memory because context beyond 200,000 tokens is truncated. A separate CitationAgent attributes claims to sources. https://www.anthropic.com/engineering/multi-agent-research-system
9. Cost numbers: agents use about 4x the tokens of chat; multi-agent systems about 15x. The task's value must justify this. Token usage alone explained 80% of performance variance on BrowseComp. https://www.anthropic.com/engineering/multi-agent-research-system
10. Result: Claude Opus 4 lead with Claude Sonnet 4 subagents beat single-agent Opus 4 by 90.2% on Anthropic's internal research eval. Strongest for breadth-first queries with independent directions. https://www.anthropic.com/engineering/multi-agent-research-system
11. Effort scaling rules embedded in prompts: simple fact-finding is 1 agent with 3-10 tool calls; direct comparison is 2-4 subagents with 10-15 calls each; complex research more than 10 subagents. Early failure: 50 subagents spawned for simple queries. Vague delegation caused duplicated work, so give each subagent an objective, output format, tool guidance and task boundaries. https://www.anthropic.com/engineering/multi-agent-research-system
12. Multi-agent is a poor fit for: tasks needing shared context across all agents or many dependencies; most coding tasks; low-value tasks given token cost. https://www.anthropic.com/engineering/multi-agent-research-system
13. Production: agents are stateful and errors compound. Resume from checkpoints rather than restart; combine retry logic with model-driven adaptation. Full production tracing was used for debugging. Rainbow deployments shift traffic gradually so running agents are not disrupted. Synchronous subagent execution creates bottlenecks. https://www.anthropic.com/engineering/multi-agent-research-system
14. Evaluation: start small (about 20 real queries). An LLM judge with a rubric (factual accuracy, citation accuracy, completeness, source quality, tool efficiency); a single prompt giving 0.0-1.0 scores plus pass/fail was most consistent with humans. Human testing caught source-selection bias (favouring SEO content farms). Evaluate end state, not the exact path. https://www.anthropic.com/engineering/multi-agent-research-system
15. Context engineering: curating the optimal set of tokens in context. Context rot: recall declines as context grows; the model has a finite "attention budget". https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
16. Context techniques: compaction (summarise near the limit and restart; clearing old tool results is a low-risk form), structured note-taking (agent writes notes such as NOTES.md outside the window), sub-agents returning condensed summaries, just-in-time retrieval (keep lightweight references such as file paths, stored queries, web links; hybrid with pre-retrieval is often best). Keep tools to "a minimal viable set". https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
17. Interview framework (community): Clarify, Estimate, Sketch the architecture, Deep dive (one or two components), Trade-offs (state them aloud), Failure modes and observability, Evolution. No per-step times given. Skipping Clarify is called the most reported failure. https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions
18. Estimate step (community): tokens per second, context window size, embedding volume, cost per call, peak QPS. Default architecture to sketch: input layer, safety and PII layer, orchestrator, retrieval, model, post-LLM guardrails, response streaming, observability. https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions
19. Cost/latency (community): treat as first-class constraints. Route routine requests to cheaper models; the article claims routing "usually saves 40 to 70%" when 60 to 80% of requests are routine (an unverified vendor-style claim, quote with care). Failure modes to name and say how to detect: hallucination, prompt injection, provider outages, embedding drift, multi-tenant isolation. https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions
20. Evaluation (community): offline evals (LLM judge calibrated against ground truth) plus online metrics (faithfulness, context recall, answer relevance); log model versions and retrieval metadata, with prompt hashes rather than raw text. Evolution: A/B prompt tests, eval gates before release, gradual model migration. https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions
21. Search-result summaries (snippets only, pages not opened, so treat as pointers): a 45-minute interview allots about 5-7 minutes to clarifying task and agent scope and 7-8 minutes to safety, evaluation and failure modes; "the model proposes actions while deterministic code decides whether they happen". Source is the web search summary of https://www.datainterview.com/courses/ai-agent-system-design/playbook-framework (page returned HTTP 429, not opened) and https://spawn08.github.io/system-design-interview/genai_ml_system_design/ai_agent_system (not opened).

### 1A. Money and latency estimation (added 2026-11, deepening)

Read 2026-11-27 from https://platform.claude.com/docs/en/about-claude/pricing (prices change; re-check before quoting in an interview).

22. Price table, USD per million tokens (MTok), base input / output: Claude Opus 5.5 $4 / $20; Claude Opus 5 $5 / $25; Claude Sonnet 5.5 $2 / $10; Claude Sonnet 5 $2 / $10 (the page says the $2/$10 price is now standard; the planned rise to $3/$15 on 2026-09-01 "will not occur"); Claude Sonnet 4.6 $3 / $15; Claude Haiku 5.5 $0.10 / $0.50 for prompts up to 100,000 tokens and $0.50 / $2.50 over 100,000; Claude Haiku 4.5 $1 / $5. Fable 5.2 is $8 / $40. https://platform.claude.com/docs/en/about-claude/pricing
23. Cost of one request = input tokens x input price + output tokens x output price. Tool use adds tokens: the `tools` parameter (names, descriptions, schemas), `tool_use` blocks and `tool_result` blocks all count as tokens, plus a per-model tool-use system prompt (286 tokens on Sonnet 5.5 for `auto`/`none`). https://platform.claude.com/docs/en/about-claude/pricing
24. Tokenizer note: Claude 4.7 and later models use a newer tokenizer that "produces approximately 30% more tokens for the same text" than earlier models, so the same prompt costs more tokens on newer models. https://platform.claude.com/docs/en/about-claude/pricing
25. Long context: Claude 4.6 and later models (except Haiku 5.5) include the full 1M-token window at standard pricing. Haiku 5.5 is priced by prompt length (over 100,000 tokens costs more), and the length counts cache reads and writes. https://platform.claude.com/docs/en/about-claude/pricing
26. Server tools are billed extra: web search is $10 per 1,000 searches plus tokens; web fetch has no extra charge beyond tokens (use `max_content_tokens` to cap it); code execution is free when used with web search or web fetch, else billed by container time (1,550 free hours per organization per month, then $0.05 per hour per container). https://platform.claude.com/docs/en/about-claude/pricing
27. Rate limits are measured in RPM (requests per minute), ITPM (input tokens per minute) and OTPM (output tokens per minute), per model class. Standard limits: Start tier Sonnet 5.5 is 4,000 RPM / 2,000,000 ITPM / 400,000 OTPM; Build tier Sonnet 5.5 is 10,000 / 5,000,000 / 1,000,000; Scale tier Sonnet 5.5 is 13,000 / 10,000,000 / 2,000,000. Monthly spend caps: Start $500, Build $1,000, Scale $200,000. https://platform.claude.com/docs/en/api/rate-limits
28. Rate limiting uses the token bucket algorithm: capacity is "continuously replenished", not reset at fixed intervals. Short bursts can trip a limit even if the per-minute average is under it. https://platform.claude.com/docs/en/api/rate-limits
29. Cache-aware ITPM: `input_tokens` and `cache_creation_input_tokens` count toward ITPM; `cache_read_input_tokens` do not. Example in the page: 2,000,000 ITPM with an 80 percent cache hit rate processes about 10,000,000 total input tokens per minute. OTPM counts actual output tokens; `max_tokens` does not count. https://platform.claude.com/docs/en/api/rate-limits
30. Response headers: `retry-after`, `anthropic-ratelimit-requests-limit|remaining|reset`, `anthropic-ratelimit-tokens-limit|remaining|reset`, `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*` (reset values are RFC 3339 times). `anthropic-workspace-id` shows which workspace a request counted against. https://platform.claude.com/docs/en/api/rate-limits
31. Two 429 variants to tell apart in code: spend cap reached has `error.details.error_code` of `enforced_spend_limit_reached` and NO `retry-after` header (retries fail until 00:00 UTC on the first day of next month); ramp limit has `error_code` of `ramp_limit_exceeded` (a cap on how fast usage may grow). A spend limit you set yourself returns HTTP 400 `invalid_request_error`. https://platform.claude.com/docs/en/api/rate-limits
    Ramp-limit handling, re-read 2026-11-27 on the same page. "If you get a 429 from a ramp limit:" (1) "Wait at least the number of seconds in the `retry-after` header before retrying." (2) "Hold your traffic at a level where requests succeed, then increase it by at most one step per minute." (3) "Start scheduled or bulk jobs at a low rate and spread requests evenly, rather than sending everything at once." Also from the page: "Input tokens and output tokens are counted separately."; "tokens read from the cache don't count toward a ramp limit. Uncached input tokens and tokens written to the cache do."; a burst of requests within a few seconds can count as a sharp increase; the step and starting amount vary by model and the error message usually states them; the Message Batches API is not subject to ramp limits. https://platform.claude.com/docs/en/api/rate-limits
32. Latency terms: baseline latency and time to first token (TTFT, time from sending the prompt to the first generated token; matters most with streaming). Levers named: choose a faster model (Claude Haiku 5.5 is called the fastest, with `output_config: {"effort": "low"}` as its speed/cost control), shorten prompt and output, set `max_tokens`, stream. Fast mode gives "up to 2.5x higher output tokens per second at premium pricing" (Opus 5.5 fast mode $8 / $40 per MTok) and is not available with the Batch API. The page gives no TTFT or tokens-per-second numbers. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency and https://platform.claude.com/docs/en/about-claude/pricing
33. Sizing the hosting side: the Agent SDK page says Anthropic token cost "typically dominates container infrastructure cost by an order of magnitude or more"; a minimal container is roughly $0.05 per hour while one long agent session "can spend dollars in tokens". Starting size per agent: 1 GiB RAM, 5 GiB disk, 1 CPU; agents per host = (host RAM - overhead) / (per-session RAM ceiling). https://code.claude.com/docs/en/agent-sdk/hosting

### 1B. Cost levers: caching, batch, tiering, budgets (added 2026-11, deepening)

34. Prompt caching has two modes: automatic (one top-level `cache_control` field; the breakpoint moves forward as the conversation grows) and explicit (`cache_control` on individual content blocks). The only type is `"ephemeral"`; default life 5 minutes, refreshed free on each hit; `"ttl": "1h"` for one hour. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
35. Cache pricing multipliers on base input price: 5-minute write 1.25x, 1-hour write 2x, read 0.1x on most models (0.05x on Opus 5.5 and Sonnet 5.5; 0.025x on Fable 5.2/5.1 and Mythos 5.2/5.1). Break-even: 5-minute cache pays off after one read, 1-hour after two reads. Multipliers stack with the Batch discount and data residency. https://platform.claude.com/docs/en/about-claude/pricing
36. Caching limits: up to 4 explicit breakpoints (automatic caching uses one); lookback is 20 blocks from each breakpoint; minimum cacheable prompt is 512 tokens on Sonnet 5.5, Opus 5.5, Haiku 5.5 and 1,024 on Sonnet 5; shorter prompts run uncached with no error, so check usage fields. Order is `tools` then `system` then `messages`; a change at one level invalidates it and everything after (changing tool definitions invalidates all three). Usage fields: `cache_creation_input_tokens`, `cache_read_input_tokens`, `input_tokens` (only tokens after the last breakpoint). https://platform.claude.com/docs/en/build-with-claude/prompt-caching (first 100,000 of 155,417 characters read)
37. Message Batches API: 50 percent discount on input and output tokens; up to 100,000 requests or 256 MB per batch; most batches finish within 1 hour; batches expire if not done in 24 hours; results available 29 days after creation; each request needs a unique `custom_id` matching `^[a-zA-Z0-9_-]{1,64}$` and a `params` object; not supported inside a batch: `stream: true`, `speed` (fast mode), `fallbacks`, `max_tokens: 0`. Batches are scoped to a workspace. https://platform.claude.com/docs/en/build-with-claude/batch-processing
38. Batch plus cache: because batches can take longer than 5 minutes, the batch page suggests the 1-hour cache duration for shared context. Batch discounts and cache multipliers combine. Batch processing is not Zero-Data-Retention eligible (29-day retention). Batch rate limits (Build tier): 2,000 RPM, 300,000 batch requests in queue, 100,000 per batch; the Batch API is not subject to ramp limits. https://platform.claude.com/docs/en/build-with-claude/batch-processing and https://platform.claude.com/docs/en/api/rate-limits
39. Model tiering: pricing page advice is "Choose Haiku for simple tasks, Sonnet for most production workloads, and Opus for the most complex reasoning", plus caching, batching and usage monitoring. Price gap in the table: Haiku 5.5 input is $0.10 vs Sonnet 5.5 $2 vs Opus 5.5 $4 per MTok. https://platform.claude.com/docs/en/about-claude/pricing
40. Token budget levers named in docs: `max_tokens` (hard cap; output is cut off mid-sentence when reached), `maxTurns` / `max_turns` in the Agent SDK (the page says there is "No top-level session timeout", so bound turns), per-subagent `maxTurns` in `AgentDefinition`, and the workspace-level spend and rate limits (an org limit of 40,000 ITPM can be split by capping one workspace at 30,000). Sources: https://code.claude.com/docs/en/agent-sdk/hosting , https://platform.claude.com/docs/en/api/rate-limits , https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency

### 1C. Runtime architecture: state, queues, durability, idempotency, timeouts (added 2026-11, deepening)

41. Agent SDK runtime model: `query()` spawns a `claude` CLI subprocess that owns a shell, working directory and JSONL session files; one session = one subprocess. Transcripts live in `~/.claude/projects/` (or under `CLAUDE_CONFIG_DIR`) and are lost on container restart or scale-down unless you configure a `SessionStore` adapter. `SessionStore` mirrors transcripts only (not `CLAUDE.md` or working-directory files); failed mirror writes emit `{ type: "system", subtype: "mirror_error" }` and the query continues, so alert on them. https://code.claude.com/docs/en/agent-sdk/hosting
    State lost on restart (re-read 2026-11-27): the page says "Three kinds of agent state live on the container's filesystem by default. None of them survive a container restart, a scale-down, or a move to a different node." They are (1) session transcripts, `~/.claude/projects/` or `projects/` under `CLAUDE_CONFIG_DIR`; (2) `CLAUDE.md` memory files, `~/.claude/CLAUDE.md` (user tier) and the session's working directory (project tier); (3) working-directory artifacts, in the session's working directory. Advice: a `SessionStore` adapter persists transcripts; "Memory files and other working-directory artifacts need their own storage strategy, such as a mounted volume or an object-store sync." https://code.claude.com/docs/en/agent-sdk/hosting
42. Four session patterns: ephemeral (one container per task, task from `TASK_PROMPT`), long-running (container holds many sessions; TypeScript `streamInput()`, `startup()`, `prewarm()`; Python `ClaudeSDKClient`), hybrid (ephemeral containers that hydrate with `resume: sessionId` plus `sessionStore`; the store is required), multi-agent container. Scale long-running by pinning each session to one container with consistent hashing on `sessionId`. https://code.claude.com/docs/en/agent-sdk/hosting
43. Stage limits in the SDK: ending a task by turn limit gives a result message with `subtype` `error_max_turns` and `query()` raises after yielding it; no per-subagent wall-clock deadline exists, `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS` is only a stall watchdog; large parallel-subagent fan-outs can hit rate limits, so batch the work. https://code.claude.com/docs/en/agent-sdk/hosting
44. Anthropic-hosted alternative: Claude Managed Agents (beta, header `managed-agents-2026-04-01`; endpoints `/v1/agents`, `/v1/sessions`, `/v1/environments`). Four concepts: Agent (model, system prompt, tools, MCP servers, skills), Environment (cloud sandbox or self-hosted sandbox), Session (running instance), Events (messages exchanged, streamed over SSE). Best for "long-running execution" and asynchronous work; supports scheduled deployments. Billed as tokens plus $0.08 per session-hour counted only while status is `running` (not `idle`, `rescheduling`, `terminated`); no Batch discount. Not eligible for ZDR or HIPAA (self-hosted Managed Agents excepted for ZDR). https://platform.claude.com/docs/en/managed-agents/overview and https://platform.claude.com/docs/en/about-claude/pricing
45. Choosing a building block (the page's own table): Agent SDK = embed Claude Code's agent loop in your own Python or TypeScript process; Claude Code CLI = interactive terminal use; Client SDK = call the API directly and "write the tool loop yourself" or use the beta tool runner; Managed Agents = Anthropic hosts the agent loop. The SDK offers built-in tools, hooks, subagents, MCP, permissions, sessions, skills/commands/memory, plugins. https://code.claude.com/docs/en/agent-sdk/overview
46. Durable execution (Temporal docs): code runs "to completion across crashes and outages"; after a Worker crash another Worker replays the Event History and "resumes at the line where execution stopped"; a Retry Policy is enforced by the Temporal Service; Activity = the unit that calls an external service, with timeouts, retries with exponential backoff and heartbeats from configuration; Timers are durable. The page says nothing about idempotency of Activities. https://docs.temporal.io/evaluate/why-temporal
47. Retry safety for side effects: the Anthropic API docs opened here do not describe an idempotency key for Messages calls. The SDK retries connection errors, timeouts and 408, 409, 429, 500+ by default, up to 2 retries (3 attempts), following `x-should-retry` and `retry-after`, else exponential backoff 0.5 to 8 seconds. Because the SDK can re-send a request, any side-effecting tool you run must be safe to run twice (this is advice, see section 7). https://platform.claude.com/docs/en/api/errors
48. Mid-stream errors: an error can arrive after a 200 response when streaming over SSE; the SDK does not retry an error in a stream. https://platform.claude.com/docs/en/api/errors

### 1D. Human-in-the-loop design (added 2026-11, deepening)

49. Agent SDK approvals use a `canUseTool` (TypeScript) / `can_use_tool` (Python) callback that fires when a tool needs approval or when Claude calls `AskUserQuestion`. Execution pauses until your callback returns; it "can stay pending indefinitely". Arguments: tool name, input, and context/options (TypeScript options carry `signal` and `suggestions`). Return `{ behavior: "allow", updatedInput }` / `PermissionResultAllow(updated_input=...)` or `{ behavior: "deny", message }` / `PermissionResultDeny(message=...)`; the deny message is shown to Claude. https://code.claude.com/docs/en/agent-sdk/user-input
50. Response options: approve, approve with changes (modified input), approve and remember (echo a `suggestions` entry with destination `localSettings` back in `updatedPermissions`, which writes `.claude/settings.local.json`), reject, suggest alternative (deny with guidance), redirect via streaming input. https://code.claude.com/docs/en/agent-sdk/user-input
51. For slow humans: if a user may take longer than your process can stay alive, register a `PreToolUse` hook returning the `defer` decision so the process can exit and resume later from the persisted session. A `PermissionRequest` hook can send Slack/email/push notices. An earlier step can allow or deny a call before `canUseTool` runs (deny rules, permission mode, allow rules are checked first); use a `PreToolUse` hook to police calls that run without your callback. In Python, a dummy `PreToolUse` hook is needed to keep the stream open for `can_use_tool`. https://code.claude.com/docs/en/agent-sdk/user-input
52. `AskUserQuestion` limits: 1 to 4 questions per call, 2 to 4 options each, `header` max 12 characters; not available in subagents spawned via the Agent tool. https://code.claude.com/docs/en/agent-sdk/user-input
53. Audit trail: with end-user identity set as `OTEL_RESOURCE_ATTRIBUTES` (for example `enduser.id`, `tenant.id`), the events `tool_decision`, `tool_result`, `mcp_server_connection`, `permission_mode_changed` become a per-user audit trail (log records prefixed `claude_code.`). https://code.claude.com/docs/en/agent-sdk/observability

### 1E. Tool and integration layer: MCP boundary, auth, sandbox, egress (added 2026-11, deepening)

Source for items 54 to 59: https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization unless another URL is shown.

54. MCP authorization is OPTIONAL. For HTTP transports implementations SHOULD follow it; for STDIO transports they SHOULD NOT and should take credentials from the environment. The MCP server is an OAuth 2.1 resource server; the MCP client is an OAuth 2.1 client; a separate authorization server issues tokens.
55. Discovery: MCP servers MUST implement OAuth 2.0 Protected Resource Metadata (RFC 9728) with an `authorization_servers` field; an unauthenticated request gets `401` with a `WWW-Authenticate: Bearer resource_metadata="..."` header (optionally `scope="..."`), or clients fall back to `/.well-known/oauth-protected-resource`. Clients register by Client ID Metadata Documents (preferred when supported), pre-registration, or Dynamic Client Registration.
56. Token rules: clients MUST send the `resource` parameter (RFC 8707) in authorization and token requests; MUST use PKCE with the `S256` method and refuse to proceed if `code_challenge_methods_supported` is absent; MUST send `Authorization: Bearer <access-token>` on every HTTP request and NEVER in the URI query string. Servers MUST validate that tokens were issued for them (audience) and MUST NOT accept or pass through any other tokens. Invalid or expired tokens get HTTP 401; insufficient scope gets 403 with `error="insufficient_scope"` and a `scope` list (step-up flow).
57. Token passthrough is "explicitly forbidden": risks listed are circumvented security controls, broken audit trail, trust-boundary problems. If the MCP server calls an upstream API it uses a separate token from the upstream authorization server. https://modelcontextprotocol.io/specification/2025-11-25/basic/security_best_practices
58. Other MCP risks and mitigations from the best-practices page: confused deputy (MCP proxy servers with a static client ID MUST get per-client consent); SSRF during OAuth discovery (block private ranges such as `10.0.0.0/8`, `169.254.0.0/16` cloud-metadata, use an egress proxy such as Smokescreen); session hijacking ("MUST NOT use sessions for authentication", use non-deterministic session IDs bound to user, key like `<user_id>:<session_id>`); local server compromise (show exact command, sandbox, prefer `stdio`); scope minimization (small initial scope, escalate through `WWW-Authenticate` challenges, no wildcard scopes). https://modelcontextprotocol.io/specification/2025-11-25/basic/security_best_practices
59. Agent SDK hosting advice: put authentication at a gateway in front of the agent container (the agent should receive pre-authenticated requests); keep tool credentials out of the agent environment and route outbound calls through a proxy that injects keys. https://code.claude.com/docs/en/agent-sdk/hosting
60. Secure deployment guide: threat is prompt injection or model error; use security boundaries, least privilege, defense in depth. Isolation options table: sandbox runtime (good, very low overhead), Docker containers (setup dependent), gVisor (excellent, medium/high overhead), VMs such as Firecracker (excellent, high overhead). Sandbox runtime (https://github.com/anthropics/sandbox-runtime) uses `bubblewrap` on Linux and `sandbox-exec` on macOS with a domain-allowlist proxy; limits: shares the host kernel and does no TLS inspection (domain fronting possible). https://code.claude.com/docs/en/agent-sdk/secure-deployment
    Docker kernel sharing (re-read 2026-11-27, Containers section of the same page): "Containers provide isolation through Linux namespaces. Each container has its own view of the filesystem, process tree, and network stack, while sharing the host kernel." The gVisor section adds: "Standard containers share the host kernel ... This means a kernel vulnerability could allow container escape." Table row: Containers (Docker) isolation strength "Setup dependent", overhead Low, complexity Medium. https://code.claude.com/docs/en/agent-sdk/secure-deployment
61. Hardened container flags from the page: `--cap-drop ALL`, `--security-opt no-new-privileges`, `--read-only`, `--tmpfs /tmp:rw,noexec,nosuid,size=100m`, `--network none`, `--memory 2g`, `--pids-limit 600`, `--user 1000:1000`, workspace mounted `:ro`, proxy reached through a mounted Unix socket. Do not mount `~/.ssh`, `~/.aws`, `~/.config`; read-only code mounts can still expose `.env`, `.git-credentials`, `*.pem` and similar files. https://code.claude.com/docs/en/agent-sdk/secure-deployment
62. Credential proxy pattern: run a proxy outside the agent boundary that injects credentials, enforces a domain allowlist and logs every request; the agent never sees the key. Route with `ANTHROPIC_BASE_URL` (sampling calls only) or `HTTP_PROXY`/`HTTPS_PROXY`; options named: Envoy with `credential_injector`, mitmproxy, Squid, LiteLLM. Warning: inside the allowlist the agent can send data to any allowed domain. Cloud: private subnet with no internet gateway, firewall egress only to the proxy, minimal IAM, log traffic at the proxy. https://code.claude.com/docs/en/agent-sdk/secure-deployment
63. Multi-tenant isolation in one container: `settingSources: []` (TypeScript) / `setting_sources=[]` (Python), `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, per-tenant `CLAUDE_CONFIG_DIR`, per-tenant `cwd` on every `query()`, per-tenant egress rules at the proxy. https://code.claude.com/docs/en/agent-sdk/hosting

### 1F. RAG design depth (added 2026-11, deepening)

64. Contextual Retrieval: prepend chunk-specific context to each chunk before embedding (Contextual Embeddings) and before building the BM25 index (Contextual BM25). Reported top-20 retrieval failure rate (1 minus recall@20): 5.7 percent baseline; 3.7 percent with contextual embeddings (35 percent fewer failures); 2.9 percent with contextual embeddings plus contextual BM25 (49 percent); 1.9 percent after adding reranking (67 percent). Vendor-measured on Anthropic's own datasets. https://www.anthropic.com/news/contextual-retrieval
65. Design numbers from the same article: chunks "usually no more than a few hundred tokens" (cost example uses 800); retrieve top 150, rerank, pass top 20 to the model (20 beat 5 and 10); generating the contexts with prompt caching costs about $1.02 per million document tokens (one-off at index time); if the knowledge base is under 200,000 tokens (about 500 pages) put it all in the prompt instead of building RAG. https://www.anthropic.com/news/contextual-retrieval
66. Citations: the API has a Citations feature (`/v1/messages`), eligible for ZDR and HIPAA, and a `search_results` content source. The citations page itself was not opened in this run. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
67. The Anthropic web fetch tool summary notes sizes for budgeting: an average web page (10 kB) is about 2,500 tokens, a 100 kB documentation page about 25,000, a 500 kB PDF about 125,000. https://platform.claude.com/docs/en/about-claude/pricing

### 1G. Memory design (added 2026-11, deepening)

68. Memory tool: `tools` entry `{"type": "memory_20250818", "name": "memory"}` (the name must be `memory`, no input schema). It is client-side: Claude sends `tool_use` requests with a `command` and your app executes them against storage you control under a `/memories` prefix. Commands: `view` (directory listing 2 levels deep, or file with line numbers; optional `view_range`), `create`, `str_replace`, `insert` (after `insert_line`, 0 = top), `delete`, `rename`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
69. Error strings to copy: `"The path {path} does not exist. Please provide a valid path."`, `"Error: File {path} already exists"`, `"No replacement was performed, old_str `{old_str}` did not appear verbatim in {path}."`; return errors with `is_error: true` on the `tool_result`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
70. Memory safety: validate every path (a path like `/memories/../../secrets.env` must be rejected), canonicalise with `pathlib.Path.resolve()` and `relative_to()`, watch URL-encoded `%2e%2e%2f`, cap file size and `view` output, expire old files, strip sensitive data before writing. The API adds a system instruction telling Claude to view `/memories` first and to "ASSUME INTERRUPTION" because context may reset. Python/TypeScript ship `BetaLocalFilesystemMemoryTool` for local testing. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
71. Memory vs context: memory pairs with context editing (clears tool results client-side) and compaction (server-side summary near the window limit); "memory preserves the information that must survive summarization". Memory tool is ZDR-eligible and HIPAA-eligible because you hold the data. Multisession pattern: an initializer session writes a progress log and feature checklist; later sessions read them first and update them at session end. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
72. Memory in the Agent SDK is file based: `CLAUDE.md` memory files at `~/.claude/CLAUDE.md` (user) and the working directory (project); auto memory at `~/.claude/projects/<project>/memory/` loads regardless of `settingSources` (disable with `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`). https://code.claude.com/docs/en/agent-sdk/hosting

### 1H. Reliability: fallback, degraded modes, SLOs, load shedding (added 2026-11, deepening)

73. HTTP errors: 400 `invalid_request_error`, 401 `authentication_error`, 402 `billing_error`, 403 `permission_error`, 404 `not_found_error`, 409 `conflict_error`, 413 `request_too_large`, 429 `rate_limit_error`, 500 `api_error`, 504 `timeout_error`, 529 `overloaded_error` ("The API is temporarily overloaded"; can occur on high traffic across all users). Error body has `type`, `error.type`, `error.message` and `request_id`. For long requests use streaming. https://platform.claude.com/docs/en/api/errors
74. Server-side fallback (beta, header `anthropic-beta: server-side-fallback-2026-07-01`, parameter `fallbacks`, simplest value `"default"`): when a safety classifier declines a request the response is a normal 200 with `stop_reason: "refusal"` and `stop_details.category`; with `fallbacks: "default"` the API retries on the model Anthropic recommends for that category, and where none is recommended the refusal stands. Claude Haiku 5.5 has no server-side fallback (use SDK middleware or a manual retry). `fallbacks` is rejected inside batches. This is a refusal fallback, NOT an outage or provider failover. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback (first part of a 71 KB page read)
75. Google SRE overload chapter: load shedding rejects work by criticality (`CRITICAL_PLUS`, `CRITICAL`, `SHEDDABLE_PLUS`, `SHEDDABLE`; batch jobs default to `SHEDDABLE_PLUS`); per-customer quotas under global overload; graceful degradation means serving less accurate or less complete answers (for example searching "a small percentage of the candidate set"); client-side adaptive throttling tracks `requests` and `accepts` over two minutes with default multiplier 2x. https://sre.google/sre-book/handling-overload/
76. Retry discipline from the same chapter: at most three attempts per request; a per-client retry budget that continues only while the retry ratio is below 10 percent (cuts worst-case amplification from about 3X to about 1.1X); retry only at the layer directly above the failing one; when a large subset of backends is overloaded do not retry. The page does not mention jittered backoff. https://sre.google/sre-book/handling-overload/
77. Cost circuit breaker ingredients that exist as product features: your own organization or workspace spend limit (HTTP 400 when reached), workspace rate limits, `max_turns`, tool-result size caps. A sharp usage ramp can itself return 429 (`ramp_limit_exceeded`). https://platform.claude.com/docs/en/api/rate-limits
78. Not found in official docs opened here: a documented cross-provider or cross-region failover recipe for Claude, SLO guidance for LLM agents, and a documented "degraded mode" design. Platforms that serve Claude are listed (Claude API, Claude Platform on AWS, Claude Models on Google Cloud, Amazon Bedrock, Microsoft Foundry), and Bedrock and Google offer global and regional endpoint types, with a 10 percent premium for regional or multi-region endpoints. See section 7 for what is advice only. https://platform.claude.com/docs/en/about-claude/pricing

### 1I. Observability specifics (added 2026-11, deepening)

79. Agent SDK telemetry: the SDK runs the Claude Code CLI, which has OpenTelemetry built in; enable with `CLAUDE_CODE_ENABLE_TELEMETRY=1` plus exporters `OTEL_TRACES_EXPORTER`, `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER` (use `otlp`; do not use `console` through the SDK). Traces are beta and need `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`. Export intervals default to 60 s for metrics and 5 s for traces and logs; lower them for short tasks. Export errors fail silently unless `CLAUDE_CODE_OTEL_DIAG_STDERR=1`. https://code.claude.com/docs/en/agent-sdk/observability
80. Span names: `claude_code.interaction` (one agent-loop turn), `claude_code.llm_request` (model, latency, token counts), `claude_code.tool` with children `claude_code.tool.blocked_on_user` and `claude_code.tool.execution`, `claude_code.hook`. Subagent spans nest under the parent's `claude_code.tool` span. `session.id` is on spans by default. The SDK injects W3C `TRACEPARENT` and `TRACESTATE` so the agent run joins your application's trace. https://code.claude.com/docs/en/agent-sdk/observability
81. Content is off by default. Opt-in flags: `OTEL_LOG_USER_PROMPTS=1`, `OTEL_LOG_TOOL_DETAILS=1`, `OTEL_LOG_TOOL_CONTENT=1` (tool output truncated at 60 KB), `OTEL_LOG_RAW_API_BODIES` (full request and response JSON). Tag agents with `OTEL_SERVICE_NAME` and `OTEL_RESOURCE_ATTRIBUTES` (for example `service.version`, `deployment.environment`). https://code.claude.com/docs/en/agent-sdk/observability
82. OpenTelemetry GenAI semantic conventions: the old opentelemetry.io pages say they moved to https://github.com/open-telemetry/semantic-conventions-genai (the repo describes "spans, metrics, and events for GenAI clients, MCP"). Agent spans doc is marked "Development" status. Span `create_agent` named `create_agent {gen_ai.agent.name}` (kind `CLIENT`); `invoke_agent` / `invoke_workflow` span named `{gen_ai.operation.name} {gen_ai.agent.name}` (kind `INTERNAL`); `plan` span. Attributes: `gen_ai.operation.name` (required), `gen_ai.agent.name`, `gen_ai.agent.id`, `gen_ai.conversation.id`, `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.finish_reasons`; opt-in content attributes `gen_ai.input.messages`, `gen_ai.output.messages`, `gen_ai.system_instructions`, `gen_ai.tool.definitions`. Only `error.type`, `server.address`, `server.port` are Stable. https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md
83. Claude API/Managed Agents have their own OpenTelemetry export (beta, `/v1/organizations/telemetry_destinations`, ZDR-eligible, not HIPAA-eligible); the page is https://platform.claude.com/docs/en/manage-claude/opentelemetry and was only seen as a link. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
84. Online eval sampling and alerting: the opened Anthropic pages give no sampling rate or alert thresholds. What the earlier-cited multi-agent article gives: full production tracing, LLM judge on a rubric, start with about 20 queries (items 13 and 14). Rate-limit monitoring: the Console Usage page charts hourly maximum uncached ITPM, your limit and the cache rate. https://platform.claude.com/docs/en/api/rate-limits

### 1J. Data governance and compliance in design (added 2026-11, deepening)

85. Retention default: conversation content is "not retained by default" on the Claude API; exceptions are Covered Models (Fable and Mythos families) which require 30-day retention; stateful features keep data (Batch 29 days, Files until deleted, code execution containers up to 30 days, Managed Agents sessions until you delete them). Flagged content may be kept up to 2 years regardless of arrangement. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
86. Arrangements: Legacy ZDR (request via sales, per organization) and HIPAA readiness (signed BAA, enabled in Console, permanent, enforced per organization; non-eligible features return `400 invalid_request_error`; use separate organizations for HIPAA and non-HIPAA work). Prompt caching, memory tool, citations, structured outputs (schema cached up to 24 hours; no PHI in schemas) are eligible; Batch, Files, MCP connector, code execution, Managed Agents are not. https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
87. Data residency: `inference_geo: "us"` applies a 1.1x price multiplier on Claude 4.6 and later (older models return 400 if the parameter is sent); default `"global"`. Rate limits are shared across `inference_geo` values. Bedrock and Google (Google managed) have independent regional pricing. https://platform.claude.com/docs/en/about-claude/pricing
88. Design links for module 15: tenant isolation settings (item 63), egress allowlist (item 62), audit events (item 53), memory expiry (item 70). Cross-link to 15.2 (Vertex), 15.3 (compliance) and 15.4 (enterprise architecture). https://code.claude.com/docs/en/agent-sdk/hosting

## 2. Setup facts

- No code, install, API key or cost is required. The exercise is a whiteboard or paper design in 40 minutes. (Own conclusion from the topic row; see section 7.)
- Optional: a model call for a practice check would need `ANTHROPIC_API_KEY` and a small cost; no source opened here for that. See 2.2 brief.

- (added 2026-11, deepening) Account and keys: `ANTHROPIC_API_KEY` from the Claude Console (https://platform.claude.com/docs/en/managed-agents/overview lists "A Claude API key from the Claude Console"). New users receive free credits to test the API (https://platform.claude.com/docs/en/about-claude/pricing). Exercises in the deepening need no code; the samples below are for reading.
- (added 2026-11, deepening) Current model IDs seen on the batch, memory and latency pages: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-fable-5`, `claude-opus-4-8`, `claude-haiku-4-5-20251001` (https://platform.claude.com/docs/en/build-with-claude/batch-processing and https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency).
- (added 2026-11, deepening) Agent SDK packages: Python import `claude_agent_sdk`, TypeScript package `@anthropic-ai/claude-agent-sdk` (names from https://code.claude.com/docs/en/agent-sdk/user-input). Runtime: Python 3.10+ or Node.js 18.14+ (https://code.claude.com/docs/en/agent-sdk/hosting). The exact install command lives on the quickstart page, which was not opened.
- (added 2026-11, deepening) API version header seen in examples: `anthropic-version: 2026-10-21` (https://platform.claude.com/docs/en/build-with-claude/batch-processing).
- (added 2026-11, deepening) OpenTelemetry for the SDK: set `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` (traces), `OTEL_TRACES_EXPORTER=otlp`, `OTEL_METRICS_EXPORTER=otlp`, `OTEL_LOGS_EXPORTER=otlp`, `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_ENDPOINT=<collector>` (https://code.claude.com/docs/en/agent-sdk/observability).

## 3. Reference code

Original brief: no code. The official diagrams in the Anthropic articles are images that the fetch tool could not render. Samples below were added 2026-11 during deepening.

### Sample A (added 2026-11, deepening): prompt caching with a top-level `cache_control`

Source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching

```python
response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    cache_control={"type": "ephemeral"},
    system="You are an AI assistant tasked with analyzing literary works. Your goal is to provide insightful commentary on themes, characters, and writing style.",
    messages=[
        {
            "role": "user",
            "content": "Analyze the major themes in 'Pride and Prejudice'.",
        }
    ],
)
print(response.usage.model_dump_json())
```

Unchanged (the page shows the snippet without `client = anthropic.Anthropic()`; assume the client exists). Not run.

### Sample B (added 2026-11, deepening): human approval callback in the Agent SDK (Python)

Source: https://code.claude.com/docs/en/agent-sdk/user-input

```python
async def can_use_tool(tool_name, input_data, context):
    print(f"Claude wants to use {tool_name}")
    approved = await ask_user("Allow this action?")

    if approved:
        return PermissionResultAllow(updated_input=input_data)
    return PermissionResultDeny(message="User declined")
```

Unchanged. `ask_user` is a stand-in the page says you replace with your own prompt UI; imports (`PermissionResultAllow`, `PermissionResultDeny` from `claude_agent_sdk.types`) come from the page's longer example. Not run.

### Sample C (added 2026-11, deepening): memory tool entry

Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool

```python
message = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2048,
    messages=[
        {
            "role": "user",
            "content": "Help me respond to this customer service ticket.",
        }
    ],
    tools=[{"type": "memory_20250818", "name": "memory"}],
)
```

Changed: removed the `print(message)` line and the `client = anthropic.Anthropic()` line shown above it on the page. Your app must still implement the `view`, `create`, `str_replace`, `insert`, `delete`, `rename` handlers. Not run.

## 4. Versions

No SDK or package is used. Checked 2026-11-25: the Anthropic articles above are undated in the fetch output; model names in them (Claude Opus 4, Sonnet 4) are older than current models, so numbers (90.2%, 15x) are historical results, not current benchmarks.

### Versions (added 2026-11, deepening; checked 2026-11-27)

- Models and prices: pages list Claude Fable 5.2, Mythos 5.2 (limited availability), Opus 5.5, Opus 5, Sonnet 5.5, Sonnet 5, Haiku 5.5 and older 4.x models. The numbers in item 10 of the original brief refer to Opus 4 and Sonnet 4, which the pricing page marks "retired, except on" some cloud platforms. https://platform.claude.com/docs/en/about-claude/pricing
- API version header in current examples: `anthropic-version: 2026-10-21`. Beta headers seen: `managed-agents-2026-04-01`, `server-side-fallback-2026-07-01`. https://platform.claude.com/docs/en/build-with-claude/batch-processing , https://platform.claude.com/docs/en/managed-agents/overview , https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
- MCP specification version used: 2025-11-25. https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
- OpenTelemetry GenAI conventions: "Development" status, now in the semantic-conventions-genai repository; no version number shown. https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md
- Agent SDK: version numbers appear only as feature gates (TypeScript SDK v0.3.268 for `suppressAlwaysAllowRule`, Python `claude-agent-sdk` 0.1.80 for `updated_permissions`); a current version number was not read. https://code.claude.com/docs/en/agent-sdk/user-input

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Building effective agents (Anthropic) | https://www.anthropic.com/engineering/building-effective-agents | Workflow vs agent, five patterns, ACI, when to use agents | 15.4 | 30 min | Essential |
| How we built our multi-agent research system (Anthropic) | https://www.anthropic.com/engineering/multi-agent-research-system | Orchestrator-worker, cost, effort scaling, evals, production state and deployment | 15.4 | 30 min | Essential |
| Effective context engineering for AI agents (Anthropic) | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | Context rot, compaction, notes, sub-agents, just-in-time retrieval | 15.4 | 25 min | Essential |
| How to Answer AI System Design Interview Questions (KDnuggets) | https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions | Seven-step interview framework, estimation, cost, failure modes | none | 15 min | Essential (community source) |

### Resources added 2026-11, deepening

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Pricing (Claude docs) | https://platform.claude.com/docs/en/about-claude/pricing | Per-model prices, cache multipliers, batch, tool and Managed Agents billing | none | 20 min | Essential |
| Rate limits (Claude docs) | https://platform.claude.com/docs/en/api/rate-limits | RPM/ITPM/OTPM, tiers, token bucket, 429 variants, headers | none | 20 min | Essential |
| Hosting the Agent SDK | https://code.claude.com/docs/en/agent-sdk/hosting | Subprocess model, session patterns, SessionStore, scaling, multi-tenant | 15.4 | 25 min | Essential |
| Securely deploying AI agents | https://code.claude.com/docs/en/agent-sdk/secure-deployment | Isolation options, credential proxy, egress, filesystem | none | 25 min | Essential |
| MCP authorization and security best practices | https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization | OAuth for MCP, token audience, confused deputy, SSRF (second page: .../basic/security_best_practices) | 5.x MCP basics | 40 min | Optional |
| Contextual Retrieval (Anthropic) | https://www.anthropic.com/news/contextual-retrieval | Hybrid retrieval, rerank numbers, when to skip RAG | none | 15 min | Essential |
| Memory tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool | Memory commands, path safety, pairing with compaction | none | 20 min | Optional |
| Handling overload (Google SRE book) | https://sre.google/sre-book/handling-overload/ | Load shedding, degradation, retry budgets | none | 25 min | Optional (community-grade, maintainer of SRE practice) |

## 6. Maturity

Established for the interview format (clarify, design, deep dive, trade-offs) and for the workflow patterns. Emerging for multi-agent design, effort-scaling rules and LLM-judge evals: guidance comes from vendor write-ups and changes quickly. The numbers (4x, 15x, 90.2%) are one vendor's measurements on one task type.

### Maturity of the added areas (added 2026-11, deepening)

- Established: caching, batch, rate limits and retry handling, OAuth-based MCP authorization (spec versioned), container isolation, load shedding and retry budgets.
- Emerging: Agent SDK hosting patterns and `SessionStore`, Managed Agents (beta), server-side fallback (beta), Contextual Retrieval numbers (vendor-measured), memory tool design.
- Experimental: OpenTelemetry GenAI agent conventions (Development status) and Claude Code trace spans (beta, "Span names and attributes may change").

## 7. Team advice, not from the docs

- A 40-minute plan is a suggestion, not documented: about 5 min clarify, 5 min estimate, 10 min sketch, 10 min deep dive, 10 min trade-offs, failures, evaluation.
- Make the learner defend each box with "what is the simplest thing that could replace this?" and use their own Project 1/2/3 decisions as evidence (links to 15.4 decision records).
- Practice prompts to use: support triage agent, code review agent, enterprise knowledge agent, QA platform. Score against a checklist: clarified, estimated, simplest design first, failure modes named, evaluation stated, security stated, cost stated.
- Do the estimate with simple round numbers and say assumptions aloud.
- Pull-together notes: pattern list (item 3), context techniques (16), cost multipliers (9), failure list (19), as one-page cheat sheet.

### Added 2026-11, deepening: own advice, not stated by any page

- Worked cost example (own arithmetic from item 22): an agent run with 50,000 input and 5,000 output tokens on Sonnet 5.5 costs 50,000 x $2 / 1e6 = $0.10 plus 5,000 x $10 / 1e6 = $0.05, so $0.15. At 1,000 runs a day that is $150 a day before caching. If 40,000 of the 50,000 input tokens are cache reads at $0.10 per MTok, input falls to 10,000 x $2 / 1e6 + 40,000 x $0.10 / 1e6 = $0.024 (plus any cache-write cost on the first call). Say assumptions aloud and re-check prices.
- Throughput check (own arithmetic): at 10,000 input tokens per run uncached and a 2,000,000 ITPM limit, the cap is about 200 runs a minute before output or request limits; cache reads do not count toward ITPM, which is why caching raises throughput. Check OTPM and RPM too and use the most restrictive.
- A cost circuit breaker is a design suggestion: count tokens per tenant per day in your own store and refuse or downgrade when over budget; the docs only give org and workspace limits.
- Idempotency: give each side-effecting tool call a key derived from run ID and step number and store it before acting, so a retried or replayed step does not repeat the action. Neither the Anthropic nor the Temporal page opened states this; it is standard engineering practice.
- Provider failover is not documented in the pages opened; if you propose it in an interview, say you would test the second model on your eval set first, because tokenizer, tool behaviour and refusal rules differ by model.
- Degraded-mode menu to offer: cached answer, smaller model, retrieval-only answer with citations, queue for later (Batch), human handoff. Mention which one you pick per failure and why.
- Interview structure for this deepening: add a "prices and limits" half-page and an "ops" half-page to the one-page cheat sheet. Canonical prompts with worked answers (audit item) were not sourced; they must be written by the course team, not cited.
- Mark all RAG numbers (35, 49, 67 percent) as one vendor's dataset; for ACL filtering and freshness no source was opened, so present them as design questions to ask ("who may see this chunk, and how stale may it be?").

## 8. Could not verify

- The datainterview.com playbook returned HTTP 429; the spawn08 and Exponent pages were not opened. Item 21 is search-snippet only.
- (Superseded 2026-11-27) 15.4 lesson.md now exists (lessons/15-cloud-compliance-leadership/15.4-enterprise-architecture/lesson.md) and is linked in lesson 6.3. Its names, in particular "reference architecture" and "decision record", have not yet been checked against this lesson's section 2.
- Publication dates of the Anthropic articles were not shown by the fetch tool.
- The KDnuggets "40 to 70%" saving claim is not independently verified.
- (Superseded 2026-11: current model IDs and pricing are now in sections 1A and 2.)

### Could not verify, added 2026-11 deepening

- ACL filtering of retrieved chunks, freshness/reindex strategy, hybrid-search fusion method (RRF) and chunking beyond the Contextual Retrieval article: no official page opened.
- Citations page (https://platform.claude.com/docs/en/build-with-claude/citations) was not opened; only its eligibility row was seen.
- OTel GenAI metric names (`gen_ai.client.token.usage` etc.): the opentelemetry.io pages only redirect to the new repository; the metrics file was not opened. Execute-tool span and client agent-invocation docs also not opened.
- Provider failover, multi-region failover recipe, SLO guidance and degraded modes for Claude: none found in official docs opened.
- Idempotency keys for the Messages API: not found in pages opened. Temporal Activities page not opened.
- Prompt caching page was cut off (155,417 characters, first 100,000 read); the remaining 55,417 (pre-warming, 1-hour details, troubleshooting) were not read. Refusals-and-fallback page (71 KB) only partly read, including client-side fallback and manual retry sections.
- Agent SDK quickstart (install command) and current SDK version numbers were not opened.
- Per-model TTFT and tokens-per-second numbers: not given on the latency page; Models overview not opened.
- Online-eval sampling rates and alert thresholds: no official source opened.
- A2A, Claude Code features as design options beyond the Agent SDK overview, and the Compliance API: not opened.
- Pricing, limits and model names can change; all were read on 2026-11-27 via WebFetch summaries.
- Any 40-minute-specific interview source: none found; time splits are from snippets only.
