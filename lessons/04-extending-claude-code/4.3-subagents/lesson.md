# 4.3 Subagents

**Outcome:** you can build two subagents with separate instructions and tool limits, and explain what context each one does and does not see.

**Maturity:** the core feature is **Established**. That means Markdown files in `.claude/agents/`, the `tools` allowlist, and a separate context window for each subagent. Four parts are **Emerging** and change often: forks (`/subtask`, on by default only since v2.1.302), subagents that spawn their own subagents, the background-by-default behaviour, and the `/agents` command. These labels are the content team's reading of the version notes in the docs. The docs do not use these labels themselves. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**Maturity of the added parts (added 2026-11, deepening):** `isolation: worktree`, the `memory` field, subagent-scoped hooks and resuming a subagent are **Emerging** (our label; the docs give no maturity statement). Agent teams are **Experimental**: the agent teams page itself says they are "experimental and disabled by default". ([agent-teams](https://code.claude.com/docs/en/agent-teams.md))

**Version note:** this lesson was written against Claude Code 2.1.332, the latest version listed on 2026-11-25. ([changelog](https://code.claude.com/docs/en/changelog))

**Cost note:** this topic calls a model, so running the lab has a small cost. Each subagent makes its own API requests, on top of the main conversation's. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." A subagent is the smallest multi-agent setup: one main agent hands a task to a second agent. Topic 6.6 (multi-agent orchestration) builds on this topic.
- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP ... servers." Subagents are named directly.
- **R3** — "Write and maintain CLAUDE.md files, prompts, and system instructions that produce consistent, high-quality agent behavior." Each subagent has its own system prompt, and you write it.

**In real systems**

The docs give four uses for subagents. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

1. Keep verbose output out of the main conversation. Search results, logs and file contents stay inside the subagent.
2. Enforce tool restrictions. A reviewer can be given no editing tools.
3. Reuse a configuration. The same reviewer file works in every session.
4. Route work to a cheaper model.

---

## 2. Prerequisites

You need two earlier topics.

- **4.1 Skills.** You must be able to write a Markdown file with a header block at the top, and write a `description` that makes Claude pick the file up at the right time. A subagent file has the same two-part shape, and its `description` does the same job.
- **3.4 Settings, permission modes and permission rules.** You must know what a permission mode is, where `.claude/settings.json` lives, and how a `permissions.deny` rule blocks an action. This lesson uses all three.

Through those topics you also have 3.2 (the context window and built-in tools such as Read, Grep, Glob, Edit, Write and Bash) and 3.3 (CLAUDE.md). Both are used below.

Nothing else is assumed.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a subagent is

A **subagent** is a specialized assistant that Claude Code can hand a task to. Each subagent runs in its own context window, with its own system prompt, its own tool access and independent permissions. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

Three words need pinning down.

- The **main conversation** is the session you type into. In this lesson we also call it the **parent**.
- To **delegate** means the parent hands a task to a subagent instead of doing it itself.
- The **delegation prompt** is the task message the parent writes for the subagent.

The parent starts a subagent by calling a built-in tool named **Agent**. The tool's prompt text is the delegation prompt. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

### 3.2 A subagent is a Markdown file

You define a subagent as a Markdown file with **YAML frontmatter**. Frontmatter is a block of `key: value` settings between two `---` lines at the top of the file. The Markdown text below the frontmatter is the subagent's system prompt. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

Only two frontmatter fields are required. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

| Field | What it is |
|---|---|
| `name` | The unique identifier. Up to 256 characters. It must not contain `:`, which is reserved for plugin-scoped names. |
| `description` | When Claude should delegate to this subagent. |

A warning that matters later: unrecognized frontmatter fields are ignored silently. A misspelt field name gives no error shown to you. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### 3.3 Where the file goes

There are five places a subagent definition can come from. When two have the same `name`, the higher one in this list wins. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

| Priority | Location | Scope |
|---|---|---|
| 1 (highest) | Managed settings | The whole organization |
| 2 | `--agents` CLI flag | The current session only |
| 3 | `.claude/agents/` | The current project |
| 4 | `~/.claude/agents/` | All your projects |
| 5 (lowest) | A plugin's `agents/` directory | Wherever the plugin is installed |

In this lesson you use row 3: `.claude/agents/` inside the project.

Claude Code scans `.claude/agents/` and `~/.claude/agents/` recursively, so subfolders are fine. The subagent's identity comes only from the `name` field. The filename and the subfolder do not matter. Names must be unique. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### 3.4 Tool limits

Two frontmatter fields control which tools a subagent has. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

- `tools` is an **allowlist**: only the tools named here are available. Write it as a comma-separated string such as `Read, Grep, Bash`, or as a YAML list.
- `disallowedTools` is a **denylist**: the tools named here are removed. It is applied before `tools`.

If you leave `tools` out, the subagent inherits every tool available to subagents. So an empty `tools` line is not "safe by default". It is the opposite. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

Some tools are removed from every subagent, even if you list them. Examples are `AskUserQuestion`, `EnterPlanMode` and `Workflow`. So a subagent cannot stop to ask you a question the way the main conversation can. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### 3.5 What a subagent sees

This is the idea the outcome asks you to explain. Learn the two lists.

**A subagent starts with** ([sub-agents](https://code.claude.com/docs/en/sub-agents)):

- Its own system prompt (the body of its file) plus environment details. It does not get the Claude Code system prompt.
- The delegation prompt.
- The CLAUDE.md files from topic 3.3. The exception is a subagent with `omitClaudeMd: true`, and a few built-in ones (Explore, Plan, web-fetch).
- A snapshot of git status, if the folder is a git repository. (Explore and Plan skip it. A folder that is not a git repo has no snapshot.)
- The full content of any skills listed in its `skills` field.

**A subagent does NOT see** ([sub-agents](https://code.claude.com/docs/en/sub-agents)):

- Your conversation history.
- Skills already invoked in the main conversation.
- Files Claude already read in the main conversation.
- The main conversation's output style and auto memory.

The SDK docs put it in one sentence: "The only content you pass from parent to subagent is the Agent tool's prompt string, so include any file paths, error messages, or decisions the subagent needs directly in that prompt." ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

So if you told the main conversation something ten minutes ago, the subagent does not know it. It knows it only if the delegation prompt repeats it, or if it is in CLAUDE.md.

### 3.6 What comes back

Only the subagent's final message returns to the parent. The subagent's intermediate tool calls and their results stay inside the subagent. The parent "may summarize it in its own response", so what you read may be the parent's summary rather than the subagent's exact words. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

This is why subagents keep the main context window small. A subagent may read fifty files. The parent receives one message.

### 3.7 How a subagent gets used

Claude delegates when a task matches the subagent's `description`. Phrases such as "use proactively" in the description encourage delegation. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

You can also ask for a subagent yourself, in three ways. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

- **Natural language:** "Use the code-reviewer subagent to find performance issues".
- **@-mention:** `@"code-reviewer (agent)"` or `@agent-<name>`.
- **Whole session:** start with `claude --agent code-reviewer`, or set `"agent": "code-reviewer"` in `.claude/settings.json`. In this mode the subagent's prompt replaces the default Claude Code system prompt.

Content team's advice, not from the docs: automatic delegation is not guaranteed. When you test a subagent, name it explicitly.

### 3.8 Foreground and background

A **foreground** subagent blocks the main conversation until it finishes. Its permission prompts pass through to you. A **background** subagent runs at the same time as the main conversation. Its permission prompts appear in the main session and name the subagent. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

Custom subagents that Claude spawns from the main conversation start in the background by default. Ctrl+B moves a running task to the background. (Emerging.) ([sub-agents](https://code.claude.com/docs/en/sub-agents))

A background subagent keeps a reduced set of built-in tools. The set includes Read, Grep, Glob, Bash, Edit, Write, WebFetch and WebSearch, plus every MCP tool. The docs say: "Don't rely on other built-in tools in a background subagent". ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### 3.9 Built-in subagents

Claude Code ships with some subagents already. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

| Name | What it is |
|---|---|
| Explore | Fast and read-only. Write and Edit are denied. |
| Plan | Read-only research during plan mode. |
| general-purpose | All tools. Exploration and action. |

Others exist, such as `claude-code-guide` and `web-fetch`. If you create a user or project subagent named `Explore`, it overrides the built-in one. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### 3.10 Forks: a different kind of subagent

A **fork** is a subagent that inherits the entire conversation: the same system prompt, tools, model and history. Only its final result comes back. You start one with `/subtask <task>`. (Emerging.) ([sub-agents](https://code.claude.com/docs/en/sub-agents))

| | Fork | Non-fork (the kind you build in this lesson) |
|---|---|---|
| Context | Full history | Fresh context with the prompt you pass |
| Prompt cache | Shared with the parent | Separate |

A **prompt cache** is reused, already-processed prompt text. It makes repeat requests cheaper. A fork shares the parent's cache. A non-fork subagent has its own.

Source: [sub-agents](https://code.claude.com/docs/en/sub-agents). Everything in section 3.5 is about non-fork subagents. A fork cannot spawn further forks.

Caveat: when agent view is turned off, `/subtask` is not available, and `/fork` starts the forked subagent instead. Otherwise `/fork` copies the whole session into a new background session. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### 3.10b Forks in more detail (added 2026-11, deepening)

- A fork shares the parent's system prompt, tools, model and history. A non-fork subagent takes its system prompt and tools from its definition file (filtered for background runs), and its model follows the model order in section 4, step 5. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- Why the cache matters: a fork's first request reuses the parent's prompt cache. The docs say "a fork costs less than a fresh subagent for tasks that need the same context". ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- A fork runs in the background, in a panel below the prompt. Keys: Up and Down move between forks, Enter opens a transcript and lets you send follow-ups, `x` stops or dismisses it, Esc returns to the prompt. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- Fork mode is on by default from Claude Code v2.1.302, and in an interactive terminal session from v2.1.232. `CLAUDE_CODE_FORK_SUBAGENT=0` turns it off. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### 3.11 Permission mode of a subagent (added 2026-11, deepening)

The `permissionMode` field sets how permission prompts behave inside the subagent. Values: `default`, `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`, `plan`. (`manual` is an alias for `default`.) ([sub-agents](https://code.claude.com/docs/en/sub-agents))

| Value | Meaning |
|---|---|
| `default` | Prompts you (manual). |
| `acceptEdits` | Auto-accepts file edits and common filesystem commands for paths in the working directory or `additionalDirectories`. |
| `auto` | A background classifier reviews commands and protected-directory writes. |
| `dontAsk` | Auto-denies calls that would prompt. Tools you explicitly allowed still work. |
| `bypassPermissions` | Skips prompts. "A subagent runs in this mode only when the main conversation does." |
| `plan` | Read-only exploration. |

Source for the table: [sub-agents](https://code.claude.com/docs/en/sub-agents).

The value you set is not always the value that runs. The parent's mode can win. If `permissionMode` is unset, the subagent inherits the parent's mode. Otherwise read this as a table, using the parent's mode (from topic 3.4) as the row. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

| Parent's mode | What the subagent runs in |
|---|---|
| `bypassPermissions`, `acceptEdits` or auto | The parent's mode. Your `permissionMode` is ignored. |
| `plan` | Plan mode, whatever you set. (An agent-team teammate is the exception.) If you set `dontAsk`, the subagent does not prompt: an action plan mode would ask about is denied. |
| `default` or `dontAsk` | The mode you set. Two exceptions: it keeps the parent's mode if you set `bypassPermissions` (needs v2.1.267+), or if you set `auto` and auto mode is not available to it (for example a settings file sets `disableAutoMode`, or the subagent's model does not support auto mode). |

The practical lesson: a parent in `acceptEdits` makes `permissionMode: dontAsk` on a subagent useless as a lock-down. (Content team's reading of the table.)

Deny rules: you can block a subagent by name with `"permissions": { "deny": ["Agent(Explore)", "Agent(my-custom-agent)"] }`, and block forks with `"Agent(fork)"`. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**Settings rules and subagents.** The sub-agents page says three things about permission rules. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

- Built-in subagents: "Each inherits the parent conversation's permission rules; most run with a restricted tool set."
- "To keep Bash and block specific commands, add a Bash deny rule such as `Bash(git push *)` to `permissions.deny` in your settings. The rule applies to the main conversation and to subagents."
- "Managed-settings restrictions apply to every subagent regardless of how it is defined."

**Not verified:** the page gives no specific case for a `Read(...)` deny rule inside a custom subagent. The `Bash(git push *)` example shows deny rules reaching subagents, so the lab tests `Read(./.env)` as a check, not as a guess. Test it and do not assume.

### 3.12 Preloading skills, scoping MCP servers and hooks (added 2026-11, deepening)

Three frontmatter fields add capability to one subagent only. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**`skills`.** The full content of each listed skill (topic 4.1) is injected when the subagent starts, for up to the first 32 distinct names. Key points:

- It controls what is preloaded, not what is accessible. Without it, the subagent can still find and invoke project, user and plugin skills through the Skill tool.
- To stop skill use, leave `Skill` out of `tools` or put it in `disallowedTools`.
- A skill with `disable-model-invocation: true` cannot be preloaded.
- A missing or disabled skill is skipped, with a warning in the debug log.

**`mcpServers`.** Each entry is either an inline definition or a string naming an already-configured server.

- An inline definition has the same schema as an `.mcp.json` entry (types `stdio`, `http`, `sse`, `ws`). The server connects when the subagent starts and disconnects when the last agent using it finishes.
- A string shares the parent session's connection.
- An inline server keeps its tool descriptions out of the main conversation's context. That is a context benefit.
- Inline servers are subject to the trust rule for the agent file's folder.

**`hooks`.** Hooks in frontmatter run only while that subagent is active. Supported events there are `PreToolUse` and `PostToolUse` (the matcher is a tool name) and `Stop`, which is converted to `SubagentStop` at runtime.

- Project-level subagent hooks need the workspace trust dialog accepted for the folder. Hooks from `~/.claude/agents/` and from `--agents` run without it.
- Hooks in `settings.json` also fire inside subagents.

Topic 4.4 teaches hooks in full. Examples are in section 5.

### 3.13 Persistent memory (added 2026-11, deepening)

The `memory` field gives the subagent a directory that survives across conversations. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

| Scope | Directory | Use |
|---|---|---|
| `user` | `~/.claude/agent-memory/<name-of-agent>/` | All your projects |
| `project` | `.claude/agent-memory/<name-of-agent>/` | One project, shareable through version control |
| `local` | `.claude/agent-memory-local/<name-of-agent>/` | One project, not checked in |

When memory is on:

- The system prompt gets instructions for reading and writing the directory.
- It also includes the first 200 lines or 25KB of `MEMORY.md`, whichever comes first, with instructions to curate it past that limit.
- Read, Write and Edit tools are enabled automatically. So a subagent with `tools: Read, Grep, Glob` plus `memory` can write files. Keep that in mind for "read-only" claims. (Content team's reading of the two facts.)

Subagent memory is part of auto memory (topic 3.3). If auto memory is off (the `autoMemoryEnabled` setting or `CLAUDE_CODE_DISABLE_AUTO_MEMORY`), the `memory` field has no effect. The subagent then starts without the memory instructions or tool access. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### 3.14 Isolation with a worktree (added 2026-11, deepening)

A **git worktree** is a separate checked-out copy of the repository, on its own branch, in its own folder. Set `isolation: worktree` in the frontmatter, or ask Claude to "use worktrees for your agents". ([worktrees](https://code.claude.com/docs/en/worktrees.md)) For forks, the sub-agents page says: "When Claude spawns a fork through the Agent tool, it can pass `isolation: "worktree"` so the fork's file edits are written to a separate git worktree instead of your checkout." ([sub-agents](https://code.claude.com/docs/en/sub-agents))

- **Base branch.** By default (`worktree.baseRef` is `"fresh"`) the worktree branches from the repository's default branch. Set `worktree.baseRef` to `"head"` to branch from your current local `HEAD`. Use `"head"` when the subagent must work on unpushed, in-progress work. `baseRef` cannot be a branch name. Exception to "fresh": "If no remote is configured, or `origin/HEAD` isn't cached locally and can't be fetched, the worktree falls back to your current local `HEAD`." ([worktrees](https://code.claude.com/docs/en/worktrees.md))
- **Cleanup.** When the subagent finishes, Claude Code keeps the worktree if git shows changed files, untracked files or new commits. Otherwise it can remove it right away. Kept worktrees are removed by a periodic sweep once older than `cleanupPeriodDays`, and only if they hold no work. Claude Code runs `git worktree lock` on an agent worktree, so to clean up by hand run `git worktree unlock` first if needed, then `git worktree remove` (add `--force` for uncommitted changes). ([worktrees](https://code.claude.com/docs/en/worktrees.md))
- **No merge-back.** The docs describe no automatic merge. The work stays on the worktree's branch and folder. You integrate it with ordinary git. The worktrees page gives no merge command. (Gap in the docs.)
- **What is enforced.** The page lists four checks. They apply while a session is isolated, including every subagent it spawns. ([worktrees](https://code.claude.com/docs/en/worktrees.md))
  1. **File edits.** Claude Code blocks an `Edit`, `Write` or `NotebookEdit` that targets a path in the main checkout.
  2. **Command working directory.** A Bash, PowerShell or Monitor command whose working directory resolves to the main checkout, or cannot be verified to stay outside it, is blocked.
  3. **Git redirects.** A Bash or Monitor command that redirects git into the main checkout (`git -C`, `--git-dir`, `GIT_DIR`/`GIT_WORK_TREE`, or `cd` into the main checkout before git) is blocked.
  4. **Command shape.** A Bash or Monitor command is blocked when git use cannot be verified from the command text. You cannot turn this check off.

  None of the checks tracks which files a shell command writes (for example `cp` or a shell redirect). Such a command into the main checkout, without running git there, is not refused by them. It is treated like any other shell command under your permissions and sandboxing settings. For PowerShell commands, only the working-directory check applies. ([worktrees](https://code.claude.com/docs/en/worktrees.md))
- **Instructions.** A subagent in its own worktree takes its starting instruction files from the main conversation, not from the worktree. In the default location under `.claude/worktrees/`, it does not load the worktree-root `CLAUDE.md` or `.claude/rules/`. ([worktrees](https://code.claude.com/docs/en/worktrees.md))
- **Gitignored files.** A `.worktreeinclude` file (gitignore syntax) copies gitignored files such as `.env` into every new worktree, including subagent worktrees. ([worktrees](https://code.claude.com/docs/en/worktrees.md))
- **Setup.** It needs a git repository. Otherwise you get `Can only use --worktree in a git repository`, unless a `WorktreeCreate` hook is configured. Add `.claude/worktrees/` to `.gitignore`. ([worktrees](https://code.claude.com/docs/en/worktrees.md))

### 3.15 Resuming a subagent (added 2026-11, deepening)

Each invocation creates a new instance. To continue an earlier one, ask Claude to resume it. Claude uses `SendMessage` with the agent ID or name as `to`. `SendMessage` does not need agent teams. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

- A resumed subagent keeps its full conversation history: tool calls, results and reasoning.
- Claude receives an agent ID when the subagent completes.
- The built-in Explore and Plan "can finish without giving Claude an ID to resume them with". Use `general-purpose` or a custom subagent for work you will continue.
- At `maxTurns`, the output is marked partial, and Claude can resume it (the marking needs v2.1.246+).

### 3.16 What can go wrong inside a run (added 2026-11, deepening)

**API errors.** ([sub-agents](https://code.claude.com/docs/en/sub-agents))

- Foreground: if a rate limit, overload or server error cuts off a subagent that already produced text, the Agent tool returns the partial output with a note that it was cut off.
- A subagent with no output, or only tool calls, fails with `Agent terminated early due to an API error`, followed by the detail.
- Background: the subagent is marked failed. The message to Claude names the error and includes the last output.
- A report that starts `⚠ This agent switched to <model> because its earlier model could not be used.` means a fallback model chain took over.

**Output scanning** (from v2.1.210). Claude Code scans each subagent's final report before Claude reads it. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

- It never removes or rewords text.
- It may insert a backslash into text that imitates Claude Code output (a `<system-reminder>` tag, or lines starting `Human:` or `Assistant:`).
- It may prepend a marker line starting `[harness: subagent output matched instruction-shaped pattern(s):`.
- It does not judge whether text is malicious, and it does not change what an instruction can do. Tool calls still go through permission checks.
- The report arrives under a header saying that instructions or approval claims inside it carry no authority from you.

**Per-subagent compaction.** `autoCompactWindow` in frontmatter is a plain integer of 100000 or more. `200k` is read as 200, which is below the minimum, and is ignored. Look for `invalid autoCompactWindow` in `claude --debug`. It needs v2.1.296+. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### 3.17 Managing subagents: the `/agents` command (added 2026-11, deepening)

On Claude Code v2.1.197 and earlier, `/agents` opens a wizard with a Running tab (live subagents) and a Library tab (create, edit, delete). On later versions it only prints a reminder to ask Claude, or to edit `.claude/agents/` and `~/.claude/agents/` directly. No other UI is documented. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### 3.18 Subagents or agent teams (added 2026-11, deepening)

Agent teams are **Experimental** and off by default. Enable them with `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`. One session is the lead. Teammates are separate sessions, each with its own context, a shared task list and a mailbox, and they message each other directly. Subagents report only to the caller. ([agent-teams](https://code.claude.com/docs/en/agent-teams.md))

| | Subagents | Agent teams |
|---|---|---|
| Token cost | Lower: results summarized back to main context | Higher: each teammate is a separate Claude instance |
| Use when | Quick focused workers that report back | Teammates must share findings and challenge each other |

Source for the table: [agent-teams](https://code.claude.com/docs/en/agent-teams.md).

- Side effect: while teams are enabled, a subagent that Claude names (with the Agent tool `name`) launches as a teammate, so a team can form unasked. Set `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` to `0` to get ordinary subagents. In non-interactive `-p` and Agent SDK sessions, Claude does not spawn teammates.
- A subagent definition can be reused as a teammate role. `tools`, `model` and the body apply. `skills` are not applied. `mcpServers` apply only to split-pane teammates.
- Limits: no nested teams, one team per session, no session resumption with in-process teammates, and no per-teammate permission modes at spawn. A teammate starts with the lead's mode, except that if the lead is `dontAsk` the teammate starts in Manual. Teammates do not inherit the lead's conversation history.
- Advice from the page: avoid two teammates editing the same file, and start with 3 to 5 teammates.

This course uses plain subagents. (Content team's advice: teams are experimental, off by default and cost more.)

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant Y as You
    participant P as Main conversation (parent)
    participant S as Subagent (own context window)

    Y->>P: "Use the code-reviewer subagent on src/auth.py"
    Note over P: Parent calls the Agent tool with a delegation prompt
    P->>S: delegation prompt (the only content passed down)
    Note over S: Starts with: own system prompt, delegation prompt,<br/>CLAUDE.md, git status snapshot (if a git repo), listed skills
    Note over S: Does NOT have: conversation history,<br/>files the parent read, skills the parent invoked
    S->>S: Read, Grep, Glob ... (stays inside the subagent)
    S-->>P: final message only
    P-->>Y: answer (may be the parent's summary)
```

### What is in each context window

```text
Main conversation                      Subagent "code-reviewer"
-----------------                      ------------------------
Claude Code system prompt              Its own system prompt (file body)
CLAUDE.md                              CLAUDE.md
Your whole conversation history        The delegation prompt
Files the parent read                  Git status snapshot (if a git repo)
Skills the parent invoked              Skills listed in its `skills` field
                                       Its own tool calls and results
        ^                                        |
        |________ final message only ____________|
```

Source for both columns: [sub-agents](https://code.claude.com/docs/en/sub-agents), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents).

### Step by step

1. **Claude Code loads the definitions.** It scans the locations in section 3.3. Where two definitions share a `name`, the higher-priority location wins. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
2. **A task arrives in the main conversation.** Either it matches a subagent's `description` and Claude chooses to delegate, or you name the subagent yourself. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
3. **The parent calls the Agent tool.** The tool's prompt string is the delegation prompt. It is the only content passed from parent to subagent. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
4. **A new instance starts with a fresh context.** Each invocation creates a new instance. It holds the items in the "starts with" list in section 3.5 and nothing from the "does not see" list. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
5. **The model is chosen.** The first of these that applies wins: a per-invocation `model` parameter; the `model` field in the file; the environment variable `CLAUDE_CODE_SUBAGENT_MODEL`; the main conversation's model. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
6. **The tool set is fixed.** `disallowedTools` is applied first, then `tools`. The always-removed tools from section 3.4 are taken out. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
7. **The subagent works.** It runs its own loop of tool calls. If an action needs permission, the prompt reaches you: directly for a foreground subagent, or in the main session with the subagent's name for a background one. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
8. **The subagent finishes.** Its final message returns to the parent. Its intermediate tool calls and results do not. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
9. **The parent answers you.** It may summarize the subagent's message. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
10. **A transcript is kept.** It is saved at `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl` and deleted after `cleanupPeriodDays` (default 30). To continue the same instance later, ask Claude to resume it. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### Where the added features hook into the flow (added 2026-11, deepening)

The ten steps above stay the same. The features in sections 3.10b to 3.18 attach at these points. The facts in each row are from the cited pages. Which step each one falls at is the content team's reading.

| Step | What is added |
|---|---|
| Between 2 and 3 | If `Agent(...)` deny rules match the subagent name (or `Agent(fork)`), the spawn is blocked. ([sub-agents](https://code.claude.com/docs/en/sub-agents)) |
| 4 | A `SubagentStart` hook (in `settings.json`) fires. It cannot block creation, but it can add context to the subagent. If `isolation: worktree` is set, the subagent works in its own worktree. If `memory` is set and auto memory is on, the memory instructions and the first 200 lines or 25KB of `MEMORY.md` are added. Skills in `skills` are injected. Inline `mcpServers` connect. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [hooks](https://code.claude.com/docs/en/hooks.md), [worktrees](https://code.claude.com/docs/en/worktrees.md)) |
| 5 to 6 | The permission mode is resolved with the table in section 3.11. |
| 7 | Frontmatter `PreToolUse` and `PostToolUse` hooks run on the subagent's tool calls. Settings hooks fire too. ([sub-agents](https://code.claude.com/docs/en/sub-agents)) |
| 8 | A `SubagentStop` hook can block the stop: `decision: "block"` with a `reason` keeps the subagent running and delivers the `reason` as its next instruction. Exit code 2 also prevents the stop. ([hooks](https://code.claude.com/docs/en/hooks.md)) The final report is then scanned (section 3.16). |
| 9 | If the run was cut off by an API error, or by `maxTurns`, the parent gets partial output. |

The `SubagentStart` and `SubagentStop` matcher is the agent type name (the frontmatter `name`). Plugin agents use names like `my-plugin:db-agent`. That contains a colon, so it is matched as an unanchored regular expression. Anchor it with `^...$`. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

Hook inputs. `SubagentStart` receives `session_id`, `transcript_path`, `cwd`, `hook_event_name`, `agent_id` and `agent_type`. `SubagentStop` adds `stop_hook_active`, `agent_transcript_path`, `last_assistant_message` (the subagent's final text), `background_tasks` and `session_crons`. Exit code 2 on `SubagentStart` only shows stderr as a hook error notice. Claude does not see it, and the subagent proceeds. To inject context into the parent session, use a `PostToolUse` hook on the `Agent` tool instead. ([hooks](https://code.claude.com/docs/en/hooks.md))

---

## 5. Small working example

You will create two subagents that contrast with each other.

- `code-reviewer` can only read. It has no way to change a file.
- `debugger` can read, edit and run commands.

Both go in the project folder `.claude/agents/`. No extra package is needed. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

### File 1 — `.claude/agents/code-reviewer.md` (learning prototype)

```markdown
---
name: code-reviewer
description: Expert code review specialist. Reviews code for quality, security, and maintainability. Use immediately after writing or modifying code. Do not use to fix or change code.
tools: Read, Grep, Glob
model: inherit
---

You are a senior code reviewer ensuring high standards of code quality and security.

When invoked:
1. Read the files named in the task
2. Focus on the files named in the task
3. Begin review immediately

Review checklist:
- Code is clear and readable
- Functions and variables are well-named
- No duplicated code
- Proper error handling
- No exposed secrets or API keys
- Input validation implemented

Provide feedback organized by priority:
- Critical issues (must fix)
- Warnings (should fix)
- Suggestions (consider improving)

Include specific examples of how to fix issues.
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' "Code reviewer" example. What we changed: `Bash` is removed from `tools`; step 1 was "Run git diff to see recent changes", which needs Bash, so it now reads the files named in the task; step 2 "Focus on modified files" becomes "Focus on the files named in the task", because without the git step the reviewer cannot tell which files changed; two checklist lines (test coverage, performance) are removed for length; "Proactively" is removed from the description and the sentence "Do not use to fix or change code." is added. Source: [sub-agents](https://code.claude.com/docs/en/sub-agents)

**What each important part does**

- The two `---` lines mark the frontmatter. Everything below the second one is the system prompt.
- `name: code-reviewer` is the identity. You could rename the file and the subagent would still be `code-reviewer`. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- `description` is what Claude reads to decide whether to delegate. The last sentence, saying when not to use it, is the content team's advice. It stops the two subagents competing for the same task.
- `tools: Read, Grep, Glob` is the allowlist. There is no Edit, no Write and no Bash, so this subagent has no tool that changes a file. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- Why we removed `Bash`: for the docs' `safe-researcher` example (`tools: Read, Grep, Glob, Bash`) they say "The subagent has no Edit, Write, or MCP tools but can still change files through Bash". A reviewer that has Bash is not read-only. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- `model: inherit` is one of the allowed values for the `model` field, next to aliases such as `sonnet`, `opus` and `haiku`, or a full model ID. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- "Read the files named in the task" depends on the delegation prompt naming the files. The subagent cannot see which files you discussed in the main conversation (section 3.5).

### File 2 — `.claude/agents/debugger.md` (learning prototype)

```markdown
---
name: debugger
description: Debugging specialist for errors, test failures, and unexpected behavior. Use proactively when encountering any issues. Do not use for general code review.
tools: Read, Edit, Bash, Grep, Glob
---

You are an expert debugger specializing in root cause analysis.

When invoked:
1. Capture error message and stack trace
2. Identify reproduction steps
3. Isolate the failure location
4. Implement minimal fix
5. Verify solution works

Debugging process:
- Analyze error messages and logs
- Check recent code changes
- Form and test hypotheses
- Add strategic debug logging
- Inspect variable states

For each issue, provide:
- Root cause explanation
- Evidence supporting the diagnosis
- Specific code fix
- Testing approach
- Prevention recommendations

Focus on fixing the underlying issue, not the symptoms.
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' "Debugger" example. What we changed: the sentence "Do not use for general code review." is added to the description. Everything else is unchanged. Source: [sub-agents](https://code.claude.com/docs/en/sub-agents)

**What each important part does**

- `tools: Read, Edit, Bash, Grep, Glob` adds Edit and Bash. This subagent can change files and run commands. That is the contrast with File 1.
- There is no `model` field. So the model comes from the next rule in the order: the environment variable `CLAUDE_CODE_SUBAGENT_MODEL` if set, otherwise the main conversation's model. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- "Use proactively" in the description is the phrase the docs suggest to encourage delegation. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- The numbered steps in the body are a different set of instructions from the reviewer's. Each subagent follows only its own body. Neither sees the other's.

### Trying them out (learning prototype)

Type these in a Claude Code session in the project. They are prompts, not shell commands.

```text
1. Use the code-reviewer subagent to review src/auth.py

2. Use the code-reviewer subagent to add a comment to the top of src/auth.py

3. The release codename is BLUE-HERON. Remember it.
   Use the code-reviewer subagent to tell me the release codename.

4. Use the debugger subagent to find out why the tests in tests/ fail, and fix it
```

Not run by the content team — you will run and verify it in the lab.

The first prompt uses the natural-language form from the docs. ([sub-agents](https://code.claude.com/docs/en/sub-agents)) `src/auth.py`, `tests/` and the codename are placeholders made up by the content team. Use real paths from your project.

**What each prompt is for**

- **Prompt 1** is the normal case. Naming the file matters, because the file path must travel in the delegation prompt. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **Prompt 2** tests the tool limit. The reviewer has no Edit, Write or Bash tool, so the reviewer itself has no way to change the file. Check the file afterwards. Watch for one thing: the parent still has its own tools, and may make the edit itself after the reviewer returns. Find out who did what from the subagent's transcript (section 4, step 10).
- **Prompt 3** tests context isolation. The codename is in the main conversation's history, and a subagent does not see that history. ([sub-agents](https://code.claude.com/docs/en/sub-agents)) The subagent can know the codename only if the parent copies it into the delegation prompt. Then put the codename in CLAUDE.md and ask again: CLAUDE.md does reach the subagent.
- **Prompt 4** shows the second subagent using tools the first one lacks.

If Claude cannot find a new subagent, restart Claude Code. A brand-new `agents` directory needs a session restart. Edits to existing files are picked up within seconds. Also check for invalid frontmatter or a duplicate `name`. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

### 5b. Delegation prompts and output contracts (added 2026-11, deepening)

The docs have no dedicated guide on writing a delegation prompt. What they state: the subagent's task message is "the delegation prompt Claude writes when it hands off the work". The subagent does not see your history. A rule that must reach it (the docs' example is "ignore the `vendor/` directory") should be restated in the prompt you give Claude when delegating. File paths, error messages and decisions must go in the Agent tool's prompt string. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

No page states a required output format. The docs' examples put the output shape in the subagent file body. The code-reviewer's body says "Provide feedback organized by priority: Critical issues / Warnings / Suggestions". ([sub-agents](https://code.claude.com/docs/en/sub-agents))

Content team's template (our suggestion, not from the docs). Say these five things to the parent when you ask for a delegation (learning prototype):

```text
Use the code-reviewer subagent.
Goal: review the login flow for security problems.
Files: src/auth.py and src/session.py only.
Known: we decided to keep the old login() function. Do not flag it.
Constraints: do not edit anything. Ignore the vendor/ directory.
Output: at most 15 lines. For each finding give file, line, severity.
```

Not run by the content team — you will run and verify it in the lab.

Each line maps to a need: goal, exact paths, decisions the subagent cannot know, constraints, and an output contract. Put a standing output contract in the subagent file body so every run returns the same shape. Ask for a short summary and not raw logs, to protect the parent's context.

### 5c. Parallel fan-out and chaining (added 2026-11, deepening)

**Parallel.** The docs' prompt: "Research the authentication, database, and API modules in parallel using separate subagents". Claude synthesizes the findings. Warning from the page: many subagents returning detailed results "can consume significant context, and each subagent spends tokens of its own while it runs". For work that must keep running in parallel or will not fit one context window, use separate sessions. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

Content team's advice: give each subagent a disjoint scope (a module or a file set) and read-only tools. Then ask the parent to list agreements, conflicts and gaps. For parallel writers, use `isolation: worktree` and merge the branches with ordinary git, resolving conflicts by hand.

**Chaining.** Ask Claude to use subagents in sequence. Each returns its result to Claude, which passes the relevant context to the next. The docs' example: "Use the code-reviewer subagent to find performance issues, then use the optimizer subagent to fix them". ([sub-agents](https://code.claude.com/docs/en/sub-agents)) Because the next subagent sees only what the parent passes, check what the parent actually forwarded.

### 5d. Frontmatter examples: skills, MCP servers, hooks, memory, worktree (added 2026-11, deepening)

These are copied from the docs. Each is a separate file (learning prototype). ([sub-agents](https://code.claude.com/docs/en/sub-agents), [worktrees](https://code.claude.com/docs/en/worktrees.md))

```yaml
---
name: api-developer
description: Implement API endpoints following team conventions
skills:
  - api-conventions
  - error-handling-patterns
---

Implement API endpoints. Follow the conventions and patterns from the preloaded skills.
```

```yaml
---
name: browser-tester
description: Tests features in a real browser using Playwright
mcpServers:
  - playwright:
      type: stdio
      command: npx
      args: ["-y", "@playwright/mcp@latest"]
  - github
---

Use the Playwright tools to navigate, screenshot, and interact with pages.
```

```yaml
---
name: code-reviewer
description: Review code changes with automatic linting
hooks:
  PreToolUse:
    - matcher: "Bash"
      hooks:
        - type: command
          command: "./scripts/validate-command.sh"
  PostToolUse:
    - matcher: "Edit|Write"
      hooks:
        - type: command
          command: "./scripts/run-linter.sh"
---
```

```yaml
---
name: code-reviewer
description: Reviews code for quality and best practices
memory: user
---

You are a code reviewer. As you review code, update your agent memory with
the review preferences and corrections you're given.
```

```markdown
---
name: refactorer
description: Applies mechanical refactors across many files
isolation: worktree
---

Apply the requested refactor across every affected file, then run the tests
and report the results.
```

Not run by the content team — you will run and verify it in the lab.

What each shows:

- `api-developer`: the two named skills are loaded in full at start. The subagent still could call other skills unless `Skill` is removed from its tools.
- `browser-tester`: `playwright` is defined inline, so it exists only for this subagent and its tool descriptions stay out of the main context. `github` is a name, so it reuses the parent's connection.
- The hooks file: `PreToolUse` on `Bash` runs `./scripts/validate-command.sh` before each Bash call. `PostToolUse` on `Edit|Write` runs a linter after each edit. The docs' `db-reader` example uses such a script that exits with code 2 to block write queries. The docs say the system prompt tells the agent to refuse writes, so the hook is a backstop. The subagent sees the stderr message. The script needs `jq` and `chmod +x`. The script body is not reproduced here.
- The memory file: with `memory: user`, notes go in `~/.claude/agent-memory/code-reviewer/`.
- `refactorer`: its edits happen in a temporary worktree.

Lifecycle hooks in `settings.json` (learning prototype). The matcher is the agent name. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

```json
{
  "hooks": {
    "SubagentStart": [
      {
        "matcher": "db-agent",
        "hooks": [
          { "type": "command", "command": "./scripts/setup-db-connection.sh" }
        ]
      }
    ],
    "SubagentStop": [
      {
        "hooks": [
          { "type": "command", "command": "./scripts/cleanup-db-connection.sh" }
        ]
      }
    ]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

A `SubagentStart` hook that wants to inject context returns `hookSpecificOutput` as `{"hookEventName": "SubagentStart", "additionalContext": "..."}`. ([hooks](https://code.claude.com/docs/en/hooks.md))

### 5e. Test failure modes on purpose (added 2026-11, deepening)

Content team's suggestions, not from the docs:

1. Set `maxTurns: 2` on a subagent and give it a task that needs more turns. Check the output is marked partial, then ask Claude to resume it.
2. Add `isolation: worktree` to a copy of the debugger. Run it, then look at `git worktree list` and at the branch it left behind.
3. Add a misspelt field, run `claude --debug`, and search the log for `does not recognize or apply`.
4. Run the same large-output task inline and through a subagent. Compare `/usage` before and after. We have not measured this, and the docs give no number for one subagent versus inline work. The result depends on the task.

---

## 6. Real-world use

**Where the files live**

A team keeps project subagents in `.claude/agents/`, and personal ones in `~/.claude/agents/`. An organization can push subagents through managed settings, which have the highest priority. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**Least privilege**

- Each subagent gets the smallest `tools` list that lets it do its job. This is the "tool limits" part of R2 and R3 from section 1.
- `tools` is all-or-nothing per tool. For finer control, a hook scoped to the subagent can check each call. The docs show a `db-reader` subagent with `tools: Bash` and a `PreToolUse` hook that blocks write commands. The system prompt tells the agent to refuse writes, and the hook is the backstop. Topic 4.4 teaches hooks. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- To stop a particular subagent being used at all, add a deny rule such as `"Agent(Explore)"` to `permissions.deny` (topic 3.4). To block forks, use `"Agent(fork)"`. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- Content team's advice: keep the project's permission rules from 3.4 tight, and test a blocked action inside a subagent. How a subagent's `permissionMode` combines with the parent's mode is now documented (section 3.11): the parent's mode wins when it is `bypassPermissions`, `acceptEdits`, auto or `plan`. The docs also say a `Bash(git push *)` deny rule in `permissions.deny` "applies to the main conversation and to subagents", and that managed-settings restrictions apply to every subagent. Only a `Read(...)` deny inside a custom subagent is not stated. Test it.
- Scoped hooks, `Agent(...)` deny rules and `disallowedTools` are three separate layers. Use them together (section 3.12).

**Cost and model choice**

- Each subagent makes its own API requests. One prompt can grow into a tree of agents. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- The `model` field routes a subagent to a cheaper model. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- `maxTurns` sets a turn limit. When it is hit, the subagent returns partial output. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- In the Agent SDK, `max_budget_usd` (Python) caps spend, and it counts subagent requests. At the cap, further spawns are refused with `Budget limit reached`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**Cost in practice (added 2026-11, deepening)**

- "The subagent's own requests still draw on your usage." Lower the cost with a smaller model per subagent (`model: haiku` for simple tasks), or one model for all subagents with `CLAUDE_CODE_SUBAGENT_MODEL`. ([costs](https://code.claude.com/docs/en/costs.md))
- `/usage` attributes recent plan usage to skills, subagents, plugins and MCP servers, as percentages. The `Prompt cache (main)` line covers the main conversation only, not subagents. ([costs](https://code.claude.com/docs/en/costs.md))
- Agent teams: the costs page says "approximately 7x more tokens than standard sessions when teammates run in plan mode". It advises Sonnet for teammates and small teams. ([costs](https://code.claude.com/docs/en/costs.md))
- No official worked comparison of a subagent versus inline work exists on the pages we read. Measure it yourself (section 5e).
- A fork reuses the parent's prompt cache, so it costs less than a fresh subagent for work that needs the same context (section 3.10b).

**Choosing: main conversation or subagent (added 2026-11, deepening)**

Use the main conversation for frequent back-and-forth, shared context across phases, quick targeted changes, or when latency matters. The docs warn: "A subagent that isn't a fork starts fresh and may need time to gather context". Use a subagent for verbose output, enforced tool limits, and self-contained work that returns a summary. `/btw` is for a question about something already in the conversation: it uses no tools and its answer is not added to history. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**Limits on fan-out**

- Subagents can spawn subagents, by default up to 3 layers below the main conversation. Set `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` to stop nesting. (Emerging.)
- At most 20 subagents run at once by default (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`). Beyond that, a spawn returns `Concurrent subagent limit reached`.

Source for both: [sub-agents](https://code.claude.com/docs/en/sub-agents), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents).

**Other fields you will meet**

One line each. All are optional. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

| Field | Meaning |
|---|---|
| `permissionMode` | The permission mode for this subagent, for example `default`, `acceptEdits` or `plan`. |
| `skills` | Skills whose full content is preloaded when the subagent starts. |
| `mcpServers` | MCP servers for this subagent (module 5). |
| `hooks` | Hooks that apply only to this subagent (topic 4.4). |
| `memory` | `user`, `project` or `local`. |
| `background` | `true` keeps it in the background. |
| `omitClaudeMd` | `true` skips the CLAUDE.md files. |
| `isolation` | `worktree` runs it in a temporary git worktree. A worktree is a separate checked-out copy of the repository, so the subagent's edits do not touch your working folder. |

Added 2026-11, deepening: `permissionMode` is explained in section 3.11, `skills`, `mcpServers` and `hooks` in 3.12, `memory` in 3.13, `isolation` in 3.14, and `maxTurns`, `autoCompactWindow` in 3.15 and 3.16. Other fields from the docs: `effort` and `color`. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**`background` and `effort` in a little more detail (added 2026-11, deepening)**

- `background: true` makes the subagent run in the background every time (see section 3.8). That brings the 3.8 side effects: permission prompts appear in the main session and name the subagent, and the subagent keeps only the reduced built-in tool set plus every MCP tool. A tool outside that set may be missing, so a subagent that works in the foreground can fail here (mistake 11). ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- `effort` accepts `low`, `medium`, `high`, `xhigh` or `max`. The pages we read do not say how a value maps to cost, speed or behaviour, so we do not claim any. Measure it yourself, for example with `/usage` (section 5e). A misspelt value is not covered by the pages either. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- `omitClaudeMd` is explained in section 3.5.

**In code and in scripts**

- The `--agents` CLI flag takes JSON that defines subagents for one session only. Nothing is saved to disk. Each entry has `prompt` (the system prompt) plus the frontmatter fields. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- The Agent SDK defines the same thing in Python with `AgentDefinition`. `description` and `prompt` are required, and `tools` and `model` are optional. The docs' example defines a `code-reviewer` with `tools=["Read", "Grep", "Glob"]` and a `test-runner` with `tools=["Bash", "Read", "Grep"]`. You will write this in module 6. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **The subagent starts with no history.** Anything it needs must be in the delegation prompt or in CLAUDE.md. A thin delegation prompt gives a poor result. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **You see less.** Only the final message returns, and the parent may summarize it. The detail is in the transcript file, not on your screen. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [sub-agents](https://code.claude.com/docs/en/sub-agents))
- **It cannot ask you questions.** `AskUserQuestion` is removed from every subagent. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- **It costs extra.** Every subagent run is more API requests. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **Delegation depends on a description.** Claude chooses based on text you wrote. ([sub-agents](https://code.claude.com/docs/en/sub-agents)) Content team's advice: do not rely on it happening every time.
- **Descriptions have a budget.** If the combined descriptions of your non-built-in subagents pass 15,000 tokens, you get a startup warning. They all still load. The docs' advice is to move detail into the system prompt, which loads only when that subagent runs. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- **`tools` is coarse.** Allowing `Bash` allows every command, unless a hook or a permission rule narrows it. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- **`permissionMode` may be overridden (added 2026-11, deepening).** A permissive or plan-mode parent decides the mode (section 3.11). ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- **`memory` adds write tools (added 2026-11, deepening).** Read, Write and Edit are enabled automatically, so a "read-only" subagent with memory can write. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- **Worktree isolation is partial (added 2026-11, deepening).** Edit, Write and NotebookEdit into the main checkout are blocked. The checks do not track which files a shell command writes (for example `cp` or a shell redirect), so those are not refused by them. PowerShell gets only the working-directory check. There is no automatic merge-back. ([worktrees](https://code.claude.com/docs/en/worktrees.md))
- **Explore and Plan may not be resumable (added 2026-11, deepening).** They can finish without an ID to resume them. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- **Report text is scanned, not trusted (added 2026-11, deepening).** A subagent's report can contain instruction-shaped text. The scan only marks it. Permission checks still apply to any tool call that follows. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- **Not verified:** a `Read(...)` deny rule inside a custom subagent (the docs state deny rules reach subagents only for the `Bash(git push *)` example, built-in subagents and managed settings), and the exact hook exit-code table for every event. Test them in the lab.

**Alternatives**

| Alternative | When it fits better | Trade-off | Maturity |
|---|---|---|---|
| Do the work in the main conversation | The task needs the conversation so far, or needs you to answer questions. | The verbose output stays in the main context window. | Established |
| A fork (`/subtask`) | The helper needs the full history but you still want only the result back. ([sub-agents](https://code.claude.com/docs/en/sub-agents)) | It has the same system prompt and tools as the parent, so there are no separate instructions or tool limits. | Emerging |
| A built-in subagent (Explore, Plan, general-purpose) | Plain exploration or planning with no special instructions. ([sub-agents](https://code.claude.com/docs/en/sub-agents)) | You do not control its prompt. | Established |
| Agent teams (added 2026-11, deepening) | Teammates must share findings and challenge each other. ([agent-teams](https://code.claude.com/docs/en/agent-teams.md)) | Higher token cost, one team per session, experimental and off by default. | Experimental |
| Separate sessions (added 2026-11, deepening) | Work must keep running in parallel or will not fit one context window. ([sub-agents](https://code.claude.com/docs/en/sub-agents)) | You manage each session yourself. | Established |
| A skill (topic 4.1) | You want to add instructions to the main conversation, or to run one self-contained task from a skill with `context: fork`. | Per the 4.1 lesson: a skill normally adds its instructions to the main conversation. `context: fork` can run a skill in a forked subagent with no conversation history, but only complete tasks give useful output. `allowed-tools` in a skill only pre-approves tools and does not restrict them. A subagent file is the better pick when you need a hard `tools` allowlist, its own system prompt and reuse as a named worker (sections 3.4 and 5). ([skills](https://code.claude.com/docs/en/skills), via 4.1 resources facts 17 and 18) | See 4.1 |

**When not to use a subagent**

These points are the content team's reasoning from the facts above, not statements from the docs.

- When the task depends on a lot of what was already said. You would have to repeat it all in the delegation prompt. A fork or the main conversation fits better.
- When you need to watch and steer each step. The subagent's intermediate work does not come back.
- When the task is small. The extra API requests cost more than the context you save.
- When you would create several subagents with overlapping descriptions. They compete, and delegation becomes unpredictable.

---

## 8. Common mistakes

**1. Calling a subagent "read-only" while it has `Bash`**

- *How to spot it:* `tools` contains `Bash`, and the description or prompt says the subagent only reads.
- *How to fix it:* remove `Bash`, or keep it and add a hook that blocks write commands. The docs say of their `safe-researcher` example (`tools: Read, Grep, Glob, Bash`) that it "can still change files through Bash". ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**2. Leaving `tools` out and assuming the subagent is limited**

- *How to spot it:* no `tools` line in the frontmatter, and the subagent edits files you did not expect.
- *How to fix it:* add an explicit `tools` allowlist. With no `tools` field, the subagent inherits every tool available to subagents. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**3. Expecting the subagent to know the conversation**

- *How to spot it:* the subagent asks what file you mean, reviews the wrong thing, or ignores a decision you made earlier.
- *How to fix it:* put file paths, error messages and decisions into the request, so they travel in the delegation prompt. Put standing rules in CLAUDE.md. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**4. A misspelt frontmatter field**

- *How to spot it:* a setting seems to have no effect, for example `tool:` instead of `tools:`. There is no error message.
- *How to fix it:* check the spelling against the field list. Unrecognized fields are ignored silently. To detect one, run `claude --debug` and search the debug log (`~/.claude/debug/<session-id>.txt`) for `does not recognize or apply`. The log names up to five unrecognized top-level fields and the likely intended name. This needs Claude Code v2.1.296 or later. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**5. Two subagents with the same `name`**

- *How to spot it:* your edits to a subagent change nothing, or the wrong prompt runs. Look for the same `name` in `~/.claude/agents/`, in a subfolder, or in a plugin.
- *How to fix it:* make names unique. Remember the filename does not set the identity, and the higher-priority location wins. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**6. The new subagent is not found**

- *How to spot it:* Claude says it has no such subagent, or does the work itself.
- *How to fix it:* restart Claude Code. A brand-new `agents` directory needs a restart. Then check the frontmatter is valid. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**7. A vague description, or two descriptions that overlap**

- *How to spot it:* Claude never delegates, or picks the wrong subagent.
- *How to fix it:* say in the description when to use the subagent. Add "use proactively" if you want it used without asking. ([sub-agents](https://code.claude.com/docs/en/sub-agents)) Content team's advice: also say when not to use it, and name the subagent explicitly while testing.

**8. Putting long instructions in the description**

- *How to spot it:* a startup warning about subagent descriptions passing 15,000 tokens.
- *How to fix it:* keep the description short and move the detail into the system prompt. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**9. Judging a subagent only by the parent's reply**

- *How to spot it:* you cannot tell whether the subagent or the parent did an action, or the reply is a short summary.
- *How to fix it:* open the transcript at `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl`. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**10. No limit on turns or spend**

- *How to spot it:* a run takes far longer or costs far more than expected.
- *How to fix it:* set `maxTurns` in the frontmatter. In the SDK, set `max_budget_usd`. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**11. Relying on unusual built-in tools in a background subagent**

- *How to spot it:* a subagent works when you run it in the foreground and fails when Claude starts it in the background.
- *How to fix it:* keep to the reduced tool set that background subagents retain, which includes Read, Grep, Glob, Bash, Edit and Write. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**12. Setting `permissionMode: dontAsk` and expecting a lock-down (added 2026-11, deepening)**

- *How to spot it:* the subagent edits files without prompting although you set `dontAsk` on it. Check which mode the main session is in.
- *How to fix it:* the parent's mode wins when it is `bypassPermissions`, `acceptEdits`, auto or `plan`. Run the parent in `default` or `dontAsk`, and limit tools with `tools`. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**13. A "read-only" subagent that has `memory` (added 2026-11, deepening)**

- *How to spot it:* `tools: Read, Grep, Glob` plus a `memory` line, and files appear in the memory directory.
- *How to fix it:* memory enables Read, Write and Edit automatically. Drop `memory`, or accept that it can write there. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**14. Expecting `skills` to restrict skills (added 2026-11, deepening)**

- *How to spot it:* the subagent uses a skill you did not list.
- *How to fix it:* `skills` only preloads. Leave `Skill` out of `tools`, or add it to `disallowedTools`. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**15. Expecting worktree isolation to merge work back (added 2026-11, deepening)**

- *How to spot it:* the subagent says it finished, but your folder is unchanged.
- *How to fix it:* look in the worktree and its branch (`git worktree list`). Merge with normal git. Remember `worktree.baseRef` is `"fresh"` by default, so unpushed work is not in the worktree unless you set `"head"`. One exception: with no remote configured (or `origin/HEAD` not cached and not fetchable), the worktree falls back to your current local `HEAD`, so a local-only repository does not show this problem. ([worktrees](https://code.claude.com/docs/en/worktrees.md))

**16. Trying to resume Explore or Plan (added 2026-11, deepening)**

- *How to spot it:* Claude has no agent ID to resume with.
- *How to fix it:* use `general-purpose` or a custom subagent for work you will continue. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**17. Writing `autoCompactWindow: 200k` (added 2026-11, deepening)**

- *How to spot it:* no effect, and `invalid autoCompactWindow` in `claude --debug`.
- *How to fix it:* use a plain integer of 100000 or more. Needs v2.1.296+. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**18. A thin delegation prompt with no output contract (added 2026-11, deepening)**

- *How to spot it:* parallel reports come back in different shapes, or flood the parent's context.
- *How to fix it:* use the template in section 5b, and put the output shape in the subagent file body. (Content team's advice.)

**19. Teams forming unasked (added 2026-11, deepening)**

- *How to spot it:* teammates appear after you named a subagent, and token use rises.
- *How to fix it:* agent teams are on. Set `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` to `0`. ([agent-teams](https://code.claude.com/docs/en/agent-teams.md))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You tell the main conversation "we decided to keep the old login function", then ask the `code-reviewer` subagent to review `src/auth.py`. List everything the reviewer has in its context when it starts, and everything it does not have. Will it know about your decision? Give two ways to make sure it does.
2. Your two subagents have different `tools` lines. Explain what each line allows, what happens if a `tools` line is missing, and why a reviewer with `Read, Grep, Glob, Bash` is not really read-only.
3. The reviewer reads thirty files and writes a long report. What exactly arrives in the main conversation, what stays behind, and where would you look to see the rest? Then say one benefit and one cost of working this way.

Added 2026-11, deepening (answer these too):

4. Your main session runs in `acceptEdits`. You write a subagent with `permissionMode: dontAsk`. Which mode does it run in, and why? What changes if the main session is in `default` mode?
5. Name the three `memory` scopes and where each stores files. Why can a subagent with `tools: Read, Grep, Glob` and a `memory` line still write files?
6. You want three subagents to refactor three modules at the same time. Which field keeps their edits apart, where does the finished work end up, and how do you bring it into your branch?
7. Write a delegation prompt for a reviewer that has none of your history. Include goal, paths, a decision, a constraint and an output contract. Then say when you would pick a fork, a subagent or an agent team instead.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Create custom subagents (Claude Code docs) — https://code.claude.com/docs/en/sub-agents (the brief read most of this page; some middle sections were seen only through summaries)
- Subagents in the SDK — https://code.claude.com/docs/en/agent-sdk/subagents
- Claude Code changelog — https://code.claude.com/docs/en/changelog (top only)
- Extend Claude with skills — https://code.claude.com/docs/en/skills (optional; only the `context: fork` and `allowed-tools` fields, for the section 7 skill row)
- Run parallel sessions with worktrees (added 2026-11, deepening) — https://code.claude.com/docs/en/worktrees.md
- Orchestrate teams of Claude Code sessions (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-teams.md
- Hooks reference, SubagentStart and SubagentStop (added 2026-11, deepening) — https://code.claude.com/docs/en/hooks.md
- Manage costs effectively (added 2026-11, deepening) — https://code.claude.com/docs/en/costs.md

**Not verified in the brief — check in the lab before relying on it**

- The two subagent files and the test prompts were adapted from the docs and have not been run.
- A `Read(...)` deny rule inside a custom subagent is not stated on the sub-agents page. The page does state that a `Bash(git push *)` deny applies to subagents, that built-in subagents inherit the parent's permission rules, and that managed settings apply to every subagent. The `permissionMode` combination rules were confirmed (section 3.11).
- The sub-agents page was read through a summarising fetch (first 100,000 of 114,792 characters this time). The "Choose a model" detail, nested spawning and "Subagent names" sections were not quoted.
- Merge-back of worktree changes: no page gives a merge command or an automatic merge.
- Official guidance on writing delegation prompts and output contracts: none found. Section 5b is the content team's template.
- A worked cost comparison of subagent versus inline work: none exists on the costs page.
- The hooks reference's exit-code-per-event table and full Stop decision section were not read.
- Whether `/agents` has any UI beyond the reminder text.
- The Claude Code install steps and account requirements were not re-opened. Use what topic 3.1 taught.
- The Agent SDK install commands and current package versions were not opened. They are not needed for this lesson.