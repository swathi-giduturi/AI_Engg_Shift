# Cheat sheet: 16.2 System design for agentic systems

**What it is:** a way to design an agentic system on a whiteboard in 40 minutes and defend each trade-off, using the simplest design that works.

Maturity: interview format and workflow patterns are **Established**. Multi-agent design, effort-scaling rules and LLM-judge evaluation are **Emerging**. The worked design is a **learning prototype**; nobody has built or measured it. Framework steps come from a community source (KDnuggets, lower trust).

## 1. Key terms

| Term | Meaning |
|---|---|
| Workflow | LLMs and tools orchestrated through predefined code paths. Your code picks the steps. |
| Agent | The LLM directs its own process and tool use. The model picks the steps. |
| Augmented LLM | The building block: an LLM plus retrieval, tools and memory. |
| Prompt chaining | Sequential LLM steps, optional programmatic checks between. |
| Routing | Classify an input, send it to a specialised task or model. |
| Parallelization | Subtasks at once (sectioning) or same task several times (voting). |
| Orchestrator-workers | Central LLM decides subtasks at runtime, delegates, combines. |
| Evaluator-optimizer | One LLM generates, another critiques, in a loop. |
| Context rot | Recall declines as context grows (finite "attention budget"). |
| ACI (agent-computer interface) | The agent's tools and how they are described. Deserves as much effort as the prompt. |
| Poka-yoke tool | Arguments changed so mistakes are harder (e.g. absolute file paths only). |
| Checkpoint | Saved point in a run that can be resumed from. |
| Rainbow deployment | Traffic shifts gradually old to new so running agents are not disrupted. |
| LLM judge | A model that scores another model's output. |
| Evaluation gate | Blocks a release that scores below a set level. |

## 2. How it works: the 7 steps (community framework) and 40-minute plan

```mermaid
flowchart LR
    A["Clarify ~5"] --> B["Estimate ~5"] --> C["Sketch ~10"] --> D["Deep dive ~10"] --> E["Trade-offs, failures,<br/>eval, evolution ~10"]
```

1. **Clarify:** users, one finished task, what runs without a person, limits, sensitive data. Decide workflow vs agent.
2. **Estimate:** tokens/sec, context size, embedding volume, cost per call, peak QPS. Round numbers, assumptions aloud.
3. **Sketch:** simplest design first, name the pattern; agent only where steps are unpredictable; give each agent a stopping condition.
4. **Deep dive:** one or two components (tools, context plan, state and recovery).
5. **Trade-offs:** state aloud; cost and latency are first-class.
6. **Failure modes and observability:** name each, say how you detect it.
7. **Evolution:** A/B prompt tests, evaluation gates, gradual model migration.

Default boxes to draw, then remove what is not needed: input layer, safety and PII, orchestrator, retrieval, model, post-LLM guardrails, response streaming, observability. The 40-minute split is the content team's suggestion, not documented.

## 3. Syntax and commands

The exercise needs no code, install or API key. The lesson has short reading samples (cost estimator, caching call, approval callback, memory tool) that were not run. Names to know are in section 9. The only other named artifact is a notes file outside the context window:

```text
NOTES.md   (structured note-taking, written by the agent outside the window)
```

Subagent brief (four required parts):

```text
objective | output format | tool guidance | task boundaries
```

Effort-scaling rules (written into the lead's prompt):

```text
simple fact-finding: 1 agent, 3-10 tool calls
direct comparison:   2-4 subagents, 10-15 calls each
complex research:    more than 10 subagents
```

Estimate pattern (lesson worked example): assumed 2,000-token chat baseline per ticket; single agent about 4x = about 8,000 tokens per ticket; multi-agent about 15x = about 30,000 tokens per ticket. The baseline and load are assumed; 4x and 15x come from Anthropic's research system.

## 4. Decision rules

- Use a **workflow** when the task is well-defined; not when steps cannot be predicted.
- Use an **agent** when open-ended, step count unpredictable and you trust the model's decisions; not for well-defined tasks.
- Use **multi-agent** for breadth-first queries with independent directions and high value; not for shared context, many dependencies, most coding tasks, or low-value tasks.
- Use **routing** when most requests are routine; accept that a wrong route sends a hard case down the cheap path.
- Use **compaction / notes / sub-agent summaries / just-in-time retrieval** to keep context small; keep tools to "a minimal viable set".
- For every box ask "what is the simplest thing that could replace this?" If you cannot say why it fails, remove the box.

## 5. Common mistakes

- Skip Clarify -> spend the first block on questions.
- Start with multi-agent -> draw the simplest design first.
- No estimate -> round numbers, assumptions aloud, apply 4x / 15x as rough guides.
- Quote numbers as current facts -> give source and limits, say you would measure.
- Agent with no stopping condition -> add a maximum iterations cap.
- Vague subagent delegation -> objective, output format, tool guidance, boundaries.
- No effort scaling -> write scaling rules (early failure: 50 subagents for simple queries).
- Ignore context growth -> name a context technique.
- Evaluate the path -> evaluate the end state.
- Name failures without detection -> add a detection method for each.
- Restart on failure -> resume from checkpoints.
- "It is best practice" -> name the simpler alternative and give evidence from your projects.

## 6. Numbers and limits (all one vendor, one task type, older models: Claude Opus 4 / Sonnet 4; historical, not current benchmarks)

- Agent about 4x chat tokens; multi-agent about 15x (multi-agent-research-system).
- 90.2%: Opus 4 lead with Sonnet 4 subagents beat single-agent Opus 4 on Anthropic's internal research eval (same source).
- Token usage alone explained 80% of performance variance on BrowseComp (same source).
- Context beyond 200,000 tokens is truncated, so the lead saves its plan to memory (same source).
- Start evaluation with about 20 real queries (same source).
- "Routing usually saves 40 to 70%" when 60 to 80% of requests are routine: **unverified**, KDnuggets claim.
- 45-minute interview hint (about 5-7 min clarify, 7-8 min safety/eval/failures): search snippets only, pages not opened.

## 7. Interview one-liners

- **First five minutes of "design a support triage agent"?** Do not draw. Clarify users, finished task, autonomy, limits, sensitive data; then say you will draw the simplest design first.
- **Workflow, agent or multi-agent?** Workflow for well-defined tasks; agent (about 4x tokens, errors compound) for open-ended; multi-agent (about 15x) only for breadth-first, high-value work. Simplest solution possible.
- **Pick a box: what could replace it?** Name the box, a real simpler alternative, why it fails (estimate, data, requirement), and own evidence; remove it if the simpler one suffices on the eval set.
- **Ten minutes left?** Trade-offs aloud, five failure modes each with detection (hallucination, prompt injection, provider outage, embedding drift, multi-tenant isolation), eval plan (about 20 queries, LLM judge, end state, human testing), evolution.
- **Context overflow or failure at step 7 of 10?** Context is a budget (context rot): compaction, notes, sub-agent summaries, just-in-time retrieval. Checkpoint and resume, retry plus model adaptation, hard iteration cap, tracing. Never restart from the start.

## 8. Links

- https://www.anthropic.com/engineering/building-effective-agents (workflow vs agent, five patterns, ACI; Essential, 30 min)
- https://www.anthropic.com/engineering/multi-agent-research-system (orchestrator-worker, cost, effort scaling, evals, production; Essential, 30 min)
- https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions (seven-step framework; Essential, community source, 15 min)
- https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents (context rot, compaction, notes, sub-agents, just-in-time retrieval; Essential, 25 min)

## 9. Added 2026-11 (deepening): money, runtime, safety, ops

Prices read 2026-11-27; re-check before quoting. Sources: Claude pricing, rate-limits, prompt-caching, batch, errors, Agent SDK hosting / user-input / observability / secure-deployment pages, MCP spec 2025-11-25, Contextual Retrieval, memory tool, Google SRE handling-overload. Full URLs are in lesson.md section 10.

**Prices per MTok (in / out):** Sonnet 5.5 $2 / $10; Haiku 5.5 $0.10 / $0.50 (up to 100,000-token prompts); Opus 5.5 $4 / $20; Opus 5 $5 / $25; Haiku 4.5 $1 / $5.

```text
cost = input_tokens x price_in + output_tokens x price_out        (per 1e6)
50,000 in + 5,000 out on Sonnet 5.5 = $0.10 + $0.05 = $0.15
```

**Cost levers**

- Cache: write 1.25x (5 min) or 2x (`"ttl": "1h"`); read 0.1x (0.05x on Sonnet 5.5, Opus 5.5). 5-min pays after 1 read, 1-hour after 2. Min prompt 512 tokens (1,024 on Sonnet 5). Order `tools` > `system` > `messages`; a tools change invalidates all. Check `cache_read_input_tokens`.
- Batch: 50% off; `custom_id` `^[a-zA-Z0-9_-]{1,64}$`; most done in 1 h, expire at 24 h, results 29 days; no stream, fast mode, `fallbacks`; not ZDR.
- Tiering: Haiku simple, Sonnet most, Opus hardest.
- Budgets: `max_tokens`, `max_turns` (no session timeout in SDK), workspace limits; per-tenant daily token budget is your own design.

**Limits:** RPM / ITPM / OTPM per model class, token bucket (bursts can trip). Cache reads do not count toward ITPM. Sonnet 5.5 Start: 4,000 RPM / 2M ITPM / 400K OTPM. 429 variants: `enforced_spend_limit_reached` (no `retry-after`, stop) vs `ramp_limit_exceeded` (wait at least `retry-after`, hold traffic where requests succeed, then raise by at most one step per minute; start scheduled or bulk jobs at a low rate; rate-limits page). Own spend limit gives 400.

**Latency:** no TTFT numbers in docs. Levers: faster model, shorter prompt, `max_tokens`, streaming; fast mode up to 2.5x output speed at premium price, not in Batch.

**Runtime**

- Agent SDK: one session = one `claude` subprocess; transcripts lost on restart without a `SessionStore`. Patterns: ephemeral, long-running, hybrid (`resume` + store), multi-agent container. Pin sessions by hashing `sessionId`.
- `error_max_turns` ends a run; no per-subagent deadline; fan-out can hit rate limits.
- Building blocks: Agent SDK (embed the loop), Client SDK (write the loop), Managed Agents (beta, hosted, $0.08 per running session-hour, no Batch discount, no ZDR/HIPAA), CLI (interactive).
- Durable execution (Temporal): replay history after crash, resume where it stopped. Idempotency per step is your own advice: key = run ID + step, written before acting.
- SDK retries up to 2 times (3 attempts); mid-stream errors are not retried.

**Human in the loop:** `canUseTool` / `can_use_tool` returns allow (with `updatedInput`) or deny (message shown to Claude); can stay pending forever; `PreToolUse` hook with `defer` to exit and resume; `PermissionRequest` hook to notify. `AskUserQuestion`: 1-4 questions, 2-4 options, header max 12 chars, not in subagents.

**Tools and security**

- MCP auth is optional: HTTP SHOULD use OAuth 2.1, STDIO should not. Bearer header only, never the query string. PKCE `S256`, `resource` parameter, audience check, no token passthrough. 401 vs 403 `insufficient_scope`.
- Gateway auth in front of the container; keys in a credential proxy; egress allowlist (agent can still leak to allowed domains).
- Isolation: sandbox runtime (low overhead), Docker, gVisor, Firecracker VM (high). Container flags: `--cap-drop ALL`, `--read-only`, `--network none`, `--pids-limit 600`.
- Multi-tenant: `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, per-tenant `CLAUDE_CONFIG_DIR` and `cwd`.

**RAG (one vendor's data):** under 200,000 tokens, skip RAG. Top-20 failure 5.7% baseline, 3.7% contextual embeddings, 2.9% plus contextual BM25, 1.9% plus rerank. Retrieve 150, rerank, pass 20. ACL filtering and freshness: not verified, ask in Clarify.

**Memory:** tool `memory_20250818`, name `memory`, commands `view create str_replace insert delete rename`, client-side under `/memories`. Validate paths with `resolve()` + `relative_to()`. Memory survives summarisation; pair with compaction.

**Reliability:** errors 400 401 402 403 404 409 413 429 500 504 529; log `request_id`. `fallbacks` is a refusal fallback (beta header `server-side-fallback-2026-07-01`), not outage failover. SRE: at most 3 attempts, retry ratio under 10%, retry one layer up, shed by criticality. Degraded modes (advice): cached answer, smaller model, retrieval-only, queue, human. No documented failover, SLO or degraded-mode recipe for Claude was found.

**Observability:** `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` (traces), exporters `otlp`. Spans `claude_code.interaction`, `.llm_request`, `.tool`, `.hook`. Content off by default. `CLAUDE_CODE_OTEL_DIAG_STDERR=1` shows export errors. GenAI conventions are "Development" status. Audit: `enduser.id`, `tenant.id`. No sampling rate or alert thresholds in docs; state yours as guesses.

**Governance:** content not retained by default; Batch 29 days; Managed Agents, Batch, Files, MCP connector, code execution are not ZDR/HIPAA eligible; caching, memory tool, citations are. `inference_geo: "us"` = 1.1x.

**Extra failure mitigations:** injection - sandbox, least privilege, proxy, approvals. Outage - retry budget, degrade, checkpoint. Spend cap - stop and alert. Replay - idempotency key. Cross-tenant - per-tenant config plus ACL test.

## 10. Scoring checklist (content team's advice)

Score each practice answer (support triage agent, code review agent, enterprise knowledge agent, QA platform) on seven points:

- [ ] Clarified
- [ ] Estimated
- [ ] Simplest design first
- [ ] Failure modes named
- [ ] Evaluation stated
- [ ] Security stated
- [ ] Cost stated
