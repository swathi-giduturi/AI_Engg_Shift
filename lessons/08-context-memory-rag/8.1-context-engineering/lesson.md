# 8.1 Context engineering: budgeting, compaction, loading information only when needed, trimming tool results

**Outcome:** you can take an agent that fails on a long task and make it finish by changing only what goes into context.

**Maturity:** mixed, as this topic's `resources.md` states.

- The principles are **Established**: budget the window, keep it small, load on demand, trim old tool results, summarize when near the limit. Anthropic's docs and engineering article treat them as core agent practice, and the Agent SDK compacts automatically. ("Compaction" means replacing older conversation with a summary. Section 3.10 explains it.) ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
- The API features are **Emerging**: context editing, on-demand compaction and threshold compaction are all marked beta, each with its own beta header. An older client-side approach (`compaction_control`) was already deprecated. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing), [compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand), [compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))
- One detail is **Experimental**: whether the `PreCompact` hook (a hook is your own code that the SDK runs at a set point, here just before compaction; explained in 3.11) can block compaction, and whether it fires on automatic compaction in every SDK version. The brief could not confirm this from official docs. Do not build on it until you have checked the hooks reference.
- **Added 2026-11 material.** Context rot as a phenomenon is **Established**: Anthropic and independent measurement agree, though exact thresholds vary by model. Note-taking files and progress logs are **Established** as a pattern and **Emerging** as a documented recipe, because it rests on one Anthropic article. Subagents in the Agent SDK are **Emerging**: the docs page shows fast-changing details, such as a tool renamed from `Task` to `Agent`. "Agent harness" is a loose term, not a formal standard. (`resources.md`, section 6)

**Cost note:** this topic calls a model. Long tasks use real tokens, and a compaction call is billed like any other request. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand)) The brief did not open the pricing page, so this lesson gives no price figures. Use the prices and the cost function from topic 2.6.

---

## 1. Why this matters

**In the job description**

- **R7** — "Optimize token usage, context management, caching, and model selection for cost and performance." Context management is the subject of this lesson.
- **R3** — "Write and maintain CLAUDE.md files (the project instruction file the Agent SDK loads at session start), prompts, and system instructions that produce consistent, high-quality agent behavior." On a long task, an instruction given early in the conversation can be lost. This lesson shows where to put a rule so that it survives.
- **P3** — "Knowledge of retrieval-augmented generation (RAG), vector databases, and context engineering techniques." This lesson covers the third item. The rest of module 8 covers the other two.

**In real systems**

In topic 2.2 you saw that the agent loop resends the whole `messages` list on every turn, and that the list grows each round. In topic 6.1 you let the Agent SDK run that loop for you. The same thing is true there: the context window does not reset between turns. The system prompt, tool definitions, conversation history, tool inputs and tool outputs all accumulate. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

A short task never notices. A long task does. It fails in one of two ways.

- **It hits the wall.** The request no longer fits and the API refuses it or cuts the answer off. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
- **It gets worse before the wall.** As the token count grows, accuracy and recall degrade. This is called **context rot**. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

Context engineering is how you prevent both. Later topics build on it: memory (later in this module) and 11.3 (cutting tokens and latency).

**Added 2026-11.** Real long-running agents add three more problems on top of these two. Each new session starts with no memory of the last one. One window cannot hold all the exploration a big task needs. And the code that runs the loop (the "harness") decides what goes into every request. Sections 3.13 to 3.17 cover these. ([harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents))

---

## 2. Prerequisites

You need two earlier topics.

- **6.1 Agent SDK basics.** You must be able to run one agent with `query()` and `ClaudeAgentOptions`, set `max_turns` and `setting_sources`, and check `ResultMessage.subtype` before reading `result`. Topic 6.1 rests on 2.2, so you also know the hand-written loop: `messages`, `tool_use` blocks, `tool_result` blocks and `stop_reason`.
- **2.6 Prompt caching and token counting.** You must know the four `usage` fields (`input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`), that a cache hit needs an exact prefix match, and that `count_tokens` estimates input before you send. Topic 2.6 rests on 1.8, so you also know what a token and a context window are.

Four ideas appear here that these prerequisites do not teach: subagents (topic 4.3), hooks in depth (4.4 and 6.2), MCP (module 5) and skills (4.1). You do not need those topics. Each idea is defined in one or two sentences where it is first used, and only as far as this lesson needs.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What context engineering is

**Context** is everything the model can see on one call. **Context engineering** is "the set of strategies for curating and maintaining the optimal set of tokens (information) during LLM inference." It treats the context window as a finite resource that you curate on every step. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

"Inference" means one call to the model. "Curating" means choosing what goes in and what stays out.

In topic 1.9 you learned to write a good prompt once. Context engineering is the same care, applied again on every turn of a loop, to everything in the window and not just the instructions.

### 3.2 What fills the window

Everything in the request counts toward the window. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

- The system prompt.
- Every message in `messages`. That includes tool results, images and documents.
- The tool definitions.
- The output the model generates, including thinking.

**Thinking** is reasoning text that the model can produce before its answer when extended thinking is switched on. It arrives as `thinking` blocks. You only need to know that these blocks also take up room.

In an Agent SDK agent, the sources look like this. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

| Source | When it is loaded | Cost to the window |
|---|---|---|
| System prompt | Every request | Small and fixed. |
| CLAUDE.md | At session start, through `setting_sources` | Full content on every request, but prompt-cached. |
| Tool definitions | Every request for core built-in tools such as `Bash`, `Read`, `Edit` | Fixed per tool. |
| MCP tool definitions | On demand, through tool search | Only when needed. |
| Conversation history | Grows each turn | The part that grows. |
| Skill descriptions | Short summaries at start; full content only when a skill is invoked | Small until used. |

Two terms from the table. **MCP** is a protocol for connecting an agent to tools that live in a separate server program (module 5). A **skill** is a packaged set of instructions the agent can load (topic 4.1). For this lesson they are just two more things that occupy context.

The docs single out one source: "Large tool outputs consume significant context." ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md)) Remember that sentence. Most long-task failures start there.

### 3.3 Context rot: why a bigger window is not the answer

Many current models have a 1M-token window: Claude Sonnet 5.5, Sonnet 5, Sonnet 4.6, Opus 5.5, Opus 5, Opus 4.8, 4.7 and 4.6, Haiku 5.5 and the Fable and Mythos models. Other Claude models have 200k. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

A large window does not remove the problem. As the token count grows, accuracy and recall degrade. More context is not automatically better. Curating what is in context matters as much as how much space is available. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

So there are two reasons to keep context small, and only one of them is the hard limit.

### 3.4 What happens at the wall

There are two different overflow cases. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

| Case | What you see |
|---|---|
| The input alone is larger than the window. | The API returns a 400 `invalid_request_error` with the text "prompt is too long". |
| The input fits, but input plus `max_tokens` is larger than the window (Claude 4.5 models and newer). | The request is accepted. Generation can stop with `stop_reason: "model_context_window_exceeded"`. |

The first is an error, so it arrives as an exception. The second is a stop reason on a normal response, so you only see it if your code checks `stop_reason` (topic 2.2, section 4).

### 3.5 Budgeting: measure first

A **context budget** is a token limit you choose for your agent, set below the model's real window. You compare each turn's consumption with it and act before you reach it.

You measure with the two tools from topic 2.6.

- **After each call**, read `usage`. With prompt caching, input is split across `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`. All three count toward the window. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
- **Before a call**, use the token counting endpoint (`/v1/messages/count_tokens`) to estimate the request. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

To decide when to act, the docs give this rule: add `input_tokens` and `output_tokens` from the last response's `usage`, plus the cache read and cache creation tokens if you use caching, and compare the sum with a limit you choose below the context window. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand)) The output is included because the next request sends that reply back as input.

A separate beta feature, **task budgets**, gives the model itself an explicit token budget on supported models. Do not assume the model knows how much room it has left: only Claude Sonnet 4.5 and Haiku 4.5 have automatic context awareness, and no other model gets it. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)) The brief did not open the task-budgets page, so this lesson does not use the feature.

### 3.6 The four techniques

Anthropic's engineering article names four techniques. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

| Technique | One-line meaning |
|---|---|
| **Tool result clearing** | Remove old tool results from the window. The article calls it "One of the safest lightest touch forms of compaction". |
| **Just-in-time retrieval** | Keep "lightweight identifiers" in context, such as file paths or stored queries, and load the data at runtime through tools. |
| **Compaction** | Summarize a conversation that is near the limit, and start a new window with the summary. |
| **Structured note-taking** | Also called "agentic memory". The agent keeps notes outside the window, such as a to-do list or a `NOTES.md` file. |

The article adds a fifth structural idea: **sub-agents**. A sub-agent is a second agent that the main agent starts for one piece of work. It has its own clean window. It returns a condensed summary, often 1,000 to 2,000 tokens. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

This lesson adds one more step that sits before all of them: **trimming tool results at the source**. That means your own tool function returns only the needed lines or fields in the first place. Sections 3.7 to 3.11 take these one by one, in the order you should try them.

**Team advice, not from the docs — the order of cheapest fixes:**

1. Trim tool results at the source.
2. Load information by identifier, on demand.
3. Clear old tool results.
4. Compact. Do this last, because it loses information and costs an extra model call.

### 3.7 Trimming tool results at the source

Your tool function decides what text goes into the `tool_result` block. If it returns a whole 5,000-line log file, all 5,000 lines sit in `messages` and are resent on every later turn. If it returns the 12 lines that matter, only those are.

You already met the rule in topic 2.2: return only high-signal data from each tool. Here it becomes the first fix.

Team advice, not from the docs: trimming inside your own tool function is the easiest and most controllable approach. Unlike server-side clearing (3.9), it does not break the prompt cache, because the conversation prefix never changes after the fact.

### 3.8 Just-in-time retrieval: load only when needed

There are two ways to give an agent information.

- **Upfront loading.** Put the data in the prompt before the task starts.
- **Just-in-time retrieval.** Put only an identifier in context, such as a file path. The agent calls a tool to load the data when it needs it. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

An identifier is a few tokens. The file behind it may be thousands. With just-in-time retrieval, a file the agent never needs never enters the window.

The article recommends a hybrid for many tasks: load a little upfront, and fetch the rest on demand. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)) You have already seen this hybrid in the table in 3.2: skill descriptions are loaded at the start as short summaries, and the full content only when the skill is invoked. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

### 3.9 Clearing old tool results (context editing)

A tool result is usually needed for a turn or two. After the model has read a search result and acted on it, the raw text is dead weight.

**Context editing** is an API feature (beta) that removes such content for you. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

- You turn it on with the beta header `context-management-2025-06-27`, sent as `anthropic-beta` or through `betas=[...]` in the SDKs.
- The configuration goes in a `context_management` object that holds an `edits` list.
- The editing is **server-side**. Your client keeps the full, unmodified history. You keep appending to `messages` exactly as before.

There are two strategies. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

**`clear_tool_uses_20250919`** clears the oldest tool results once context passes a threshold. Each cleared result is replaced with placeholder text.

| Parameter | Default | Meaning |
|---|---|---|
| `trigger` | 100,000 input tokens | When to start clearing. `{type: "input_tokens", value: N}` or `{type: "tool_uses", value: N}`. |
| `keep` | 3 tool uses | How many recent tool use and result pairs to keep. The oldest are removed first. |
| `clear_at_least` | none | The minimum number of tokens to clear. If less would be cleared, the strategy is not applied. |
| `exclude_tools` | none | Tool names whose results are never cleared. |
| `clear_tool_inputs` | `false` | If true, the tool call parameters are cleared too. |

**`clear_thinking_20251015`** manages earlier `thinking` blocks. Its `keep` parameter is `{type: "thinking_turns", value: N}` or `"all"`. The default value is 1 when the strategy is included. If you combine it with other strategies, list it first in `edits`.

**The trade-off with caching.** In topic 2.6 you learned that a cache hit needs an exact prefix match. Clearing a tool result changes the prefix, so it invalidates the cached prefix. Use `clear_at_least` so that each clearing removes enough tokens to be worth the cache loss. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

**Checking that it happened.** The response reports `context_management.applied_edits`, with fields such as `cleared_tool_uses` and `cleared_input_tokens`. The `count_tokens` endpoint accepts the same configuration. It returns `input_tokens` after clearing and `context_management.original_input_tokens` before. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

### 3.10 Compaction: summarize and start again

**Compaction** replaces the older part of a conversation with a summary. The conversation continues from the summary. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

There are three ways to compact through the API. ([compaction](https://platform.claude.com/docs/en/build-with-claude/compaction))

| Way | Who decides when |
|---|---|
| **On-demand** | You do, by sending a compaction request. |
| **At a token threshold** | The API does, when input tokens reach your trigger. |
| **Your own summarizer** | You do, with your own code and prompt. |

The docs say: "Use on-demand compaction wherever it is available." ([compaction](https://platform.claude.com/docs/en/build-with-claude/compaction)) So this lesson teaches on-demand in full, and threshold compaction as an alternative in section 7.

**On-demand compaction** works like this. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

- Beta header: `compact-2026-09-04`.
- You add the top-level request parameter `"compaction": {"type": "summarize"}`.
- You send the same `system` and `tools` as the rest of the conversation.
- The response contains one `compaction` block. It holds a readable summary and a `signature`. The `stop_reason` is `"compaction"`. There is no reply to the user.
- `max_tokens` caps the whole call, so allow several thousand tokens.
- You cannot combine `compaction` with `context_management` on the same request.
- The API rejects a compaction request when the last assistant turn ends in a tool call (`tool_use`) that has no result yet. Send the tool results first, then compact. Check your budget after you append the results, not before.

**Compaction is lossy.** "Lossy" means information is lost. Three losses to know about:

- Images, documents and fetched URLs inside the summarized messages are lost. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- In the Agent SDK, specific early instructions may be lost. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
- Team advice, not from the docs: a summary can silently drop a single fact, such as an ID or a constraint. You will test for this in the lab by planting a fact early and checking that it survives.

You can steer what the summary keeps. A non-blank `instructions` string, up to 16,384 characters, replaces the default summarization prompt entirely. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

### 3.11 Compaction in the Agent SDK

The Agent SDK compacts automatically. When the window nears its limit, the SDK summarizes older history and keeps recent exchanges. It tells your program by emitting a `SystemMessage` with `type: "system"` and `subtype: "compact_boundary"`. In TypeScript the type is `SDKCompactBoundaryMessage`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

You met `compact_boundary` as a `SystemMessage` subtype in topic 6.1. Now you know what it marks.

You have three controls. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

1. **Summary instructions in CLAUDE.md.** You write a section that says what a summary must preserve. The section header is free-form.
2. **A `PreCompact` hook.** A hook is your own code that the SDK runs at a set point (topic 6.1, section 3.10). This one fires before compaction. It receives a `trigger` field, which is `manual` or `auto`. The docs' example use is archiving the full transcript.
3. **Manual compaction.** You send `/compact` as a prompt string.

**Where persistent rules belong.** Because early instructions may be lost in a summary, the docs say persistent rules belong in CLAUDE.md, loaded through `setting_sources`. CLAUDE.md is re-injected on every request, so compaction cannot remove it. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md)) This is the R3 lesson of this topic: a rule typed into the first prompt is part of the history and can be summarized away. A rule in CLAUDE.md cannot.

### 3.12 Notes outside the window

**Structured note-taking** means the agent writes what it has learned to a place outside the context window and reads it back when needed. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

The API has a tool for this, the **memory tool**: `{"type": "memory_20250818", "name": "memory"}`. The agent records what it learns in files under `/memories` and reads them back on demand. It is a client-side tool: your own handler runs its six commands (`view`, `create`, `str_replace`, `insert`, `delete`, `rename`). It pairs with context editing: Claude gets a warning as context nears the clearing threshold, so it can save information first. It also pairs with compaction. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool), [context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

Memory is covered in full later in this module. Here you only need to know that it exists and why: it is the safe place for a fact that clearing or compaction might remove.

### 3.13 Context rot in more detail (added 2026-11)

Section 3.3 gave the short version. Here is more evidence, from two kinds of source.

**Anthropic's explanation.** The engineering article says that as the number of tokens grows, "the model's ability to accurately recall information from that context decreases." It says this emerges across all models. It links this to an **attention budget**: each new token uses up part of it. The article's reason is that a transformer (the model design behind these LLMs) makes "n² pairwise relationships for n tokens." ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)) You do not need the maths. Keep one point: every token you add makes every other token a little harder to use.

**Independent evidence.** A research report from Chroma, titled "Context Rot", tested 18 LLMs. They included GPT-4.1, Claude 4, Gemini 2.5 and Qwen3. This is third-party research, not Anthropic documentation. Its findings: ([Chroma](https://www.trychroma.com/research/context-rot))

- Performance declines as input length grows, and often not evenly.
- Even a single distractor (a passage that looks relevant but is not) hurts.
- On the LongMemEval benchmark, models did much better with short focused prompts than with the full prompt of about 113k tokens.
- Shuffled haystacks scored better than coherent ones.

**Caution (team advice, not from the docs).** The shuffled-haystack result is a benchmark result on specific tasks. Do not turn it into a rule for how to order your own prompts.

**What it means for you.** Context rot is the reason every fix in this lesson exists. It is not only about the hard limit. A smaller, focused window is often better than a full one. Exact thresholds vary by model, so measure your own agent. (`resources.md`, section 6)

### 3.14 The agent harness (added 2026-11)

Every long-running agent has code around the model. That code runs the loop, supplies the tools, and decides what goes into each request.

**Working definition (the content team's own).** The article gives no formal definition of "agent harness". So here is ours: an **agent harness** is the code around the model that runs the loop, supplies tools, and decides what goes into each request. Treat the term as loose. It is not a formal standard. ([harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents))

What the article does say:

- It calls the Claude Agent SDK "a powerful, general-purpose agent harness".
- It says the harness includes context management such as compaction.
- Its two agents (an initializer and a coding agent) share the same system prompt, tools and harness. They differ only in the first user prompt.

So context engineering is one of the harness's jobs. The hand-written loop you built in topic 2.2 is already a small harness. In section 5, Parts 1 to 4 change what that harness puts into context. ([harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents))

### 3.15 Structured note-taking for long tasks (added 2026-11)

Section 3.12 introduced notes outside the window. Here is how Anthropic's harness article uses them, and why.

**The problem.** The article says "each new session begins with no memory of what came before", and "context windows are limited". So agents "need a way to bridge the gap between coding sessions." Compaction alone was not enough to keep progress consistent across windows. ([harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents))

**The recipe.** The article splits the work between two agents. The first session is an **initializer agent**. It sets up:

- `init.sh`, which starts the dev server.
- A progress log, `claude-progress.txt`.
- A feature list file.
- An initial git commit.

Every later session is run by a **coding agent**. It works on one feature at a time, tests it, commits with a descriptive message, and leaves the environment clean. Each session starts by reading the git history (`git log --oneline -20`) and the progress file. So git and the progress file are the memory that bridges sessions. ([harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents))

**The feature list as structured notes.** The list is JSON. Each entry has `category`, `description`, `steps` and `passes`. All entries start failing. Coding agents may change only `passes`. The authors chose JSON because models are less likely to alter it inappropriately than Markdown. The transcript calls the file `feature_list.json`. The article once says `tests.json`, an apparent inconsistency. ([harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents))

**The context engineering article's version.** It describes the same idea more simply: an agent keeps a `NOTES.md` file. In its Pokemon example, the agent tracks progress over thousands of steps. After a context reset, it reads its own notes to continue. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

### 3.16 Subagents as context isolation (added 2026-11)

Section 3.6 said a sub-agent has its own clean window. This section explains how that works in the Agent SDK. The point is isolation: the noisy work stays out of your main window.

**How isolation works.** ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

- Each subagent runs in its own conversation, which starts fresh (unless it is a "fork"). A fork is "a subagent that copies the conversation so far instead of starting fresh."
- Its intermediate tool calls and results stay inside. Only its final message returns to the parent.
- A subagent that is not a fork does not receive the parent's conversation history, tool results or system prompt. Its window "starts fresh ... but isn't empty": it does receive its own prompt, the project CLAUDE.md (if loaded via `setting_sources`) and its tool definitions. So rules you keep in CLAUDE.md still reach it.
- The only channel from parent to subagent is the prompt string of the `Agent` tool. So put file paths, errors and decisions in that prompt.

**The size of what comes back.** The article says each subagent may explore extensively but "returns only a condensed, distilled summary of its work (often 1,000-2,000 tokens)". The lead agent then synthesizes. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

**Defining a subagent.** You describe it with `AgentDefinition`. The fields are: ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

| Field | Meaning |
|---|---|
| `description` (required) | When to use it. |
| `prompt` (required) | Its system prompt. |
| `tools` | Optional. If omitted, it inherits all subagent tools. |
| `disallowedTools` | Tools it must not use. |
| `model` | An alias such as `'sonnet'`, `'opus'`, `'haiku'`, `'inherit'`, or a full ID. |
| `maxTurns`, `background`, `skills`, `memory`, `effort` | Further controls. |

You pass them in `ClaudeAgentOptions(agents={...})`. Claude starts them through the `Agent` tool, so include `"Agent"` in `allowed_tools`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

**Details that surprise people.** ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

- The tool is named `"Agent"` in `tool_use` blocks but `"Task"` in the `system:init` tools list. Older versions used `"Task"`. Match both.
- Messages from inside a subagent carry `parent_tool_use_id`.
- By default a spawned subagent runs in the background (`status: "async_launched"`) and its report arrives in a later turn. Claude waits when its next action needs the report (`status: "completed"`). Ask it to wait in the prompt, or set `background`.

**Subagents are not free.** Each subagent makes its own API requests. A subagent can spawn subagents. The depth limit is set by the environment variable `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3). The concurrency limit is `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20; the message is `Concurrent subagent limit reached`). `max_budget_usd` includes subagent spend (the message is `Budget limit reached`, and the result subtype is `error_max_budget_usd`). ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

**The parent sees only the report.** Team advice, not from the docs: a vague report from a subagent loses facts for good, because the parent never saw the detail. Tell the subagent exactly what to include.

### 3.17 Which technique for which task (added 2026-11)

The article gives a rule of thumb, in three quotes. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

| Task | Technique | Article's words |
|---|---|---|
| Long back-and-forth conversation | Compaction | "Compaction maintains conversational flow for tasks requiring extensive back-and-forth" |
| Iterative work with clear milestones | Note-taking | "Note-taking excels for iterative development with clear milestones" |
| Big research or analysis | Subagents (multi-agent) | "Multi-agent architectures handle complex research and analysis where parallel exploration pays dividends" |

These are not rivals. A real harness often combines them.

---

## 4. Architecture and execution flow

### Diagram: what one turn costs, and where each fix acts

```text
One request = everything below, resent every turn

  +--------------------------------------------------+
  | system prompt            small, fixed            |
  | CLAUDE.md (SDK)          fixed, cached           |  <- persistent rules live here
  | tool definitions         fixed per tool          |  <- fewer tools = smaller
  +--------------------------------------------------+
  | conversation history     GROWS EVERY TURN        |
  |   user task                                      |
  |   assistant: tool_use                            |
  |   user: tool_result  (old)   <- fix 3: clear it  |
  |   assistant: tool_use                            |
  |   user: tool_result  (new)   <- fix 1: trim it at the source
  |                              <- fix 2: return an identifier, load later
  +--------------------------------------------------+
  | room for the next output (max_tokens)            |
  +--------------------------------------------------+
        whole history near the budget?  -> fix 4: compact it into one summary
```

Built from the list of what counts toward the window in [context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows) and the context sources in [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md). The numbering of the fixes is the content team's order from section 3.6.

### Diagram: the budget check inside a hand-written loop

```mermaid
flowchart TD
    A[Call the model] --> B[Read usage: input + cache read + cache creation + output]
    B --> C{stop_reason is tool_use?}
    C -- no --> Z[Exit and check which stop reason ended the run]
    C -- yes --> D[Run tools. Each tool returns a trimmed result]
    D --> E[Append assistant message and tool_result message]
    E --> F{Tokens above your budget?}
    F -- no --> A
    F -- yes --> G[Send a compaction request]
    G --> H{stop_reason is compaction?}
    H -- yes --> I[Replace history with the compaction block]
    H -- no --> J[Keep history. Read stop_reason to see why]
    I --> A
    J --> A
```

Tool result clearing does not appear as a box. It is server-side: it happens inside "Call the model" when the request carries `context_management`. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

### Step by step: one long run with all four fixes

1. **You send the request.** It holds the system prompt, the tools and `messages`. All of it counts toward the window. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
2. **If the request carries `context_management` and input has passed the `trigger`,** the server clears the oldest tool results, keeps the most recent `keep` pairs, and puts placeholder text where each cleared result was. Your local `messages` list is not changed. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
3. **The model replies.** The response carries `usage`. If clearing happened, it also carries `context_management.applied_edits`. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
4. **You measure.** You add `input_tokens`, the two cache fields and `output_tokens`, and compare the sum with your budget. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
5. **You run the tools.** Each tool returns a trimmed result: only the lines or fields the model asked for. A tool that lists things returns identifiers, not contents. (Sections 3.7 and 3.8.)
6. **You append** the assistant message and the tool results, as in topic 2.2.
7. **If you are over budget, you compact.** The tool results from step 6 must already be appended: the last assistant turn must not end in a `tool_use` with no `tool_result`. You send the same `system`, `tools` and `messages` with `compaction={"type": "summarize"}` and the `compact-2026-09-04` beta. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
8. **You check `stop_reason` first.** A summary is produced only if the summarization call ends normally with text. Otherwise the response is still HTTP 200, with empty `content`. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

   | `stop_reason` on the compaction call | Meaning | What to do |
   |---|---|---|
   | `compaction` | A summary was produced. | Use it (step 9). |
   | `max_tokens` | The summary was cut off. | Resend with a larger `max_tokens`. |
   | `model_context_window_exceeded` | No room to summarize. | Shorten `instructions` or the messages. |
   | `tool_use` | The model called a tool instead. | Tell it not to in `instructions`. |
   | `refusal` | The model declined. | Continue without a summary. |
   | `end_turn` | No text was produced. | Continue without a summary. |

9. **You rebuild `messages`.** Put the returned `compaction` block first, exactly as returned, including its `signature`. Remove exactly the messages that were summarized. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
10. **You continue.** Every later request sends exactly one compaction block and keeps the beta header. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
11. **You account for the cost.** The summarization call is billed like any request. It appears in `usage.iterations` as a `compaction` entry. The top-level `input_tokens` and `output_tokens` are zero for that call, so sum across `usage.iterations` for the true consumption. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

### The same flow in an Agent SDK agent

1. Your program calls `query()`. The SDK loads the system prompt, CLAUDE.md (if `setting_sources` includes it) and the tool definitions. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
2. Each turn adds tool inputs and tool outputs to the history. Nothing resets between turns. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
3. When the window nears its limit, the `PreCompact` hook fires, if you registered one. Hooks run in your application process, not inside the agent's window, so they consume no context. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
4. The SDK summarizes older history and keeps recent exchanges. It follows any summary instructions in CLAUDE.md. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
5. Your program receives a `SystemMessage` with subtype `compact_boundary`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
6. The run goes on. CLAUDE.md is re-injected on the next request, so its rules are still there. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
7. The run ends with a `ResultMessage`. You check `subtype` before reading `result`, as in 6.1. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

### The harness over many sessions (added 2026-11)

This flow follows the harness article. It shows where notes and git sit when one window is not enough. ([harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents))

```mermaid
flowchart TD
    S1[Session 1: initializer agent] --> F[Creates init.sh, claude-progress.txt, feature list, first git commit]
    F --> S2[Session N: coding agent starts with an empty window]
    S2 --> R[Reads git log and the progress file]
    R --> W[Works on ONE feature, tests it]
    W --> C[Commits and updates progress and feature list]
    C --> E{Window full or session over?}
    E -- yes --> S2
    E -- no --> W
```

Inside a session, a subagent can take a noisy step off the main window:

```mermaid
flowchart LR
    P[Parent agent: small window] -- Agent tool prompt string --> SA[Subagent: fresh window]
    SA -- many tool calls and results stay here --> SA
    SA -- final message only --> P
```

Built from [harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) and [subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md).

**Step by step: notes across sessions (added 2026-11)**

1. The first session runs with the initializer prompt. It creates `init.sh`, the progress log, the feature list (every entry with `passes` false) and a first git commit.
2. A later session starts with an empty window. The harness is the same, and only the first user prompt differs.
3. The agent reads `git log --oneline -20` and the progress file. This rebuilds what it needs in a few thousand tokens, not the whole old conversation.
4. It picks one feature, works on it and tests it.
5. It commits with a descriptive message, updates the progress file, and changes only `passes` in the feature list.
6. It leaves the environment clean. The next session, with a fresh window, repeats from step 2.

**Step by step: delegating to a subagent (added 2026-11)**

1. Your options define the subagent in `agents={...}` and include `"Agent"` in `allowed_tools`.
2. The parent decides the work fits the subagent's `description` and calls the `Agent` tool with a prompt string. That string is the only thing the subagent receives from the parent.
3. The subagent starts a fresh conversation, and runs its own tool calls. Its results stay in its own window.
4. The subagent sends its final message. Only that message returns to the parent.
5. The parent's window grows by that report. By default the subagent runs in the background, and the parent waits when its next action needs the report.
6. The parent's cost includes the subagent's own API requests, and `max_budget_usd` counts them.

All steps from [subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md) and [harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents).

---

## 5. Small working example

The example has seven parts. Parts 1 to 4 change your hand-written loop from topic 2.2. Part 5 is for an Agent SDK agent from topic 6.1. Parts 6 and 7 (added 2026-11) add a subagent and a notes file. Every part is a **learning prototype**.

The task for Parts 1 to 3: an agent must find the cause of an outage in a folder of large log files. It has two tools, `list_logs` and `read_log`. In the failing version, `read_log` returns a whole file. The model is `claude-sonnet-5-5`, the same ID as in 2.2 and 2.6. It appears in the supported-model lists for context editing and on-demand compaction. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing), [compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

Follow the team's method (team advice, not from the docs): log the numbers before you change anything. Then make one change at a time, and record tokens per turn and whether the task finishes.

### Part 1 — measure every turn (learning prototype)

```python
BUDGET = 60_000  # our own limit. Chosen low so that a lab run reaches it quickly.

def context_tokens(usage):
    """Tokens this call used: all three input buckets, plus the output."""
    return (usage.input_tokens
            + (usage.cache_read_input_tokens or 0)
            + (usage.cache_creation_input_tokens or 0)
            + usage.output_tokens)

# Inside your 2.2 loop, straight after client.messages.create(...):
#     used = context_tokens(response.usage)
#     print(f"turn {turn}: {used} tokens, {used / BUDGET:.0%} of budget, "
#           f"stop_reason={response.stop_reason}")
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team from the rule in the docs: add input and output tokens, plus cache read and cache creation tokens if caching. The `BUDGET` value is our own choice, not a number from the docs. Source for the rule: [compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand), [context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)

**What each important part does**

- `BUDGET` is your context budget (section 3.5). It is a number you pick. It is far below the model's real window on purpose.
- `context_tokens` adds the three input buckets. You learned in 2.6 that `input_tokens` alone is not the total input once caching is on.
- `+ usage.output_tokens` counts the reply, because the next request sends that reply back.
- `or 0` guards against a cache field that is empty.
- The print line gives you one row per turn. This table of rows is your "before" measurement. Without it you cannot show that a fix worked.

### Part 2 — trim at the source and load on demand (learning prototype)

```python
from pathlib import Path

LOG_DIR = Path("logs")
MAX_LINES = 40

def list_logs():
    """Identifiers only: file names and sizes, never file contents."""
    return [{"name": p.name, "bytes": p.stat().st_size}
            for p in sorted(LOG_DIR.glob("*.log"))]

def read_log(name, pattern):
    """Only the lines that contain `pattern`, capped at MAX_LINES."""
    path = LOG_DIR / Path(name).name  # drops any folder part the model sends
    with open(path) as f:
        hits = [line.rstrip() for line in f if pattern in line]
    shown = hits[:MAX_LINES]
    note = f"{len(hits)} matching lines in {path.name}; showing {len(shown)}."
    if len(hits) > len(shown):
        note += " Use a narrower pattern to see the rest."
    return note + "\n" + "\n".join(shown)
```

Not run by the content team — you will run and verify it in the lab.

This sample is the content team's own illustration. It is not from the docs. The brief has no reference code for trimming. It is plain Python that applies two ideas from the sources: return less from the tool, and keep "lightweight identifiers" in context. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

**What each important part does**

- `list_logs` is just-in-time retrieval. It returns names and sizes. A name costs a few tokens. The contents enter the window only if the model asks for them.
- `read_log(name, pattern)` is trimming at the source. The failing version returned the whole file. This one returns only matching lines. The tool's `input_schema` must now have both `name` and `pattern` as required inputs, and its description must say so (topic 2.2, section 3.2).
- `MAX_LINES` is a hard cap. Even a bad pattern cannot flood the window.
- `note` tells the model what was left out and how to get it. Without it the model cannot know the result was cut, and may conclude there is nothing more.
- `Path(name).name` keeps only the file name, so a model-supplied input cannot point outside `LOG_DIR`. This is the content team's own safeguard. The `tool_result` dispatcher and loop are unchanged from 2.2.

### Part 3 — clear old tool results (learning prototype)

Replace the `client.messages.create(...)` call in your loop with this one.

```python
response = client.beta.messages.create(
    model=MODEL,
    max_tokens=1024,
    tools=tools,
    messages=messages,
    betas=["context-management-2025-06-27"],
    context_management={
        "edits": [
            {
                "type": "clear_tool_uses_20250919",
                "trigger": {"type": "input_tokens", "value": 50000},
                "keep": {"type": "tool_uses", "value": 5},
                "clear_at_least": {"type": "input_tokens", "value": 5000},
            },
        ]
    },
)
print(response.stop_reason, getattr(response, "context_management", None))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs. The `trigger` and `keep` values are from the docs' Python dict. The `clear_at_least` value is from the same page's cURL sample. What we changed: we removed the `clear_thinking_20251015` edit, because this example does not use thinking, and we wrapped the dict in a full call. **The full Python call shape was not shown on the context-editing page.** It follows the SDK pattern (`client.beta.messages.create(betas=[...], ..., context_management=...)`) shown on the threshold-compaction page. Check it in the lab. Source: [context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing), [compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold)

**What each important part does**

- `client.beta.messages.create` and `betas=[...]` are how a beta feature is requested in Python. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- `"type": "clear_tool_uses_20250919"` selects the tool result clearing strategy.
- `trigger` says to start clearing once input passes 50,000 tokens. The default is 100,000.
- `keep` keeps the 5 most recent tool use and result pairs. The default is 3. The oldest are cleared first.
- `clear_at_least` says: do not clear at all unless at least 5,000 tokens would be removed. This is the caching trade-off from section 3.9. Each clearing breaks the cached prefix, so it must be worth it.
- `messages` is still your full local list. You keep appending to it as in 2.2. The server does the editing. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- The `print` line follows a piece of team advice: print `stop_reason` and the `context_management` field rather than assuming the feature applied. The docs say the response reports `context_management.applied_edits`. The `getattr` is there because the brief does not show how the Python SDK exposes that field.

### Part 4 — compact on demand (learning prototype)

This part is a separate, complete script. It uses a plain conversation with no tools, so that you can see compaction alone.

```python
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"
COMPACT_AT_TOKENS = 2500  # low on purpose, so a short conversation compacts
SYSTEM = "You help design a recipe app's data model. Keep answers short."
QUESTIONS = [
    "What are the main entities in the data model?", "Which fields should Recipe have?",
    "Which fields should Ingredient have?", "Which fields should RecipeIngredient have?",
    "Which fields should Step have?", "Which indexes should these tables have?",
    "Which fields should be required?", "Which fields should have default values?",
]

history = []
for turn, question in enumerate(QUESTIONS, start=1):
    history.append({"role": "user", "content": question})
    response = client.beta.messages.create(
        model=MODEL, max_tokens=8192, system=SYSTEM,
        betas=["compact-2026-09-04"], messages=history,
    )
    history.append({"role": "assistant", "content": response.content})

    # The next request sends this reply too, so count it.
    conversation_tokens = response.usage.input_tokens + response.usage.output_tokens
    if conversation_tokens > COMPACT_AT_TOKENS and turn < len(QUESTIONS):
        summary = client.beta.messages.create(
            model=MODEL, max_tokens=4096, system=SYSTEM,
            betas=["compact-2026-09-04"], messages=history,
            compaction={"type": "summarize"},
        )
        if summary.stop_reason == "compaction":
            history = [{"role": "assistant", "content": summary.content}]
            print(f"Compacted before turn {turn + 1}")
        else:
            print(f"No summary: stop_reason={summary.stop_reason}")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official sample. What we changed: the model ID (the docs use `claude-opus-5-5`) moved into a `MODEL` constant; the `BetaMessageParam` type import and annotation were removed; the question list and the call arguments were laid out on fewer lines; and the final `else` branch that prints the stop reason is our addition. Source: [compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand)

**What each important part does**

- `COMPACT_AT_TOKENS = 2500` is the budget. The docs sample sets it low so that a short conversation compacts. In a real agent, set it near your real input budget. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- `betas=["compact-2026-09-04"]` is on **every** call, not just the compaction call. Once a compaction block is in `history`, every later request needs the header. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- `conversation_tokens` adds input and output. This script uses no caching. If yours does, use `context_tokens` from Part 1, which adds the cache fields too.
- `and turn < len(QUESTIONS)` skips compaction after the last question. There is no next turn to save room for.
- The second `create` call is the compaction request. It sends the same `system` and the same `messages`, plus `compaction={"type": "summarize"}`. If your loop has `tools`, send the same `tools` as well.
- `max_tokens=4096` caps the whole summarization call. The docs say to allow several thousand tokens.
- `if summary.stop_reason == "compaction"` is the check from step 8 in section 4. Only this stop reason means a summary exists.
- `history = [{"role": "assistant", "content": summary.content}]` is the rebuild. The compaction block is now first, exactly as returned. All summarized messages are gone, because the whole list was replaced.
- The `else` branch keeps the old history, so the script tries again after the next turn. That is prototype behaviour. A production loop would branch on each stop reason in the step 8 table.

**A trap if you serialize the history yourself.** If you turn the blocks into dictionaries with `model_dump()`, it adds `text: null` and `citations: null` to the compaction block, and the API returns 400. Use `to_dict()` or `model_dump(exclude_none=True)`. ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))

### Part 5 — an Agent SDK agent that keeps its rules (learning prototype)

First, the summary instructions. Put this in the `CLAUDE.md` of the folder the agent works in.

```markdown
# Summary instructions

When summarizing this conversation, always preserve:
- The current task objective and acceptance criteria
- File paths that have been read or modified
- Test results and error messages
- Decisions made and the reasoning behind them
```

Copied unchanged from the docs. Source: [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md)

Not run by the content team — you will run and verify it in the lab.

Then the agent.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage

async def main():
    options = ClaudeAgentOptions(
        allowed_tools=["Read", "Glob", "Grep"],
        permission_mode="dontAsk",
        setting_sources=["project"],  # this is what loads CLAUDE.md
        max_turns=30,
    )
    try:
        async for message in query(
            prompt="Find the cause of the outage in the logs folder.", options=options
        ):
            if isinstance(message, SystemMessage):
                if getattr(message, "subtype", None) == "compact_boundary":
                    print("Context was compacted here.")
            elif isinstance(message, ResultMessage):
                if message.subtype == "success":
                    print(message.result)
                else:
                    print(f"Stopped without a result: {message.subtype}")
                print(message.usage)
    except Exception as exc:
        print(f"Run ended with an error: {exc}")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team from the options the docs page uses (`allowed_tools`, `setting_sources=["project"]`, `max_turns=30`) and its handling of `ResultMessage.subtype`. `permission_mode="dontAsk"` and the `try` / `except` come from topic 6.1. **The brief does not show the Python code for reading the `compact_boundary` subtype.** It states only that a `SystemMessage` with that subtype is emitted. The `getattr` line is our guess at the attribute name. Check it in the lab. Source: [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md)

**What each important part does**

- The CLAUDE.md section tells the SDK's summarizer what must survive compaction. The header text is free-form. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
- `setting_sources=["project"]` loads CLAUDE.md. Without it, the summary instructions and any persistent rules in the file are not loaded. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
- `allowed_tools=["Read", "Glob", "Grep"]` with `permission_mode="dontAsk"` is the read-only, locked-down pattern from topic 6.1.
- `max_turns=30` is the hard stop. The default is no limit. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
- The `compact_boundary` check tells you that compaction happened and at which point in the run. If the agent starts behaving differently after that line prints, suspect a fact lost in the summary.
- `message.subtype == "success"` is checked before `message.result`. A run that hits `max_turns` gives `error_max_turns` and has no `result` field. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
- `message.usage` is your measurement for the whole run. Record it before and after each change.

**What these prototypes do not do**

- Part 4 handles a missing summary only by printing and trying again later.
- None of them handles API errors, retries or rate limits (topic 2.4).
- None of them sums `usage.iterations` to get the true cost of a compaction call.
- Part 5 does not trim the output of built-in tools. The brief does not cover how to do that in the SDK. The levers the brief does give for an SDK agent are in section 6.

### Part 6 — isolate the noisy search in a subagent (learning prototype) (added 2026-11)

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition


async def main():
    async for message in query(
        prompt=("Use the log-reader subagent to find the cause of the outage "
                "in the logs folder, and wait for its report."),
        options=ClaudeAgentOptions(
            allowed_tools=["Read", "Grep", "Glob", "Agent"],
            agents={
                "log-reader": AgentDefinition(
                    description="Searches large log files and reports findings",
                    prompt="""You search log files. Report only: the file paths
you checked, the exact error lines that matter, and your conclusion.""",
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

Not run by the content team — you will run and verify it in the lab.

Adapted from the official subagent example. What we changed: the prompt, the subagent's name, description and system prompt (now about logs, and telling it what to report), and the request to wait for the report. The structure is unchanged. Source: [subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md)

**What each important part does**

- `agents={"log-reader": AgentDefinition(...)}` defines the subagent. `description` and `prompt` are required.
- `"Agent"` in `allowed_tools` lets the parent start subagents. Without it, the parent cannot call the subagent.
- `tools=["Read", "Grep", "Glob"]` limits the subagent to read-only tools. If you leave `tools` out, it inherits all subagent tools.
- The subagent's `prompt` lists exactly what to report. The parent sees only the final message, so this decides which facts survive. (Team advice.)
- "and wait for its report" matters because a subagent runs in the background by default.
- `hasattr(message, "result")` is the reference sample's way to find the final message. Production code should check `ResultMessage.subtype` first, as in Part 5.
- To compare, run the task once without the subagent and once with it, and record the main agent's tokens per turn (team advice).

### Part 7 — a notes file that survives a context reset (learning prototype) (added 2026-11)

This is a data shape, not a program. The brief has no reference code for it. The shape follows the harness article's feature list. The entries are our own example.

```json
[
  {
    "category": "diagnosis",
    "description": "Identify which service first logged the outage error",
    "steps": ["List logs", "Search each log for the first ERROR line"],
    "passes": false
  },
  {
    "category": "diagnosis",
    "description": "Record the root cause with file path and line",
    "steps": ["Read the matching lines", "Write the cause to claude-progress.txt"],
    "passes": false
  }
]
```

Not run by the content team — you will run and verify it in the lab.

Source for the shape: [harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents). The contents are the content team's illustration.

**How to use it**

- Tell the agent in CLAUDE.md or the first prompt: "At the start of every session, read `claude-progress.txt` and this file. After each step, append what you found to the progress file. Change only `passes`."
- Every entry starts with `passes: false`. The agent may flip only that field. The article chose JSON because models alter it less than Markdown.
- Reset the context on purpose (start a new session) and check that the agent resumes from the files and not from scratch.
- Put a planted fact, such as an ID, in the progress file and check it comes back after the reset.

---

## 6. Real-world use

A production agent uses the same ideas. The differences are in how many are combined, and how they are checked.

**Keep the fixed part small.** The docs' advice for keeping an SDK agent's context efficient: ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

- **Use subagents.** A subagent returns only its final response, so the main context grows by a summary and not by every file the subagent read.
- **Scope tools.** Give each subagent only the tools it needs, with the `tools` field on `AgentDefinition`. Fewer tool definitions means fewer tokens on every request.
- **Watch MCP server tool-schema costs.** Each connected server adds tool definitions. MCP tool search defers those schemas by default, so they load on demand.
- **Use a lower `effort` for routine tasks.**

**Put rules where compaction cannot reach them.** Persistent rules go in CLAUDE.md, which is re-injected on every request. Summary instructions go there too. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

**Keep a full record outside the window.** The docs' example use of the `PreCompact` hook is archiving the full transcript before it is summarized. Hooks run in your application process, so the archive costs no context. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md)) For an audit trail this matters: the summary is not the record.

**Save facts before they are cleared.** With the memory tool and context editing together, Claude gets a warning as context nears the clearing threshold and can write what it needs to `/memories` first. Your memory handler must reject any path outside `/memories`. An attempt to escape that folder is called **path traversal**. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool), [context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

**Protect the results that must stay.** `exclude_tools` names tools whose results are never cleared. The docs' cURL sample excludes `web_search`. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

**Cap the spend.** `max_turns` and `max_budget_usd` both default to no limit. Hitting one gives a `ResultMessage` with subtype `error_max_turns` or `error_max_budget_usd` and no `result` field. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

**Observe, do not assume.** Log `usage` per turn, the `stop_reason`, `context_management.applied_edits`, and each `compact_boundary`. Count compaction calls through `usage.iterations`, because their top-level token fields are zero. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing), [compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand)) Team advice, not from the docs: treat beta headers and model lists as moving targets, and print what the response reports rather than assuming a feature applied.

**Estimate before a risky call.** `count_tokens` accepts the same `context_management` configuration and returns the count after clearing, with `context_management.original_input_tokens` for the count before. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

**Harness and notes for multi-session work (added 2026-11).** The harness article's setup is the production pattern for tasks bigger than one window. One initializer session prepares `init.sh`, a progress file, a JSON feature list and a git commit. Each coding session reads git history and the progress file, does one feature, tests it, and commits. Git history and the progress file act as the memory between sessions. ([harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)) Keep the feature list in JSON and let agents change only `passes`.

**Subagents for noisy work (added 2026-11).** Send searches, large reads and parallel exploration to subagents, so the main window grows by a report and not by every file read. Give each a narrow `tools` list. Watch cost: each subagent makes its own API requests, `max_budget_usd` includes them, and depth and concurrency are capped by `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3) and `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20). Log messages that carry `parent_tool_use_id` to see which subagent did what, and match both `"Agent"` and `"Task"` as the tool name. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

**Measure rot, do not guess (added 2026-11).** Because rot starts before the limit and varies by model, test your own agent at different context sizes on a task with a known answer. Team advice, not from the docs: plant a known fact early and check it is still used late.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Compaction loses information.** Images, documents and fetched URLs in summarized messages are lost. Specific early instructions may be lost. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
- **Compaction costs an extra call.** It is billed like any request. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- **Compaction can fail quietly.** A response with no summary is still HTTP 200 with empty `content`. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- **Clearing breaks the cache.** Each clearing invalidates the cached prefix you set up in 2.6. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- **The two cannot share a request.** You cannot combine the `compaction` parameter with `context_management` on one request. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- **The features are beta.** Three features, three headers, and one earlier approach already deprecated. The context-editing page says client-side `compaction_control` is deprecated in the TypeScript and Ruby SDKs and removed in Python SDK v1.0. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- **Model support differs.** In the brief's model lists, `claude-haiku-4-5-20251001` supports context editing but not on-demand compaction. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing), [compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- **Old SDK versions have a bug.** SDK versions before Python 1.8.0 and TypeScript 0.128.0 send disallowed parameters on the compaction request when the tool runner is used. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- **A big window is not a fix.** Context rot applies inside a 1M window too. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Threshold compaction: header `compact-2026-01-12`, edit `{"type": "compact_20260112"}` inside `context_management.edits` | The API compacts for you when input reaches `trigger` (default 150,000 input tokens, minimum 50,000). The API drops all blocks before the last `compaction` block. ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold)) | You do not choose the moment. The docs prefer on-demand where it is available. ([compaction](https://platform.claude.com/docs/en/build-with-claude/compaction)) If no summary is generated, the block's `content` is null and the block is ignored. | Emerging (beta) |
| Your own summarizer | Full control of the prompt and of what is kept. ([compaction](https://platform.claude.com/docs/en/build-with-claude/compaction)) | You write and test all of it. | The brief gives no detail |
| Agent SDK automatic compaction | Nothing to write. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md)) | Early instructions may be lost unless they are in CLAUDE.md. | Emerging (the SDK is 0.x, as stated in topic 6.1) |
| Subagents | A clean window per piece of work; the main context grows by a summary only. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md)) | The main agent sees only the final response, not the detail. | Topics 4.3 and 6.6 |
| Memory tool | Facts survive clearing and compaction. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)) | You write and secure the handler. | Covered later in this module |
| Task budgets | The model is told its token budget. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)) | Beta, on supported models only. The brief did not open its page. | Emerging (beta) |

Threshold compaction has two more parameters: `pause_after_compaction` (default `false`; if true, the response has `stop_reason: "compaction"`) and `instructions` (default null; replaces the default prompt). ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))

**Trade-off summary (team advice, not from the docs)**

| Fix | Loses information? | Extra model call? | Breaks the cache? |
|---|---|---|---|
| Trim at the source | Only what you chose to leave out | No | No |
| Load on demand | No, it can be fetched later | No, but more tool calls | No |
| Clear old tool results | The cleared results, unless re-fetched or saved | No | Yes |
| Compact | Yes, anything the summary drops | Yes | The brief does not say |

The first three columns restate facts from sections 3.7 to 3.10. The "breaks the cache" entry for trimming is team advice. The entry for clearing is from [context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing).

**When not to use these techniques**

- **On a short task that fits comfortably.** Measure first. If the per-turn numbers from Part 1 stay well under your budget, compaction only adds cost and risk of loss. (Team advice.)
- **Do not compact when a cheaper fix works.** Trim and load on demand first. Compaction comes last. (Team advice.)
- **Do not clear a tool's results if the agent must reread them later** and cannot fetch them again. Use `exclude_tools`, or save the facts first. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- **Do not rely on a summary to carry a rule.** Put the rule in CLAUDE.md. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))
- **Do not rely on the `PreCompact` hook to block compaction.** That behaviour is unverified (see Maturity).

**Limits, trade-offs and when not to use the added techniques (added 2026-11)**

- **Subagents cost more in total.** Each makes its own API requests, so total tokens and spend can rise even though the main window stays small. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))
- **The parent sees only the report.** A vague or incomplete report loses facts for good. And a non-fork subagent does not see the parent's history, so anything it needs must be in the prompt string. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))
- **Subagent details move fast.** The tool was renamed from `Task` to `Agent`, and some fields are version-gated or TypeScript-only. Check the page for your SDK version. (Emerging; `resources.md`, section 6)
- **Do not use a subagent for a small step** that adds little to the window. You pay for extra requests and a handoff for no gain. (Team advice.)
- **Notes are only as good as the agent's discipline.** An agent that does not update the progress file leaves the next session blind. Compaction alone was not enough in the harness article, and notes alone do not give conversational flow. Pick by task, as in 3.17. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))
- **Notes are not a fix for a tool that returns too much.** Trim at the source first.
- **The harness article is one source.** The initializer and coding agent recipe is documented in a single Anthropic article, so treat it as an example to adapt. The term "agent harness" is loose.
- **Chroma's results are third-party and benchmark-specific.** Use them as evidence that rot exists, not as exact numbers for your model. ([Chroma](https://www.trychroma.com/research/context-rot))

---

## 8. Common mistakes

**1. Changing things before measuring**

- *How to spot it:* you cannot say how many tokens the agent used per turn before your fix.
- *How to fix it:* log `usage` on every turn first. Then make one change at a time. (Team advice.)

**2. Reading `input_tokens` as the whole input**

- *How to spot it:* your budget check never fires, although the run later fails as too long. Caching is on.
- *How to fix it:* add `cache_read_input_tokens` and `cache_creation_input_tokens`. All three count toward the window. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**3. A tool that returns everything**

- *How to spot it:* one turn's token count jumps by thousands straight after a tool call, and stays high on every later turn.
- *How to fix it:* return only the needed lines or fields, cap the size, and say what was left out. "Large tool outputs consume significant context." ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

**4. Loading every document into the prompt upfront**

- *How to spot it:* the first request is already large, and most of the loaded text is never used.
- *How to fix it:* keep identifiers in context and load through a tool at runtime. Use a hybrid where a little upfront helps. ([article](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

**5. Thinking a 1M window means no context work**

- *How to spot it:* the run never errors, but answers get worse or the agent forgets earlier findings late in a long task.
- *How to fix it:* this is context rot. Curate anyway. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**6. Not checking `stop_reason` on the compaction call**

- *How to spot it:* after "compacting", the history is empty or the agent has forgotten everything. The response was HTTP 200 with empty `content`.
- *How to fix it:* use the summary only when `stop_reason` is `"compaction"`. Handle `max_tokens`, `model_context_window_exceeded`, `tool_use`, `refusal` and `end_turn` as in the step 8 table. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**7. Leaving the compaction block out**

- *How to spot it:* no error at all. Claude simply has no summary and behaves as if the conversation just started. The docs call this a silent mistake.
- *How to fix it:* put the returned block first in `messages`, exactly as returned, including `signature`. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**8. Leaving the summarized messages after the block**

- *How to spot it:* no error, but the token count does not drop after compaction. The old messages are being sent again. This is the second silent mistake.
- *How to fix it:* remove exactly the messages that were summarized. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**9. Editing or misplacing the compaction block**

- *How to spot it:* a 400 error: `compaction_block_misplaced`, `compaction_signature_invalid` or `compaction_content_mismatch`. A 400 `compaction_nothing_to_summarize` means there was nothing to compact. A 529 `compaction_unavailable` means retry.
- *How to fix it:* send exactly one block, first, unchanged, with the beta header on every later request. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**10. Serializing the block with `model_dump()`**

- *How to spot it:* a 400 error after you saved and reloaded the history. The block now has `text: null` and `citations: null`.
- *How to fix it:* use `to_dict()` or `model_dump(exclude_none=True)`. ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))

**11. Clearing a little, often**

- *How to spot it:* after you turn on clearing, `cache_read_input_tokens` falls and cost per turn rises.
- *How to fix it:* set `clear_at_least` so each clearing is worth the cache loss. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

**12. Sending `compaction` and `context_management` together**

- *How to spot it:* the compaction request is rejected.
- *How to fix it:* leave `context_management` off the compaction request. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**13. A rule that lives only in the first prompt**

- *How to spot it:* the SDK agent follows a constraint early in the run and breaks it after a `compact_boundary`.
- *How to fix it:* move the rule to CLAUDE.md and load it with `setting_sources`. Add summary instructions. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

**14. Reading `result` without checking `subtype`**

- *How to spot it:* an error or an empty value at the end of a long run that hit `max_turns` or `max_budget_usd`.
- *How to fix it:* check `subtype` first. `error_max_turns` and `error_max_budget_usd` have no `result` field. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md))

**15. Compacting while a tool call has no result**

- *How to spot it:* the compaction request is rejected, and the last assistant message in `messages` holds a `tool_use` block with no matching `tool_result`.
- *How to fix it:* do not send a compaction request while the last assistant turn has a `tool_use` with no `tool_result`. Append the results first, then run the budget check. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**16. Under-counting the cost of compaction**

- *How to spot it:* your cost report shows zero tokens for the compaction calls.
- *How to fix it:* sum across `usage.iterations`. The top-level `input_tokens` and `output_tokens` are zero for that call. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**Added 2026-11: mistakes with notes, harnesses and subagents**

**17. Relying on compaction alone across many sessions**

- *How to spot it:* each new session redoes work or contradicts earlier progress, even though compaction is on.
- *How to fix it:* add a progress file and a feature list, and have each session read them and git history at the start. ([harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents))

**18. A free-form notes file that the agent rewrites**

- *How to spot it:* the feature list changes shape, entries vanish, or tests are marked passing without being run.
- *How to fix it:* use JSON, and tell the agent it may change only `passes`. The article chose JSON because models alter it less than Markdown. ([harnesses article](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents))

**19. Assuming the subagent knows what the parent knows**

- *How to spot it:* the subagent asks for context it should have, or repeats work the parent already did.
- *How to fix it:* a non-fork subagent (a fork copies the conversation so far; a non-fork starts fresh) gets no parent history, tool results or system prompt. It does get its own prompt, the project CLAUDE.md (if loaded via `setting_sources`) and its tool definitions. Put file paths, errors and decisions in the `Agent` tool's prompt string. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

**20. A vague subagent report**

- *How to spot it:* the parent lacks a file path or an exact error line that the subagent saw.
- *How to fix it:* write the subagent's `prompt` so it lists what to report. The parent sees only the final message. (Team advice.)

**21. Forgetting `"Agent"` in `allowed_tools`**

- *How to spot it:* the parent never starts the subagent, though it is defined in `agents`.
- *How to fix it:* include `"Agent"` in `allowed_tools`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

**22. Matching only one tool name**

- *How to spot it:* your logging or hooks miss subagent calls in some SDK versions.
- *How to fix it:* match both `"Agent"` and `"Task"`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

**23. Treating subagents as free**

- *How to spot it:* the main window is small, but the bill grew, or the run stops with `error_max_budget_usd` or `Concurrent subagent limit reached`.
- *How to fix it:* remember that each subagent makes its own API requests. Set `max_budget_usd`, and limit depth and concurrency. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

**24. Using the parent's result before a background subagent has reported**

- *How to spot it:* the parent answers without the subagent's findings. The subagent's status was `async_launched`.
- *How to fix it:* ask the parent to wait in the prompt, or set `background`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents.md))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. An agent with a 1M-token window reads twenty large files and gives a wrong final answer. It never raised an error. Name what counts toward the window, explain the two different ways a long task can fail, and say which one happened here and why a bigger window would not have helped.
2. You have four fixes: trim at the source, load on demand, clear old tool results, compact. Put them in the order you would try them and defend the order. For each one, say what it can lose, whether it costs an extra model call, and what it does to the prompt cache from topic 2.6.
3. Walk through one on-demand compaction from the moment your budget check fires to the next normal request. Say what you send, what comes back, what you check first, and exactly how you rebuild `messages`. Then explain why a rule typed into the first prompt of an SDK agent can disappear after a `compact_boundary`, and where you would put it instead.
4. (Added 2026-11) A big task needs many sessions and a lot of noisy searching. Define "context rot" and "agent harness" in your own words. Then design the harness: what files and git steps carry progress from one session to the next, why the feature list is JSON, and which step you would give to a subagent. Say what that subagent receives, what it returns, what it costs, and what could go wrong if its report is vague. Finish by saying which of compaction, note-taking and subagents suits a long chat, a task with milestones, and a research job.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Effective context engineering for AI agents — https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents (the brief read this page through a summary, so quoted terms are as the summary gave them)
- Context windows — https://platform.claude.com/docs/en/build-with-claude/context-windows
- Context editing — https://platform.claude.com/docs/en/build-with-claude/context-editing (the brief read only the first 100,000 characters)
- Compaction overview — https://platform.claude.com/docs/en/build-with-claude/compaction
- Compaction on demand — https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
- Compaction at a threshold — https://platform.claude.com/docs/en/build-with-claude/compaction-threshold (the brief read only the first 100,000 characters)
- How the agent loop works (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/agent-loop.md
- Memory tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool (Optional; memory is covered later in this module)
- Effective harnesses for long-running agents (added 2026-11) — https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents (read through a summary, so quotes are as the summary gave them)
- Subagents in the SDK (added 2026-11) — https://code.claude.com/docs/en/agent-sdk/subagents.md (read through a summary)
- Context Rot, Chroma research (added 2026-11; Optional, third-party) — https://www.trychroma.com/research/context-rot

Versions recorded in the brief on 2026-11-25: `anthropic` (Python) 2.14.0 and `claude-agent-sdk` (Python) 0.2.189, both needing Python 3.10 or later. ([anthropic on PyPI](https://pypi.org/project/anthropic/), [claude-agent-sdk on PyPI](https://pypi.org/project/claude-agent-sdk/))

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson was run.
- The full Python call for context editing (Part 3) was not shown on the context-editing page. Its shape comes from the SDK pattern on the threshold-compaction page.
- How the Python SDKs expose `context_management.applied_edits` on a response, and the `subtype` of a `SystemMessage`, is not shown in the brief. Parts 3 and 5 use `getattr` for that reason.
- The trimming code in Part 2 is the content team's own. It has no docs source.
- Whether the `PreCompact` hook can block compaction, and whether it fires on automatic compaction in current SDK versions, was not confirmed from official docs.
- What compaction does to the prompt cache is not stated in the brief.
- How to trim the output of built-in tools inside an Agent SDK agent is not covered in the brief.
- Pricing was not opened. Whether `claude-sonnet-5-5` is the cheapest sensible model for this lesson was not checked.
- Pages not opened by the brief: keep-recent-turns compaction, background compaction, task budgets, token counting, prompt caching, and the Agent SDK quickstart and hooks pages. (The harnesses article was opened for the added 2026-11 material.) Topic 2.6 covers token counting and prompt caching from its own brief.
- The tails of the context-editing and compaction-threshold pages were not read. They may hold details this lesson does not mention.
- Added 2026-11: the harness, context-rot and subagent pages were read through summaries, so quotes are as the summary gave them. Not opened: the Claude Code `sub-agents.md` page (forks, auto-compact window), the Opus 5 prompting guide's subagent section, and the Chroma technical paper. The Part 6 subagent code and the Part 7 notes file were not run. The Part 7 entries are the content team's illustration, and no docs source gives code for reading or updating the notes. The harness article has no formal definition of "agent harness"; the one in 3.14 is the content team's own. The `Agent` versus `Task` tool name and other subagent fields change between SDK versions, so check your version.
