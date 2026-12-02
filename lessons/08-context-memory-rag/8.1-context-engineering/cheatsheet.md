# 8.1 Context Engineering — Cheat Sheet

## 1. What it is and maturity

**What it is:** curating what goes into the model's window on every turn (budget it, trim, load on demand, clear, compact) so a long task finishes instead of hitting the wall or getting worse before it (context rot).

Maturity: principles **Established**; API features (context editing, compaction) **Emerging** (beta); `PreCompact` hook blocking/auto-firing **Experimental** (unconfirmed); subagents **Emerging**; note-taking **Established** pattern, **Emerging** recipe; "agent harness" is a loose term. All code in the lesson is a learning prototype, "not run by the content team".

## 2. Key terms

| Term | Meaning |
|---|---|
| Context | Everything the model sees on one call. |
| Context engineering | Strategies for curating the optimal set of tokens at inference. |
| Context budget | A token limit you choose below the real window; act before you reach it. |
| Context rot | Accuracy and recall degrade as tokens grow, even inside a big window. |
| Trim at source | Your tool returns only the needed lines or fields. |
| Just-in-time retrieval | Keep identifiers in context; load data via tools when needed. |
| Context editing | Beta server-side clearing of old tool results. |
| Compaction | Replace older conversation with a summary. Lossy. |
| Structured note-taking | Agent writes notes outside the window (`NOTES.md`, progress file) and rereads them. |
| Subagent | Second agent with its own fresh window; only its final message returns. |
| Agent harness | Code around the model: runs the loop, supplies tools, decides what goes into each request (content team's working definition). |
| Initializer / coding agent | Session 1 sets up files and git; later sessions do one feature each. |

## 3. How it works

```text
request = system prompt + CLAUDE.md + tool defs + history (grows) + room for max_tokens
  fix 1 trim at source -> fix 2 load by identifier -> fix 3 clear old tool results -> fix 4 compact (last)
```

1. Send request; everything in it counts toward the window.
2. Read `usage`: `input_tokens` + cache read + cache creation + `output_tokens`.
3. Tools return trimmed results (identifiers, not contents).
4. Append assistant message and `tool_result`s. Check budget after appending.
5. Over budget: send compaction request (same `system`, `tools`, `messages`).
6. Check `stop_reason == "compaction"` first. Else no summary (still HTTP 200, empty `content`).
7. Rebuild `messages`: compaction block first, unchanged, summarized messages removed.
8. Continue with the beta header on every later request. Sum `usage.iterations` for true cost.

Multi-session: initializer creates `init.sh`, `claude-progress.txt`, feature list, git commit. Each session reads `git log --oneline -20` and progress file, does ONE feature, tests, commits, updates notes.

## 4. Syntax and commands

Budget measure:
```python
def context_tokens(usage):
    return (usage.input_tokens
            + (usage.cache_read_input_tokens or 0)
            + (usage.cache_creation_input_tokens or 0)
            + usage.output_tokens)
```

Clear old tool results (beta header `context-management-2025-06-27`):
```python
client.beta.messages.create(..., betas=["context-management-2025-06-27"],
  context_management={"edits": [{
    "type": "clear_tool_uses_20250919",
    "trigger": {"type": "input_tokens", "value": 50000},
    "keep": {"type": "tool_uses", "value": 5},
    "clear_at_least": {"type": "input_tokens", "value": 5000}}]})
```
Other params: `exclude_tools`, `clear_tool_inputs` (default false). Thinking: `clear_thinking_20251015` (list first). Check `context_management.applied_edits`.

On-demand compaction (beta `compact-2026-09-04`):
```python
summary = client.beta.messages.create(model=MODEL, max_tokens=4096, system=SYSTEM,
    betas=["compact-2026-09-04"], messages=history,
    compaction={"type": "summarize"})
if summary.stop_reason == "compaction":
    history = [{"role": "assistant", "content": summary.content}]
```
Optional `instructions` (non-blank, up to 16,384 chars) replaces the default summary prompt.

Threshold compaction: beta `compact-2026-01-12`, edit `{"type": "compact_20260112"}` in `context_management.edits`.

Agent SDK: `ClaudeAgentOptions(setting_sources=["project"], max_turns=30, ...)`; watch `SystemMessage` subtype `compact_boundary`; check `ResultMessage.subtype == "success"` before `result`. Manual: send `/compact`. Summary instructions go in CLAUDE.md.

Subagent:
```python
ClaudeAgentOptions(allowed_tools=["Read", "Grep", "Glob", "Agent"],
  agents={"log-reader": AgentDefinition(description="...", prompt="...",
          tools=["Read", "Grep", "Glob"])})
```
Memory tool: `{"type": "memory_20250818", "name": "memory"}` (files under `/memories`). Feature list JSON fields: `category`, `description`, `steps`, `passes`.

## 5. Decision rules

- Trim at source when your own tool returns too much; it keeps the prompt cache (team advice, not from the docs). Not when you don't control the tool.
- Load by identifier when data may never be needed; use a hybrid (little upfront, rest on demand).
- Clear old tool results when results were needed once and are now dead weight. Not when the agent must reread them and can't refetch (use `exclude_tools` or save facts first).
- Compact last: it loses information and costs a billed call. Not for short tasks that fit under budget (measure first).
- Put persistent rules in CLAUDE.md via `setting_sources`, not the first prompt.
- Compaction for long back-and-forth; note-taking for milestone work; subagents for big research. Often combined.
- Subagent for noisy or parallel work. Not for a small step: extra requests and handoff for no gain.
- Bigger window is not a fix; rot applies inside 1M windows.

## 6. Common mistakes

- Changing before measuring → log `usage` per turn first, one change at a time.
- Reading `input_tokens` alone → add both cache fields and output.
- Tool returns everything → return needed lines, cap them, say what was left out.
- Not checking `stop_reason` on compaction → use summary only if `"compaction"`.
- Leaving compaction block out, or leaving summarized messages in → block first, unchanged; remove exactly the summarized messages.
- `model_dump()` on the block (adds `text: null` and `citations: null`) → `to_dict()` or `model_dump(exclude_none=True)`.
- Compacting with an unanswered `tool_use` → append tool results first.
- Sending `compaction` with `context_management` → leave the latter off.
- Clearing a little, often (cache loss) → set `clear_at_least`.
- Rule only in first prompt → move to CLAUDE.md.
- Reading `result` without `subtype` → check `subtype`; `error_max_turns`/`error_max_budget_usd` have no `result`.
- Free-form notes the agent rewrites → JSON, change only `passes`.
- Assuming subagent knows parent context → put paths, errors, decisions in the `Agent` prompt string.
- Vague subagent report → list what to report in its `prompt`.
- No `"Agent"` in `allowed_tools`; matching only one name → include it; match `"Agent"` and `"Task"`.
- Using result before a background subagent reports (`async_launched`) → ask it to wait or set `background`.

## 7. Numbers and limits

- `clear_tool_uses_20250919` defaults: `trigger` 100,000 input tokens, `keep` 3 tool uses, `clear_thinking` `keep` 1 (context-editing docs, via lesson 3.9).
- Threshold compaction: `trigger` default 150,000 input tokens, minimum 50,000 (compaction-threshold docs, lesson section 7).
- Compaction `instructions`: max 16,384 characters (compaction-on-demand docs).
- Subagent report: often 1,000-2,000 tokens (context engineering article).
- Subagent limits: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` default 3; `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` default 20 (subagents docs).
- `max_turns` and `max_budget_usd` default to no limit (agent-loop docs).
- Many current models have 1M windows; others 200k (context-windows docs). Only Sonnet 4.5 and Haiku 4.5 have automatic context awareness.
- Overflow: input too large → 400 "prompt is too long"; input plus `max_tokens` too large (Claude 4.5 models and newer) → `stop_reason: "model_context_window_exceeded"`.
- Lab values (`BUDGET` 60,000; `COMPACT_AT_TOKENS` 2,500) are the team's own choices, not doc numbers.
- Versions checked 2026-11-25: `anthropic` 2.14.0, `claude-agent-sdk` 0.2.189. No prices in this lesson; use topic 2.6.

## 8. Interview one-liners

- **Agent fails on long tasks?** Measure `usage` per turn, find what fills the window (usually tool output), then trim, load on demand, clear, compact last.
- **What can go wrong with compaction?** It is lossy, costs a billed call, can fail silently with HTTP 200, and needs the block rebuilt correctly.
- **Clearing vs trimming?** Trimming is your code, and keeps the cache (team advice, not from the docs); clearing is server-side, breaks the cached prefix, so use `clear_at_least`.
- **Where does a whole-run rule go?** CLAUDE.md via `setting_sources`, re-injected every request; the first prompt can be summarized away.
- **Why use a subagent, and the downside?** Isolation: only a short report returns; but extra API cost and a vague report loses facts for good.

## 9. Links

- Effective context engineering for AI agents: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- Compaction on demand: https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
- How the agent loop works (Agent SDK): https://code.claude.com/docs/en/agent-sdk/agent-loop.md
