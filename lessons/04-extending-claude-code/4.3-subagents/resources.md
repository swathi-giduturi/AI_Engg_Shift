# Resources: 4.3 Subagents

Topic: Build two subagents with separate instructions and tool limits, and explain what context each one does and does not see. Prerequisites: 4.1, 3.4. JD: R1, R2, R3.
Brief written 2026-11-25. Sources opened in this run: S1 = https://code.claude.com/docs/en/sub-agents (first ~100,000 of 114,792 characters read, plus the tail from offset 100000; the section on "Manage subagent context" up to the compaction part was only seen through summaries), S2 = https://code.claude.com/docs/en/agent-sdk/subagents (read in full), S3 = https://code.claude.com/docs/en/changelog (top only).

## 1. Key facts

1. Subagents are specialized assistants defined as Markdown files with YAML frontmatter. Each runs in its own context window with a custom system prompt, specific tool access and independent permissions. Claude delegates when a task matches the subagent's `description`. https://code.claude.com/docs/en/sub-agents
2. Stated uses: keep verbose output (search results, logs, file contents) out of the main conversation, enforce tool restrictions, reuse configurations, route work to cheaper models. https://code.claude.com/docs/en/sub-agents
3. File locations and priority (higher wins when names clash): 1 Managed settings (organization-wide); 2 `--agents` CLI flag (current session); 3 `.claude/agents/` (current project); 4 `~/.claude/agents/` (all your projects); 5 plugin `agents/` directory (lowest). https://code.claude.com/docs/en/sub-agents
4. Claude Code scans `.claude/agents/` and `~/.claude/agents/` recursively. Identity comes only from the `name` field, not the filename or subfolder. Names must be unique; `:` is reserved for plugin-scoped names. https://code.claude.com/docs/en/sub-agents
5. Only `name` and `description` are required. Unrecognized frontmatter fields are ignored silently. `name`: unique identifier, up to 256 characters, no `:`. `description`: when Claude should delegate to this subagent. https://code.claude.com/docs/en/sub-agents
6. `tools` = allowlist (comma-separated string such as `Read, Grep, Bash`, or a YAML list). If omitted, the subagent inherits every tool available to subagents. `disallowedTools` = denylist, applied before `tools`. https://code.claude.com/docs/en/sub-agents
7. Other frontmatter fields (one-line meanings): `model` (`sonnet`, `opus`, `haiku`, `fable`, a full model ID, or `inherit`); `permissionMode` (`default`, `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`, `plan`, `manual` as alias for `default`); `maxTurns` (turn limit; returns partial output); `skills` (full skill content preloaded at startup); `mcpServers`; `hooks` (lifecycle hooks scoped to this subagent); `memory` (`user`, `project`, `local`); `background` (`true` keeps it in background); `omitClaudeMd` (`true` skips CLAUDE.md files); `effort` (`low`, `medium`, `high`, `xhigh`, `max`); `isolation` (`worktree` = temporary git worktree); `color`. https://code.claude.com/docs/en/sub-agents
8. Model choice order, first that applies wins: per-invocation `model` parameter (alias only); the `model` field in the definition; env var `CLAUDE_CODE_SUBAGENT_MODEL`; the main conversation's model. https://code.claude.com/docs/en/sub-agents
9. What a non-fork subagent starts with: its own system prompt plus environment details (not the Claude Code system prompt), the task message (delegation prompt), the CLAUDE.md hierarchy (except Explore, Plan, web-fetch, or any agent with `omitClaudeMd`), a git status snapshot (skipped by Explore and Plan), full content of skills listed in `skills`, and a sibling roster if it has `SendMessage`. https://code.claude.com/docs/en/sub-agents
10. What a non-fork subagent does NOT see: your conversation history, skills already invoked, files Claude already read. Output style and auto memory from the main conversation do not reach it. https://code.claude.com/docs/en/sub-agents
11. SDK doc: "The only content you pass from parent to subagent is the Agent tool's prompt string, so include any file paths, error messages, or decisions the subagent needs directly in that prompt." Table: subagent receives its own prompt plus the Agent tool prompt, project CLAUDE.md, and tool definitions; it does not receive the parent's conversation history or tool results, preloaded skill content (unless listed in `skills`), or the parent's system prompt. https://code.claude.com/docs/en/agent-sdk/subagents
12. Only the final message returns to the parent; intermediate tool calls and results stay inside the subagent. The parent "may summarize it in its own response". https://code.claude.com/docs/en/agent-sdk/subagents
13. A fork is a different kind of subagent that inherits the entire conversation (same system prompt, tools, model, history). Only its final result comes back. Fork vs non-fork: context = full history vs fresh context with the prompt you pass; prompt cache = shared vs separate. Start one with `/subtask <task>`. A fork cannot spawn further forks. Block forks with `"Agent(fork)"` in `permissions.deny`. Caveat from the page's note: when agent view is turned off, `/subtask` isn't available and `/fork` starts the forked subagent instead; otherwise `/fork` copies the whole session into a new background session. https://code.claude.com/docs/en/sub-agents
14. Built-in subagents: Explore (fast, read-only, Write and Edit denied; thoroughness quick/medium/very thorough); Plan (read-only research during plan mode); general-purpose (all tools, exploration and action); others: `claude`, `statusline-setup`, `claude-code-guide`, `web-fetch`. A user or project subagent named `Explore` overrides the built-in. https://code.claude.com/docs/en/sub-agents
15. Tools removed from every subagent even if listed in `tools`: `Agent` (at the depth limit), `AskUserQuestion`, `EndConversation`, `EnterPlanMode`, `ExitPlanMode` (unless `permissionMode` is `plan`), `propose_skills`, `ScheduleWakeup`, `WaitForMcpServers`, `Workflow`. https://code.claude.com/docs/en/sub-agents
16. Invocation: natural language ("Use the code-reviewer subagent to find performance issues"); @-mention `@"code-reviewer (agent)"` or `@agent-<name>`; whole session `claude --agent code-reviewer` or `"agent": "code-reviewer"` in `.claude/settings.json`. With `--agent`, the subagent's prompt replaces the default Claude Code system prompt. https://code.claude.com/docs/en/sub-agents
17. Delegation is driven by the `description`. Include phrases like "use proactively" to encourage it. Combined descriptions of non-built-in subagents above 15,000 tokens give a startup warning (all still load). Advice from the page: move detail into the system prompt, which only loads when that subagent runs. https://code.claude.com/docs/en/sub-agents
18. Foreground subagents block the main conversation and permission prompts pass through to you. Background subagents run concurrently; permission prompts surface in the main session naming the subagent. Custom subagents Claude spawns from the main conversation start in the background by default. Ctrl+B moves a running task to the background. https://code.claude.com/docs/en/sub-agents
19. Background subagents keep a reduced built-in tool set (Read, Grep, Glob, LSP, Bash, PowerShell, Edit, Write, NotebookEdit, WebFetch, WebSearch, TodoWrite, Skill, and others listed on the page) plus every MCP tool. "Don't rely on other built-in tools in a background subagent". https://code.claude.com/docs/en/sub-agents
20. Subagents can spawn subagents: default up to 3 layers below the main conversation. Set `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` to stop nesting. Concurrency default 20 (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`); beyond it, the spawn returns `Concurrent subagent limit reached`. https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/agent-sdk/subagents
21. Spend cap in the SDK: `max_budget_usd` (Python) / `maxBudgetUsd` (TypeScript) counts subagent requests; at the cap Claude Code refuses further spawns with `Budget limit reached` and ends the query with result subtype `error_max_budget_usd`. https://code.claude.com/docs/en/agent-sdk/subagents
22. `tools: Agent(worker, researcher), Read, Bash` is an allowlist of spawnable subagent types, and applies only to an agent running as the main thread with `claude --agent`. If `Agent` is omitted from `tools`, that agent cannot spawn subagents. To block specific agents use `permissions.deny`, e.g. `"Agent(Explore)"`. https://code.claude.com/docs/en/sub-agents
23. `--agents` CLI flag takes JSON defining session-only subagents (not saved to disk). Each entry takes `prompt` (the system prompt) plus the frontmatter fields. https://code.claude.com/docs/en/sub-agents
24. Hooks scoped to a subagent can add finer control than `tools`. Example: a `db-reader` with `tools: Bash` and a `PreToolUse` hook (matcher `Bash`) whose script exits with code 2 to block. The doc says the system prompt tells the agent to refuse writes, so the hook is a backstop; the subagent sees the stderr message. https://code.claude.com/docs/en/sub-agents
25. The docs' `safe-researcher` example (`tools: Read, Grep, Glob, Bash`) is introduced with: "The subagent has no Edit, Write, or MCP tools but can still change files through Bash:". This is about `safe-researcher`, not the code-reviewer example. https://code.claude.com/docs/en/sub-agents
26. A misspelt frontmatter field gives no error shown to you. To find it, run `claude --debug` and search the debug log at `~/.claude/debug/<session-id>.txt` for `does not recognize or apply`. The log names up to five unrecognized top-level fields, with the likely intended name when one is close. Requires Claude Code v2.1.296 or later. https://code.claude.com/docs/en/sub-agents
27. Resume: each invocation creates a new instance. Ask Claude to resume; Claude uses `SendMessage` with the agent ID or name as `to`. Transcripts live at `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl`, deleted after `cleanupPeriodDays` (default 30). https://code.claude.com/docs/en/sub-agents
28. If Claude cannot find a new subagent: restart Claude Code (quickstart). SDK doc adds: edited files are picked up within seconds, but a brand-new `agents` directory needs a session restart; also check invalid frontmatter or a duplicate `name`. https://code.claude.com/docs/en/agent-sdk/subagents
29. In the SDK the Agent tool appears as `"Agent"` in `tool_use` blocks and `"Task"` in the `system:init` tools list. Before Claude Code v2.1.63, `tool_use` blocks also named the tool `"Task"`. Messages from inside a subagent carry `parent_tool_use_id`. SDK `AgentDefinition` fields: `description` (required), `prompt` (required), `tools`, `disallowedTools`, `model`, `skills`, `memory`, `mcpServers`, `maxTurns`, `background`, `effort`, `permissionMode`. https://code.claude.com/docs/en/agent-sdk/subagents

### 1b. Deepening facts (added 2026-11, deepening)

Sources re-opened 2026-11-27: S1 sub-agents page (first 100,000 of 114,792 characters via WebFetch; the tail was read in the earlier run), S4 https://code.claude.com/docs/en/worktrees.md (read in full), S5 https://code.claude.com/docs/en/agent-teams.md (read in full), S6 https://code.claude.com/docs/en/hooks.md (SubagentStart/SubagentStop sections read; page is 301,722 characters, read in parts), S7 https://code.claude.com/docs/en/costs.md (read in full).

**A. `permissionMode` combined with the parent's mode (added 2026-11, deepening)**

30. If `permissionMode` is unset, the subagent inherits the main conversation's permission mode. https://code.claude.com/docs/en/sub-agents
31. Parent in `bypassPermissions`, `acceptEdits` or auto mode: the subagent runs in that same mode and Claude Code ignores the `permissionMode` you set. https://code.claude.com/docs/en/sub-agents
32. Parent in `plan` mode: the subagent stays in plan mode whatever you set (exception: an agent-team teammate). If you set `dontAsk`, the subagent does not prompt: an action plan mode would ask about is denied. https://code.claude.com/docs/en/sub-agents
33. Parent in `default` or `dontAsk`: the subagent runs in the mode you set, except it keeps the parent's mode if you set `bypassPermissions` (this exception needs Claude Code v2.1.267+), or if you set `auto` and auto mode is not available to it (for example a settings file sets `disableAutoMode`, or the subagent's model does not support auto mode). https://code.claude.com/docs/en/sub-agents
34. Meaning of the values: `default` prompts (manual); `acceptEdits` auto-accepts file edits and common filesystem commands for paths in the working directory or `additionalDirectories`; `auto` = a background classifier reviews commands and protected-directory writes; `dontAsk` auto-denies calls that would prompt, explicitly allowed tools still work; `bypassPermissions` skips prompts and "A subagent runs in this mode only when the main conversation does"; `plan` = read-only exploration. https://code.claude.com/docs/en/sub-agents
35. Deny rules: block a subagent by name with `"permissions": { "deny": ["Agent(Explore)", "Agent(my-custom-agent)"] }`; `Agent(fork)` blocks forks. The page also states (re-opened 2026-12-01): built-in subagents: "Each inherits the parent conversation's permission rules; most run with a restricted tool set."; "To keep Bash and block specific commands, add a Bash deny rule such as `Bash(git push *)` to `permissions.deny` in your settings. The rule applies to the main conversation and to subagents."; "Managed-settings restrictions apply to every subagent regardless of how it is defined." The page gives no specific case for a `Read(...)` deny inside a custom subagent (see section 8). https://code.claude.com/docs/en/sub-agents
36. Agent-team teammates: no per-teammate mode at spawn; a teammate starts with the lead's mode, except if the lead is `dontAsk` the teammate starts in Manual. Teammate permission prompts appear in the lead session. https://code.claude.com/docs/en/agent-teams.md

**B. `memory` field mechanics (added 2026-11, deepening)**

37. `memory` gives the subagent a persistent directory that survives across conversations. Scopes: `user` = `~/.claude/agent-memory/<name-of-agent>/` (all projects); `project` = `.claude/agent-memory/<name-of-agent>/` (project-specific, shareable via version control); `local` = `.claude/agent-memory-local/<name-of-agent>/` (project-specific, not checked in). https://code.claude.com/docs/en/sub-agents
38. When memory is on: the system prompt gets instructions for reading and writing the directory; it also includes the first 200 lines or 25KB of `MEMORY.md` (whichever comes first) with instructions to curate it past that limit; Read, Write and Edit tools are automatically enabled. https://code.claude.com/docs/en/sub-agents
39. Subagent memory is part of auto memory: if auto memory is off (`autoMemoryEnabled` setting or `CLAUDE_CODE_DISABLE_AUTO_MEMORY`), the `memory` field has no effect and the subagent launches without the memory instructions or tool access. https://code.claude.com/docs/en/sub-agents

**C. `skills`, `mcpServers`, `hooks` in frontmatter (added 2026-11, deepening)**

40. `skills`: full content of each listed skill is injected at startup, up to the first 32 distinct names. It controls what is preloaded, not what is accessible: without it the subagent can still find and invoke project, user and plugin skills with the Skill tool. To stop skill use, omit `Skill` from `tools` or add it to `disallowedTools`. Skills with `disable-model-invocation: true` cannot be preloaded. A missing or disabled skill is skipped with a warning in the debug log. https://code.claude.com/docs/en/sub-agents
41. `mcpServers`: each entry is an inline definition (same schema as `.mcp.json` entries, types `stdio`, `http`, `sse`, `ws`; connected when the subagent starts, disconnected when the last agent using it finishes) or a string naming an already-configured server (shares the parent session's connection). Defining a server inline keeps its tool descriptions out of the main conversation's context. Inline servers are subject to the trust rule for the agent file's folder. https://code.claude.com/docs/en/sub-agents
42. Frontmatter `hooks` run only while that subagent is active. Supported events there: `PreToolUse` and `PostToolUse` (matcher = tool name), `Stop` (converted to `SubagentStop` at runtime). Project-level subagent frontmatter hooks need the workspace trust dialog accepted for the folder; hooks from `~/.claude/agents/` and `--agents` run without it. Hooks in `settings.json` also fire inside subagents. https://code.claude.com/docs/en/sub-agents
43. In `settings.json`, `SubagentStart` and `SubagentStop` fire for the main session's subagents; matcher = agent type name (frontmatter `name`; plugin agents use `my-plugin:db-agent`, which contains a colon so it is matched as an unanchored regex, anchor with `^...$`). https://code.claude.com/docs/en/sub-agents
44. `SubagentStart` input fields (example): `session_id`, `transcript_path`, `cwd`, `hook_event_name`, `agent_id`, `agent_type`. It "can't block subagent creation, but they can inject context into the subagent" with `hookSpecificOutput` `{"hookEventName": "SubagentStart", "additionalContext": "..."}`. Exit 2 only shows stderr as a hook error notice; Claude does not see it and the subagent proceeds. https://code.claude.com/docs/en/hooks.md
45. `SubagentStop` input adds `stop_hook_active`, `agent_transcript_path`, `last_assistant_message` (the subagent's final text), `background_tasks`, `session_crons`. It uses the Stop decision format: `decision: "block"` with a `reason` keeps the subagent running and delivers `reason` as its next instruction; exit 2 "Prevents the subagent from stopping". To inject context into the parent session use a `PostToolUse` hook on the `Agent` tool instead. https://code.claude.com/docs/en/hooks.md

**D. `isolation: worktree` (added 2026-11, deepening)**

46. Set `isolation: worktree` in frontmatter (example file `refactorer`) or ask Claude to "use worktrees for your agents". https://code.claude.com/docs/en/worktrees.md. Forks and isolation (re-cited 2026-12-01 to the sub-agents page, "How forks differ from other subagents"): "When Claude spawns a fork through the Agent tool, it can pass `isolation: \"worktree\"` so the fork's file edits are written to a separate git worktree instead of your checkout. A fork can't spawn further forks." https://code.claude.com/docs/en/sub-agents (the worktrees page does not say this).
47. Base branch: subagent worktrees branch from the repository's default branch (`worktree.baseRef` `"fresh"`, the default) unless `worktree.baseRef` is `"head"`, which branches from the current local `HEAD` (use it when subagents must work on unpushed, in-progress work). `worktree.baseRef` cannot be a branch name. Fallback (re-opened 2026-12-01, "Choose the base branch"): "If no remote is configured, or `origin/HEAD` isn't cached locally and can't be fetched, the worktree falls back to your current local `HEAD`." So with no remote, even the `"fresh"` default uses local `HEAD`. https://code.claude.com/docs/en/worktrees.md
48. Cleanup: when the subagent finishes, Claude Code keeps the worktree if git shows changed files, untracked files or new commits; otherwise it can remove it right away. Kept worktrees are removed by a periodic sweep once older than `cleanupPeriodDays` and only if they hold no work (no changed/untracked files, no unpushed commits). Claude Code `git worktree lock`s an agent worktree; to clean manually use `git worktree remove` (add `--force` for uncommitted changes), and `git worktree unlock` first if locked. https://code.claude.com/docs/en/worktrees.md
49. The docs describe no automatic merge-back: the work stays on the worktree's branch/directory, and you integrate it with normal git (the worktrees page gives no merge command; this is a gap, see section 8). https://code.claude.com/docs/en/worktrees.md
50. Isolation enforcement (applies while a session is isolated, including every subagent it spawns). Four checks: (1) File edits: "Claude Code blocks an `Edit`, `Write`, or `NotebookEdit` that targets a path in the main checkout"; (2) Command working directory: a Bash, PowerShell or Monitor command whose working directory resolves to the main checkout, or whose working directory cannot be verified to stay outside it, is blocked; (3) Git redirects: a Bash or Monitor command that redirects git into the main checkout (`git -C`, `--git-dir`, `GIT_DIR`/`GIT_WORK_TREE`, or `cd` into the main checkout before git) is blocked; (4) Command shape: a Bash or Monitor command is blocked when git use cannot be verified from the command text (you cannot turn this check off). The page says "None of them tracks which files a shell command writes", so a command that writes into the main checkout without running git there, such as `cp` or a shell redirect, is not refused by them; it is treated like any other shell command under your permissions and sandboxing settings. For PowerShell commands, only the working-directory check applies. https://code.claude.com/docs/en/worktrees.md
51. A subagent in its own worktree takes the instruction files it starts with from the main conversation, not from the worktree; in the default location under `.claude/worktrees/` it also does not load the worktree-root `CLAUDE.md` or `.claude/rules/`. `.worktreeinclude` (gitignore syntax) copies gitignored files such as `.env` into every new worktree, including subagent worktrees. https://code.claude.com/docs/en/worktrees.md

**E. Resume, parallel fan-out, chaining, failure modes (added 2026-11, deepening)**

52. Resume details: a resumed subagent keeps its full conversation history (tool calls, results, reasoning). Claude receives an agent ID on completion. Built-in Explore and Plan "can finish without giving Claude an ID to resume them with", so use `general-purpose` or a custom subagent for work you will continue. At `maxTurns`, output is marked partial and Claude can resume it. `SendMessage` does not require agent teams. https://code.claude.com/docs/en/sub-agents
53. Parallel research prompt from the docs: "Research the authentication, database, and API modules in parallel using separate subagents"; Claude synthesizes the findings. Warning on the page: many subagents returning detailed results "can consume significant context, and each subagent spends tokens of its own while it runs". For work that must keep running in parallel or will not fit one context window, use separate sessions. https://code.claude.com/docs/en/sub-agents
54. Chaining: ask Claude to use subagents in sequence; each returns results to Claude, which passes relevant context to the next. Example: "Use the code-reviewer subagent to find performance issues, then use the optimizer subagent to fix them". https://code.claude.com/docs/en/sub-agents
55. API-error failure modes. Foreground: if a rate limit, overload or server error cuts off a subagent that already produced text, the Agent tool returns the partial output with a note that it was cut off; a subagent with no output (or only tool calls) fails with `Agent terminated early due to an API error` followed by the detail. Background: marked failed, and the message to Claude names the error and includes the last output. A report starting `⚠ This agent switched to <model> because its earlier model could not be used.` means a fallback model chain took over. https://code.claude.com/docs/en/sub-agents
56. Output scanning: Claude Code scans each subagent final report before Claude reads it. It never removes or rewords text; it may insert a backslash into text imitating Claude Code output (a `<system-reminder>` tag, lines starting `Human:` or `Assistant:`) and prepend a marker line starting `[harness: subagent output matched instruction-shaped pattern(s):`. It does not judge maliciousness and does not change what an instruction can do: tool calls still go through permission checks. A report arrives under a header saying instructions or approval claims inside it carry no authority from you. https://code.claude.com/docs/en/sub-agents
57. Delegation prompts: the page has no dedicated "how to write a delegation prompt" guide. What it states: the subagent's task message is "the delegation prompt Claude writes when it hands off the work"; the subagent does not see conversation history; a rule that must reach it (the page's example: "ignore the `vendor/` directory") should be restated in the prompt you give Claude when delegating. The SDK page adds that file paths, error messages and decisions the subagent needs must go in the Agent tool's prompt string (key fact 11). Output contract: no page states a required format; the docs' examples put it in the subagent file body (for example the code-reviewer's "Provide feedback organized by priority: Critical issues / Warnings / Suggestions"). https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/agent-sdk/subagents
58. `/agents`: now only prints a reminder to ask Claude or edit `.claude/agents/` and `~/.claude/agents/`; on v2.1.197 and earlier it opens a wizard with a Running tab (live subagents) and a Library tab (create, edit, delete). https://code.claude.com/docs/en/sub-agents
59. When to choose a subagent: use the main conversation for frequent back-and-forth, shared context across phases, quick targeted changes, or when latency matters ("A subagent that isn't a fork starts fresh and may need time to gather context"); use subagents for verbose output, enforced tool limits, self-contained work that returns a summary. `/btw` is for questions about something already in the conversation (no tools, answer not added to history). https://code.claude.com/docs/en/sub-agents
60. Per-subagent compaction: `autoCompactWindow` in frontmatter, a plain integer of 100000 or more (`200k` is read as 200, below the minimum and ignored; check `claude --debug` for `invalid autoCompactWindow`); needs v2.1.296+. https://code.claude.com/docs/en/sub-agents

**F. Forks, expanded (added 2026-11, deepening)**

61. A fork shares the parent's system prompt, tools, model and history. Table: system prompt/tools same as parent vs from the definition file filtered for background runs; model same as parent vs follows the subagent model order; prompt cache shared vs separate. Because the fork's first request reuses the parent's prompt cache, "a fork costs less than a fresh subagent for tasks that need the same context". A fork runs in the background in a panel below the prompt; keys: Up/Down move, Enter opens transcript and sends follow-ups, `x` stops or dismisses, Esc returns to the prompt. https://code.claude.com/docs/en/sub-agents

**G. Agent teams vs subagents (added 2026-11, deepening)**

62. Agent teams are experimental and disabled by default; enable with `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1` (shell or `env` in settings.json). One session is the lead; teammates are separate sessions with own context, a shared task list and a mailbox, and message each other directly. Subagents report only to the caller. https://code.claude.com/docs/en/agent-teams.md
63. Table (agent teams page): token cost "Lower: results summarized back to main context" for subagents vs "Higher: each teammate is a separate Claude instance" for teams. Use subagents for quick focused workers that report back; teams when teammates must share findings and challenge each other. https://code.claude.com/docs/en/agent-teams.md
64. Side effect: while agent teams are enabled, a subagent that Claude names (with the Agent tool `name`) launches as a teammate, so teams can form unasked. Set `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` to `0` to get ordinary subagents again. In non-interactive `-p` and Agent SDK sessions Claude does not spawn teammates. https://code.claude.com/docs/en/agent-teams.md
65. A subagent definition can be reused as a teammate role (`tools`, `model`, body apply; `skills` are not applied; `mcpServers` only for split-pane teammates). Limits: no nested teams, one team per session, no session resumption with in-process teammates, no per-teammate permission modes at spawn. Teammates do not inherit the lead's conversation history. Docs advice: avoid two teammates editing the same file; start with 3-5 teammates. https://code.claude.com/docs/en/agent-teams.md

**H. Cost (added 2026-11, deepening)**

66. "The subagent's own requests still draw on your usage." Lower it by choosing a smaller model per subagent (`model: haiku` for simple tasks) or one model for all with `CLAUDE_CODE_SUBAGENT_MODEL`. `/usage` attributes recent plan usage to skills, subagents, plugins and MCP servers as percentages. The `Prompt cache (main)` line covers the main conversation only, not subagents. https://code.claude.com/docs/en/costs.md
67. Agent teams: costs page says "approximately 7x more tokens than standard sessions when teammates run in plan mode"; use Sonnet for teammates, keep teams small. The docs give no number for a single subagent versus inline work; a worked comparison would have to be measured by the learner (see section 7). https://code.claude.com/docs/en/costs.md

## 2. Setup facts

- Claude Code must be installed and working (taught in 3.1); install steps were NOT re-opened in this run. See section 8.
- No extra package is needed for file-based subagents: create `.claude/agents/<name>.md` (project) or `~/.claude/agents/<name>.md` (personal). https://code.claude.com/docs/en/sub-agents
- `/agents` on v2.1.197 and earlier opens an interactive wizard (Running and Library tabs); on later versions it prints a reminder to ask Claude or edit the agent directories directly. https://code.claude.com/docs/en/sub-agents
- Optional env vars: `CLAUDE_CODE_SUBAGENT_MODEL` (+ `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1`, v2.1.257+), `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, `CLAUDE_CODE_FORK_SUBAGENT=0` (turn fork mode off), `CLAUDE_AGENT_SDK_DISABLE_BUILTIN_AGENTS=1`. https://code.claude.com/docs/en/sub-agents
- Model aliases in frontmatter: `sonnet`, `opus`, `haiku`, `fable`, `inherit`, or a full model ID (page's example: `claude-opus-5-5`). No model ID is required. https://code.claude.com/docs/en/sub-agents
- Cost: each subagent makes its own API requests, which count toward the query's `total_cost_usd`; one prompt can grow into a tree of agents. A Claude subscription or API account is needed for Claude Code (not re-verified here). https://code.claude.com/docs/en/agent-sdk/subagents
- Optional SDK route (only if lesson shows code): `from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition` (Python); `@anthropic-ai/claude-agent-sdk` (TypeScript). Install commands not opened; see section 8. https://code.claude.com/docs/en/agent-sdk/subagents
- Facts used in the lab and solution about `/status` and `Setting sources`, the `Read(./.env.*)` rule form, and "a Read deny also blocks Edit and Write" are NOT from this topic's sources. They come from the 3.4 lesson (lines 116, 216, 275) and its permissions and settings pages; see 3.4.
- Borrowed skills facts (used in the lesson's Alternatives table, row "A skill (topic 4.1)"): they come from 4.1 resources.md facts 17 and 18, source https://code.claude.com/docs/en/skills (re-opened 2026-11-26, first 100,000 of 121,124 characters). (a) `context: fork` in a skill: "Claude Code starts a new subagent of the type set in the `agent` field and gives it the skill content as its prompt. The subagent doesn't see your conversation history, so the skill's instructions have to stand on their own." It is not a fork of the current conversation. (b) `allowed-tools` "grants permission for the listed tools during the turn that invokes the skill"; "It does not restrict which tools are available: every tool remains callable, and your permission settings still govern tools that are not listed." Removing tools is done with `disallowed-tools` in the skill's frontmatter.
- Setup for the added topics (added 2026-11, deepening): `isolation: worktree` needs a git repository (otherwise `Can only use --worktree in a git repository`, unless a `WorktreeCreate` hook is configured); add `.claude/worktrees/` to `.gitignore`. https://code.claude.com/docs/en/worktrees.md
- Agent teams are off by default; `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1` turns them on; split panes need tmux or iTerm2 with `it2`. https://code.claude.com/docs/en/agent-teams.md
- Subagent `memory` needs auto memory on (not disabled by `autoMemoryEnabled` or `CLAUDE_CODE_DISABLE_AUTO_MEMORY`). https://code.claude.com/docs/en/sub-agents
- `SubagentStart`/`SubagentStop` hook scripts and the doc's `validate-readonly-query.sh` example need `jq` and `chmod +x`. https://code.claude.com/docs/en/sub-agents
- `jq` is needed only for the doc's hook-script example (`jq -r '.tool_input.command // empty'`). https://code.claude.com/docs/en/sub-agents

## 3. Reference code

### A. Read-only code reviewer file (source: https://code.claude.com/docs/en/sub-agents, "Code reviewer")
```markdown
---
name: code-reviewer
description: Expert code review specialist. Proactively reviews code for quality, security, and maintainability. Use immediately after writing or modifying code.
tools: Read, Grep, Glob, Bash
model: inherit
---

You are a senior code reviewer ensuring high standards of code quality and security.

When invoked:
1. Run git diff to see recent changes
2. Focus on modified files
3. Begin review immediately

Review checklist:
- Code is clear and readable
- Functions and variables are well-named
- No duplicated code
- Proper error handling
- No exposed secrets or API keys
- Input validation implemented
- Good test coverage
- Performance considerations addressed

Provide feedback organized by priority:
- Critical issues (must fix)
- Warnings (should fix)
- Suggestions (consider improving)

Include specific examples of how to fix issues.
```
Unchanged.

### B. Subagent that can edit (source: https://code.claude.com/docs/en/sub-agents, "Debugger")
```markdown
---
name: debugger
description: Debugging specialist for errors, test failures, and unexpected behavior. Use proactively when encountering any issues.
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
Unchanged.

### C. Two subagents in code (source: https://code.claude.com/docs/en/agent-sdk/subagents, "Programmatic definition")
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition


async def main():
    async for message in query(
        prompt="Review the authentication module for security issues",
        options=ClaudeAgentOptions(
            allowed_tools=["Read", "Grep", "Glob", "Agent", "Bash(npm test *)"],
            agents={
                "code-reviewer": AgentDefinition(
                    description="Expert code review specialist. Use for quality, security, and maintainability reviews.",
                    prompt="""You are a code review specialist with expertise in security, performance, and best practices.

When reviewing code:
- Identify security vulnerabilities
- Check for performance issues
- Verify adherence to coding standards
- Suggest specific improvements

Be thorough but concise in your feedback.""",
                    tools=["Read", "Grep", "Glob"],
                    model="sonnet",
                ),
                "test-runner": AgentDefinition(
                    description="Runs and analyzes test suites. Use for test execution and coverage analysis.",
                    prompt="""You are a test execution specialist. Run tests and provide clear analysis of results.

Focus on:
- Running test commands
- Analyzing test output
- Identifying failing tests
- Suggesting fixes for failures""",
                    tools=["Bash", "Read", "Grep"],
                ),
            },
        ),
    ):
        if hasattr(message, "result"):
            print(message.result)


asyncio.run(main())
```
Changed: removed the inline comments (`# Auto-approve these tools`, `# description tells Claude...`, `# prompt defines...`, `# tools restricts...`, `# model overrides...`, `# Bash access lets...`). Code otherwise unchanged.

### D. Frontmatter with skills, mcpServers and hooks (added 2026-11, deepening)
Sources: https://code.claude.com/docs/en/sub-agents ("Preload skills", "Scope MCP servers", "Define hooks for subagents"), combined into one file by the writer of this brief. Each block below is copied from the docs; they are shown as separate files.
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
Changed: removed the two inline YAML comments from the `mcpServers` block (`# Inline definition: scoped to this subagent only`, `# Reference by name: reuses an already-configured server`). Otherwise unchanged.

### E. Memory and worktree isolation (added 2026-11, deepening)
Sources: https://code.claude.com/docs/en/sub-agents ("Enable persistent memory") and https://code.claude.com/docs/en/worktrees.md ("Isolate subagents with worktrees").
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
Unchanged.

### F. Subagent lifecycle hooks in settings.json (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/sub-agents ("Project-level hooks for subagent events").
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
Unchanged.

## 4. Versions (checked 2026-11-25)

- Claude Code latest listed in changelog: 2.1.332, dated November 25, 2026. https://code.claude.com/docs/en/changelog
- Version-gated features seen in the docs: fork mode on by default from v2.1.302 (SDK page: "from v2.1.302 Claude can start forks"; the sub-agents page, "Turn fork mode off", also says: "Fork mode is on by default from Claude Code v2.1.302, and in an interactive terminal session from v2.1.232", re-checked 2026-11-26); the changelog page was read only at the top, so other version numbers below are as stated on the sub-agents and SDK pages, not confirmed in the changelog; `autoCompactWindow` needs v2.1.296+; `CLAUDE_CODE_SUBAGENT_MODEL_FORCE` v2.1.257+; subagent output scanning from v2.1.210; partial-output marking at `maxTurns` v2.1.246+; `/agents` wizard only on v2.1.197 and earlier. https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/agent-sdk/subagents
- SDK depth, concurrency and spend limits: TypeScript SDK v0.3.219 and Python SDK v0.2.127 and later. https://code.claude.com/docs/en/agent-sdk/subagents
- Python SDK `AgentDefinition` has no `autoCompactWindow` or `omitClaudeMd` field (the TypeScript one has them, v0.3.296+ / v0.3.271+). https://code.claude.com/docs/en/agent-sdk/subagents
- Exact current claude-agent-sdk package version numbers: not shown on the pages opened.

Versions added 2026-11-27 (added 2026-11, deepening): `bypassPermissions` exception for subagents v2.1.267+; `autoCompactWindow` v2.1.296+ (a subagent's use of it combined with `CLAUDE_CODE_AUTO_COMPACT_WINDOW` from v2.1.312); resume forgetting-recent-work fix v2.1.304; non-git `/batch` v2.1.281+; `worktree.baseRef` setting present in the worktrees page (version not stated); `SendMessage` resume needs no agent teams. Changelog top was not re-opened on 2026-11-27, so the "latest 2.1.332" line above is from 2026-11-25.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Create custom subagents (Claude Code docs) | https://code.claude.com/docs/en/sub-agents | File format, all frontmatter fields, locations and priority, context, tools, forks, examples | 3.4, 4.1 | 45 min | Essential |
| Subagents in the SDK | https://code.claude.com/docs/en/agent-sdk/subagents | What a subagent inherits (table), `AgentDefinition`, limits on depth, concurrency and spend, troubleshooting | 6.1 not required; basic Python | 30 min | Essential (inheritance table and limits); code part Optional |
| Extend Claude with skills (Claude Code docs) | https://code.claude.com/docs/en/skills | `context: fork` and `allowed-tools` behaviour, for the skill vs subagent comparison | 4.1 | 15 min (only the two fields) | Optional |
| Claude Code changelog | https://code.claude.com/docs/en/changelog | Current version and feature history | none | 5 min | Optional |
| Run parallel sessions with worktrees (added 2026-11, deepening) | https://code.claude.com/docs/en/worktrees.md | `isolation: worktree`, base branch, cleanup, isolation checks, `.worktreeinclude` | git basics, 3.1 | 25 min (the "Isolate subagents" and "Clean up" parts: 10 min) | Essential for the isolation part |
| Orchestrate teams of Claude Code sessions (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-teams.md | Subagents vs agent teams table, enabling, permissions, limits, cost | this topic | 25 min | Optional (experimental) |
| Hooks reference: SubagentStart and SubagentStop (added 2026-11, deepening) | https://code.claude.com/docs/en/hooks.md | Input fields and decision control for the two events | 4.4 helps | 10 min (two sections of a long page) | Optional |
| Manage costs effectively (added 2026-11, deepening) | https://code.claude.com/docs/en/costs.md | Subagent cost advice, `/usage` attribution, agent team costs | none | 15 min | Optional |

## 6. Maturity

Established for the core feature (Markdown files in `.claude/agents/`, `tools` allowlist, separate context). Emerging for fast-moving parts: forks (`/subtask`, default-on only since v2.1.302), nested spawning and the background-by-default behaviour, and the `/agents` command change. These are labelled by the writer from the version notes in the docs, not stated as such by the docs.

Added 2026-11, deepening: Agent teams are Experimental (the agent teams page itself says "experimental and disabled by default"). `isolation: worktree`, `memory`, scoped hooks and resume are Emerging (our label; no maturity statement in the docs).

## 7. Team advice, not from the docs

- Teach the two-subagent exercise as a contrast: one read-only reviewer (`tools: Read, Grep, Glob`) and one that can write. Have the learner prove the limit by asking the reviewer to edit a file and showing it cannot.
- Warn that `Bash` in `tools` defeats a "read-only" claim (the docs say this about their `safe-researcher` example, which has `tools: Read, Grep, Glob, Bash`); a real read-only subagent leaves `Bash` out or uses a hook.
- Have the learner test context isolation: tell the main session a secret fact, then ask a subagent for it; it should not know unless the delegation prompt includes it. Then show CLAUDE.md content IS visible.
- Set expectations that automatic delegation is not guaranteed; name the subagent explicitly when testing.
- Descriptions should say when to use and when not to use, so two subagents do not compete.
- Link to 3.4: subagent `permissionMode` and the main session's permission rules interact; keep project permission rules tight and test a blocked action inside a subagent. (The mode-combination rules are now documented, see key facts 30 to 34; the docs also say a `Bash(git push *)` deny rule applies to subagents, key fact 35; only a `Read(...)` deny inside a custom subagent is not stated, see section 8.)

### 7b. Added 2026-11, deepening (team advice, not from the docs)

- Delegation prompt template to teach: goal, exact file paths, known facts or decisions, constraints (for example "do not edit"), and an output contract (format, length cap, "report file path and line for each finding"). The docs only state that the prompt is the subagent's task message; the template is our suggestion.
- Output contract: write it in the subagent file body so every run returns the same shape, which makes parallel results easy to merge. Ask for a short summary, not raw logs, to protect the parent's context.
- Parallel fan-out: give each subagent a disjoint scope (module or file set) and read-only tools; merge in the parent by asking it to list agreements, conflicts and gaps. For parallel writers use `isolation: worktree` and merge branches with ordinary git, resolving conflicts by hand.
- Teach a cost experiment: run the same large-output task inline and via a subagent, compare `/usage` before and after. We have not measured this; the result will depend on the task.
- Treat the `permissionMode` rules as a "parent wins when it is permissive or plan" table: a learner who sets `permissionMode: dontAsk` on a subagent expecting a lock-down will not get it if the parent runs in `acceptEdits`.
- Prefer subagents over agent teams for this course's exercises: teams are experimental, off by default and cost more.
- Learners should test failure modes on purpose: set `maxTurns: 2` and give a task needing more turns, then ask Claude to resume.
- Cost: remind learners that each subagent run is extra model spend; cap with `maxTurns`.

## 8. Could not verify

- Sub-agents page coverage: the sections "Preload skills", "Enable persistent memory", "Permission modes" inheritance, "API errors in subagents" and "Subagent output scanning" (key facts 30 to 34, 37 to 42, 52, 55, 56) were confirmed on 2026-11-27 through WebFetch summaries of the first 100,000 characters (not read verbatim end to end); the permissions quotes in fact 35 and the fork/isolation sentence in fact 46 were re-read on 2026-12-01 the same way. Not read verbatim: "Choose a model" detail, "Let subagents spawn their own subagents" (only one quoted sentence on forks at the limit) and "Subagent names" (one quoted sentence). The last 14,000 characters were read in the earlier run only.
- Only this part is open: how a `Read(...)` deny rule applies inside a custom subagent. The page states the general case for a `Bash(git push *)` deny, for built-in subagents and for managed settings (fact 35) but gives no `Read(...)` case. Mode combination is confirmed (facts 30 to 34).

Added 2026-11, deepening, could not verify:
- The sub-agents page was read via WebFetch (summarised, first 100,000 characters this run); the exact sections "Choose a model", "Let subagents spawn their own subagents" and "Subagent names" were not quoted this run.
- Merge-back of worktree changes: neither the sub-agents nor the worktrees page describes an automatic merge or a command; only keep/remove behaviour is documented.
- Any official guidance page on writing delegation prompts or output contracts: none found on the pages read; the Opus 5 prompting guide linked from the SDK page was still not opened.
- Whether the `/agents` wizard replacement has any other UI: only the reminder text is documented.
- Hooks reference: the exit-code-per-event table and the full Stop decision-control section were not read; only the SubagentStart/SubagentStop sections were.
- No official worked cost comparison for subagent vs inline exists on the costs page; the docs say only that subagent requests draw on your usage.
- Claude Code install command and account requirements: not opened in this run (covered in 3.1; check that lesson).
- `pip install claude-agent-sdk` / `npm install @anthropic-ai/claude-agent-sdk` commands and current SDK package versions: not opened.
- The Opus 5 prompting guide's delegation instruction (linked from the SDK page): not opened.
- Existing lesson.md for 4.1 and 3.4: no 4.x lesson files existed yet, so naming was not cross-checked.
