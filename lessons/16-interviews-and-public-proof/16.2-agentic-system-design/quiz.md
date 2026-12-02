# 16.2 Quiz — self-check

22 questions, easy to hard: questions 1 to 10 are the original set, questions 11 to 16 were added in 2026-11 and questions 17 to 22 were added in the second deepening pass. Answer on paper first, then check the answers at the end. No code and no cost. Prices in questions 11 to 22 are the ones in lesson 4.5, read on 2026-11-27.

---

**1.** (Easy) What is the difference between a workflow and an agent?

**2.** (Easy) Name the five workflow patterns.

**3.** (Easy) Name the seven steps of the interview framework, in order. Which community source do they come from, and how much should you trust it?

**4.** (Easy) Which step does the community article call the most reported failure to skip?

**5.** (Medium) A task is well-defined and the steps are known in advance. Do you pick a workflow or an agent, and what is the general rule about complexity?

**6.** (Medium) Roughly how many tokens does an agent use compared with chat, and a multi-agent system? When quoting this, what two qualifiers must you give?

**7.** (Medium) Give three kinds of task for which multi-agent is a poor fit.

**8.** (Medium) Name the four techniques for keeping an agent's context small.

**9.** (Hard) An interviewer asks: "What if step 7 of 10 fails?" Give a strong answer, and say why "run it again from the start" is weak.

**10.** (Hard) You list "hallucination" and "prompt injection" as failure modes and move on. What did you leave out, and name the three other failure modes in the lesson's list of five?

**11.** (Medium, added 2026-11) A run uses 20,000 uncached input tokens and 4,000 output tokens on Claude Sonnet 5.5 ($2 input, $10 output per MTok). What does it cost? Then 16,000 of the 20,000 input tokens become cache reads at 0.05 times the input price. What is the new cost?

**12.** (Medium, added 2026-11) Your job gets HTTP 429 over and over, with no `retry-after` header. Which field do you read, and what are the two special values it can hold? What do you do for each?

**13.** (Hard, added 2026-11) You turned on prompt caching but `cache_read_input_tokens` is always 0 and there is no error. Give three possible causes.

**14.** (Hard, added 2026-11) A step in your agent sends an email. The SDK can re-send a request and a worker can replay step 7. How do you stop two emails, and what case does a "write the key before acting" record still not solve?

**15.** (Hard, added 2026-11) Name the three boundaries you say aloud for a secure agent deployment, and one thing an egress allowlist does not stop.

**16.** (Hard, added 2026-11) A teammate says: "We set `fallbacks: "default"` so the design survives a provider outage." Is that right? What does it do, and what would you design for an outage?

**17.** (Medium, added 2026-11, deepening) Anthropic's article gives a knowledge-base size under which you may skip RAG. What is it, what do you do instead, and what question about the users can still force you to build RAG?

**18.** (Medium, added 2026-11, deepening) Which of these Batch requests would be rejected, and why? (a) `custom_id` `"triage-001"` with `max_tokens` 512. (b) `custom_id` `"triage 002"`. (c) `custom_id` `"triage-003"` with `stream: true`. (d) `custom_id` `"triage-001"` again. Also: what discount does Batch give, and why should a user who is waiting not depend on it?

**19.** (Hard, added 2026-11, deepening) An MCP server over HTTP receives three requests: no token; a valid token that was issued for a different server; a valid token for this server that lacks the scope the tool needs. What does it return for each? And what must it do if it calls an upstream API on the user's behalf?

**20.** (Medium, added 2026-11, deepening) You enabled Agent SDK telemetry and no traces arrive, and nothing in the log shows an error. Name four settings to check, and the one that makes export errors visible.

**21.** (Hard, added 2026-11, deepening) You host the Agent SDK. Name the four session patterns. Which one needs a session store, how do you scale the long-running one, what does the store not mirror, and which event do you alert on?

**22.** (Hard, added 2026-11, deepening) A refund tool needs a person's approval, and the person may answer in hours. The approval callback "can stay pending indefinitely". What do you design? Which checks run before the callback, and what does that mean for a risky tool that is on an allow rule? How do you get a per-user audit trail?

---

## Answers

**1.** A workflow orchestrates LLMs and tools through predefined code paths, so your code decides the steps. An agent lets the LLM dynamically direct its own process and tool use, so the model decides the steps.

**2.** Prompt chaining, routing, parallelization (sectioning or voting), orchestrator-workers, evaluator-optimizer.

**3.** Clarify, estimate, sketch the architecture, deep dive, trade-offs, failure modes and observability, evolution. The source is a KDnuggets article, a community source. It is lower trust, so treat the steps as a useful habit and not a standard.

**4.** Clarify.

**5.** A workflow. Workflows suit well-defined tasks. Agents suit open-ended problems where steps cannot be predicted. The rule is to find the simplest solution possible and add complexity only when needed.

**6.** About 4x for an agent and about 15x for multi-agent. The qualifiers: these are one vendor's measurements on one task type, made with older models, so they are historical rough guides and not current benchmarks.

**7.** Any three of: tasks that need shared context across all agents, tasks with many dependencies, most coding tasks, low-value tasks given the token cost.

**8.** Compaction, structured note-taking, sub-agents that return condensed summaries, and just-in-time retrieval.

**9.** Strong: agents are stateful and errors compound, so save checkpoints and resume from step 7, and combine retry logic with letting the model adapt. Weak: restarting from the beginning throws away finished work and repeats its cost.

**10.** You did not say how you would detect each failure. The other three are provider outage, embedding drift and multi-tenant isolation. Each needs a detection method, ideally one from your own project.

**11.** First cost: 20,000 x $2 / 1e6 = $0.04 input, plus 4,000 x $10 / 1e6 = $0.04 output, so $0.08. With caching: 4,000 uncached input tokens cost $0.008, 16,000 cache reads cost 16,000 x $2 x 0.05 / 1e6 = $0.0016, and output stays $0.04. Total $0.0496, about $0.05. (The cache-write cost on the first call is ignored. Prices change, so say the date.)

**12.** Read `error.details.error_code` in the body. `enforced_spend_limit_reached` means the spend cap is reached. It has no `retry-after` header, and retries fail until 00:00 UTC on the first day of next month. Stop calling, alert a person, and use a degraded mode or handoff. `ramp_limit_exceeded` means usage is growing too fast. Slow down, raising traffic by at most one step per minute. A 429 with neither code is the ordinary rate limit: wait for `retry-after` if present, within a retry budget.

**13.** Any three of: the prompt is below the minimum cacheable size (512 tokens on Sonnet 5.5, Opus 5.5 and Haiku 5.5, 1,024 on Sonnet 5), because a shorter prompt runs uncached with no error; the prefix changes between calls (the order is tools, then system, then messages, and a change at one level invalidates it and everything after, so a change to tool definitions invalidates all three); no breakpoint was set where you meant one; the 5-minute lifetime expired between calls; per-request text was placed before the stable text instead of at the end. Check the usage fields to see which.

**14.** Give each side-effecting step a key made of run ID and step number, write it before acting, and return the stored result on a replay, so the email is not sent twice. The hole: if the process dies after the email is sent but before the record says `done`, the record stays `pending`. You cannot tell whether the email went out. A strong answer sends that step to a person or checks the outside system, and passes the key to a downstream system that can honour it. (The Anthropic pages opened for the lesson do not describe an idempotency key for Messages calls, so this is standard practice and not a documented feature.)

**15.** Who may call the agent (authentication at a gateway), what the agent may reach (sandbox plus an egress allowlist), and what the agent never holds (keys, kept in a proxy that injects them). An allowlist does not stop the agent sending data to any domain that is on the list. The sandbox runtime also shares the host kernel and does no TLS inspection, so domain fronting is possible.

**16.** Not right. Server-side fallback (beta, `fallbacks`) applies when a safety classifier declines a request: the response is a normal 200 with `stop_reason: "refusal"`, and `"default"` retries on the model Anthropic recommends for that category. It is a refusal fallback and not an outage or provider failover. It is also rejected inside batches. For an outage, design separately: retries within a budget (at most three attempts, retry ratio under 10 percent), load shedding by criticality, a degraded-mode menu (cached answer, smaller model, retrieval-only answer, queue, handoff), and a test of any second model on your evaluation set first. No official page opened for the lesson gives a failover recipe.

**17.** Under about 200,000 tokens (about 500 pages). Put the whole base in the prompt and skip RAG, ideally with prompt caching so repeat reads are cheap. The question: who may see which document? One shared cached prompt cannot serve people with different access, and filtering retrieved chunks can. No page was opened that gives an access-filtering recipe, so say it is a design question you would ask, not a documented fact. Growth past the line and a cold cache (default life 5 minutes) can also change the answer.

**18.** (b) is rejected: the `custom_id` must match `^[a-zA-Z0-9_-]{1,64}$` and a space is not allowed. (c) is rejected: `stream: true` is not supported in a batch. (d) is rejected: `custom_id` values must be unique (if (a) and (d) are in the same batch, the repeated id is the problem). (a) alone is fine. The discount is 50 percent on input and output tokens. A waiting user should not depend on it because most batches finish within an hour and up to 24 hours is allowed. Batch also has no fast mode, no `fallbacks` and no ZDR.

**19.** No token: 401 with `WWW-Authenticate: Bearer resource_metadata="..."`, so the client can find the authorization server. Token for a different server: 401, because the server must validate that the token was issued for it (audience) and must not accept any other token. Missing scope: 403 with `error="insufficient_scope"` and a `scope` list, which starts a step-up flow. For an upstream API, use a separate token from the upstream authorization server. Token passthrough is explicitly forbidden (circumvented controls, broken audit trail, trust-boundary problems). The client must send the token in the `Authorization` header on every request and never in the query string.

**20.** Check: `CLAUDE_CODE_ENABLE_TELEMETRY=1`; the exporters set to `otlp` and not `console` (`OTEL_TRACES_EXPORTER`, `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER`); `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`, because traces are beta; and `OTEL_EXPORTER_OTLP_ENDPOINT` pointing at the collector (with `OTEL_EXPORTER_OTLP_PROTOCOL` as in the lesson). Export errors fail silently unless `CLAUDE_CODE_OTEL_DIAG_STDERR=1`. For short tasks also lower the export intervals (defaults 60 s for metrics, 5 s for traces and logs). Any four of the first group are acceptable.

**21.** Ephemeral (one container per task), long-running (a container holds many sessions), hybrid (ephemeral containers that hydrate with `resume: sessionId` plus a `sessionStore`) and multi-agent container. The hybrid pattern requires the store. Scale long-running by pinning each session to one container with consistent hashing on `sessionId`. `SessionStore` mirrors transcripts only, not `CLAUDE.md` or working-directory files. Alert on the `{ type: "system", subtype: "mirror_error" }` event, because a failed mirror write does not stop the query. Without a store, transcripts are lost on container restart or scale-down.

**22.** Use a `PreToolUse` hook that returns `defer`, so the process can exit and resume later from the persisted session, and use a `PermissionRequest` hook to send a Slack, email or push notice. Decide the no-answer policy (reminder, then handoff). The refund write tool also needs an idempotency key per run and step. Order of checks: deny rules, permission mode and allow rules run before `canUseTool`. So a risky tool that matches an allow rule never reaches your callback: police those calls with a `PreToolUse` hook, and keep the refund tool off the allow list. For an audit trail, set `enduser.id` and `tenant.id` in `OTEL_RESOURCE_ATTRIBUTES`, and the events `tool_decision`, `tool_result`, `mcp_server_connection` and `permission_mode_changed` become a per-user trail.
