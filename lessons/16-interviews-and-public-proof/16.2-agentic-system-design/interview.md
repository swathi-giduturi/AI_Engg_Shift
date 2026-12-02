# 16.2 Interview questions — system design for agentic systems

Fifteen questions an interviewer may ask for an agent engineering role: five core questions, then five senior-level questions added in 2026-11, then five second-round senior questions added in the second deepening pass. They map to JD lines R1 (design and develop agents and multi-agent workflows) and R9 (document patterns and mentor engineers).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Use your own projects and 15.4 decision records as evidence: "in my project I measured ..." is stronger than a general statement. The facts in the notes come from the lesson. Numbers are one vendor's historical measurements, so say so when you quote them.

---

## Question 1 — "Design a support triage agent." What do you do in the first five minutes?

**A strong answer contains**

- You do not draw yet. You clarify: who the users are, what one finished task is, what the system may do without a person, the limits (speed, cost) and which data is sensitive.
- You use the answers to decide workflow or agent: well-defined routine work suits a workflow, open-ended work may suit an agent.
- You say aloud that you will draw the simplest design first.
- You mention the time plan and say that it is a suggestion.

**A common weak answer**

You start drawing boxes within a minute, with a lead agent and subagents, and discover later that the problem was different. The community article calls skipping Clarify the most reported failure.

---

## Question 2 — When would you use a workflow, a single agent, or multi-agent? What does each cost?

**A strong answer contains**

- Workflow: predefined code paths, for well-defined tasks. Name the pattern (chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer).
- Single agent: open-ended problems, steps cannot be predicted, and you can trust the model's decisions. About 4x chat tokens, and errors can compound.
- Multi-agent: breadth-first work with independent directions and high value. About 15x chat tokens. Poor fit for shared context, many dependencies, most coding tasks and low-value tasks.
- The numbers are one vendor's measurements on one task type with older models, so you would measure on your own task.
- The rule: the simplest solution possible, adding complexity only when needed.

**A common weak answer**

"Multi-agent is more powerful, so I would use it for anything complex." This ignores the cost (about 15x) and the poor-fit list. A second weak answer quotes "90% better" with no qualifier.

---

## Question 3 — Pick one box in your design. What is the simplest thing that could replace it, and why would that fail?

**A strong answer contains**

- A named box and its purpose, said in one sentence.
- A real simpler alternative, for example "send everything to one agent" for a router, or "route to a person" for an agent branch.
- The reason it fails, tied to a number or a requirement: the token estimate, the sensitive data, the cited-answer requirement.
- Evidence from your own work: a measurement, or a 15.4 decision record.
- Willingness to remove the box if the replacement turns out to be enough, and a statement of how you would check on an evaluation set.

**A common weak answer**

"It is best practice." This names no alternative and no evidence. It shows a box added by habit. The lesson calls it a common mistake.

---

## Question 4 — Your design is on the board and ten minutes remain. What do you still say?

**A strong answer contains**

- Trade-offs aloud, with cost and latency as first-class constraints. Example: the router saves tokens but a wrong route sends a hard case down the cheap path.
- Failure modes, each with a detection method: hallucination, prompt injection, provider outage, embedding drift, multi-tenant isolation.
- An evaluation plan: start with about 20 real queries, an LLM judge with a rubric, evaluate the end state and not the path, keep human testing.
- Security and cost in a sentence each.
- Evolution: A/B prompt tests, evaluation gates, gradual model migration, and what evidence would make you add complexity.

**A common weak answer**

Spending the time still drawing, then listing failure modes by name only, with no way to see them. A second weak answer says "I would test it a lot" with no plan.

---

## Question 5 — How do you keep a long-running agent from running out of context, and what if it fails half way?

**A strong answer contains**

- Context is a budget: context rot means recall declines as context grows.
- Name techniques and when to use each: compaction (clear old tool results is low risk), structured note-taking outside the window, sub-agents that return condensed summaries, just-in-time retrieval with lightweight references. Keep a minimal viable set of tools.
- Failure: agents are stateful and errors compound, so checkpoint and resume, not restart. Combine retry logic with letting the model adapt.
- A hard stop (maximum iterations) so a failing agent cannot loop forever.
- Tracing, so a failed run can be debugged.
- One example from your own project.

**A common weak answer**

"Use a model with a bigger context window." This ignores context rot and cost. A second weak answer is "retry from the start".

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 10 are the follow-ups a senior interviewer asks once the boxes are drawn. Prices and limits in the notes are from lesson 4.5, read on 2026-11-27. Say the date when you quote them, and say when something is your advice and not a documented fact.

---

## Question 6 — "What will this cost to run, and what limits will you hit?"

**A strong answer contains**

- The formula: input tokens x input price plus output tokens x output price, with tool definitions and tool results counted as tokens. A worked number with stated assumptions: for example 15,000 input and 5,000 output on Sonnet 5.5 is $0.08 a run.
- Paths compared in dollars per day, not only tokens: single agent against multi-agent against a routed design.
- The limits: RPM, ITPM and OTPM, check all three, name the binding one, remember the token bucket lets a burst trip a limit, and that cache reads do not count toward ITPM.
- Levers with their catches: caching (stable prefix, minimum size, silent miss, check the usage fields), Batch (50 percent off, not for a waiting user, no ZDR), tiering (a wrong route sends a hard case down the cheap path), budgets (`max_tokens`, `max_turns`, a per-tenant token counter that is your own code).
- Honesty: no source gives a latency budget with numbers, so you would measure time to first token and time per stage. Prices change, so you say the date.

**A common weak answer**

Ends at "16 million tokens a day" with no price, or quotes a price with no date, or says "we will use caching" without the minimum size or the stable-prefix rule.

---

## Question 7 — "The process dies at step 7 of 10, and step 7 sends an email. What happens?"

**A strong answer contains**

- State survives the crash: transcripts are lost on container restart unless a `SessionStore` is configured, and a session is one subprocess. Resume from a checkpoint and do not restart. Alert on `mirror_error`, because a failed mirror write does not stop the query.
- Durable execution as an option: another worker replays recorded history and resumes where it stopped. The Temporal page does not say anything about idempotency of activities, so you do not claim it.
- Side effects: the SDK can re-send a request and a replay can repeat a step, so the email tool must be safe to run twice. Key from run ID and step, written before acting. The honest limit: a `pending` record with no `done` is "unknown", so send it to a person or check the outside system.
- Stage limits: a turn cap, and your own wall-clock timer because the SDK has no per-subagent deadline.
- A person for the risky action: `can_use_tool`, and `defer` if the person is slow.

**A common weak answer**

"Restart the run" or "Temporal makes it exactly once". The first repeats finished work, and the second claims something the page does not say. A third weak answer is an idempotency key written after the action.

---

## Question 8 — "This agent calls customer systems and runs model-written actions. How do you secure it?"

**A strong answer contains**

- The threat: prompt injection or model error. Use security boundaries, least privilege and defence in depth.
- Three boundaries said aloud: who may call (authentication at a gateway), what it may reach (sandbox and egress allowlist), what it never holds (keys, in a credential proxy outside the boundary that injects them and logs requests).
- Isolation options with their trade-offs: sandbox runtime (good, very low overhead, shares the host kernel, no TLS inspection), Docker (setup dependent), gVisor (excellent, medium to high overhead), a microVM such as Firecracker (excellent, high overhead). Hardened container flags such as `--cap-drop ALL`, `--read-only` and `--network none`, and no mounting of `~/.ssh` or `~/.aws`.
- The limit of an allowlist: the agent can still send data to any allowed domain.
- If MCP is in the design: authorization is optional, but for HTTP follow OAuth 2.1 with audience-checked tokens, PKCE and the `resource` parameter; the bearer token goes in a header and never in the query string; token passthrough is explicitly forbidden; request small scopes and step up on a 403 with `insufficient_scope`.
- Multi-tenant: per-tenant settings, config directory, working directory and egress rules, and a cross-tenant test.
- Humans and audit: approval for money, deletes and outbound messages, and an audit trail with `enduser.id` and `tenant.id`.

**A common weak answer**

"We put it in Docker and use a system prompt that says not to leak data." No boundaries, keys still in the environment, no mention of what an allowlist does not stop.

---

## Question 9 — "The model API is overloaded for an hour, or you hit your spend cap. What does your system do?"

**A strong answer contains**

- Tell the errors apart: 529 overloaded, ordinary 429 (wait for `retry-after`), `enforced_spend_limit_reached` (no `retry-after`, retries fail until the first of next month, so stop and alert), `ramp_limit_exceeded` (slow the ramp).
- Retry discipline: at most three attempts, a retry budget that continues only while retries are under about 10 percent of requests (worst case about 1.1 times the load, not about 3 times), retry only one layer up, and no retries when a large part of the backend is overloaded.
- Load shedding by criticality, so live user work is kept and offline work is dropped first, and graceful degradation: a cached answer, a smaller model, a retrieval-only answer with citations, a queue (Batch) or a human handoff, with a choice per failure.
- Server-side fallback is a refusal fallback and not an outage failover. A second provider or model needs a test on your evaluation set first, because tokenizer, tool behaviour and refusal rules differ.
- What is not documented: a failover recipe, SLO guidance and a degraded-mode design for Claude. If you give an SLO, call it your own target to set after measuring.
- Detection: error rate in traces, `request_id` logged, the usage chart, and an alert on "no progress".

**A common weak answer**

"Retry with exponential backoff." That retries a spend cap forever, multiplies load in a storm, and has no degraded mode.

---

## Question 10 — "Would you build RAG here? And would you use the Agent SDK, the raw API, or Managed Agents?"

**A strong answer contains**

- RAG first question: if the knowledge base is under about 200,000 tokens, Anthropic's advice is to put it in the prompt, ideally with caching. Compare the cost on assumed numbers. Then the access question: who may see which chunk, because one shared cached prompt cannot serve people with different access. ACL filtering and freshness were not verified in any page, so you present them as questions you would ask.
- If RAG: contextual embeddings plus contextual BM25, retrieve about 150, rerank, pass about 20, with citations. The numbers (top-20 failure 5.7 percent down to 1.9 percent) are one vendor's datasets, so you would measure on your own questions.
- Building block: Agent SDK embeds Claude Code's agent loop in your own process, so you host and secure it. The Client SDK means you write the tool loop yourself. Managed Agents has Anthropic host the loop: beta, tokens plus a per-session-hour fee while running, no Batch discount, not ZDR or HIPAA eligible. The choice trades control, effort and data eligibility.
- Memory if the task spans sessions: memory tool is client-side with your own path checks, paired with compaction.

**A common weak answer**

"Use RAG with a vector database" with no check for the 200,000-token alternative, no access control, and quoting "67 percent better" as a general fact. For the second part, picking Managed Agents without noticing it removes ZDR and HIPAA eligibility.

---

## Second-round senior questions (added 2026-11, deepening)

Questions 11 to 15 push on the places a senior interviewer checks last: people in the loop, seeing the system run, hosting and tenants, integration trust, and judgement about what to leave out. As before, say the date when you quote a price or limit, and say when something is your advice and not a documented fact.

---

## Question 11 — "A person must approve each refund, but they may take hours. How does the agent behave?"

**A strong answer contains**

- The mechanism: the SDK approval callback (`can_use_tool`) pauses execution until it returns and "can stay pending indefinitely", so a slow person ties up a process.
- The design for slow people: a `PreToolUse` hook returning `defer`, so the process exits and resumes later from the persisted session (so the session store matters), plus a `PermissionRequest` hook for Slack, email or push notices.
- A policy for no answer: reminder, then handoff or expiry, said aloud and not left open.
- The order of checks: deny rules, permission mode and allow rules run before the callback, so a risky tool must not sit on an allow rule. Use a `PreToolUse` hook to police calls that skip the callback.
- The six response options (approve, approve with changes, approve and remember, reject, reject with an alternative, redirect) and the point that a deny message is shown to the model.
- The side effect: an idempotency key per run and step written before the action, and the honest `pending` case that goes to a person.
- Audit: `enduser.id` and `tenant.id` in `OTEL_RESOURCE_ATTRIBUTES` and the `tool_decision` events.

**A common weak answer**

"Block until the manager clicks approve." That holds a process open for hours, has no answer for nobody approving, and never says what happens to the session if the container restarts. A second weak answer puts the refund tool on an allow rule "for speed", which removes the approval entirely.

---

## Question 12 — "How will you know what this agent is doing in production, and what can you not see?"

**A strong answer contains**

- The mechanism: the Agent SDK runs the Claude Code CLI, which has OpenTelemetry built in. Settings: `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `otlp` exporters (not `console`), the beta flag for traces, a collector endpoint. Export errors fail silently without `CLAUDE_CODE_OTEL_DIAG_STDERR=1`, so you check that a trace arrives before you trust the silence.
- What a trace gives you: spans `claude_code.interaction`, `claude_code.llm_request`, `claude_code.tool` with `blocked_on_user` and `execution` children, and `claude_code.hook`. Subagent spans nest under the parent's tool span, `session.id` is on spans, and `TRACEPARENT` joins the run to your application trace. The point: tell a slow tool from a wait for a person.
- Privacy: content is off by default. Turn on prompt, tool detail or raw body logging only with a retention and access policy. The community advice agrees: log model versions and retrieval metadata with prompt hashes, not raw text.
- Evaluation online: the research-system method (full tracing, a rubric judge, human spot checks). No opened page gives sampling rates or alert thresholds, so you state yours as guesses and tune from traffic.
- The status: Claude Code spans are beta and the OpenTelemetry GenAI agent conventions are "Development", so pin versions and expect renames. Rate-limit monitoring uses the Console Usage chart of uncached ITPM and cache rate.
- Metric names for the GenAI conventions were not verified, so you do not recite them.

**A common weak answer**

"We log everything to a file and grep it." No trace structure, raw prompts in logs, and no plan for silent export failure. A second weak answer recites attribute names with confidence and no mention that the conventions are in "Development" status.

---

## Question 13 — "You host this on your own infrastructure for many tenants. Walk me through the runtime."

**A strong answer contains**

- The runtime model: `query()` spawns a `claude` CLI subprocess that owns a shell, a working directory and JSONL session files. One session is one subprocess, so size per session (the page's start point: 1 GiB RAM, 5 GiB disk, 1 CPU) and compute agents per host as (host RAM minus overhead) divided by the per-session ceiling.
- The four session patterns and when each fits. Hybrid needs the store. Long-running scales by consistent hashing on `sessionId`. Without a `SessionStore`, transcripts are lost on restart or scale-down. The store mirrors transcripts only, and `mirror_error` is the event to alert on.
- No built-in session timeout and no per-subagent deadline: a turn cap (`error_max_turns` ends the task), your own wall-clock timer, and fan-out sized to rate limits.
- Tenant isolation in one container: empty `settingSources`, auto memory off, per-tenant `CLAUDE_CONFIG_DIR` and `cwd` on every call, per-tenant egress rules at the proxy, plus a cross-tenant test.
- Cost sense: token cost "typically dominates container cost by an order of magnitude or more", so a minimal container is not the lever. Budgets per tenant are your own code.
- The alternative: Managed Agents hands the loop to Anthropic (beta, per-session-hour fee while `running`, no Batch discount, not ZDR or HIPAA eligible). You trade control and eligibility for less hosting work.

**A common weak answer**

"One container per tenant, autoscale it." No answer for lost transcripts on scale-down, no mention of what leaks between tenants in a shared container, and cost reasoning that focuses on container hours and ignores tokens.

---

## Question 14 — "Your agent will call an internal MCP server. How do you make that safe?"

**A strong answer contains**

- Authorization is optional in the spec. For HTTP transports follow it (OAuth 2.1: the MCP server is the resource server, a separate authorization server issues tokens). For STDIO, take credentials from the environment.
- Discovery and failure responses: Protected Resource Metadata, 401 with `WWW-Authenticate: Bearer resource_metadata="..."`, 403 `insufficient_scope` with a scope list for step-up.
- Token rules: audience validation (never accept a token issued for another server), PKCE with `S256`, the `resource` parameter, the bearer token in the header and never in the query string. Small scopes and no wildcards.
- Token passthrough is explicitly forbidden: the server uses its own separate upstream token.
- Other risks from the best-practices page and the mitigation for each: confused deputy (per-client consent), SSRF during discovery (block private ranges, egress proxy), session hijacking (sessions are not authentication, non-deterministic ids bound to the user), local server compromise (show the command, sandbox, prefer `stdio`).
- Containment at the agent: egress allowlist, keys in a proxy, and the honest limit that an allowlist does not stop sending data to an allowed domain.
- Content team's advice, not a sourced fact: treat tool descriptions and tool results as untrusted input. This ties to the sourced threat (prompt injection or model error) and the least-privilege principle, so give the agent only the tools the task needs.

**A common weak answer**

"Put an API key in the MCP server's config and give it to the agent." The key sits in the agent's environment, there is no audience or scope check, and the server may forward the same credential upstream.

---

## Question 15 — "This is a low-volume internal prototype. Which of these production layers would you cut, and what would make you add them back?"

**A strong answer contains**

- The principle: the simplest solution possible, adding complexity only when needed. A queue, a credential proxy, a session store, a router, a multi-agent split and a fallback model are each a cost.
- A trigger for each cut, said aloud: queue when sustained 429 or 529 errors appear or batch work must wait for limits; session store when a run must survive a restart; credential proxy and egress allowlist as soon as the agent touches sensitive data or takes model-written actions; router when routine and unusual work have clearly different cost; multi-agent only on breadth-first, high-value work with independent directions.
- What you do not cut at any size: a stopping condition on every agent, a cap on tokens and turns, idempotency for side effects, and secrets kept out of the agent's environment.
- Numbers behind the call: the estimate shows how far you are from rate limits (for example 40 RPM against 4,000 on the Start tier), so the queue is not justified yet.
- Honesty about evidence: the triggers are your judgement, not a documented rule, and you would revisit them with measured traffic.

**A common weak answer**

Either "I would build the full production architecture from day one" (no triggers, no estimate) or "none of it is needed for a prototype" (which skips the stopping condition, the idempotency key and the secret handling that matter at any size).

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own project.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
