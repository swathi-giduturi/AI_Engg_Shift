# 3.2 How Claude Code works inside: the loop, built-in tools, the context window, sessions

**Outcome:** you can draw and explain what happens between typing a request and a file being edited, and link each step to your 2.2 loop.

**Maturity:** the core pattern is **Established**: a model that calls tools in a loop, reads the results and repeats. It is the same pattern as your 2.2 loop. The product surface around it is **Emerging**: permission modes (Auto mode is new), compaction behaviour, session features and which tools are available all change by version and by model. The brief checked Claude Code at version 2.1.332 on 2026-11-25. Check `/help` and the docs each time. ([changelog](https://code.claude.com/docs/en/changelog))

**Maturity of the deepening material (added 2026-11, deepening):** prompt caching, tool search, subagents and the permission order are **Established** as concepts. Their defaults and numbers are version-gated and changed within weeks (cache TTL defaults, `Task` renamed `Agent`, `TaskOutput` removed, `Glob` and `Grep` absent on macOS and Linux). Treat every number in sections 3.11 to 3.19 (967K compact point, 25,000-token `Read` limit, 4,096-character tool-description cut, TTL defaults) as **Emerging**. Re-check it against the docs before you rely on it. The deepening pass re-checked the changelog on 2026-11-27: the top entry was still 2.1.332. ([changelog](https://code.claude.com/docs/en/changelog); see resources.md section 4)

**Cost note:** Claude Code needs a Claude subscription, a Claude Console account with paid credits, or a supported cloud provider. ([quickstart](https://code.claude.com/docs/en/quickstart)) Your 2.2 loop calls the API and has its own small cost.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." In 3.1 you used Claude Code. Here you learn what it does inside. You cannot design agents on a tool you treat as a black box.

**In real systems**

- Claude Code is an agentic assistant that runs in your terminal. When you give it a task, it gathers context, takes action and verifies results, in a loop. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))
- The Agent SDK "runs the same execution loop that powers Claude Code". ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) So what you learn here carries over to module 6, where you build agents in code.
- Every later topic in this module changes one part of this picture: 3.3 changes what is loaded into context, 3.4 changes the permission check, 3.5 runs the loop with no person at the keyboard. You need the picture first.

---

## 2. Prerequisites

You need two earlier topics.

- **3.1 Claude Code basics.** You must be able to start Claude Code in a project, give it a small request, and name the built-in tools it used.
- **2.2 Tool use and the hand-written agent loop.** You must know these names from your own code: the `messages` list, the `tools` list, the `tool_use` block, the `tool_result` block, `stop_reason`, the `run_tool` dispatcher and the `MAX_TURNS` cap.

**If your 2.2 loop is broken:** do not debug it in this topic. Use the loop in section 5 of the 2.2 lesson as it stands. It already has a turn cap.

Nothing else is assumed.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Model plus harness

Two components power Claude Code: a **model** that reasons and **tools** that act. Claude Code itself is the layer around the model. It provides the tools and manages what the model sees. The docs call this layer the **agentic harness**. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

In 2.2 you wrote a small harness yourself. Your Python script held the `messages` list, sent the tools, and ran `run_tool`. Claude Code is a much larger version of that script. (This comparison is the content team's teaching frame. The docs pages in the brief do not show Claude Code's raw API calls.)

### 3.2 The loop and its three phases

Claude Code works through three phases: **gather context**, **take action**, **verify results**. The phases blend together, and tools are used in all three. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

The loop repeats until the task is complete. Claude decides each step from what it learned in the step before. The docs describe it as "chaining dozens of actions together". You can interrupt at any point. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

Without tools, Claude can only respond with text. Each tool use returns information that feeds back into the loop and informs the next decision. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works)) You saw this in 2.2: the `tool_result` goes back to the model.

### 3.3 A turn

A **turn** is one pass through the loop. Claude produces output. If the output has tool calls, the harness runs them and feeds the results back automatically. The loop ends when Claude produces output with no tool calls. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

In your 2.2 code, one turn is one trip round the `for _ in range(MAX_TURNS)` loop.

### 3.4 The built-in tools

A **built-in tool** is a tool that ships with Claude Code. You do not write it. The docs group them into five categories. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

| Category | What it does |
|---|---|
| File operations | Read, edit, create and rename files |
| Search | Find files by pattern, search file contents with regex |
| Execution | Run shell commands, servers, tests, git |
| Web | Search the web, fetch documentation |
| Code intelligence | Type errors, jump to definition. Needs code intelligence plugins |

Claude also has tools for spawning subagents and for asking you questions. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

Each tool has an exact name. These names are the strings you will later use in permission rules (3.4), subagent tool lists (4.3) and hook matchers (4.4). (A **subagent** is a helper Claude with its own context window, see 3.14. A **hook** is your own script that Claude Code runs at set points, and its **matcher** picks which tool names it applies to, see 3.18 and topic 4.4.) ([tools-reference](https://code.claude.com/docs/en/tools-reference))

| Tool name | What it does | Asks permission in Manual mode? |
|---|---|---|
| `Read` | Reads files | No |
| `Edit` | Makes targeted edits to a file | Yes |
| `Write` | Creates or overwrites a file | Yes |
| `Bash` | Runs shell commands | Yes, but a built-in set of read-only commands runs without a prompt |
| `Glob` | Finds files by pattern | No |
| `Grep` | Searches file contents | No |
| `WebFetch`, `WebSearch` | Fetch a page, search the web | Yes |
| `Agent` | Spawns a subagent with its own context window | No |
| `AskUserQuestion` | Asks you a multiple-choice question | No |

Source: [tools-reference](https://code.claude.com/docs/en/tools-reference). The permission column describes Manual mode for paths inside the working directory. The same page also lists `Skill` and `ToolSearch`.

**Caution on `Glob` and `Grep`.** The tools table marks both as "Absent by default on macOS, Linux, and WSL". The "Glob tool behavior" section explains why. On those systems Claude Code leaves both out of the default tool set, and Claude searches with `find` and `grep` through the `Bash` tool instead. In Claude's shell those commands run embedded versions of `bfs` and `ugrep`. The searches reach hooks and permission rules as `Bash` calls. ([tools-reference](https://code.claude.com/docs/en/tools-reference))

So on a Mac, expect to see a search as a `Bash` call running `find` or `grep`, not as `Glob` or `Grep`. The tools come back if you name `Glob` or `Grep` in `--tools` or `--allowedTools` at start, or if a subagent lists them in its `tools` field and leaves out `Bash`. An allow rule in a settings file does not restore them. The Agent SDK page lists both as built-in SDK tools. ([tools-reference](https://code.claude.com/docs/en/tools-reference), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Flags or subagent settings can change what your session shows, so note which tool name actually appears.

### 3.5 Two tools in detail: `Edit` and `Bash`

These two change your project, so you need to know how they behave.

**`Edit` does exact string replacement.** It takes an `old_string` and a `new_string`. There is no regex and no fuzzy matching. Three checks must pass. ([tools-reference](https://code.claude.com/docs/en/tools-reference))

1. **Read before edit.** Claude must have read the file in this conversation. Older models such as Claude Opus 4.6 and Claude Haiku 4.5 always require this. Newer models can edit an unread file when reading it would not need a permission prompt and the `Read` tool is available. A read cut short with a `PARTIAL view` notice does not count. Claude can also meet the check by viewing the file with a single-file `Bash` command such as `cat`, `head` or `grep`, with no pipes or redirects, if it printed some of the file's text.
2. **Match.** `old_string` must appear in the file exactly as written. One whitespace difference is a miss.
3. **Uniqueness.** `old_string` must appear exactly once. If it appears more often, Claude must use a longer string or set `replace_all: true`.

You may have seen in 3.1 that Claude reads a file before it edits it. This check is why, on older models. On a newer model, a file inside the working directory can be edited with no `Read` first, because `Read` needs no prompt. Record what you actually see.

**`Bash` runs each command in a separate process.** ([tools-reference](https://code.claude.com/docs/en/tools-reference))

- Environment variables do not persist between commands.
- `cd` carries over only from a foreground command that exits with code 0 and ends inside the project directory (or an added working directory). If it ends outside, Claude Code resets to the project directory and appends `Shell cwd was reset to <dir>` to the tool result.
- The default timeout is two minutes (`BASH_DEFAULT_TIMEOUT_MS`). The ceiling is ten minutes (`BASH_MAX_TIMEOUT_MS`).
- Valid output comes back inline up to roughly 30,000 characters. Failure output comes back up to roughly 10,000 characters.

### 3.6 Permission modes

A **permission mode** decides when Claude Code asks you before a tool runs. You cycle through the modes with `Shift+Tab`. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

| Mode | Behaviour |
|---|---|
| Auto | A classifier (an automatic reviewer) checks most actions and blocks risky ones instead of asking you |
| Manual | Asks before file edits and shell commands |
| Accept edits | Edits files and runs common filesystem commands such as `mkdir` and `mv` without asking |
| Plan | Explores and proposes a plan without editing source files |

Auto mode is the built-in starting mode from version 2.1.283, for interactive terminal and VS Code sessions. On earlier versions it is the starting mode only on Pro, Max, Ultra and Team plans. Press `Shift+Tab` to check which mode you are in. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works)) Topic 3.4 covers modes and rules in full. Here you only need to know that a check sits between "the model asks for a tool" and "the tool runs".

**What happens on a denial.** When a tool call is denied, Claude receives a rejection message as the tool result. It typically tries a different approach or reports that it cannot proceed. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) The loop does not crash. In 2.2 terms, this is like your `tool_result` with `is_error: True`: the model still gets an answer for its tool call.

### 3.7 The context window

The **context window** is the limited amount of text, counted in tokens, that the model can see at once. In Claude Code it holds all of these. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

- the conversation history
- file contents Claude has read
- command outputs
- CLAUDE.md (your project instruction file, topic 3.3)
- auto memory (notes Claude Code keeps between sessions, topic 3.3)
- loaded skills (topic 4.1)
- system instructions

Some of this loads before you type anything: the system prompt, environment information, CLAUDE.md, auto memory, MCP tool names and skill descriptions. ([context-window](https://code.claude.com/docs/en/context-window)) MCP is the way Claude Code connects to external services (module 5).

The window does not reset between turns. Everything accumulates. Large tool outputs consume significant context. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

The docs give example sizes. They are illustrative only, not measurements of your project: system prompt 4,200 tokens; project CLAUDE.md 1,800; one file read 1,100 to 2,400; `npm test` output 1,200. ([context-window](https://code.claude.com/docs/en/context-window))

Run `/context` to see what is using space. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

Claude Code also adds its own context beside your messages, as **system reminders**. Examples are CLAUDE.md files, the output style, and a note that a file Claude edited has changed on disk. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

### 3.8 Compaction

**Compaction** means replacing the conversation history with a summary, to free space. As context nears the limit, Claude Code does this automatically. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

The cost: detailed early instructions may be lost. So put lasting rules in CLAUDE.md, not only in chat. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

What survives compaction ([context-window](https://code.claude.com/docs/en/context-window)):

- the system prompt and output style
- project-root CLAUDE.md and auto memory, which are re-injected from disk
- up to five most recently modified files, which are re-read. A file over 5,000 tokens comes back only as a `Referenced file` path
- the bodies of skills you invoked, capped at 5,000 tokens each and 25,000 in total

Path-scoped rules and nested CLAUDE.md files are summarized away. They reload on demand. ([context-window](https://code.claude.com/docs/en/context-window))

Three commands manage context. ([sessions](https://code.claude.com/docs/en/sessions), [how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

| Command | Effect |
|---|---|
| `/context` | Shows what consumes context |
| `/compact [instructions]` | Replaces history with a summary. Example: `/compact focus on the API changes` |
| `/clear` | Starts fresh with empty context. The previous session is saved and can be resumed with `/resume` |

In the docs' example timeline, 22,225 tokens were in use before `/compact` and 17,095 after. ([context-window](https://code.claude.com/docs/en/context-window)) Illustrative only.

### 3.9 Sessions and the transcript

A **session** is one conversation with Claude Code in one project directory. The **transcript** is its record on disk. Every message, tool use and result is written to a plaintext JSONL file ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works)). This is approximate: the transcript also records requests sent to the model and metadata entries (see 3.19). JSONL means a text file with one JSON object per line. It sits at:

```text
~/.claude/projects/<project>/<session-id>.jsonl
```

`<project>` is the working directory path with non-alphanumeric characters replaced by `-`. Very long paths are truncated to 200 characters with a hash appended. The entry format is internal and changes between versions. Default retention is 30 days, set by `cleanupPeriodDays` in `settings.json`. ([sessions](https://code.claude.com/docs/en/sessions))

Sessions are independent. Each new session starts with a fresh context window and no history from earlier sessions. Learnings persist only through auto memory and CLAUDE.md. Sessions are tied to the project directory. If you switch git branches, the conversation history stays while the files change. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

To **resume** is to reopen a session with its history. Resume keeps the same session ID and appends to it. To **fork** is to copy the history into a new session ID and leave the original unchanged. ([sessions](https://code.claude.com/docs/en/sessions))

### 3.10 Checkpoints and control

A **checkpoint** is a snapshot of your code's state. Checkpointing "automatically captures the state of your code before each prompt you send that starts a turn". So a checkpoint is taken per user prompt, not per individual edit. Claude Code keeps file snapshots for the 100 most recent checkpoints. Press `Esc` twice (with the prompt input empty) or run `/rewind` (alias `/undo`) to rewind, or ask Claude to undo. Checkpoints are separate from git. They cover changes made by Claude's file-editing tools only, so a file changed only through `Bash` is not tracked. They cannot undo remote actions such as changes to databases, APIs or deployments. ([checkpointing](https://code.claude.com/docs/en/checkpointing), [how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

Two controls work while Claude is running. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

- `Esc` stops Claude and cancels the running tool call.
- Typing a message and pressing `Enter` queues it. Claude reads it as soon as the current tool calls finish, within the same turn.

### 3.11 Prompt caching inside Claude Code (added 2026-11, deepening)

**Why it matters.** Each message you send makes a new API request. The model remembers nothing between requests. So Claude Code re-sends the full context every time: system prompt, project context, every earlier message and tool result, and your new message. **Prompt caching** lets the API reuse work it already did on the start of that request. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**The rule.** The API caches by exact **prefix** match. A prefix is the start of the request, up to some point. "A change anywhere in the prefix recomputes everything after it". There is no per-file or per-segment caching. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**The three layers, most stable first.** ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

| Layer | Holds | Changes when |
|---|---|---|
| 1. System prompt | Core instructions, tool definitions | The set of loaded tool definitions changes |
| 2. Project context | CLAUDE.md, auto memory, unscoped rules | Session start, or after `/clear` or `/compact` |
| 3. Conversation | Messages, responses, tool results | Every turn |

A new message only changes layer 3, so layers 1 and 2 stay cached. A change to the system prompt invalidates everything after it. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**What breaks the cache.** The docs list: switching models, changing effort level, turning on fast mode, connecting or removing an MCP server (when tool definitions load upfront), enabling or disabling a plugin that provides MCP servers, denying an entire tool (when tool search is unavailable), compacting, accumulating many images (oldest images are removed in batches), and upgrading Claude Code. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**What keeps the cache.** Editing repo files; editing CLAUDE.md mid-session (it is read at session start and held in memory, so reload it with `/clear`, `/compact` or a restart); changing permission mode; changing output style (it is delivered as a message); invoking skills and commands (appended as user messages); `/recap`; `/rewind` (it truncates back to an already-cached prefix); spawning a subagent. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**Cache is per model and, on most models, per effort level.** `/model` mid-session re-reads the whole history uncached. Changing effort does the same on most models. With an API key or a Claude subscription the cache stays intact on Fable 5.1 and later, Opus 5.5, Sonnet 5.5 and Haiku 5.5. Fast mode and standard speed keep separate caches. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**TTL (time to live).** The API offers a five-minute TTL and a one-hour TTL, and the one-hour one has a higher cache-write rate. Each request that hits the cache resets the timer. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

| Bucket | Default |
|---|---|
| Main conversation | One hour on a Claude subscription within plan usage. Five minutes with usage credits, an API key or a cloud provider |
| Everything else (subagents, workflows, teammates, forks, compaction, session titles) | Five minutes. On a Claude subscription within plan usage, the server-controlled helper requests are the exception and get one hour |

If you go over plan usage and move onto usage credits, the main conversation drops from one hour to five minutes. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

Controls (need v2.1.242 or later): `promptCacheTtl` setting or `CLAUDE_CODE_PROMPT_CACHE_TTL` for the main conversation; `subagentPromptCacheTtl` or `CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL` for everything else. Values are `5m` or `1h`. Precedence: `FORCE_PROMPT_CACHING_5M=1`, then the bucket env var, then the bucket setting, then a subagent's `cacheTtl`, then `ENABLE_PROMPT_CACHING_1H=1`, then the default. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**Cost.** Cached re-reads are billed at the cached token rate, which is below the standard input rate. Cache writes are billed at the cache write rate. The fields are `cache_creation_input_tokens` (written this turn) and `cache_read_input_tokens` (served from cache this turn). A statusline script can read them from its `current_usage` object. `/usage` shows a `Prompt cache (main)` line with hit ratio, misses and whether the cache is warm (v2.1.251 or later). From v2.1.260 it can add a "likely cause" such as `likely cause: tool definitions changed`. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**Compaction and the cache.** Compaction sends a separate summarization request that repeats the system prompt, tools and history and ends with a summarization instruction. If the cache is warm it reads the prefix from cache. After a break longer than the TTL, the history is reprocessed as uncached input. So `/compact` costs most when you resume an old session. The turn after compaction rebuilds the conversation cache for the shorter history only. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**Subagents and forks.** A subagent starts its own conversation with its own system prompt and tools, so its first request does not read the parent's cache. The parent's cache is not affected. A fork inherits the parent's system prompt, tools and history exactly and reads the parent's cache. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**Scope and switches.** Cache is effectively one machine and one directory, because the system prompt embeds auto-memory paths and the conversation opens with working directory, platform, shell and OS version. Parallel sessions in the same directory can share cache. `DISABLE_PROMPT_CACHING=1` turns it off for all models (also `_HAIKU`, `_SONNET`, `_OPUS`, `_FABLE` variants). The page says to leave caching on for normal use. A gateway that strips `cache_control` markers but returns success makes the whole history bill as uncached input every turn. Claude Code adds system context mid-conversation, such as file-change notices, as a block marked for caching rather than by editing the system prompt. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**Link to 2.2.** Your 2.2 loop re-sends the whole `messages` list on every call too. The new idea here is that the front of that list must stay byte-identical for the saving to work. (Teaching frame, not a doc claim.)

### 3.12 Deferred tools and `ToolSearch` (added 2026-11, deepening)

Every tool definition costs context. **Tool search** keeps MCP context low by deferring tool definitions until Claude needs them. "Only tool names and server instructions load at session start". Claude Code has no fixed per-server tool cap. The limit is your context budget. The built-in tool that does the loading is `ToolSearch` ("Searches for and loads deferred tools when tool search is enabled"; no permission needed). ([mcp](https://code.claude.com/docs/en/mcp), [tools-reference](https://code.claude.com/docs/en/tools-reference))

- **Default:** on. MCP tools are deferred and found on demand. It is used on Claude Opus 4, Sonnet 4, Haiku 4.5 and later. On earlier models all MCP tools load upfront, and `ENABLE_TOOL_SEARCH=true` does not override that. ([mcp](https://code.claude.com/docs/en/mcp))
- **`ENABLE_TOOL_SEARCH` values:** unset = all MCP tools deferred. `true` = deferred, same fallbacks. `auto` = threshold mode: tools load upfront while their definitions total under 10% of the context window, and tool search turns on at 10% or more. `auto:N` = your own percentage from 0 to 100 (example `auto:5`). `false` = all MCP tools load upfront. `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS` keeps tool search off. ([mcp](https://code.claude.com/docs/en/mcp))
- **Turn the tool off:** `{"permissions": {"deny": ["ToolSearch"]}}`. MCP tools then load upfront. A per-server `"alwaysLoad": true` in `.mcp.json` exempts one server. `"alwaysLoad": false` defers all of its tools. A tool author can set `_meta["anthropic/alwaysLoad"]`. ([mcp](https://code.claude.com/docs/en/mcp))
- **Length limits:** server instructions and descriptions of upfront tools are cut at 4,096 characters. Descriptions of tools loaded through tool search are cut at 16,384. `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH` changes both (v2.1.280 or later). ([mcp](https://code.claude.com/docs/en/mcp))
- **Cache link:** with tool search active, Claude Code "keeps the tool list from the conversation's first request for the whole conversation". So connecting or removing an MCP server mid-session does not disturb the cache. A late-connecting server supplies its tools as deferred definitions. Without tool search, adding a tool definition invalidates the cache. When tools are deferred, `/context` labels them `(deferred)` or `(loaded on-demand)`. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching), [mcp](https://code.claude.com/docs/en/mcp))
- **Waiting for servers:** when tool search is off, a `WaitForMcpServers` tool appears. With tool search, the wait happens inside the `ToolSearch` call. ([tools-reference](https://code.claude.com/docs/en/tools-reference))
- **Big MCP results:** default maximum 25,000 tokens (`MAX_MCP_OUTPUT_TOKENS`), with a warning at 10,000. Results over 50,000 characters are saved to a file in the session's `tool-results` directory under `~/.claude/projects/` and replaced by a message naming the path. A tool can raise its own limit with `_meta["anthropic/maxResultSizeChars"]`, hard ceiling 500,000 characters. Error text over about 11,000 characters keeps the first 5,000 and the last 5,000. ([mcp](https://code.claude.com/docs/en/mcp))

Failure mode: you add a heavy MCP server and your window shrinks before you type. Run `/context` to see the cost. Check whether the tools show as `(deferred)`.

### 3.13 What is in the system prompt, and how big (added 2026-11, deepening)

**What the docs give.** The context-window page's example session counts: system prompt 4,200 tokens, environment info 280, MCP tool names 120, skill descriptions 450, auto memory (MEMORY.md) 680, project CLAUDE.md 1,800. The page says these counts "are illustrative and vary". Tool definitions sit in the system-prompt layer. ([context-window](https://code.claude.com/docs/en/context-window), [prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**Your real numbers.** Run `/context`. It gives "a live breakdown by category with optimization suggestions, including which CLAUDE.md and auto memory files loaded". `/memory` opens those files. ([context-window](https://code.claude.com/docs/en/context-window))

**What else loads before you type.** The conversation opens with an announcement of working directory, platform, shell and OS version. A git status snapshot (branch and recent commits) is taken at startup. The system prompt embeds auto-memory paths. Text from `--append-system-prompt` and an output style also load before you type. A resumed conversation keeps the system prompt it started with by default. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching), [context-window](https://code.claude.com/docs/en/context-window))

**What could not be verified.** The exact text of Claude Code's system prompt and the exact tool-definition JSON were not found on any docs page opened. This lesson does not state them. One related fact: task-tracking tools "take up context" through definitions and reminders, which is why newer models leave them out by default (v2.1.268 or later). ([tools-reference](https://code.claude.com/docs/en/tools-reference))

### 3.14 Built-in subagents (added 2026-11, deepening)

A **subagent** is a helper Claude that runs in a separate context window. The tool that spawns one is `Agent`. It was renamed from `Task` in v2.1.63, and old `Task(...)` references still work as aliases. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

| Built-in subagent | What it is |
|---|---|
| **Explore** | "A fast, read-only agent optimized for searching and analyzing codebases". `Write` and `Edit` are denied |
| **Plan** | Read-only. "A research agent used during plan mode to gather context before presenting a plan". Inherits the parent's model unless you force one model onto every subagent (`CLAUDE_CODE_SUBAGENT_MODEL` together with `CLAUDE_CODE_SUBAGENT_MODEL_FORCE`; see sub-agents "Run every subagent on one model" and [model-config](https://code.claude.com/docs/en/model-config)) |
| **general-purpose** | "A capable agent for complex, multi-step tasks that require both exploration and action". Has every tool available to subagents. Uses the parent's model by default |
| **claude** | Catch-all. Default agent for dispatched background sessions |
| **statusline-setup** | Runs on Sonnet when you use `/statusline` |
| **claude-code-guide** | Runs on Haiku |
| **web-fetch** | Runs on Haiku and reads web pages |

Source for the table: [sub-agents](https://code.claude.com/docs/en/sub-agents).

**Model and startup.** Explore runs on the parent conversation's model. When the parent runs a Fable model, Explore runs on the Opus model the `opus` alias resolves to (Claude subscription, Console account, or an LLM gateway via `ANTHROPIC_BASE_URL`), or stays on Fable (Bedrock, Agent Platform, Foundry, Claude Platform on AWS, Claude apps gateway). With a Sonnet parent, Explore therefore runs on Sonnet. A user or project agent named Explore overrides the built-in one and keeps its own `model` field (for example `model: haiku`). Explore and Plan also skip CLAUDE.md and the git status snapshot at startup. Subagents do not inherit your conversation history. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**Summary-only return.** The `Agent` tool "spawns a subagent in a separate context window. The subagent works through its task autonomously, then returns its result to the parent conversation. The parent doesn't see the subagent's intermediate tool calls or outputs, only that final result." In the docs' example the subagent used 9,890 tokens in its own window, and only a 420-token summary plus a small metadata trailer came back. ([tools-reference](https://code.claude.com/docs/en/tools-reference), [context-window](https://code.claude.com/docs/en/context-window)) This is the main reason to use one: heavy reading stays out of your main window.

**Rules and limits.**

- Rule forms: `Agent(Explore)`, `Agent(Plan)`, `Agent(my-custom-agent)`. Disable one with `{"permissions": {"deny": ["Agent(Explore)"]}}`. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [permissions](https://code.claude.com/docs/en/permissions))
- Nesting: by default a subagent can spawn its own subagents up to three layers below the main conversation. `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` changes it. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- Background: by default a subagent other than `web-fetch` that Claude spawns from the main conversation starts in the background. Background subagents show permission prompts in the main session, and `Esc` denies that one call. Cap a subagent's turns with `maxTurns` in its definition. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [tools-reference](https://code.claude.com/docs/en/tools-reference))
- Tool sets: neither `tools` nor `disallowedTools` set = every tool available to subagents. `tools` only = the listed tools. `disallowedTools` only = every parent tool except those. Both set = `disallowedTools` wins. Launching a subagent does not itself prompt, but its own tool calls are checked against your rules. A subagent's `cd` never carries over. ([tools-reference](https://code.claude.com/docs/en/tools-reference))
- Cache and undo: a subagent's cache TTL is five minutes by default, even on a subscription. Rewind does not usually restore subagent edits. It restores only files Claude had already edited in your conversation. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching), [checkpointing](https://code.claude.com/docs/en/checkpointing))

**Not verified:** the last 14,792 of 114,792 characters of the sub-agents page were not read. Topic 4.3 covers custom subagents.

### 3.15 Tool internals: `Read`, `Write`, `WebFetch`, `WebSearch`, `Grep`, `Glob`, `Bash` output (added 2026-11, deepening)

All facts here are from [tools-reference](https://code.claude.com/docs/en/tools-reference).

**`Read`.** Takes a file path and returns contents with line numbers. An empty file returns a notice. An `offset` past the last line returns a notice with the line count. It handles images (PNG, JPEG, GIF, WebP, returned as visual content, resized and recompressed; an image over 128 MB is refused), PDFs and Jupyter notebooks. A PDF over 10 pages is read with a `pages` parameter such as `"1-5"`, up to 20 pages at a time, and needs `pdftoppm` from poppler-utils (otherwise the error is `pdftoppm is not installed`). Notebooks return all cells with outputs, with an error over 256 KB or the token limit and a refusal over 100 MB. It reads files, not directories, and refuses binary extensions such as `.xlsx`, `.parquet`, `.heic` and `.zip`.

**`Read` size limits.** One call returns at most 25,000 tokens (`CLAUDE_CODE_FILE_READ_MAX_OUTPUT_TOKENS`) and refuses a whole file over 256 KB. So Claude pages through big files with `offset` and `limit`. Over the token limit you get the first page with a `PARTIAL view` notice. Over 256 KB, or an `offset`/`limit` read over the token limit, you get an error that points to `offset`/`limit` or `Grep`. On v2.1.296 or later Claude can set `allow_large: true`, sized against the room left in the context window. Remember from 3.5: a `PARTIAL view` read does not satisfy the read-before-edit check.

**`Write`.** "Creates a new file or overwrites an existing one with the full content provided. It doesn't append or merge." For partial changes Claude uses `Edit`. Read-before-write: Opus 4.6, Haiku 4.5 and older models always need a prior read, and a `Write` to an unread existing file fails with an error. Newer models can overwrite an unread file when reading would need no permission prompt and `Read` is available. Notebooks and files read only partially (`PARTIAL view`) need the read on every model. New files need no read.

**Encoding and changed files.** `Edit` and `NotebookEdit` refuse a file that is not valid UTF-8 (unless it starts with a little-endian UTF-16 BOM), because they would save the whole file back as UTF-8. `Write` can still replace it unless the new content contains `U+FFFD`. If a file changed on disk after Claude read it, `Edit` still applies when `old_string` matches the current content exactly and unambiguously and Claude Code can read the file without prompting. Otherwise Claude re-reads. A `Read` deny rule also blocks `Edit` and `Write` on the same path, including creating a new file there.

**`WebFetch`.** "For most pages, Claude doesn't see the full text. It asks a question about the page, and a separate model call reads the page and returns an answer." So the page text does not enter your context, only the answer.

- Rule: `WebFetch(domain:example.com)`. `localhost` and hostnames without a dot are refused.
- A redirect that changes the host (beyond adding or dropping `www.`) returns the new URL and no content.
- The download fails after five minutes (`CLAUDE_CODE_WEBFETCH_DEADLINE_MS`). A page copy is reused for 15 minutes (`CLAUDE_CODE_WEBFETCH_CACHE_TTL_MS`).
- `WebFetch` reads the first 100,000 characters when Claude calls it. The `web-fetch` subagent reads pages up to about 48,000 characters in full.
- It sends a `User-Agent` beginning `Claude-User` and an `Accept` header that prefers Markdown.
- Turn off with a `WebFetch` deny rule or `CLAUDE_CODE_DISABLE_WEB_FETCH=1`.
- A fetch must also pass the "WebFetch domain safety check" (skip it with `skipWebFetchPreflight`). A built-in set of preapproved documentation domains needs no prompt. In `claude -p` and the Agent SDK, a call that needs approval is denied, because those runs start in Manual mode.

**`WebSearch`.** Runs against Anthropic's web search backend. It returns titles and URLs only and does not fetch pages. Up to eight backend searches per call. An interactive session is limited to 200 `WebSearch` calls (`CLAUDE_CODE_MAX_WEB_SEARCHES_PER_SESSION`), refilling about 100 per hour on v2.1.290 or later.

**`Grep` and `Glob`** (when present; see 3.4). `Grep` is built on ripgrep, with output modes `files_with_matches` (default), `content` and `count`. `Glob` results sort by modification time and are capped at 100 files. `Glob` does not respect `.gitignore` by default. `Grep` does.

**`Bash` output spill.** A valid result over about 30,000 characters comes back as a saved file path plus a preview of up to the first 2,000 characters. A failure gets about 10,000 characters, head and tail, with no path. `BASH_MAX_OUTPUT_LENGTH` (default 30,000, ceiling 150,000) sets the read-back window. The `bashOutputMaxChars` setting (up to 128,000, v2.1.261 or later) sizes the inline ceiling. Exit code 1 counts as a valid result (not a failure) only for `grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff` and `git grep`.

### 3.16 Background tasks and how their output re-enters context (added 2026-11, deepening)

- `Bash` can run with `run_in_background: true`. Claude Code runs the command asynchronously and at once returns a background task ID. `Ctrl+B` moves a running `Bash` call to the background (tmux users press it twice). `/tasks` lists and stops tasks. ([tools-reference](https://code.claude.com/docs/en/tools-reference), [interactive-mode](https://code.claude.com/docs/en/interactive-mode))
- Output goes to a file, and "Claude can retrieve it using the Read tool". The `TaskOutput` tool was removed in v2.1.277. `TaskStop` stops a task by ID. ([interactive-mode](https://code.claude.com/docs/en/interactive-mode), [tools-reference](https://code.claude.com/docs/en/tools-reference))
- A foreground command that hits its timeout is moved to the background instead of being killed (unless it starts with `sleep`). The result says `Command did not complete within its 120s timeout and was moved to the background`, with the task ID and output file path. `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` or bare mode turns this off, and the command then stops at its timeout. ([tools-reference](https://code.claude.com/docs/en/tools-reference))
- A time limit applies only to unattended sessions (`-p`, Agent SDK, CI, cloud): 30 minutes by default (10 for a `-p` run whose prompt is given as text), maximum 2 hours. The stop notice is `Background command "<description>" was stopped after reaching its background time limit` (v2.1.285 or later). A local terminal session has no limit. Output over 5 GB kills the task. ([tools-reference](https://code.claude.com/docs/en/tools-reference), [interactive-mode](https://code.claude.com/docs/en/interactive-mode))
- Compaction does not kill background work. Claude Code reminds Claude which tasks are still running "so it doesn't start a duplicate". On resume, background `Bash` and monitor tasks are not restored. A note in the transcript says they did not finish. ([context-window](https://code.claude.com/docs/en/context-window), [sessions](https://code.claude.com/docs/en/sessions))
- `Monitor` runs a command in the background and "feeds each output line back to Claude" as events. Default deadline 5 minutes, at most 30 (10 in a `-p` run). It uses the same permission rules as `Bash`. ([tools-reference](https://code.claude.com/docs/en/tools-reference))
- Shell mode (the `!` prefix) "adds the command and its output to the conversation context" and Claude responds automatically. `respondToBashCommands: false` adds the output without a response. ([interactive-mode](https://code.claude.com/docs/en/interactive-mode))

In 2.2 terms: a background task is a `tool_result` that returns early with a handle. The real output arrives later through a file read.

### 3.17 Thinking blocks against context and cost (added 2026-11, deepening)

**Claude Code side.** "You are charged for all thinking tokens generated, even when collapsed or redacted." Toggle thinking for the session with `Option+T` (macOS) or `Alt+T`. The global default is `alwaysThinkingEnabled` in `~/.claude/settings.json`. `MAX_THINKING_TOKENS=0` disables it. You cannot turn thinking off on Opus 5.5, Sonnet 5.5, Haiku 5.5 or the Fable models. Fable models, Sonnet 5 and later, Haiku 5.5 and Opus 4.7 and later always use adaptive reasoning. ([model-config](https://code.claude.com/docs/en/model-config))

**Effort levels.** `low`, `medium`, `high`, `xhigh`, `max` on newer models (Opus 4.6 and Sonnet 4.6 lack `xhigh`). Defaults: Fable 5.2, Opus 5.5, Sonnet 5.5 and Haiku 5.5 use `medium`; Opus 4.7 uses `xhigh`; others use `high`. Resolution order: `CLAUDE_CODE_EFFORT_LEVEL`, then a level picked in the session (`/effort`, `/model`), then `--effort`, then saved settings (`effortLevel`, which does not accept `max`), then the model default. The page warns that `max` "may show diminishing returns and is prone to overthinking". ([model-config](https://code.claude.com/docs/en/model-config))

**API side.** Current-turn thinking "always counts toward `max_tokens`, is billed as output tokens, and occupies context window space for the turn that generated it". What happens to earlier turns depends on the model. On **keep-all** models (Opus 4.5 and later Opus, Sonnet 4.6 and later Sonnet, Haiku 5.5, Fable and Mythos models) earlier thinking blocks stay in context, counted and billed as input. On **last-turn-only** models (earlier Opus and Sonnet, Haiku through 4.5) the API strips older thinking blocks. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

"On keep-all models, budget your context window as if thinking were ordinary conversation history, because it is. Long agentic sessions accumulate thinking in context." Thinking block clearing (context editing) can reclaim space. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Inside a tool loop** (this is your 2.2 loop): thinking blocks must be passed back unmodified with their `signature` (opaque, do not parse). `redacted_thinking` blocks (field `data`) must also be passed back. Filtering on `block.type == "thinking"` alone silently drops them. `display: "omitted"` returns an empty `thinking` field with the `signature` intact, and you are still charged for the full thinking tokens. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Cache link.** Changing the thinking configuration or the resolved effort level changes the rendered prompt and can invalidate cache breakpoints. Thinking blocks are cached with tool results during a tool loop and count as input tokens when read from cache. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Not verified:** which of this Claude Code does on its own raw API calls is not shown on the docs pages opened. Only the Claude Code settings above are documented. ([model-config](https://code.claude.com/docs/en/model-config))

### 3.18 Compaction threshold, budgets and the `PreCompact` hook (added 2026-11, deepening)

**Threshold.** With no window set, Claude Code compacts when the conversation reaches the model's context limit, with these exceptions. Sonnet 4.6 and Opus 4.6 without extended context compact at the 200K boundary. Models with a native 1M window (Fable models, Sonnet 5 and later, Haiku 5.5, Opus 4.7 and later) "compact before the window fills, at about 967K tokens by default". `CLAUDE_CODE_DISABLE_1M_CONTEXT=1` makes them compact at 200K. Window sizes: Fable models, Sonnet 5 and later, Haiku 5.5, Opus 4.6 and later, and Sonnet 4.6 support 1M tokens. ([model-config](https://code.claude.com/docs/en/model-config))

**Set the window yourself.**

| Control | Effect |
|---|---|
| `/autocompact 500k` | Sets the window per model, saved under `modelSettings` |
| `/autocompact auto` | Back to the tuned window |
| `autoCompactWindow` setting | Example value `200000` |
| `--autocompact` flag | For one launch |
| `CLAUDE_CODE_AUTO_COMPACT_WINDOW` env var | Takes precedence. A bare number is tokens |

Careful with units: env var `200` means 200 tokens, while `/autocompact 200` means 200,000. The minimum is 100K, and the value is capped at the model's context window. ([model-config](https://code.claude.com/docs/en/model-config))

**Manual and partial compaction.** `/compact [instructions]`. Or `/rewind`, then **Summarize from here** or **Summarize up to here**. This works like a targeted `/compact`: files on disk are unchanged and the originals stay in the transcript. The `idleCompaction` setting also compacts an idle conversation (`false` turns it off; v2.1.290 or later). ([context-window](https://code.claude.com/docs/en/context-window), [checkpointing](https://code.claude.com/docs/en/checkpointing), [prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**Budgets after compaction.** Up to five files are re-read, most recently modified first. A file over 5,000 tokens returns as a path reference shown as `Referenced file`. Invoked skill bodies are capped at 5,000 tokens each and 25,000 in total, oldest dropped first, and truncation keeps the start of the file. Skill descriptions are rebuilt (v2.1.304 or later). In the docs' example the summary was 1,725 tokens and total use fell from 22,225 to 17,095. A hard token budget for the summary itself is not stated on any page opened. ([context-window](https://code.claude.com/docs/en/context-window))

**The `PreCompact` hook.** It "Runs before Claude Code is about to run a compact operation." ([hooks](https://code.claude.com/docs/en/hooks))

- Matcher: `manual` (from `/compact`) or `auto` (auto-compact at the window, and idle compaction).
- Input adds `trigger` and `custom_instructions`. For `manual`, `custom_instructions` is what you passed to `/compact`, or `null`. For `auto` it is `null`.
- Exit code 2 blocks compaction. For a manual `/compact`, stderr is shown to you. JSON `"decision": "block"` also blocks.
- Blocking a proactive auto-compaction skips it, and the conversation continues uncompacted. Blocking a compaction that was recovering from an API context-limit error makes that error surface and the request fail.
- Exit 0 stdout becomes "instructions for the compaction summary". The page says: "Keep that stdout under 10,000 characters per hook. Claude Code cuts longer output at the cap and appends a marker." So output past 10,000 characters is cut and a marker is added. (The page also says other hooks' over-limit output is saved to a file with a 2,000-character preview. PreCompact stdout is the exception.) `systemMessage` and `continue` fields are discarded.

**The `PostCompact` hook** fires after compaction. Input adds `trigger` and `compact_summary`. It has no decision control. A `SessionStart` hook whose matcher is `compact` runs after compaction, and its output is added to the compacted context. ([hooks](https://code.claude.com/docs/en/hooks), [context-window](https://code.claude.com/docs/en/context-window))

**Failure modes.** If one file or tool output refills context after each summary, auto-compaction stops after a few attempts with an error (3.8). Changelog entries in 2.1.332 include fixes for "Prompt is too long" after repeated auto-compaction failures and for a freeze when a hook blocks or fails after `/compact`. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works), [changelog](https://code.claude.com/docs/en/changelog))

### 3.19 The transcript in more detail (added 2026-11, deepening)

- "Each line is a JSON object: a message, a tool use or result, a record of a request Claude Code sent the model, or a metadata entry. The entry format is internal to Claude Code and changes between versions, so scripts that parse these files directly can break on any release." Use `/export`, `claude -p --output-format json|stream-json`, the `transcript_path` field that hooks receive, or the Agent SDK instead. ([sessions](https://code.claude.com/docs/en/sessions))
- A resumed session opens at a `Conversation compacted` row. Claude continues with the last compaction's summary, the messages it left unsummarized, and every message since. Messages the last compaction summarized are not loaded again. A tool that was running when the process died is not rerun on resume. ([sessions](https://code.claude.com/docs/en/sessions))
- Storage controls: `CLAUDE_CONFIG_DIR`; `CLAUDE_CODE_PROJECT_DIR_NAME` (v2.1.234 or later, needs `CLAUDE_CONFIG_DIR`); `cleanupPeriodDays` (30-day default); `CLAUDE_CODE_SKIP_PROMPT_HISTORY`; `--no-session-persistence` (with `-p`). `claude -p` and Agent SDK sessions are left out of the picker and `--continue`, but can be resumed by ID. ([sessions](https://code.claude.com/docs/en/sessions))
- To see the `tool_use` inputs Claude sends, run `claude -p "..." --output-format stream-json --verbose` and find the `tool_use` block's `name` and `input`. This is the closest documented view of the 2.2 `tool_use` block. ([permissions](https://code.claude.com/docs/en/permissions))
- Big MCP results and images are written under the session's `tool-results` directory in `~/.claude/projects/`. ([mcp](https://code.claude.com/docs/en/mcp))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A["1. You type a request"] --> B["2. Harness assembles context:<br/>system prompt, tool definitions,<br/>CLAUDE.md, history, your request"]
    B --> C["3. Model evaluates"]
    C --> D{"4. Output has tool calls?"}
    D -- "No" --> Z["9. Final text answer. Loop ends"]
    D -- "Yes" --> E{"5. Permission mode, rules, hooks:<br/>allowed?"}
    E -- "Denied" --> F["Rejection message<br/>becomes the tool result"]
    E -- "Allowed" --> G["6. Harness runs the tool<br/>Read / Bash / Edit ...<br/>(checkpoint was taken when you sent the prompt)"]
    G --> H["7. Tool result goes into context"]
    F --> H
    H --> C
    T[("Transcript .jsonl:<br/>every message, tool use, result")]
    H -. "8. written to" .-> T
```

The diagram shows what the docs state: a denied call never executes, and the checkpoint is taken when you send the prompt. The detailed order of hook, rules and mode inside box 5 is in "Harness order for one tool call" below. That order is the team's assembly of several docs statements, not one documented list.

### Step by step

We follow the docs' own example request: "Fix the failing tests in auth.ts". ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

1. **You type the request and press Enter.**
2. **The harness assembles what the model will see.** The model receives your prompt together with the system prompt, the tool definitions and the conversation history. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) CLAUDE.md, auto memory, MCP tool names and skill descriptions were already loaded before you typed. ([context-window](https://code.claude.com/docs/en/context-window))
3. **The model evaluates.** It may respond with text, request one or more tool calls, or both. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
4. **Turn 1: the model requests `Bash` with `npm test`.** This is the gather-context phase. Claude does not yet know which test fails.
5. **The permission check runs.** In Manual mode, `Bash` needs your approval unless the command is in the built-in read-only set. ([tools-reference](https://code.claude.com/docs/en/tools-reference)) If the call is denied, Claude gets a rejection message as the tool result and picks another approach. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
6. **The harness executes the tool and collects the result.** ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) The test output goes into the context window.
7. **Turn 2: the model requests `Read` on two files.** Read-only tools (`Read`, `Glob`, `Grep`, and MCP tools marked read-only) can run concurrently. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Both file contents go into context. `Read` needs no permission. ([tools-reference](https://code.claude.com/docs/en/tools-reference))
8. **Turn 3: the model requests `Edit`, then `Bash` again.** This is take action, then verify results. Tools that modify state (`Edit`, `Write`, `Bash`) run sequentially. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) The checkpoint for this work was already taken when you sent your prompt, not just before this edit. ([checkpointing](https://code.claude.com/docs/en/checkpointing)) The `Edit` passes its three checks (read before edit, match, uniqueness) and the file on disk changes. Here the files were already read in turn 2. On a newer model the read check can also pass without a prior `Read`, as section 3.5 explains. ([tools-reference](https://code.claude.com/docs/en/tools-reference))
9. **Final turn: a text-only answer.** The output has no tool calls, so the loop ends. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
10. **All of it is on disk.** Every message, tool use and result was written to the session's JSONL transcript. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works)) (Approximate; the transcript also records requests sent to the model and metadata, see 3.19.)

### Harness order for one tool call (added 2026-11, deepening)

**Honesty note.** No docs page opened gives one numbered list "model asks, then hook, then rules, then mode, then prompt, then execute, then PostToolUse". The sequence below is the team's assembly of the facts that follow. In auto mode, where the classifier sits relative to `PreToolUse` hooks is not stated in the pages opened. ([permissions](https://code.claude.com/docs/en/permissions))

```mermaid
flowchart TD
    M["Model requests a tool"] --> H["PreToolUse hook<br/>(exit 2 or deny blocks;<br/>updatedInput rewrites the input)"]
    H --> R["Rules: deny, then ask, then allow<br/>(first match wins)"]
    R --> P["Mode or classifier decides<br/>whether to prompt you"]
    P --> X["Tool runs"]
    X --> Q["PostToolUse / PostToolUseFailure"]
    Q --> B["PostToolBatch (after a parallel batch)"]
    B --> N["Next model call"]
```

The pairwise facts behind it:

1. **Rules order.** "Rules are evaluated in order: deny, then ask, then allow. The first match in that order determines the outcome, and rule specificity doesn't change the order." A broad deny `Bash(aws *)` beats a narrower allow `Bash(aws s3 ls)`. A matching ask rule prompts even when a more specific allow matches. ([permissions](https://code.claude.com/docs/en/permissions))
2. **Hooks run first.** "PreToolUse hooks run before the permission prompt. The hook output can deny the tool call, force a prompt, or skip the prompt to let the call proceed." `PermissionRequest` fires "When a tool call needs a permission decision". `PostToolUse` fires after success and `PostToolUseFailure` after failure. `PostToolBatch` fires "After a full batch of parallel tool calls resolves, before the next model call". `EndConversation` skips `PreToolUse` and `PostToolUse`. ([permissions](https://code.claude.com/docs/en/permissions), [hooks](https://code.claude.com/docs/en/hooks))
3. **A hook can block, but cannot override a deny.** "A hook that exits with code 2 stops the tool call before permission rules are evaluated, so the block applies even when an allow rule would otherwise let the call proceed." A hook `"allow"` does not bypass rules: "Claude Code evaluates deny and ask rules regardless of what a PreToolUse hook returns". ([permissions](https://code.claude.com/docs/en/permissions))
4. **`PreToolUse` decision fields.** `permissionDecision` takes `"allow"` (skips the prompt, except for actions no mode auto-approves), `"deny"` (prevents the call), `"ask"` (prompts you) or `"defer"` (ends the turn; needs `-p` mode). Other fields: `permissionDecisionReason`, `updatedInput` (replaces the whole input object, and rules are evaluated against the input the hook returns) and `additionalContext`. With several hooks, precedence is `deny` > `defer` > `ask` > `allow`. Exit code 0 with no output means no decision, and the call goes through the normal permission flow. ([hooks](https://code.claude.com/docs/en/hooks))
5. **Modes change which calls prompt.** `default` (Manual) prompts before most edits, shell commands and network requests. `acceptEdits` auto-accepts file edits and common filesystem commands. `plan` explores without editing source files. `auto` uses a background classifier. `dontAsk` auto-denies every call that would otherwise prompt. `bypassPermissions` skips prompts except for actions no mode auto-approves. Rules are enforced by Claude Code, not by the model. ([permissions](https://code.claude.com/docs/en/permissions))
6. **Checkpoint timing.** Taken "before each prompt you send that starts a turn", not before each tool call. ([checkpointing](https://code.claude.com/docs/en/checkpointing))

Map to 2.2: add one line to your `run_tool`, `if tool_name in DENY: return an error tool_result`. That matches "a denied call returns a rejection as the tool result". (Teaching frame.)

### Linking each step to your 2.2 loop

This map is the content team's teaching frame. The docs say that tool results feed back and that the loop ends when there are no tool calls. They do not show Claude Code's raw API requests on the pages the brief read.

| In Claude Code | In your 2.2 loop |
|---|---|
| Your typed request | The first `user` message in `messages` |
| System prompt, tool definitions, CLAUDE.md | The `system` and `tools` parameters |
| Model output that requests a tool | `stop_reason == "tool_use"` with a `tool_use` block |
| The harness running `Read`, `Edit` or `Bash` | Your `run_tool` dispatcher |
| The tool output going back into context | The `tool_result` block |
| A denied tool call | A `tool_result` with `is_error: True` (closest match) |
| Final text with no tool call | `stop_reason == "end_turn"`, the `break` |
| One turn | One trip round your `for` loop |
| The JSONL transcript | Your `messages` list, saved to disk (approximate: the transcript also records requests sent to the model and metadata entries, see 3.19) |

### What Claude Code has that your 2.2 loop does not

Mark each of these on your own drawing as "not in my 2.2 loop".

- **Permission checks** before a tool runs.
- **Hooks**: your own automation that runs at set points. A `PreToolUse` hook that rejects a call prevents it from executing. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Topic 4.4.
- **Checkpoints** taken before each prompt that starts a turn.
- **Compaction** when context fills.
- **Session persistence**: the transcript, resume and fork.

Compaction is the biggest gap. Your 2.2 loop appends two messages per round and never trims `messages`. The content team's reasoning: such a loop will eventually exceed the context window on a long task.

Extensions also sit on top of the core loop: skills (descriptions load at start, the full body loads on use), MCP (external services), hooks (automation) and subagents (their own context). ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works)) Modules 4 and 5 cover them.

---

## 5. Small working example

This topic has little code of your own to write. The example has two parts: the same loop written with the Agent SDK, so that you can read it beside your 2.2 loop, and the session commands.

### Part 1 — the loop with limits, in the Agent SDK (learning prototype)

This is a reading aid. The SDK is topic 6.1. You do not need to run it, and the lab does not run it.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage


async def run_agent():
    session_id = None

    try:
        async for message in query(
            prompt="Find and fix the bug causing test failures in the auth module",
            options=ClaudeAgentOptions(
                allowed_tools=["Read", "Edit", "Bash", "Glob", "Grep"],
                setting_sources=["project"],
                max_turns=30,
                effort="high",
            ),
        ):
            if isinstance(message, ResultMessage):
                session_id = message.session_id
                if message.subtype == "success":
                    print(f"Done: {message.result}")
                elif message.subtype == "error_max_turns":
                    print(f"Hit turn limit. Resume session {session_id} to continue.")
                elif message.subtype == "error_max_budget_usd":
                    print("Hit budget limit.")
                else:
                    print(f"Stopped: {message.subtype}")
                if message.total_cost_usd is not None:
                    print(f"Cost: ${message.total_cost_usd:.4f}")
    except Exception as error:
        print(f"Session ended with an error: {error}")


asyncio.run(run_agent())
```

Not run by the content team and not run in the lab. Reading aid only. Syntax and imports were checked against claude-agent-sdk 0.2.189 (code-check.md).

**SDK version (added 2026-11, deepening):** the Python package is `claude-agent-sdk` (`pip install claude-agent-sdk`, Python 3.10 or later). Version 0.2.189 was the latest, published November 25, 2026. ([PyPI](https://pypi.org/project/claude-agent-sdk/)) The TypeScript package `@anthropic-ai/claude-agent-sdk` is named on the agent-loop page. Its npm version page returned HTTP 403, so no TypeScript version was read. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

From the docs, with only the inline comments removed. Source: [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)

**What each important part does**

- `query(...)` runs the whole loop. There is no `for` loop over turns in this code, and no `run_tool`. The runtime executes each requested tool and feeds the results back without yielding control to your code. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) That is the work your 2.2 script did by hand.
- `prompt=` is your typed request. In 2.2 it was the first `user` message.
- `allowed_tools=[...]` uses the exact built-in tool names from section 3.4. In 2.2 you wrote the `tools` list and the functions yourself. Here you only name tools that already exist. The option auto-approves the listed tools, so they run without prompting. It is not a restriction. Tools not listed are still available, and calls to them that need approval fall through to the permission mode. The option that blocks tools is `disallowed_tools`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Do not confuse it with the permission rules of 3.4.
- `max_turns=30` is your `MAX_TURNS`. In the SDK, `max_turns` and `max_budget_usd` both default to "No limit". ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) So, as in 2.2, the cap is something you add.
- `ResultMessage` arrives when the loop ends. Its `subtype` says why. `success` is a normal finish. `error_max_turns` and `error_max_budget_usd` mean a limit was hit. Other subtypes are `error_during_execution` and `error_max_structured_output_retries`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- This matches the check you added after your 2.2 loop. A run that hit the cap must not look like a run that finished.
- `message.session_id` is the session ID from section 3.9. The printed text suggests resuming that session to continue.
- The `ResultMessage` also carries `stop_reason`, with common values `end_turn`, `max_tokens` and `refusal`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) You know these from 2.2.
- `setting_sources=["project"]` loads CLAUDE.md, skills and hooks from the current directory. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `effort="high"` sets how much reasoning Claude applies. Lower levels use fewer tokens per turn and cost less. `high` suits refactors and debugging. Not all models support it. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Topic 6.1 covers SDK options in full.

### Part 2 — session commands (learning prototype)

```bash
claude -n fix-auth-tests
claude --continue
claude --resume
claude --resume fix-auth-tests
claude --continue --fork-session
```

Not run by the content team — you will run and verify it in the lab.

Source: [sessions](https://code.claude.com/docs/en/sessions), [how-it-works](https://code.claude.com/docs/en/how-claude-code-works). The name `fix-auth-tests` is our own example.

**What each line does** ([sessions](https://code.claude.com/docs/en/sessions))

- `claude -n <name>` starts a session with a name. Inside a session, `/rename` does the same.
- `claude --continue` reopens the most recent session in the current directory.
- `claude --resume` opens a picker. Inside a session, `/resume` switches sessions.
- `claude --resume <name>` or `claude --resume <session-id>` resumes one session directly. If no session matches an ID, the message is `No conversation found with session ID: <session-id>`.
- `claude --continue --fork-session` copies the history into a new session ID and leaves the original unchanged. Inside a session, `/branch` does the same.

### Part 3 — see the cache, the context and the tool inputs (added 2026-11, deepening) (learning prototype)

These are observation commands for a throwaway project. They cost tokens like any turn.

```bash
# 1. Interactive: watch context and cache change
claude
#   /context        -> note tokens by category, and any (deferred) tools
#   (ask Claude to read one file, then edit it)
#   /context        -> note the growth
#   /usage          -> read the "Prompt cache (main)" line
#   /compact keep file paths and test results
#   /context        -> note the drop

# 2. Read which cache TTL the writes used
claude -p "hello" --output-format json
#   look at usage.cache_creation: ephemeral_1h_input_tokens vs ephemeral_5m_input_tokens

# 3. See the exact tool names and inputs Claude sends
claude -p "Read README.md and tell me its first line" --output-format stream-json --verbose
#   find the tool_use block: its "name" and its "input"
```

Not run by the content team — you will run and verify it in the lab.

Source: [context-window](https://code.claude.com/docs/en/context-window), [prompt-caching](https://code.claude.com/docs/en/prompt-caching), [permissions](https://code.claude.com/docs/en/permissions). Commands 2 and 3 follow the docs; the prompt in command 3 is our own read-only example (the docs page uses a subagent prompt to find the `Agent` tool call).

**What each part does**

- `/context` gives the live breakdown. Compare it with the docs' illustrative numbers in 3.7. The docs' numbers are not yours.
- `/usage` shows hit ratio and whether the cache is warm (v2.1.251 or later).
- `usage.cache_creation` tells you which TTL bucket was written.
- The `tool_use` block in the stream is the closest thing to your 2.2 `tool_use` block. Match its `name` to the tool table in 3.4. On a Mac, a search will likely show as `Bash`.

### Part 4 — tool search and compaction settings (added 2026-11, deepening) (learning prototype)

```bash
# Use a custom 5% threshold for tool search
ENABLE_TOOL_SEARCH=auto:5 claude

# Disable tool search entirely (all MCP tools load upfront)
ENABLE_TOOL_SEARCH=false claude
```

```json
{
  "permissions": {
    "deny": ["ToolSearch"]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Source: [mcp](https://code.claude.com/docs/en/mcp), unchanged. The JSON is a settings snippet; the deny rule has the same effect as `ENABLE_TOOL_SEARCH=false` in that MCP tools then load upfront. Run `/context` with each setting and compare the tool lines. Remember that `/model` or MCP changes mid-session can break the cache (3.11).

What the `PreCompact` hook receives on stdin, as the docs show it (learning prototype):

```json
{
  "session_id": "abc123",
  "transcript_path": "/Users/.../.claude/projects/.../00893aaf-19fa-41d2-8238-13269b9b3ca0.jsonl",
  "cwd": "/Users/...",
  "hook_event_name": "PreCompact",
  "trigger": "manual",
  "custom_instructions": null
}
```

Not run by the content team — you will run and verify it in the lab.

Source: [hooks](https://code.claude.com/docs/en/hooks), unchanged. Matcher values are `manual` and `auto`. Exit code 2 blocks compaction. Exit 0 stdout becomes instructions for the summary. The settings wrapper that registers a hook (where `hooks` goes in `settings.json`) was not copied from a page in this pass, so it is not shown. Topic 4.4 covers hook setup.

### Part 5 — deny a built-in subagent (added 2026-11, deepening) (learning prototype)

```json
{
  "permissions": {
    "deny": ["Agent(web-fetch)"]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Source: [tools-reference](https://code.claude.com/docs/en/tools-reference), unchanged. With this rule Claude calls `WebFetch` itself instead of the `web-fetch` subagent. It shows that `Agent` is a real tool with the rule form `Agent(name)` (3.14).

---

## 6. Real-world use

**Keeping long tasks inside the window**

On a long task, context fills with file reads and command output. Teams control what a summary keeps by writing instructions into CLAUDE.md. The docs give this example.

Compaction instructions for CLAUDE.md (learning prototype):

```markdown
# Summary instructions

When summarizing this conversation, always preserve:
- The current task objective and acceptance criteria
- File paths that have been read or modified
- Test results and error messages
- Decisions made and the reasoning behind them
```

Not run by the content team — you will run and verify it in the lab.

Source, unchanged: [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop). The how-it-works page calls this a "Compact Instructions" section in CLAUDE.md. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works)) The two pages do not conflict. The agent-loop page says the compactor matches on intent, so the header is free-form and any clear label works. The how-it-works page simply names its section "Compact Instructions".

**Isolating heavy work**

A subagent works in its own context window and returns only a summary. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works)) So a large search or a noisy test run does not fill the main window. Topic 4.3.

**Limits on unattended runs**

When no person is watching, nobody presses `Esc`. Production runs set `max_turns` and `max_budget_usd`, because both default to "No limit", and they branch on the result subtype. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Topics 3.5 and 6.1.

**Permission modes by risk**

Plan mode explores and proposes without editing source files. Manual mode asks before edits and shell commands. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works)) Topic 3.4 turns this into rules such as `Bash(npm run *)` and `Edit(/src/**)`. ([tools-reference](https://code.claude.com/docs/en/tools-reference))

**Transcripts as a debugging record**

Every message, tool use and result is in the JSONL file, so you can see what the agent actually did. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works)) (Approximate; the transcript also records requests sent to the model and metadata, see 3.19.) Two cautions:

- The format is internal and changes between versions. Do not build tools that depend on it. ([sessions](https://code.claude.com/docs/en/sessions))
- Content team's advice, not from the docs: a transcript can hold secrets, because it stores file contents and command output. Open it read-only. Never share or commit it.

**Parallel work on one history**

Resuming the same session in two terminals at once makes both write to one transcript, and messages can go missing. Use `--fork-session`. ([sessions](https://code.claude.com/docs/en/sessions))

**Keeping the cache warm (added 2026-11, deepening)**

Cost on long sessions depends on cache hits. Habits that follow from 3.11: do not switch `/model` or effort in the middle of a task; add MCP servers before you start, or rely on tool search so later ones do not break the prefix; keep persistent rules in CLAUDE.md and reload with `/clear` or `/compact` rather than expecting a mid-session edit to take effect. Check `/usage` for the `Prompt cache (main)` line, and read the "likely cause" text if the hit ratio drops. On API-key or usage-credit billing the main conversation TTL is five minutes, so a coffee break means the next turn re-reads everything uncached. You can set `promptCacheTtl` to `1h` (higher cache-write rate). ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

If you route Claude Code through a gateway, check that it passes `cache_control` markers through. A gateway that strips them but returns success makes the whole history bill as uncached input every turn. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**Delegation and background work (added 2026-11, deepening)**

Use `Explore` for wide searches: it is read-only and returns a summary. Cap runaway subagents with `maxTurns`. In unattended runs, remember the background-command time limit (30 minutes by default, 10 for a `-p` run with a text prompt, 2 hours at most) and that `WebFetch` calls needing approval are denied in `claude -p` and the SDK. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [tools-reference](https://code.claude.com/docs/en/tools-reference))

**Programmable control points (added 2026-11, deepening)**

A `PreToolUse` hook can deny a call, force a prompt, or rewrite the input with `updatedInput`. Rules are still checked against the rewritten input, and deny rules beat a hook `"allow"`. A `PreCompact` hook can add instructions to the summary or block compaction. A `SessionStart` hook with matcher `compact` can re-add facts after compaction. ([hooks](https://code.claude.com/docs/en/hooks), [permissions](https://code.claude.com/docs/en/permissions), [context-window](https://code.claude.com/docs/en/context-window)) Topics 3.4 and 4.4 build on this.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Context is finite and everything accumulates.** Large tool outputs consume significant context. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- **Compaction loses detail.** Detailed early instructions may be lost. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))
- **Compaction can fail.** If a single file or tool output refills context after each summary, auto-compaction stops after a few attempts and shows a "thrashing" error instead of looping. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))
- **Sessions do not share memory.** A new session has no history from earlier ones. Only auto memory and CLAUDE.md carry over. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))
- **Checkpoints are local and file-only.** They cannot undo remote actions. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))
- **`Bash` keeps no shell state.** Environment variables do not persist between commands, and commands time out (two minutes by default, ten at most). ([tools-reference](https://code.claude.com/docs/en/tools-reference))
- **`Edit` is exact.** No regex, no fuzzy matching. ([tools-reference](https://code.claude.com/docs/en/tools-reference))
- **Transcripts expire.** Default retention is 30 days. ([sessions](https://code.claude.com/docs/en/sessions))
- **The surface changes.** Tool availability and features are version-gated. See the maturity note at the top.
- **Checkpoints are per prompt, 100 deep (added 2026-11, deepening).** Only the 100 most recent are kept. Files changed only through `Bash` are not tracked. Rewind does not usually restore subagent edits. ([checkpointing](https://code.claude.com/docs/en/checkpointing))
- **The cache is fragile (added 2026-11, deepening).** Model switch, effort change, compaction, and (without tool search) MCP changes all force an uncached re-read. TTL defaults depend on how you pay: five minutes on API key or credits. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))
- **Tool output is capped (added 2026-11, deepening).** `Read` returns at most 25,000 tokens and refuses a whole file over 256 KB. `Bash` spills past about 30,000 characters. MCP results spill past 50,000 characters. `Glob` stops at 100 files. ([tools-reference](https://code.claude.com/docs/en/tools-reference), [mcp](https://code.claude.com/docs/en/mcp))
- **`WebFetch` hides the page (added 2026-11, deepening).** A separate model call reads it and returns an answer, so Claude does not see the full text for most pages. Redirects to another host return only the new URL. ([tools-reference](https://code.claude.com/docs/en/tools-reference))
- **Thinking is paid for and stays (added 2026-11, deepening).** You are charged for all thinking tokens, even collapsed. On keep-all models earlier thinking stays in context as input. You cannot turn thinking off on several current models. ([model-config](https://code.claude.com/docs/en/model-config), [thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- **Background tasks are not durable (added 2026-11, deepening).** They are not restored on resume, and unattended sessions stop them at a time limit. ([sessions](https://code.claude.com/docs/en/sessions), [tools-reference](https://code.claude.com/docs/en/tools-reference))
- **The summary's size is not documented.** No hard token budget for the compaction summary is stated on any page opened. The system prompt text and tool-definition JSON were also not found. See sections 3.13 and 3.18.

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Your hand-written 2.2 loop | Every step is your own code, and you see the raw messages | You must build permissions, compaction, checkpoints and persistence yourself (section 4) | Established |
| Agent SDK | The same loop that powers Claude Code, driven from code, with turn and budget limits ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) | Topic 6.1. Python package `claude-agent-sdk` 0.2.189 was latest on 2026-11-25 ([PyPI](https://pypi.org/project/claude-agent-sdk/)) | Emerging (content team's label for the surrounding surface) |
| A subagent inside Claude Code | Its own context window; returns only a summary ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works)) | The main conversation sees the summary, not the detail | Emerging |

**`/clear` or `/compact`?** `/clear` empties context and saves the old session for `/resume`. `/compact` keeps going with a summary. ([sessions](https://code.claude.com/docs/en/sessions)) Content team's judgement: use `/clear` when the next task is unrelated, and `/compact` when the same task continues.

**When not to rely on it**

- Do not rely on checkpoints for anything remote. A database change, an API call or a deployment cannot be rewound. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))
- Do not rely on chat instructions for lasting rules. They may be summarized away. Put them in CLAUDE.md. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))
- Do not parse the JSONL transcript in tools. The format changes between versions. Use `/export`, `--output-format stream-json`, hook `transcript_path` or the Agent SDK. ([sessions](https://code.claude.com/docs/en/sessions)) (added 2026-11, deepening)
- Do not turn off prompt caching (`DISABLE_PROMPT_CACHING=1`) for normal use. The docs say to leave it on. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching)) (added 2026-11, deepening)
- Content team's judgement, not from the docs: when you must control or inspect every API request, a loop you wrote yourself shows you more than the harness does.

---

## 8. Common mistakes

**1. Expecting a new session to remember the last one**

- *How to spot it:* Claude does not know a decision you made yesterday.
- *How to fix it:* resume the old session with `claude --continue` or `claude --resume`. Put lasting knowledge in CLAUDE.md. Each new session starts with a fresh context window. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works), [sessions](https://code.claude.com/docs/en/sessions))

**2. Giving an important rule once, in chat, at the start of a long session**

- *How to spot it:* Claude follows the rule early and stops following it later, after a compaction.
- *How to fix it:* move the rule to CLAUDE.md. Project-root CLAUDE.md is re-injected from disk after compaction. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works), [context-window](https://code.claude.com/docs/en/context-window))

**3. Letting large outputs fill the window**

- *How to spot it:* run `/context`. File contents or command output take most of the space. In the worst case you see the "thrashing" error.
- *How to fix it:* `/compact` with a focus instruction, `/clear` to start fresh, or hand heavy work to a subagent. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works), [sessions](https://code.claude.com/docs/en/sessions))

**4. Expecting shell state to carry between `Bash` calls**

- *How to spot it:* a variable set in one command is empty in the next. A `cd` seems to be forgotten.
- *How to fix it:* remember that each command runs in a separate process and environment variables do not persist. `cd` carries over only from a foreground command that exits 0 and ends inside the project directory. ([tools-reference](https://code.claude.com/docs/en/tools-reference))

**5. Being surprised when an `Edit` fails**

- *How to spot it:* the edit does not apply. The cause is a whitespace difference, or `old_string` appears more than once.
- *How to fix it:* the match must be exact and unique. A longer `old_string` or `replace_all: true` solves the uniqueness case. ([tools-reference](https://code.claude.com/docs/en/tools-reference))

**6. Treating checkpoints as a full undo**

- *How to spot it:* you rewind with `Esc` `Esc`, the files go back, but the database row or the deployment is still changed.
- *How to fix it:* checkpoints cover file changes only. Guard remote actions with permissions before they run. ([how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

**7. Resuming one session in two terminals**

- *How to spot it:* messages go missing from the transcript.
- *How to fix it:* use `claude --continue --fork-session` or `/branch` for the second line of work. ([sessions](https://code.claude.com/docs/en/sessions))

**8. Thinking a denied tool call ends the run**

- *How to spot it:* you deny a call and expect Claude to stop. It tries another route instead.
- *How to fix it:* a denial is a tool result, not a stop. Claude typically tries a different approach or reports it cannot proceed. To stop it, press `Esc`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), [how-it-works](https://code.claude.com/docs/en/how-claude-code-works))

**9. Assuming a tool exists because a doc page lists it**

- *How to spot it:* a rule or tool list names `Glob` or `Grep`, and your session shows searches as `Bash` calls instead.
- *How to fix it:* on macOS, Linux and WSL, searches normally appear as `Bash` calls running `find` or `grep`. Write permission rules and hook matchers for `Bash`. To restore the tools, name `Glob` or `Grep` in `--tools` or `--allowedTools`, or list them in a subagent's `tools` without `Bash`. ([tools-reference](https://code.claude.com/docs/en/tools-reference))

**10. Sharing or committing a transcript**

- *How to spot it:* a `.jsonl` file from `~/.claude/projects/` appears in a commit, a ticket or a chat.
- *How to fix it:* content team's advice, not from the docs: treat the transcript as sensitive. It can hold secrets. Read it locally and read-only.

**11. Running an unattended loop with no limit**

- *How to spot it:* no `max_turns` and no `max_budget_usd` in the options. Both default to "No limit".
- *How to fix it:* set both, and branch on `error_max_turns` and `error_max_budget_usd`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) This is the same lesson as `MAX_TURNS` in 2.2.

**12. Switching model or effort mid-task, then wondering why cost jumps (added 2026-11, deepening)**

- *How to spot it:* `/usage` shows a low `Prompt cache (main)` hit ratio after you ran `/model` or changed effort. On v2.1.260 or later it may show a likely cause.
- *How to fix it:* decide model and effort before a long task. The cache is per model and, on most models, per effort level. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**13. Expecting a CLAUDE.md edit to apply mid-session (added 2026-11, deepening)**

- *How to spot it:* you edit CLAUDE.md and Claude keeps the old rule.
- *How to fix it:* CLAUDE.md is read at session start and held in memory. Reload with `/clear`, `/compact` or a restart. The edit itself does not break the cache. ([prompt-caching](https://code.claude.com/docs/en/prompt-caching))

**14. Reading `/compact` units wrong (added 2026-11, deepening)**

- *How to spot it:* Claude Code warns that the value reads as 200 tokens and treats it as the 100k minimum, so the session compacts at 100K, not the 200K you meant. ([model-config](https://code.claude.com/docs/en/model-config))
- *How to fix it:* a bare number in the env var is tokens, so `200` is 200 tokens. `/autocompact 200` means 200,000. The minimum is 100K. ([model-config](https://code.claude.com/docs/en/model-config))

**15. Expecting a hook `"allow"` to override a deny rule (added 2026-11, deepening)**

- *How to spot it:* a call is still blocked although your `PreToolUse` hook returned `allow`.
- *How to fix it:* deny and ask rules are evaluated whatever the hook returns. Remove or narrow the rule. A hook that exits 2 blocks even when an allow rule exists. ([permissions](https://code.claude.com/docs/en/permissions))

**16. Using `Edit` or `Write` on a partly-read or non-UTF-8 file (added 2026-11, deepening)**

- *How to spot it:* an error after a `PARTIAL view` read, or a refusal on a non-UTF-8 file.
- *How to fix it:* read the needed region fully with `offset` and `limit`, or let Claude do it. A `PARTIAL view` read does not count for the read check. `Edit` refuses non-UTF-8 files. ([tools-reference](https://code.claude.com/docs/en/tools-reference))

**17. Expecting a background task to survive a resume or to run forever unattended (added 2026-11, deepening)**

- *How to spot it:* after `--resume`, the transcript says the task did not finish. Or in `-p`, you see `Background command "<description>" was stopped after reaching its background time limit`.
- *How to fix it:* restart the task after resuming. For unattended runs, plan for the 30-minute default limit (10 for a `-p` run with a text prompt). ([sessions](https://code.claude.com/docs/en/sessions), [tools-reference](https://code.claude.com/docs/en/tools-reference))

**18. Parsing the transcript with your own script (added 2026-11, deepening)**

- *How to spot it:* your script breaks after a Claude Code upgrade.
- *How to fix it:* the entry format is internal and changes between versions. Use `/export`, `--output-format stream-json`, or the Agent SDK. ([sessions](https://code.claude.com/docs/en/sessions))

**19. Forgetting that thinking is billed and accumulates (added 2026-11, deepening)**

- *How to spot it:* output cost is high on easy tasks; `max` effort is set.
- *How to fix it:* lower the effort level. `max` "may show diminishing returns and is prone to overthinking". Thinking tokens are charged even when collapsed. ([model-config](https://code.claude.com/docs/en/model-config))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Draw what happens between typing "Fix the failing tests in auth.ts" and the file being edited. Name each turn and the tool it uses. Beside each step, write the matching name from your 2.2 code (`messages`, `tools`, `tool_use`, `run_tool`, `tool_result`, `end_turn`). Then mark every step that has no match in your 2.2 loop.
2. The `Edit` tool has three checks. Name them. Then explain, using those checks, why Claude reads a file before editing it, and why one changed space can make an edit fail.
3. A session has run for two hours and Claude has stopped following a rule you gave at the start. Explain what happened inside the context window, name what survives compaction and what does not, and say what you would change. Then say what you would add to your own 2.2 loop so that it does not exceed the window on a long task.
4. (added 2026-11, deepening) Explain prompt caching in Claude Code. Name the three layers, say what a prefix match means, list three actions that break the cache and three that keep it, and say why a subagent's first request does not read the parent's cache.
5. (added 2026-11, deepening) Put these in the order the harness handles them for one `Edit` call and say which parts are documented and which are the team's assembly: `PreToolUse` hook, deny/ask/allow rules, permission mode, tool runs, `PostToolUse`. Say what happens if a hook returns `allow` and a deny rule matches.
6. (added 2026-11, deepening) A session has 1M-token context and auto-compacts. Say when it compacts by default, how you would make it compact earlier (and the unit trap), what a `PreCompact` hook can do, and what comes back after compaction (files, skills, CLAUDE.md). Then explain why a subagent keeps your window smaller than doing the same search yourself.

---

## 10. Sources

All taken from this topic's `resources.md`.

- How Claude Code works — https://code.claude.com/docs/en/how-claude-code-works
- How the agent loop works (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/agent-loop
- Tools reference — https://code.claude.com/docs/en/tools-reference (read: the tools table, permission-rule format, and the Agent, AskUserQuestion, Bash, Edit, EndConversation, EnterWorktree, Glob, Grep, LSP, Monitor, Read, Write and WebFetch sections; re-read in full on 2026-12-01, including the WebSearch, ToolSearch, WaitForMcpServers, task-tracking, background-command, TaskOutput/TaskStop and Agent(web-fetch) material)
- Explore the context window — https://code.claude.com/docs/en/context-window
- Manage sessions — https://code.claude.com/docs/en/sessions
- Quickstart — https://code.claude.com/docs/en/quickstart
- Changelog — https://code.claude.com/docs/en/changelog (only the first 100,000 of 1,444,251 characters read)
- How Claude Code uses prompt caching (added 2026-11, deepening) — https://code.claude.com/docs/en/prompt-caching
- Configure permissions (added 2026-11, deepening) — https://code.claude.com/docs/en/permissions
- Hooks reference: PreToolUse, PreCompact, PostCompact (added 2026-11, deepening) — https://code.claude.com/docs/en/hooks
- Model configuration (added 2026-11, deepening) — https://code.claude.com/docs/en/model-config
- Sub-agents (added 2026-11, deepening) — https://code.claude.com/docs/en/sub-agents
- Connect to MCP, tool search (added 2026-11, deepening) — https://code.claude.com/docs/en/mcp
- Interactive mode, background commands (added 2026-11, deepening) — https://code.claude.com/docs/en/interactive-mode
- Checkpointing (added 2026-11, deepening) — https://code.claude.com/docs/en/checkpointing
- Thinking (Claude API) (added 2026-11, deepening) — https://platform.claude.com/docs/en/build-with-claude/thinking
- claude-agent-sdk on PyPI (added 2026-11, deepening) — https://pypi.org/project/claude-agent-sdk/

**Not verified — check in the lab before relying on it (updated 2026-11, deepening)**

Resolved in the deepening pass: `Read`, `Write` and `WebFetch` behaviour (3.15); checkpoint and permissions pages (3.10, 4); transcript format (3.19); the Python SDK version (section 5).

Still not verified:

- The code samples were not run. The Agent SDK sample (section 5 Part 1) is a reading aid and is not run in the lab.
- The link between Claude Code and the Messages API (the mapping table in section 4) is the content team's reasoning. No page showing Claude Code's raw API requests was opened.
- The exact text and token size of Claude Code's real system prompt and tool definitions. Only the docs' illustrative counts exist.
- A hard token budget for the compaction summary.
- Whether the checkpoint, the auto-mode classifier and `PreToolUse` hooks run in one documented order. The docs give pairwise orders only. The order diagram in section 4 is the team's assembly.
- The last 14,792 characters of the sub-agents page; the hooks page outside `PreToolUse`, `PreCompact` and `PostCompact`; the changelog beyond its first 100,000 characters.
- The npm version of `@anthropic-ai/claude-agent-sdk` (HTTP 403).
- Anthropic's blog post on prompt caching (the link redirected to another host and was not fetched).
- Whether Claude Code itself sends `thinking` parameters and preserves thinking blocks on its internal API calls.
- The `permission-modes` page ("which mode a session starts in"), `memory` and `best-practices` pages were not opened.
- Pricing and usage limits for Claude Code plans were not checked.
