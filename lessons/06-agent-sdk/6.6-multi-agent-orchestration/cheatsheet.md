# 6.6 Cheat sheet: Multi-agent orchestration (lead + workers, handoffs, parallel work)

**What it is:** one lead agent (your `query()` call) hands focused subtasks to worker subagents defined in code, each running in its own context, and combines their final reports. Maturity: **Emerging** (Python `claude-agent-sdk` 0.2.189 on a 0.x line, checked 2026-11-25). Code samples are learning prototypes, **not run by the content team**.

## 1. Key terms

| Term | Meaning |
|---|---|
| Lead / orchestrator | The agent your `query()` starts. Splits the job, hands out parts, combines answers. |
| Worker | A subagent: a separate agent instance spawned for a focused subtask. |
| Handoff | The lead passing a task to a worker by calling the `Agent` tool. |
| Brief | Text going down: the prompt string in the `Agent` tool call. The only channel down. |
| Report | Text coming up: the worker's final message only. |
| Contract | The agreed shape of the brief and the report. |
| `AgentDefinition` | Worker definition: `description`, `prompt` required. |
| `status` field | Lets a worker say "I could not do this". Team advice, not an SDK feature. |
| Background worker | Default. `Agent` call returns `async_launched`; report arrives in a later turn. |
| `parent_tool_use_id` | Carried by messages produced inside a worker, so your program can tell them from the lead's. |
| Partial result | Good worker's findings kept, failed worker named; the program does not pretend the job is complete. |

## 2. How it works

1. Your program calls `query()` with `agents`, `allowed_tools` incl. `"Agent"`, and limits.
2. Lead reads the task and worker `description`s; naming a worker in the prompt forces the choice.
3. Lead emits a `tool_use` block named `"Agent"` (older: `"Task"`) with `subagent_type` and the brief.
4. Worker starts fresh: own prompt + brief + CLAUDE.md + its tools. No lead history.
5. Worker runs its own loop; intermediate tool calls stay inside it.
6. Workers can run concurrently (background by default).
7. Only each worker's final message returns; the lead may summarize it unless told word for word.
8. Program gets `ResultMessage` (`result`, `subtype`, `is_error`, `num_turns`, `total_cost_usd`, `session_id`).
9. Your code validates the contract. The SDK does not.

```text
Lead:   your prompt + worker descriptions + short reports
Worker: its own prompt + the lead's brief + files it read   (files never enter the lead)
```

## 3. Syntax and commands

```python
from claude_agent_sdk import (
    query, ClaudeAgentOptions, AgentDefinition, ResultMessage, ToolUseBlock,
)
```

Worker definition (camelCase inside `AgentDefinition`):

```python
"ticket-reader": AgentDefinition(
    description="Reads support ticket files. ...",
    prompt="You read support tickets. ...\n" + CONTRACT,
    tools=["Read", "Grep", "Glob"],
    model="haiku",
    maxTurns=8,
),
```

Lead options (snake_case on `ClaudeAgentOptions`):

```python
options = ClaudeAgentOptions(
    allowed_tools=["Read", "Grep", "Glob", "Agent"],
    agents=WORKERS,
    env={"CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",
         "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "5"},
    max_budget_usd=1.0,
)
```

Detect handoffs (match both names):

```python
if isinstance(block, ToolUseBlock) and block.name in ("Task", "Agent"):
    print(f"Handoff to: {block.input.get('subagent_type')}")
```

Report contract and code check:

```python
{"status": "ok" or "failed", "findings": [strings], "error": null or a string}
if not isinstance(part, dict) or part.get("status") != "ok":
    failed.append(name)
```

Resume a worker: capture `session_id`, parse `agentId: <id>` from the `Agent` result text, run a second `query()` with `resume=session_id`, same `agents`, agent ID in the prompt.

Other `AgentDefinition` fields: `disallowedTools`, `skills`, `memory`, `mcpServers`, `initialPrompt`, `effort`, `permissionMode`, `background`.
Other ways to define workers: `.claude/agents/*.md` files; built-in `general-purpose`. Code-defined wins on a name clash.
Tool sets from docs: read-only `["Read","Grep","Glob"]`; tests `["Bash","Read","Grep"]`; edit `["Read","Edit","Write","Grep","Glob"]`.
Install: `pip install claude-agent-sdk`, Python 3.10+, `ANTHROPIC_API_KEY` in shell (SDK does not load `.env`).

## 4. Decision rules

- Use multi-agent when subtasks are independent and parallel and worth the extra tokens; not when agents need the same context or subtasks depend on each other (coding has fewer parallel subtasks than research).
- Use a single agent when your 6.5 decision record cannot name a parallel, independent split.
- Use the code-defined `agents` option for SDK apps; use `.claude/agents/` files when workers should also be reusable from Claude Code.
- Use model-led orchestration when you want the plan to adapt; use code orchestration (`asyncio.gather(..., return_exceptions=True)`) when you want predictability. Code orchestration is team advice, not the docs' pattern.
- Name the worker in the prompt when the lead keeps doing the work itself.
- Ask for reports "word for word" when exact text matters.
- Give `Bash` to a worker only if it needs it.
- Start with one lead and two workers; add more only if the decision record justifies it.

## 5. Common mistakes (mistake -> fix)

- `"Agent"` in `disallowed_tools` by mistake -> remove it (leaving it out of `allowed_tools` does not block handoffs).
- `max_turns` inside `AgentDefinition` (`TypeError`) -> use `maxTurns`; `ClaudeAgentOptions` stays snake_case.
- Thin brief -> include objective, paths, output format, boundaries.
- Lead does the work itself -> name the worker, sharpen `description`.
- No `tools` on a worker -> always set it (else inherits all).
- No `max_budget_usd` or no `try`/`except` around `query()` -> set the cap, wrap the loop.
- Trusting the lead's summary -> word-for-word reports plus a `status` check in code.
- Reading the first `Agent` result as the report (`async_launched`) -> tell the lead to wait for the report; do not set `background=True` (it forces background).
- Matching only `"Agent"` -> match `"Task"` too.
- Unlimited retries -> retry rule in lead task, `maxTurns`, budget cap.
- Multi-agent for dependent work -> go back to the 6.5 record.

## 6. Numbers and limits

| Item | Value | Source |
|---|---|---|
| Tokens vs chat | agent ~4x, multi-agent ~15x | research-system article |
| Parallel speedup | 3 to 5 parallel subagents together with parallel tool use, up to 90% less research time | research-system article |
| `max_budget_usd` | default no limit; counts worker requests; ends with `error_max_budget_usd`; single-shot `query()` raises | sdk-subagents |
| `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` | default 20; error `Concurrent subagent limit reached` | sdk-subagents, sub-agents |
| `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` | default 3 layers; `1` stops nested workers | sdk-subagents, sub-agents |
| `maxTurns` | worker output returned marked partial; needs Claude Code v2.1.246+ | sdk-subagents |
| Caps apply to | Python SDK v0.2.127+ | sdk-subagents |
| Removed from workers | `AskUserQuestion`, `Workflow`, `ScheduleWakeup`, others | sub-agents |

Model precedence: per-invocation `model` > definition `model` > `CLAUDE_CODE_SUBAGENT_MODEL` > main model.

## 7. Failure modes (what the lead gets)

Failures, what the lead gets: API error with text -> partial output "cut off"; API error with nothing -> `Agent terminated early due to an API error`; `maxTurns` -> partial; cannot do task -> whatever the final message says (hence `status`).

## 8. Interview one-liners

- **One handoff?** Lead calls `Agent` (needs no approval) with a prompt string; worker starts fresh with its prompt, the brief, tools, CLAUDE.md; only its final message returns.
- **Contract?** Brief (objective, output format, tool/source guidance, boundaries) down; fixed report shape (`status`, `findings`, `error`) up; enforced by parsing in code, not by asking.
- **Worker fails?** Know the failure kinds; safeguards are retry rule, `maxTurns`, `max_budget_usd`, caps, `try`/`except`; return a partial result, not a confident answer.
- **When not multi-agent?** Shared context or dependent subtasks; ~15x tokens as reported; measure `total_cost_usd` against a single agent.
- **Parallel by the model?** Adaptive but not guaranteed; the docs show no way to force it, so verify by counting `Agent` calls per lead message and via `parent_tool_use_id`; alternative is `asyncio.gather` in your code.
- **Handoff vs delegate?** Claude SDK workers always return to the lead; transfer of control is another vendor's pattern.
- **Cost per worker?** `total_cost_usd` and `model_usage` cover the tree, `usage` does not; split by separate `query()` calls or OTel `agent.name`.

## 9. Added in the 2026-11 deepening (quick facts)

**Handoff types.** SDK subagents = delegate-and-return (final message only back to the lead). Transfer of control (receiver owns the chat) is not in the Claude Agent SDK on the pages read; OpenAI Agents SDK has it (`transfer_to_<agent_name>`, `handoff()`, `input_filter`; `Agent.as_tool` = delegate-and-return). Agent teams (peer messaging, `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`) are Experimental and not available from the SDK or `-p`. Forks need Claude Code v2.1.302+; deny with `disallowed_tools=["Agent(fork)"]`.

**Parallel launch.** Concurrent workers are possible; two `Agent` calls in one turn are NOT guaranteed. Prompt for it, then count `Agent` tool-use blocks per lead message (`[2]` = parallel). Anthropic's own lead runs workers synchronously.

**Shared state.** Pass references (paths), not bulk. One owner per file; two writers overwrite. `isolation: worktree` (file-defined subagents) gives an isolated copy. Teams: task list (pending / in progress / completed, file-locked claiming) plus JSON mailboxes. Workflows: script variables. "Blackboard" = team framing, not in the docs.

**Disagreement.** No documented resolution method. Documented: voting and sectioning, competing hypotheses (teams), adversarial review and per-claim votes (workflows; unverifiable claims are listed "unverified", not refuted). Team advice: pick the rule first; reports carry `evidence` and `confidence`.

**Security.** Worker report is untrusted text. Scan (v2.1.210+) escapes tags and `Human:`/`Assistant:` lines, never removes text, does not stop a report steering Claude. Parent in `bypassPermissions` / `acceptEdits` / `auto` forces that mode on workers. Use `tools`, `disallowedTools` (`mcp__*` patterns), `PreToolUse` hook (deny holds even in bypass), `allowed_tools` + `permission_mode="dontAsk"`. Agents cannot relay consent. Prompts only steer; set the limits.

**Cost and reliability.**

| Field | Counts workers? |
|---|---|
| `usage` | No (top-level loop only) |
| `total_cost_usd` | Yes (client-side estimate, not billing) |
| `model_usage` | Yes, split by model |

No per-worker dollar field. Split cost by separate `query()` calls or OTel metrics (`query_source`, `agent.name`; names become `"custom"` unless `OTEL_LOG_TOOL_DETAILS=1`). Dedupe per-step usage by `message_id`. Timeouts: `maxTurns`; a stalled dynamic-workflow agent restarts from the same prompt (max 5; `stallMs`); for ordinary subagents only `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS` is documented, their restart behaviour not verified; no per-worker wall-clock field found. Resume keeps history, workflow-restart files stay changed, no idempotency guarantee: write check-before-write or use read-only workers. Hooks: `SubagentStart`, `SubagentStop`.

**OpenTelemetry (Experimental, beta).** Needs `CLAUDE_CODE_ENABLE_TELEMETRY=1`, an exporter, and `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` for traces. Worker spans nest under the parent `claude_code.tool` span; spans carry `agent_id` / `parent_agent_id` (v2.1.310+). SDK injects `TRACEPARENT`. Never use the `console` exporter. Silent export errors: `CLAUDE_CODE_OTEL_DIAG_STDERR=1`. Content is opt-in (`OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT`).

**Workflow tool (Emerging to Experimental, TypeScript SDK v0.3.149+; Python unverified).** Script holds the loop; API `agent()`, `pipeline()`, `parallel()`, `schema`. Failed agent = `null` inside `pipeline`/`parallel`, so `.filter(Boolean)`. Defaults: 16 concurrent agents (fewer on machines or containers with fewer CPUs), 1,000 agents per run, 4,096 items; no mid-run input. Resume replays; a Failed agent and all later ones rerun. More tokens than conversation: try a small slice.

**Evaluation signals.** Start with about 20 real queries; grade final state, not the exact process; grade the lead's task division too; one LLM judge call with a 0.0-1.0 score plus pass/fail was most consistent (Anthropic). Code signals: `subagent_type`, `parent_tool_use_id`, `num_turns`, `subtype`, `model_usage`. Detail in module 9.

**Not verified:** swarm handoff in the Claude SDK, conflict-resolution method, Python `Workflow`, per-worker timeout and cost fields, Python `model_usage` keys, span nesting under parallel workers.

## 10. Links (all Essential unless noted)

- SDK subagents: https://code.claude.com/docs/en/agent-sdk/subagents
- Claude Code custom subagents: https://code.claude.com/docs/en/sub-agents
- Anthropic multi-agent research system: https://www.anthropic.com/engineering/multi-agent-research-system
- Observability (OpenTelemetry): https://code.claude.com/docs/en/agent-sdk/observability
- Track cost and usage: https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Run agents in parallel: https://code.claude.com/docs/en/agents.md
- Dynamic workflows (Optional): https://code.claude.com/docs/en/workflows.md
- Agent teams (Optional): https://code.claude.com/docs/en/agent-teams.md
- OpenAI Agents SDK handoffs (Optional, contrast): https://openai.github.io/openai-agents-python/handoffs/
