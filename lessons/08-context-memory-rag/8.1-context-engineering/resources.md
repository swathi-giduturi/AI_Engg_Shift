# Resource brief: 8.1 Context engineering: budgeting, compaction, loading information only when needed, trimming tool results

Outcome: take an agent that fails on a long task and make it finish by changing only what goes into context. Prerequisites: 6.1, 2.6. JD: R3, R7, P3. Brief built 2026-11-25. Content-team note applied (corrected 2026-11-26): the "Early topics" note (TOPICS.md line 144, opened) names 8.1. It says 8.1 is built before Project 1 and must work with only modules 1-6 behind the learner, with no references to Project 1 or to later topics in its module as if already done. So later 8.x topics (for example 8.2 memory) may only be mentioned as forward-looking ("covered later in this module"). The 8.1 row's Extended scope (as relayed in the review fix list; the row itself was not re-read in this fix) adds context rot, the agent harness, structured note-taking and subagents as context isolation; context rot, note-taking and subagents are covered by key facts 2, 8, 13 and 28; the agent harness article was opened 2026-11-26 (key facts 32-35).

Reading note: pages were read through WebFetch, which returns a processed version. The context-editing page and the compaction-threshold page were longer than the tool read (first 100,000 characters only); their tails were not read. Statements below are only what the processed text said.

## 1. Key facts

1. Definition: context engineering is "the set of strategies for curating and maintaining the optimal set of tokens (information) during LLM inference." It treats the context window as a finite resource curated on every inference step. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
2. Context rot: as token count grows, accuracy and recall degrade. More context is not automatically better, so curating what is in context matters as much as how much space is available. https://platform.claude.com/docs/en/build-with-claude/context-windows
3. Everything in the request counts toward the window: the system prompt, every message in `messages` (including tool results, images, documents), and tool definitions. The output Claude generates (including thinking) counts too. https://platform.claude.com/docs/en/build-with-claude/context-windows
4. Each response reports consumption in `usage`. With prompt caching, input is split across `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`, and all three count toward the window. https://platform.claude.com/docs/en/build-with-claude/context-windows
5. Context window sizes: Claude Sonnet 5.5, Sonnet 5, Sonnet 4.6, Opus 5.5, Opus 5, Opus 4.8/4.7/4.6, Haiku 5.5 and the Fable/Mythos models have 1M tokens. Other Claude models have 200k. https://platform.claude.com/docs/en/build-with-claude/context-windows
6. Overflow: if the input alone exceeds the window, the API returns a 400 `invalid_request_error` ("prompt is too long"). On Claude 4.5 models and newer, if input plus `max_tokens` exceeds the window, the request is accepted and generation can stop with `stop_reason: "model_context_window_exceeded"`. https://platform.claude.com/docs/en/build-with-claude/context-windows
7. To estimate a request before sending, use the token counting API (`/v1/messages/count_tokens`). https://platform.claude.com/docs/en/build-with-claude/context-windows
8. Four techniques named by Anthropic's engineering article: compaction (summarize a conversation near the limit and start a new window with the summary), tool result clearing ("One of the safest lightest touch forms of compaction"), just-in-time retrieval (keep "lightweight identifiers" such as file paths or stored queries and load data at runtime through tools; a hybrid with upfront loading is recommended for many tasks), and structured note-taking (also called "agentic memory": notes kept outside the window, such as a to-do list or NOTES.md). Sub-agents with clean windows return condensed summaries, often 1,000-2,000 tokens. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
9. Agent SDK: the context window does not reset between turns. Everything accumulates: system prompt, tool definitions, conversation history, tool inputs and tool outputs. "Large tool outputs consume significant context." https://code.claude.com/docs/en/agent-sdk/agent-loop.md
10. Agent SDK context sources: system prompt (every request, small fixed cost); CLAUDE.md (session start via `settingSources`, full content every request but prompt-cached); tool definitions (every request for core built-ins such as Bash, Read, Edit; on demand for MCP tools via tool search); conversation history (grows each turn); skill descriptions (short summaries at start, full content only when invoked). https://code.claude.com/docs/en/agent-sdk/agent-loop.md
11. Agent SDK automatic compaction: when the window nears its limit, the SDK summarizes older history and keeps recent exchanges. It emits a `SystemMessage` with `type: "system"` and `subtype: "compact_boundary"` (TypeScript: `SDKCompactBoundaryMessage`). Specific early instructions may be lost, so persistent rules belong in CLAUDE.md (loaded via `settingSources`), which is re-injected on every request. https://code.claude.com/docs/en/agent-sdk/agent-loop.md
12. Agent SDK compaction controls: summarization instructions written in CLAUDE.md (section header is free-form); a `PreCompact` hook (receives a `trigger` field, `manual` or `auto`; the docs example use is archiving the full transcript); and sending `/compact` as a prompt string for manual compaction. https://code.claude.com/docs/en/agent-sdk/agent-loop.md
13. Agent SDK "keep context efficient" advice: use subagents (a subagent returns only its final response, so the main context grows by a summary), scope tools with the `tools` field on `AgentDefinition`, watch MCP server tool-schema costs (MCP tool search defers schemas by default), and use lower `effort` for routine tasks. https://code.claude.com/docs/en/agent-sdk/agent-loop.md
14. Agent SDK loop limits: `max_turns` / `maxTurns` (no limit by default) and `max_budget_usd` / `maxBudgetUsd` (no limit by default). Hitting them gives a `ResultMessage` with subtype `error_max_turns` or `error_max_budget_usd` and no `result` field. Other subtypes: `success`, `error_during_execution`, `error_max_structured_output_retries`. Check `subtype` before reading `result`. https://code.claude.com/docs/en/agent-sdk/agent-loop.md
15. Hooks run in your application process, not inside the agent's context window, so they do not consume context. A `PostToolUse` hook fires after a tool returns; `PreCompact` fires before compaction. https://code.claude.com/docs/en/agent-sdk/agent-loop.md
16. Context editing (API, beta): header `context-management-2025-06-27`, sent as `anthropic-beta` or via `betas=[...]` in SDKs. Config goes in a `context_management` object with an `edits` array. Editing is server-side; the client keeps the full unmodified history. https://platform.claude.com/docs/en/build-with-claude/context-editing
17. Strategy `clear_tool_uses_20250919` clears the oldest tool results when context passes a threshold; each cleared result is replaced with placeholder text. Parameters and defaults: `trigger` (100,000 input tokens; `{type: "input_tokens", value: N}` or `{type: "tool_uses", value: N}`); `keep` (3 tool uses; recent pairs kept, oldest removed first); `clear_at_least` (none; minimum tokens to clear, else the strategy is not applied); `exclude_tools` (none; tool names never cleared); `clear_tool_inputs` (`false`; if true, clears tool call parameters too). https://platform.claude.com/docs/en/build-with-claude/context-editing
18. Strategy `clear_thinking_20251015` manages earlier `thinking` blocks; parameter `keep` is `{type: "thinking_turns", value: N}` (default value 1 when the strategy is included) or `"all"`. If combined with other strategies, list it first in `edits`. https://platform.claude.com/docs/en/build-with-claude/context-editing
19. Clearing tool results invalidates cached prompt prefixes, so use `clear_at_least` to make clearing worth the cache loss. Response reports `context_management.applied_edits` (for example `cleared_tool_uses`, `cleared_input_tokens`). The count_tokens endpoint accepts the same config and returns `input_tokens` after clearing and `context_management.original_input_tokens` before. https://platform.claude.com/docs/en/build-with-claude/context-editing
20. Compaction overview: three ways to compact. On-demand (you decide when, via a request), at a token threshold (the API decides when input tokens reach your trigger), or your own summarizer. Docs say "Use on-demand compaction wherever it is available." https://platform.claude.com/docs/en/build-with-claude/compaction
21. On-demand compaction: beta header `compact-2026-09-04`; top-level request parameter `"compaction": {"type": "summarize"}`. The response has one `compaction` block (readable summary plus a `signature`) and `stop_reason` `"compaction"`, with no reply. Send the same `system` and `tools` as the rest of the conversation. You cannot combine `compaction` with `context_management` on one request. `max_tokens` caps the whole call, so allow several thousand tokens. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
22. Continuing after on-demand compaction: put the returned block first in `messages`, exactly as returned including `signature`, remove exactly the summarized messages, and send exactly one block on every later request with the beta header. Two silent mistakes: leaving the block out (Claude gets no summary) or leaving summarized messages after it (they are sent again). Errors: 400 `compaction_block_misplaced`, `compaction_signature_invalid`, `compaction_content_mismatch`, `compaction_nothing_to_summarize`; 529 `compaction_unavailable` (retry). https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
22b. Tool call pending: the page says "If the last `assistant` turn ends in a tool call with no result yet, the API rejects the request. Send that turn's tool results first." Its Errors table lists this as a plain 400 (no `compaction_` error code): cause "The last `assistant` turn ends in a tool call with no result yet", fix "Send that turn's tool results, then compact." The same paragraph says to leave out `stop_sequences`, structured-output `output_config.format` and a `tool_choice` of type `any` or `tool` on a compaction request (the API rejects them). https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand (sections "Request a summary" and "Errors", re-opened 2026-11-26)
23. A summary is produced only if the summarization call ends normally with text. Otherwise the response is still 200 with empty `content`, so check `stop_reason` first: `max_tokens` (summary cut off, resend with larger `max_tokens`), `model_context_window_exceeded` (no room, shorten `instructions` or messages), `tool_use` (model called a tool, tell it not to in `instructions`), `refusal` (continue without a summary), `end_turn` (no text, continue without a summary). https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
24. Custom summarization prompt: a non-blank `instructions` string (up to 16,384 characters) replaces the default prompt entirely. To decide when to compact, add `input_tokens` and `output_tokens` from the last response's `usage` (plus cache read and creation tokens if caching) and compare with a limit you choose below the context window. Images, documents and fetched URLs inside summarized messages are lost. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
25. Cost of compaction: the summarization call is billed like any request and appears in `usage.iterations` as a `compaction` entry. Top-level `input_tokens` and `output_tokens` are zero for that call, so sum across `usage.iterations` for true consumption. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
26. Threshold compaction: header `compact-2026-01-12`; edit `{"type": "compact_20260112"}` inside `context_management.edits`. Parameters: `trigger` (default `{"type": "input_tokens", "value": 150000}`, minimum value 50,000, only `input_tokens`), `pause_after_compaction` (default `false`; if true, response has `stop_reason: "compaction"`), `instructions` (default null; replaces the default prompt). The API drops all blocks before the last `compaction` block. If no summary is generated, `content` is null and the block is ignored. https://platform.claude.com/docs/en/build-with-claude/compaction-threshold (cut off; first 100,000 characters read)
27. Python serialization trap: if you use `client.messages` and serialize blocks yourself, `model_dump()` adds `text: null` and `citations: null` to the compaction block and the API returns 400. Use `to_dict()` or `model_dump(exclude_none=True)`. https://platform.claude.com/docs/en/build-with-claude/compaction-threshold
28. Memory tool (`{"type": "memory_20250818", "name": "memory"}`) supports just-in-time context: the agent records what it learns in files under `/memories` and reads them back on demand. It is client-side: your handler runs six commands (`view`, `create`, `str_replace`, `insert`, `delete`, `rename`). It pairs with context editing (Claude gets a warning as context nears the threshold, so it can save information first) and with compaction. Your handler must reject paths outside `/memories` (path traversal). https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool and https://platform.claude.com/docs/en/build-with-claude/context-editing
29. Task budgets give a model an explicit token budget on supported models (beta). Only Claude Sonnet 4.5 and Haiku 4.5 have automatic context awareness (`<budget:token_budget>` tags); no other model gets those tags. https://platform.claude.com/docs/en/build-with-claude/context-windows

### 1b. Key facts: context rot, agent harness, structured note-taking, subagent isolation (added 2026-11)

Pages opened 2026-11-26 through WebFetch (processed text, not raw pages).

30. Context rot, Anthropic wording: "the model's ability to accurately recall information from that context decreases"; the article says this emerges across all models. It ties this to an "attention budget": each new token uses part of it, and a transformer gives "n² pairwise relationships for n tokens." https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
31. Context rot, independent evidence: the Chroma report is titled "Context Rot" (the page does not claim to have coined the term) and tested 18 LLMs, including GPT-4.1, Claude 4, Gemini 2.5 and Qwen3. Findings: performance declines as input length grows, often non-uniformly; even one distractor hurts; on LongMemEval, models did much better with short focused prompts (averaging ~300 tokens) than with the full prompts (averaging ~113k tokens); shuffled haystacks scored better than coherent ones. Third-party research, not Anthropic docs. https://www.trychroma.com/research/context-rot
32. Agent harness: the harness article does not formally define the term. It calls the Claude Agent SDK "a powerful, general-purpose agent harness", and says the harness includes context management such as compaction. Its two agents (initializer and coding agent) share the same system prompt, tools and harness and differ only in the first user prompt. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
33. Core problem in that article: "each new session begins with no memory of what came before"; "context windows are limited", so agents "need a way to bridge the gap between coding sessions". Compaction alone was not enough to keep progress consistent across windows. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
34. Initializer agent (first session): sets up `init.sh` (starts the dev server), a progress log `claude-progress.txt`, a feature list file, and an initial git commit. Coding agent (every later session): works on one feature at a time, tests it, commits with descriptive messages, leaves the environment clean. Each session starts by reading git history (`git log --oneline -20`) and the progress file. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
35. Feature list as structured notes: JSON, each entry has `category`, `description`, `steps`, `passes`; all start failing; coding agents may change only `passes`. Authors chose JSON because models are less likely to alter it inappropriately than Markdown. The file is called `feature_list.json` in the transcript (the article once says `tests.json`, an apparent inconsistency). https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
36. Structured note-taking (also "agentic memory"): notes persist outside the window and are read back later; example "your custom agent maintaining a NOTES.md file". In the Pokemon example the agent tracks progress over thousands of steps and, after context resets, reads its own notes to continue. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
37. Which technique for which task (article quotes): "Compaction maintains conversational flow for tasks requiring extensive back-and-forth"; "Note-taking excels for iterative development with clear milestones"; "Multi-agent architectures handle complex research and analysis where parallel exploration pays dividends." https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
38. Subagent context isolation (SDK): each subagent runs in its own conversation that starts fresh (unless it is a fork). A fork is "a subagent that copies the conversation so far instead of starting fresh." Intermediate tool calls and results stay inside; only its final message returns to the parent. A non-fork subagent's window "starts fresh ... but isn't empty": it does not receive the parent's conversation history, tool results or system prompt, but it does receive its own prompt (`AgentDefinition.prompt`) plus the Agent tool's prompt, the project CLAUDE.md (if loaded via `settingSources`, unless the agent sets `omitClaudeMd`; TypeScript-only field) and its tool definitions. The only parent-to-subagent channel is the Agent tool's prompt string, so put file paths, errors and decisions in it. https://code.claude.com/docs/en/agent-sdk/subagents.md
39. `AgentDefinition` fields: `description` (required; when to use it), `prompt` (required; its system prompt), `tools` (optional; omitted means inherits all subagent tools), `disallowedTools`, `model` (alias such as `'sonnet'`, `'opus'`, `'haiku'`, `'inherit'`, or full ID), `maxTurns`, `background`, `skills`, `memory`, `effort`. Pass them in `ClaudeAgentOptions(agents={...})`; Claude calls them through the `Agent` tool, so include `"Agent"` in `allowed_tools`. https://code.claude.com/docs/en/agent-sdk/subagents.md
40. Tool name: appears as `"Agent"` in `tool_use` blocks but as `"Task"` in the `system:init` tools list (older versions used `"Task"`); match both. Messages from inside a subagent carry `parent_tool_use_id`. https://code.claude.com/docs/en/agent-sdk/subagents.md
41. Subagent limits and cost: a subagent can spawn subagents; depth env var `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3), concurrency `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20, message `Concurrent subagent limit reached`); `max_budget_usd` includes subagent spend (message `Budget limit reached`, result subtype `error_max_budget_usd`). Each subagent makes its own API requests. https://code.claude.com/docs/en/agent-sdk/subagents.md
42. By default a spawned subagent runs in the background (`status: "async_launched"`, report arrives in a later turn); Claude waits when its next action needs the report (`status: "completed"`). Ask it to wait in the prompt, or set `background`. The parent may summarize the subagent's report in its own reply. https://code.claude.com/docs/en/agent-sdk/subagents.md
43. Sub-agent summary size, article wording: each subagent may explore extensively but "returns only a condensed, distilled summary of its work (often 1,000-2,000 tokens)"; the lead agent synthesizes. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents

## 2. Setup facts

- Install the API SDK: `pip install anthropic` (PyPI page shows 2.14.0, requires Python 3.10+). https://pypi.org/project/anthropic/
- Install the Agent SDK: the Python package name is `claude-agent-sdk` (PyPI shows 0.2.189, Python 3.10+). The overview page says the SDK bundles a native Claude Code binary, so most installs need no separate Claude Code install. https://pypi.org/project/claude-agent-sdk/ and https://code.claude.com/docs/en/agent-sdk/agent-loop.md. The pip command itself was not shown on the pages opened (the quickstart was not opened); `pip install claude-agent-sdk` is inferred from the package name.
- Environment variable: `ANTHROPIC_API_KEY` (shown in the docs' cURL samples as `x-api-key: $ANTHROPIC_API_KEY`). https://platform.claude.com/docs/en/build-with-claude/context-editing
- Beta features need the beta namespace and header: Python `client.beta.messages.create(betas=["compact-2026-09-04"], ...)`. Headers: `compact-2026-09-04` (on-demand), `compact-2026-01-12` (threshold), `context-management-2025-06-27` (context editing). https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand , https://platform.claude.com/docs/en/build-with-claude/compaction-threshold , https://platform.claude.com/docs/en/build-with-claude/context-editing
- Model IDs shown in docs: `claude-sonnet-5-5`, `claude-sonnet-5`, `claude-opus-5-5`, `claude-haiku-5-5`, `claude-haiku-4-5-20251001`, `claude-sonnet-4-6`. All appear in the context-editing supported list; on-demand compaction supports all of these except `claude-haiku-4-5-20251001`. Docs samples use `claude-opus-5-5`. https://platform.claude.com/docs/en/build-with-claude/context-editing , https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
- API version header in docs cURL: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/context-editing
- Cost and account: a Claude API key and pay-per-token usage are needed. Long tasks cost real tokens, and a compaction call is billed like a normal request. Pricing was not opened. Agent SDK: `max_budget_usd` caps spend; the docs say Anthropic does not allow third-party products to offer claude.ai login, so use API key authentication. https://code.claude.com/docs/en/agent-sdk/overview

## 3. Reference code

### A. On-demand compaction loop (Python, official)
Source: https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand

```python
import anthropic
from anthropic.types.beta import BetaMessageParam

client = anthropic.Anthropic()

# Set this near your real input budget. It is low here so a short conversation compacts.
COMPACT_AT_TOKENS = 2500
SYSTEM = "You help design a recipe app's data model. Keep answers short."

QUESTIONS = [
    "What are the main entities in the data model?",
    "Which fields should Recipe have?",
    "Which fields should Ingredient have?",
    "Which fields should RecipeIngredient have?",
    "Which fields should Step have?",
    "Which indexes should these tables have?",
    "Which fields should be required?",
    "Which fields should have default values?",
]

history: list[BetaMessageParam] = []
for turn, question in enumerate(QUESTIONS, start=1):
    history.append({"role": "user", "content": question})
    response = client.beta.messages.create(
        model="claude-opus-5-5",
        max_tokens=8192,
        system=SYSTEM,
        betas=["compact-2026-09-04"],
        messages=history,
    )
    history.append({"role": "assistant", "content": response.content})

    # The next request sends this reply too, so count it.
    conversation_tokens = response.usage.input_tokens + response.usage.output_tokens
    if conversation_tokens > COMPACT_AT_TOKENS and turn < len(QUESTIONS):
        summary = client.beta.messages.create(
            model="claude-opus-5-5",
            max_tokens=4096,
            system=SYSTEM,
            betas=["compact-2026-09-04"],
            messages=history,
            compaction={"type": "summarize"},
        )
        if summary.stop_reason == "compaction":
            history = [{"role": "assistant", "content": summary.content}]
            print(f"Compacted before turn {turn + 1}")
```

Changed from the original: added `import anthropic` and the `client = anthropic.Anthropic()` line position (the docs show `client = ...` after the import of `BetaMessageParam`, with `import anthropic` not shown in the snippet); removed the docs' three comment lines inside the `if summary.stop_reason` branch (about `client.beta.messages` and `to_dict()`), which are kept as key fact 27. Otherwise unchanged. Prototype quality: no handling of a missing summary beyond "keep history and try again after the next turn".

### B. Context editing, tool result clearing and thinking clearing (Python dict, official)
Source: https://platform.claude.com/docs/en/build-with-claude/context-editing

```python
# Keep thinking from the last 2 turns
context_management={
    "edits": [
        {"type": "clear_thinking_20251015", "keep": {"type": "thinking_turns", "value": 2}},
        {
            "type": "clear_tool_uses_20250919",
            "trigger": {"type": "input_tokens", "value": 50000},
            "keep": {"type": "tool_uses", "value": 5},
        },
    ]
}
```

Changed from the original: unchanged. This is only the `context_management` argument, not a full call. The same page's cURL sample passes it with header `anthropic-beta: context-management-2025-06-27`, `clear_at_least: {"type": "input_tokens", "value": 5000}` and `exclude_tools: ["web_search"]`. A full Python call using it was not shown by the page text read; the learner would pass it as `client.beta.messages.create(betas=["context-management-2025-06-27"], ..., context_management=...)` (SDK pattern shown on the threshold page, not on this page for this edit).

### C. Summarization instructions in CLAUDE.md for an Agent SDK agent (official)
Source: https://code.claude.com/docs/en/agent-sdk/agent-loop.md

```markdown
# Summary instructions

When summarizing this conversation, always preserve:
- The current task objective and acceptance criteria
- File paths that have been read or modified
- Test results and error messages
- Decisions made and the reasoning behind them
```

Changed from the original: unchanged. The same page's Python example sets `ClaudeAgentOptions(allowed_tools=[...], setting_sources=["project"], max_turns=30, effort="high")` and handles `ResultMessage.subtype` (`success`, `error_max_turns`, `error_max_budget_usd`); `setting_sources=["project"]` is what loads CLAUDE.md.

### D. Subagent for context isolation (Python, official) (added 2026-11)
Source: https://code.claude.com/docs/en/agent-sdk/subagents.md

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition


async def main():
    async for message in query(
        prompt="Analyze the architecture of this codebase",
        options=ClaudeAgentOptions(
            allowed_tools=["Read", "Grep", "Glob", "Agent"],
            agents={
                "code-analyzer": AgentDefinition(
                    description="Static code analysis and architecture review",
                    prompt="""You are a code architecture analyst. Analyze code structure,
identify patterns, and suggest improvements without making changes.""",
                    # Read-only tools: no Edit, Write, or Bash access
                    tools=["Read", "Grep", "Glob"],
                )
            },
        ),
    ):
        if hasattr(message, "result"):
            print(message.result)


asyncio.run(main())
```

Unchanged. (Not run in this job.)

## 4. Versions (checked 2026-11-25)

- `anthropic` (Python): 2.14.0, released 2026-11-24, Python 3.10+. https://pypi.org/project/anthropic/
- `claude-agent-sdk` (Python): 0.2.189, released 2026-11-25, Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- API version header in docs: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
- Beta headers: `compact-2026-09-04` (on-demand compaction, status beta), `compact-2026-01-12` with edit type `compact_20260112` (threshold compaction, beta), `context-management-2025-06-27` with edits `clear_tool_uses_20250919` and `clear_thinking_20251015` (context editing, beta). Sources as in section 2.
- SDK versions that fix a compaction-request bug in the tool runner: Python 1.8.0, TypeScript 0.128.0 (older ones send disallowed parameters on the compaction request). https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
- Context editing page says client-side `compaction_control` is deprecated in TypeScript and Ruby SDKs and removed in Python SDK v1.0; use server-side compaction. https://platform.claude.com/docs/en/build-with-claude/context-editing

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Effective context engineering for AI agents | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | Definition, context rot, compaction, tool result clearing, just-in-time retrieval, note-taking, sub-agents | 6.1 | 20 min | Essential |
| Context windows | https://platform.claude.com/docs/en/build-with-claude/context-windows | What counts toward the window, sizes, overflow behaviour, thinking and tool use | 2.6 | 20 min | Essential |
| Context editing | https://platform.claude.com/docs/en/build-with-claude/context-editing | `clear_tool_uses_20250919` and `clear_thinking_20251015` parameters, response fields, caching trade-off | 2.6 | 25 min | Essential |
| Compaction on demand (and overview) | https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand | The `compaction` parameter, loop, errors, usage accounting; overview at https://platform.claude.com/docs/en/build-with-claude/compaction | 2.2 | 30 min | Essential |
| How the agent loop works (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/agent-loop.md | Context sources in an SDK agent, automatic compaction, `compact_boundary`, `PreCompact`, CLAUDE.md summary instructions, limits | 6.1 | 25 min | Essential |
| Memory tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool | Client-side `/memories` files, six commands, path traversal, use with compaction | 2.2 | 25 min | Optional (the next topic, 8.2, builds on it) |
| Effective harnesses for long-running agents (added 2026-11) | https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents | Harness, initializer/coding agents, `claude-progress.txt`, `feature_list.json`, git as memory | 6.1 | 20 min | Essential |
| Subagents in the SDK (added 2026-11) | https://code.claude.com/docs/en/agent-sdk/subagents.md | Context isolation, `AgentDefinition`, what subagents inherit, depth/concurrency/spend caps | 6.1 | 25 min | Essential |
| Context Rot (Chroma research) (added 2026-11) | https://www.trychroma.com/research/context-rot | Independent measurements of quality loss as input grows, 18 models | none | 20 min | Optional |

## 6. Maturity

Mixed. The principles (budget the window, keep it small, load on demand, trim old tool results, summarize when near the limit) are Established; Anthropic's docs and engineering article both treat them as core agent practice, and the Agent SDK compacts automatically. The API features are Emerging: context editing, on-demand compaction and threshold compaction are all marked beta in the docs, with different beta headers, and the docs show the compaction approach already changed (an older client-side `compaction_control` was deprecated). Third-party reports (not official docs, found by search only) disagree on `PreCompact` hook behaviour in some versions, so treat that hook's blocking and auto-compaction firing as Experimental until checked against the hooks reference.

### Maturity of the added material (added 2026-11)

Context rot as a phenomenon: Established (Anthropic and third-party measurement agree; exact thresholds vary by model). Note-taking files and progress logs: Established as a pattern, Emerging as a documented recipe (one Anthropic article). Subagents in the Agent SDK: Emerging; the SDK page shows fast-changing details (version-gated fields, tool renamed Task to Agent, TypeScript-only fields). "Agent harness" is a loose term, not a formal standard.

## 7. Team advice, not from the docs

- Teach by measuring: have the learner log `usage` (input, output, cache tokens) per turn before changing anything, then make one change at a time (trim results, then clear, then compact) and record tokens per turn and whether the task finishes. This matches the outcome "change only what goes into context".
- For the failing-agent starter, build a deterministic one: a tool that returns a very large result (for example a big log file or search dump) so the failure is reproducible, with a low `max_turns` or a deliberately small token limit so it fails within minutes and at low cost. Supply a fallback starter in case the learner's 6.1 agent is not usable.
- Order of cheapest fixes: first trim tool results at the source (return only the needed fields or lines), then load information by identifier on demand, then clear old results, and compaction last because it is lossy and costs an extra model call.
- Trimming inside your own tool function is the easiest and most controllable approach, and unlike server-side clearing it does not break the prompt cache. Show the learner the trade-off with 2.6 numbers.
- Warn that a summary can silently drop a fact. Have the learner plant a fact early (an ID or a constraint) and check it survives compaction, then put it in CLAUDE.md or a notes file if it does not.
- Treat beta headers and model lists as moving targets: have the learner print the response `stop_reason` and `context_management` fields rather than assuming a feature applied.
- Mark all lesson code as a learning prototype.
- Agent harness (working definition, our own; the harness article gives no formal one, see fact 32): the code around the model that runs the loop, supplies tools, and decides what goes into each request. Context engineering is one of the harness's jobs, so the learner's own loop from 6.1 is already a small harness. (updated 2026-11)
- Added 2026-11: for the exercise, have the learner write a `NOTES.md` or JSON progress file that the agent updates and re-reads after a context reset, then delegate one noisy search step to a subagent and compare main-context tokens with and without it. Show that subagents are not free: each makes its own API calls and adds cost, and the parent only sees what the subagent chooses to report, so a vague report loses facts.
- Added 2026-11: the Chroma finding that shuffled haystacks scored higher is a benchmark result on specific tasks; do not teach it as a rule for ordering real prompts.

## 8. Could not verify

- The tail (after character 100,000) of the context-editing page (its "When to use compaction" part) and the compaction-threshold page (final examples) were not read.
- Pages not opened: compaction-keep-recent-turns, compaction-background, task-budgets, token-counting, prompt-caching, the Agent SDK quickstart and hooks pages. (The harness article was opened 2026-11-26; it has no formal definition of "agent harness", and section 7 holds our own working definition.)
- Added 2026-11: the harness, context-rot and subagents pages were read through WebFetch summaries, so quotes are as the summary gave them. Not opened: the Claude Code `sub-agents.md` page (forks, auto-compact window), the Opus 5 prompting guide's subagent-spawning section, and the Chroma technical paper itself. Subagent example code was not run.
- The exact `pip install claude-agent-sdk` command was not seen on an official page; the package name came from PyPI.
- No code in this brief was run in this job. The context-editing page showed a cURL call and a Python dict but no complete Python call; the full call shape in section 3B is the SDK pattern from another page.
- Pricing for any model and for the compaction call was not opened. Whether `claude-sonnet-5-5` is the cheapest sensible model for the lesson was not checked.
- Whether `PreCompact` can block compaction, and whether it fires on auto-compaction in current Agent SDK versions: only third-party issue reports were seen (search results, not opened), and they conflict. Not confirmed from official docs.
- The article page was read through a summary, so quoted terms are as the summary gave them.
