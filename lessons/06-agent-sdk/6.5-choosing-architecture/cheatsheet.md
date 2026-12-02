# 6.5 Cheat sheet: Choosing the architecture (fixed workflow, single agent or multi-agent)

**What it is:** a method for picking the simplest design that works (single call, fixed workflow, single agent, multi-agent) and defending it in a short decision record (ADR).

**Maturity:** Mixed. Simplest-design rule and decision records = **Established** (ADRs date to 2011). Multi-agent orchestration = **Emerging** (Agent SDK is 0.x; subagent caps need Python SDK v0.2.127+).
**Code status:** the SDK sample is a learning prototype, "Not run by the content team".

## 1. Key terms

| Term | Meaning |
|---|---|
| Architecture | Who decides what happens next: your code or the model. |
| Workflow | LLMs and tools orchestrated through predefined code paths. Code decides the steps. |
| Agent | LLM dynamically directs its own process and tool use. Model decides the steps. |
| Rung | One step of the ladder: 1 single call, 2 fixed workflow, 3 single agent, 4 multi-agent (ladder is the content team's teaching device). |
| Subagent | Separate agent the lead (parent) agent starts for one piece of work. |
| Orchestrator-workers | Central LLM breaks down the task, delegates to workers, synthesises results. |
| Context window | Amount of text the model can hold at once. |
| ADR / AD | Architectural Decision Record / the justified design choice it captures. Collection = decision log. |
| Force | A fact pushing the decision one way. Forces can be in tension. |
| Trigger ("Reopen if") | Evidence that would reopen the decision (team advice). |

## 2. How it works

Count LLM steps, not code steps: "one call, then code checks, code saves" is still rung 1. Rung 2 = two or more LLM calls joined by your code.

```mermaid
flowchart TD
    A[New problem] --> B{One LLM call with context + examples enough?}
    B -- yes --> R1[Rung 1: single call]
    B -- no --> C{Steps writable before seeing input?}
    C -- yes --> R2[Rung 2: fixed workflow, pick 6.4 pattern]
    C -- no --> D{Wide, independent parts or too big for one context?}
    D -- no --> R3[Rung 3: single agent]
    D -- yes --> E{Value justifies token cost?}
    E -- no --> R3
    E -- yes --> R4[Rung 4: multi-agent]
```

Procedure: 1) state problem as facts (in, out, frequency, cost of wrong) 2) try rung 1 3) steps predictable? workflow 4) not predictable? one agent 5) multi-agent only for a named problem 6) check independence 7) check value vs cost 8) write ADR, Status "proposed" 9) measure, then "accepted".

Inside rung 4: lead plans, calls `Agent` tool per piece (prompt string carries the parent-to-subagent content), each subagent has fresh context, runs in parallel (background by default, `status: "async_launched"`), only its final message returns, lead synthesises and may delegate again.

## 3. Syntax and commands

```bash
pip install claude-agent-sdk    # Python 3.10+; key in ANTHROPIC_API_KEY
```

```python
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition, ResultMessage
options=ClaudeAgentOptions(
    allowed_tools=["Read", "Grep", "Glob", "Agent"],
    agents={"code-reviewer": AgentDefinition(
        description="Expert code review specialist. ...",   # required
        prompt="You are a code review specialist. ...",     # required
        tools=["Read", "Grep", "Glob"],                     # optional, read-only
        model="sonnet")},                                   # optional
```

```python
    env={
        "CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",
        "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "5",
    },
    max_budget_usd=5.0,
)   # then: print(f"{message.subtype}: ${message.total_cost_usd}")
```

- Detect delegation: `tool_use` block with `name` `"Agent"` (older versions `"Task"`; match both). Read the `tool_result` too.
- `model` accepts 'sonnet', 'opus', 'haiku', 'inherit' or a full model ID.
- Wrap single-shot `query()` in `try`/`except`: it raises after yielding an error result.

Nygard ADR layout (+ team additions):

```text
# ADR 1: <short noun phrase>
Status: proposed
Context:  (value-neutral facts)
Decision: We will ...
Rejected alternatives: (team advice)
Consequences: (positive, negative, neutral)
Reopen if: (team advice)
```

## 4. Decision rules

- Use a **single call** when retrieval + in-context examples are enough ("usually enough"); not when the task needs several dependent steps.
- Use **prompt chaining** when the task cleanly decomposes into fixed subtasks; not when the subtasks are unknown.
- Use **routing** when there are distinct categories better handled separately.
- Use **parallelization** for independent subtasks (speed) or multiple attempts (confidence); not when subtasks depend on each other.
- Use **evaluator-optimizer** with clear evaluation criteria and measurable value from refinement.
- Use a **single agent** when it is difficult or impossible to predict the number of steps; not when you can write the steps down.
- Use **multi-agent** for valuable tasks with heavy parallelization, info beyond one context window, or numerous complex tools (breadth-first); not when agents must share context, parts are dependent or mostly sequential (most coding tasks), or value does not justify cost.
- Write an ADR for architectural choices; skip it for trivial-to-reverse ones (one prompt's wording).
- Use a framework only if you understand its underlying code; start with the LLM API directly.

## 5. Common mistakes

- Start at multi-agent with no measured failure below -> start at lowest rung; name the measured failure or go down.
- "Parallel is faster" -> check independence first.
- Forgetting rung 1 -> list it in rejected alternatives, or test it.
- Agent when steps are known -> fixed workflow.
- Context that argues ("too rigid") -> rewrite as checkable facts; opinions go in Decision.
- Consequences with no negatives -> list positive, negative and neutral.
- Quoting 4x / 15x as a forecast -> one system's figures; order-of-magnitude warning, then measure.
- "accepted" before measuring -> keep "proposed" until a 6.4-style comparison.
- Vague delegation -> give objective, output format, tool guidance, boundaries; parent-to-subagent content is only the `Agent` tool's prompt string (the subagent also sees its own system prompt, project CLAUDE.md and tool definitions; not the parent's history).
- No limits on a multi-agent run -> set `max_budget_usd`, spawn depth, concurrency.
- Lead never delegates -> name the subagent in the prompt, clear `description`; also list `"Agent"` in `allowed_tools` (needed-ness is the lesson's inference, confirm in the stream).
- Hiding design behind a framework -> know what prompt is sent at each step.

## 6. Numbers and limits

- Agents ~4x tokens of chat; multi-agent ~15x (one Anthropic research system; multi-agent-research-system article). Token usage explained "80% of the variance" on BrowseComp.
- Effort scaling (same article): simple fact-finding 1 agent, 3-10 tool calls; comparisons 2-4 subagents, 10-15 calls each; complex research more than 10 subagents.
- `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` default 3 (1 stops nesting). `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` default 20 (limit returns `Concurrent subagent limit reached`). `max_budget_usd` no default (limit returns `Budget limit reached`, subtype `error_max_budget_usd`). Need Python SDK v0.2.127+ (subagents docs).
- ADR length: "one or two pages long" (Nygard). Each subagent's API cost counts toward `total_cost_usd`.
- (Updated 2026-11, deepening) Prices per MTok, input / output, as shown 2026-11-27: Sonnet 5.5 $2 / $10; Opus 5.5 $4 / $20; Haiku 5.5 $0.10 / $0.50 (prompts up to 100k tokens; $0.50 / $2.50 above); Haiku 4.5 $1 / $5; Opus 5 $5 / $25; Sonnet 4.6 $3 / $15. Cache read 0.1x (0.05x on Opus 5.5 and Sonnet 5.5); 5-min write 1.25x, 1-hour 2x; Batch 50% off. Claude 4.7+ tokenizer: about 30% more tokens for the same text. Tool system prompt 286 tokens (auto/none) on 5.5 models; web search $10 per 1,000. Re-check prices. (pricing page)
- Estimate method (our arithmetic): calls x (in tokens x in price + out tokens x out price) / 1M. Example on Sonnet 5.5: 10-turn agent, 20,000 in + 500 out per turn = about $0.45; 3-step workflow, 3,000 in + 400 out per step = about $0.03 (about 15x, invented numbers, not Anthropic's 15x).
- Model IDs from the brief: `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-haiku-5-5`, `claude-haiku-4-5-20251001`.
- Compounding error warning (our arithmetic, not a measurement): 0.95^10 is about 0.60.
- Managed Agents (beta, header `managed-agents-2026-04-01`): tokens plus $0.08 per session-hour (only while `running`); not ZDR or HIPAA BAA eligible. Example: 1-hour Opus 5.5, 50k in, 15k out = $0.58.
- Context rot is a gradient. Subagent summaries are roughly 1,000 to 2,000 tokens (context-engineering article).

## 6b. Added 2026-11, deepening: extra decision material

- **Non-functional criteria:** compounding errors ("higher costs, and the potential for compounding errors"), testability (measure and iterate), observability (ground truth each step, show planning steps, full tracing), stop conditions (e.g. max iterations), human checkpoints before high-stakes steps, blast radius and reversibility (our three-level scale suggest-only / act-with-approval / act-then-report is not a standard; no source defines autonomy levels).
- **Hybrids:** workflow outside + bounded agent inside one step; or agent outside with deterministic code as tools. Patterns "aren't prescriptive".
- **Context too big? Three answers:** compaction, just-in-time retrieval, subagents. Only splitting adds coordination cost. Ladder: trim tool results, compaction, JIT retrieval, one subagent, multi-agent.
- **Cognition counterpoint (June 12, 2025):** share context and full traces; actions carry implicit decisions; prefers a single-threaded linear agent (limit: context overflow). Both it and Anthropic treat shared context and dependencies as the deciding factor (our reading). Multi-agent debate = Emerging.
- **Surface is a separate choice:** Agent SDK (Claude Code's loop in your process), CLI (interactive), Client SDK (you write the loop or use the beta tool runner), Managed Agents (hosted, beta, long-running). See lesson 3.10 and topic 6.7.
- **Record formats:** Y-statement = "In the context of / facing / we decided for / and neglected / to achieve / accepting that". MADR 4.0.0 headings: Context and Problem Statement, Decision Drivers, Considered Options, Decision Outcome (Consequences, Confirmation), Pros and Cons of the Options, More Information.
- **Criteria table rows:** steps known, shared context, cost ceiling, latency ceiling, testability, blast radius, human checkpoint, observability. Pick the simplest column that meets every row.
- **Latency:** TTFT = time to first generated token. Levers: model choice, `effort` (e.g. `output_config={"effort": "low"}`), shorter output, streaming. No per-model speed numbers in the sources.
- **Not verified:** autonomy levels framework, a compounding-error study, TTFT/speed figures, MADR minimal/bare templates.
- **Added mistakes:** ignoring compounding errors; approval after damage or on every step; splitting for an unmeasured context problem; subagents that need shared context; stale prices or wrong tokenizer; treating the surface as the pattern.
- Added links: Cognition https://cognition.com/blog/dont-build-multi-agents ; context engineering https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents ; pricing https://platform.claude.com/docs/en/about-claude/pricing ; Managed Agents https://platform.claude.com/docs/en/managed-agents/overview ; MADR https://adr.github.io/madr/

## 7. Interview one-liners

1. **How do you choose the architecture?** Ask who decides next; climb from single call to workflow to agent to multi-agent only on a measured failure; measure afterward.
2. **Teammate wants multi-agent because "parallel"?** Parallel only helps for independent subtasks, and workflows can parallelize too; need wide work, over-context info or many tools, plus value over cost.
3. **What is in a good ADR?** Title, Status, Context (checkable facts), Decision ("We will"), Consequences (with negatives), plus rejected alternatives, relative cost, reopen trigger.
4. **Cost and risk of multi-agent?** ~15x chat tokens in Anthropic's system; failures: excess subagents, vague delegation, cascading changes, hard debugging; control with budget, depth, concurrency, explicit prompts, tracing.
5. **Agent works but a workflow might too?** If steps can be written first, prefer the workflow (predictable, cheaper); compare on cost, speed, correctness; record as proposed with a trigger.

## 8. Prerequisites, limits, alternatives and trade-offs

- Prerequisite: **6.4 Workflow and agent patterns** (four workflow patterns plus the free-running agent; you have compared a workflow with an agent on cost, speed, correctness). 6.4 rests on 6.1 (`query()`, `ClaudeAgentOptions`, `max_budget_usd`) and 2.3 (structured output). Subagents are not taught in 6.4; building a full multi-agent system is 6.6.

| Rung | You gain | You pay |
|---|---|---|
| Single call | Lowest cost and wait. | No several steps, no using one step's result in the next. |
| Fixed workflow | "predictability and consistency for well-defined tasks". | Cannot handle steps you did not write. |
| Single agent | Flexibility when steps cannot be predicted. | Latency and cost (~4x chat tokens in Anthropic's system). |
| Multi-agent | Parallel work, separate contexts, specialised prompts, restricted tools. | ~15x chat tokens in Anthropic's system, coordination failures, harder debugging. |

- Limits of the method: 4x/15x are from one system, not a forecast. The ladder is a simplification (real systems mix rungs, e.g. routing easy inputs to a single call). A record is only as good as its Context. The procedure does not replace measurement.
- **When not to use multi-agent:** pieces must share context or depend on each other; work is mostly sequential (most coding tasks); value does not justify token cost; only reason is "parallel is faster".
- **When not to use an agent at all:** you can write the steps down; one well-prepared call is enough.
- **When not to write an ADR:** choice is trivial to reverse (one prompt's wording).
- Alternatives: other ADR formats exist; the lesson teaches Nygard's five sections, plus Y-statement and MADR (see 6b). Other templates linked from the ADR repository were not read.

## 9. Links

- Building effective agents: https://www.anthropic.com/engineering/building-effective-agents
- How we built our multi-agent research system: https://www.anthropic.com/engineering/multi-agent-research-system
- Subagents in the SDK: https://code.claude.com/docs/en/agent-sdk/subagents
