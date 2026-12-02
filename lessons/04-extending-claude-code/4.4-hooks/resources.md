# Resources: 4.4 Hooks

Outcome: write hooks that block a risky action, log every tool call and run a check after an edit. Prerequisites: 3.4 (settings and permissions), 1.3 (JSON). JD: R2, R5. No Notes-for-content-team item names 4.4 directly; the general notes (cost/account, nothing leaves the workspace) apply: this topic is local and needs no extra account.

Sources (all opened this run, 2026-11-25):
- GUIDE = https://code.claude.com/docs/en/hooks-guide
- REF = https://code.claude.com/docs/en/hooks (page is ~301k characters; I read chars 0-300000 in pieces. The "Exit code 2 behavior per event" table for PreToolUse/PostToolUse and the rest of "Debug hooks" were not seen, see section 8.)

## 1. Key facts

1. Hooks are user-defined shell commands that Claude Code runs at set points in its lifecycle, giving deterministic control: "certain actions always happen rather than relying on the LLM to choose to run them". https://code.claude.com/docs/en/hooks-guide
2. Config has three nesting levels: hook event, then matcher group, then hook handler. Top-level key is `hooks`. https://code.claude.com/docs/en/hooks
3. Events used in this topic: `PreToolUse` (before a tool call executes, can block it), `PostToolUse` (after a tool call succeeds), `PostToolUseFailure` (after a tool call fails), `Stop` (when Claude finishes responding), `SessionStart` (session begins or resumes), `Notification` (Claude Code sends a notification), `PermissionRequest` (a tool call needs a permission decision), `UserPromptSubmit` (prompt submitted, before Claude processes it). https://code.claude.com/docs/en/hooks
4. Other events exist (full list in REF): `SubagentStart`, `SubagentStop`, `PreCompact`, `PostCompact`, `ConfigChange`, `CwdChanged`, `FileChanged`, `SessionEnd`, `InstructionsLoaded`, `TaskCreated`, `TaskCompleted`, `StopFailure`, and more. https://code.claude.com/docs/en/hooks-guide
5. Settings locations: `~/.claude/settings.json` (all projects, not shareable); `.claude/settings.json` (one project, can be committed); `.claude/settings.local.json` (one project, gitignored); managed policy settings (organisation-wide); plugin `hooks/hooks.json`; skill frontmatter; subagent frontmatter. Hook entries merge across levels. https://code.claude.com/docs/en/hooks
6. Handler `type` values: `"command"` (run a shell command), `"http"` (POST event data to a URL), `"mcp_tool"` (call an MCP tool), `"prompt"` (single-turn LLM check), `"agent"` (multi-turn check with tool access; documented as experimental). https://code.claude.com/docs/en/hooks-guide
7. Matcher rules: `"*"`, `""` or omitted matches all; only letters, digits, `_`, `-`, spaces, `,`, `|` means exact name or a list (`Edit|Write`); any other character makes it an unanchored JavaScript regex (`mcp__memory__.*`). Matchers are case-sensitive. For `PreToolUse`/`PostToolUse` the matcher filters the tool name. https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/hooks-guide
8. Some events have no matcher support (always fire): `UserPromptSubmit`, `PostToolBatch`, `Stop`, `TeammateIdle`, `TaskCreated`, `TaskCompleted`, `WorktreeCreate`, `WorktreeRemove`, `CwdChanged`, `MessageDisplay`. https://code.claude.com/docs/en/hooks-guide
9. MCP tools are named `mcp__<server>__<tool>`, e.g. `mcp__github__search_repositories`; match a server with a regex such as `mcp__github__.*`. https://code.claude.com/docs/en/hooks-guide
10. Optional `if` field on a handler uses permission-rule syntax (`"Bash(git *)"`, `"Edit(*.ts)"`) to filter by tool name and arguments. It works only on `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `PermissionDenied`, `PreSkillShellCommand`; on any other event the hook does not run. It is best-effort, so use the permission system, not a hook, to enforce a hard allow or deny. https://code.claude.com/docs/en/hooks-guide
11. `timeout` is in seconds. Defaults: 600 for command/http/mcp_tool, 30 for prompt, 60 for agent. `statusMessage` sets spinner text. https://code.claude.com/docs/en/hooks
    - Correction (2026-11-27 re-check): the 600 default is lowered to 30 for command/http/mcp_tool hooks on `UserPromptSubmit`, `PreModelSwitch`, `PostModelSwitch`, and to 10 on `MessageDisplay`. `SessionEnd` hooks share a 1.5-second budget (raised to match a longer per-hook `timeout`, up to 60 s). https://code.claude.com/docs/en/hooks
12. A command hook receives event data as JSON on stdin. Common fields: `session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name` (REF lists more). PreToolUse adds `tool_name`, `tool_input`, `tool_use_id`. For Bash, `tool_input.command` holds the shell command; for Edit/Write the guide's scripts read `tool_input.file_path`. https://code.claude.com/docs/en/hooks
13. PostToolUse input adds `tool_response` (the result; for a failed call it is the error text string) and optional `duration_ms`. https://code.claude.com/docs/en/hooks
14. Exit 0 = success; stdout is parsed as JSON if it is a single JSON object, otherwise plain text. On a `PreToolUse` hook, exit 0 does NOT approve the call: it still goes through the normal permission flow. https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/hooks-guide
15. Exit 2 = blocking error. On events that can block, the action stops and stderr is the reason: `PreToolUse` blocks the tool call and Claude gets the stderr message as feedback; `UserPromptSubmit` rejects the prompt. On `PostToolUse` the tool already ran, so stderr is shown to Claude instead. https://code.claude.com/docs/en/hooks
16. Any other exit code (including 1) is a non-blocking error: the action proceeds and a `<hook name> hook error` notice appears (with `Failed with non-blocking status code:`). Exit 1 is not a block; use `exit 2` for policy. https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/hooks-guide
17. JSON-output alternative: exit 0 and print one JSON object. For PreToolUse the shape is `{"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": "..."}}`. `permissionDecision` values: `"deny"` cancels the call and feeds the reason to Claude; `"ask"` shows the user the normal permission prompt; `"allow"` skips the interactive prompt (deny/ask rules still apply); `"defer"` (only with `-p`) ends the turn with the tool call preserved. https://code.claude.com/docs/en/hooks-guide
18. Choose one approach per hook: exit 2 with stderr, or exit 0 with JSON. https://code.claude.com/docs/en/hooks-guide
19. Other events use other decision shapes: `PostToolUse` and `Stop` use top-level `decision: "block"` plus `reason`; `PermissionRequest` uses `hookSpecificOutput.decision.behavior`. For PostToolUse, `decision: "block"` adds the `reason` next to the tool result (Claude still sees the original output); `additionalContext` adds a string to Claude's context. https://code.claude.com/docs/en/hooks
20. `additionalContext` must be nested inside `hookSpecificOutput`; at top level it is silently ignored. Same for `permissionDecision`. Debug log line to search: `Hook JSON output had unrecognized keys`. https://code.claude.com/docs/en/hooks-guide
21. Universal JSON fields: `continue` (default true; false stops Claude entirely, does not by itself block a PreToolUse call), `stopReason`, `systemMessage` (warning shown to the user). https://code.claude.com/docs/en/hooks
22. A PreToolUse `deny` holds in every permission mode, including `bypassPermissions` and `--dangerously-skip-permissions`, because PreToolUse hooks fire before any permission-mode check. A hook `"allow"` cannot override deny rules from settings. https://code.claude.com/docs/en/hooks-guide
23. When several hooks match one event they run in parallel, every one runs to completion, and one `deny` does not stop the others. For PreToolUse the most restrictive decision wins, in the order `deny`, `defer`, `ask`, `allow`. `additionalContext` from every hook is kept. https://code.claude.com/docs/en/hooks-guide
24. `PostToolUse` hooks cannot undo actions: the tool has already executed. To prevent or modify a call, use PreToolUse. https://code.claude.com/docs/en/hooks-guide
25. Hooks only see tool calls that match. Claude can modify files via shell commands, so an `Edit|Write` matcher misses them. For coverage, add a `Stop` hook that scans the working tree once per turn, or also match `Bash|PowerShell` and run `git status --porcelain`. https://code.claude.com/docs/en/hooks-guide
26. Stop hooks fire whenever Claude finishes responding, not only at task completion; not on user interrupts. Claude Code overrides a Stop hook after it blocks eight times in a row with no tool call in between; read `stop_hook_active` from stdin and exit 0 early if it is `true`. Cap is raisable with `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`. https://code.claude.com/docs/en/hooks-guide
27. `$CLAUDE_PROJECT_DIR` is the project root; reference scripts with it (`"$CLAUDE_PROJECT_DIR"/.claude/hooks/x.sh`, quoted in shell form). Scripts must be executable (`chmod +x`). https://code.claude.com/docs/en/hooks-guide and https://code.claude.com/docs/en/hooks
28. Verify and debug: `/hooks` opens a read-only browser of configured hooks and their source files. `Ctrl+O` opens the transcript view to see a hook's outcome. `claude --debug-file <path>` writes the debug log; `claude --debug` logs to `~/.claude/debug/<session-id>.txt` and does not print to terminal. Test a script by hand: `echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | ./my-hook.sh` then `echo $?`. https://code.claude.com/docs/en/hooks-guide
29. Common errors: "PreToolUse hook error: ..." in the transcript means a non-zero exit; "jq: command not found" means install jq; stdout not starting with `{` (e.g. shell profile echo) is read as plain text so JSON is ignored (debug log: `Hook output does not start with {`). https://code.claude.com/docs/en/hooks-guide
30. Security: command hooks "execute shell commands with your full user permissions". Hooks from settings files are held back in interactive sessions until the workspace trust dialog is accepted; in `-p`/SDK sessions the folder is treated as trusted, so committed `.claude/settings.json` hooks run. Disable with `"disableAllHooks": true` (or `--settings '{"disableAllHooks": true}'`). Best practices: validate input, quote `"$VAR"`, block `..` path traversal, use absolute script paths, skip `.env`/`.git/`/keys. https://code.claude.com/docs/en/hooks

### 1b. Deepening key facts (added 2026-11, deepening). Sources re-opened 2026-11-27: GUIDE, REF (chars 0-300000 read in pieces, plus last 1,722 chars), https://code.claude.com/docs/en/permissions, https://code.claude.com/docs/en/sub-agents, https://code.claude.com/docs/en/skills

#### Full event list and per-event exit-2 table (added 2026-11, deepening)

31. The reference lists 34 hook events (matcher filter in brackets): `SessionStart` [startup, resume, clear, compact, fork]; `Setup` [init, maintenance]; `UserPromptSubmit` [none]; `UserPromptExpansion` [command name]; `PreSkillShellCommand` [Bash, PowerShell]; `PreToolUse`, `PermissionRequest`, `PermissionDenied`, `PostToolUse`, `PostToolUseFailure` [tool name]; `PostToolBatch` [none]; `Notification` [notification type]; `MessageDisplay` [none]; `SubagentStart`, `SubagentStop` [agent type]; `TaskCreated`, `TaskCompleted` [none]; `Stop` [none]; `StopFailure` [error type]; `TeammateIdle` [none]; `InstructionsLoaded` [load reason]; `ConfigChange` [config source]; `CwdChanged` [none]; `DirectoryAdded` [slash_command, register_repo_root]; `FileChanged` [literal filenames]; `WorktreeCreate`, `WorktreeRemove` [none]; `PreCompact`, `PostCompact` [manual, auto]; `PreModelSwitch`, `PostModelSwitch` [model name]; `Elicitation`, `ElicitationResult` [MCP server name]; `SessionEnd` [clear, resume, logout, prompt_input_exit, other]. A matcher on a no-matcher event is silently ignored. https://code.claude.com/docs/en/hooks
32. One-line meanings of events not in fact 3: `Setup` = start with `--init-only`, or `--init`/`--maintenance` in `-p` mode; `UserPromptExpansion` = a typed command expands into a prompt; `PreSkillShellCommand` = before a skill's injected shell command runs; `PermissionDenied` = auto mode denies a tool call; `PostToolBatch` = after a full batch of parallel tool calls resolves, before the next model call; `MessageDisplay` = while assistant text is displayed; `SubagentStart`/`SubagentStop` = subagent spawned / finishes; `TaskCreated`/`TaskCompleted` = task created via `TaskCreate` / marked completed; `StopFailure` = turn ends due to an API error; `TeammateIdle` = agent-team teammate about to go idle; `InstructionsLoaded` = a CLAUDE.md or `.claude/rules/*.md` file is loaded; `ConfigChange` = a config file changes mid-session; `CwdChanged` = working directory changes; `DirectoryAdded` = `/add-dir` or `register_repo_root`; `FileChanged` = a watched file changes on disk; `WorktreeCreate`/`WorktreeRemove` = worktree created/removed; `PreCompact`/`PostCompact` = before/after context compaction; `PreModelSwitch`/`PostModelSwitch` = before/after a model switch; `Elicitation`/`ElicitationResult` = MCP server asks the user for input / user responded; `SessionEnd` = session terminates. https://code.claude.com/docs/en/hooks
33. "Exit code 2 behavior per event" (reference table). CAN block: `PreToolUse` (blocks the tool call), `UserPromptSubmit` (blocks the prompt), `UserPromptExpansion` (blocks expansion), `PreSkillShellCommand` (blocks command; skill loads without its output), `Stop` (prevents Claude stopping, conversation continues), `SubagentStop` (prevents subagent stopping), `TeammateIdle` (teammate keeps working), `TaskCreated` (rolls back creation), `TaskCompleted` (prevents completion), `ConfigChange` (blocks change, except `policy_settings`), `PostToolBatch` (stops the agentic loop before next model call), `PreCompact` (blocks compaction), `PreModelSwitch` (blocks switch, stderr to user), `Elicitation` (declines request, no dialog), `ElicitationResult` (response becomes decline), `WorktreeCreate`/`WorktreeRemove` (any non-zero exit fails the operation). CANNOT block: `PermissionRequest` (exit 2 not read as a decision; use the `decision` object), `PostToolUse` and `PostToolUseFailure` (stderr shown to Claude; tool already ran/failed), `PermissionDenied` (ignored), `Notification` (ignored), `StopFailure` (ignored except `terminalSequence`), `SubagentStart`/`SessionStart`/`SessionEnd`/`CwdChanged`/`FileChanged`/`PostCompact`/`PostModelSwitch` (stderr to user only), `Setup`/`InstructionsLoaded` (ignored), `DirectoryAdded` (stderr to debug log), `MessageDisplay` (original text shown). For `SessionStart`, `SubagentStart`, `PostModelSwitch` exit-2 stderr shows as a `<hook name> hook error` notice and Claude does not see it. https://code.claude.com/docs/en/hooks
34. Exit 2 combined with JSON: exit 2 still blocks with most JSON. On `PreToolUse` the call stays blocked even if the JSON says `"allow"` or `continue: false`; JSON that fails schema validation still blocks, with stderr as the reason; on `Stop`/`SubagentStop`, `continue: false` takes precedence over exit 2 and ends the turn. https://code.claude.com/docs/en/hooks

#### PreToolUse `updatedInput`, tool input shapes (added 2026-11, deepening)

35. PreToolUse decision output lives in `hookSpecificOutput` (unlike the top-level `decision` of other events). `updatedInput` "Modifies the tool's input parameters before execution. Replaces the entire input object, so include unchanged fields alongside modified ones." Combine with `"allow"` to auto-approve, or `"ask"` to show the modified input to the user; for `"defer"` it is ignored; with no `permissionDecision`, auto mode can deny the changed call. https://code.claude.com/docs/en/hooks
36. Verbatim shape: `{"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "allow", "permissionDecisionReason": "My reason here", "updatedInput": {"field_to_modify": "new value"}, "additionalContext": "Current environment: production. Proceed with caution."}}`. https://code.claude.com/docs/en/hooks
37. Failure mode: if several `PreToolUse` hooks return `updatedInput` for the same tool, "Claude Code doesn't merge the rewrites or guarantee which rewrite the tool runs with"; avoid more than one rewriting hook per tool. https://code.claude.com/docs/en/hooks-guide
38. `tool_input` shapes: Bash has `command` (string) and optional `timeout` (ms; values above the maximum are reduced) plus `description` and `run_in_background` in the example; Write has `file_path` (absolute) and `content`; Edit has `file_path`, `old_string`, `new_string`, `replace_all` (boolean); Read, Glob, Grep are also tabulated. For `Write`/`Edit`/`Read`, `tool_input.file_path` is always absolute; on Windows it arrives with backslashes. https://code.claude.com/docs/en/hooks
39. Plan mode: apart from `ExitPlanMode`, a `PreToolUse` `"allow"` has no effect on a file edit or other non-read-only call (same prompt/block/approval as with no hook), but Claude Code still applies any `updatedInput`. https://code.claude.com/docs/en/permissions
40. `AskUserQuestion` and `ExitPlanMode` require user interaction; in `-p` mode `"allow"` alone is not sufficient, it must come with `updatedInput` holding the answer. An MCP tool whose server sets `_meta["anthropic/requiresUserInteraction"]` cannot have its prompt skipped by a hook `"allow"` at all. https://code.claude.com/docs/en/hooks
41. PostToolUse can rewrite what Claude sees: `hookSpecificOutput.updatedToolOutput` "Replaces the tool's output ... must match the tool's output shape"; it "only changes what Claude sees" because the tool already ran. Top-level `decision: "block"` only adds `reason` next to the result. https://code.claude.com/docs/en/hooks

#### `additionalContext`, SessionStart, UserPromptSubmit (added 2026-11, deepening)

42. `additionalContext` (inside `hookSpecificOutput`, with `hookEventName`) is wrapped by Claude Code in a system reminder that Claude reads on the next model request; it is not a chat message. Example for PostToolUse: `"additionalContext": "This file is generated. Edit src/schema.ts and run `bun generate` instead."` https://code.claude.com/docs/en/hooks
43. 10,000-character cap: each hook's `additionalContext`, `systemMessage`, `initialUserMessage` string, and its plain stdout, is capped at 10,000 characters, each measured on its own. Over the cap (except PreCompact stdout) Claude Code saves the output to a file in the session directory and replaces it with the file path plus a preview of up to the first 2,000 characters. It does not ask Claude to read the file, so keep must-see content under the cap. https://code.claude.com/docs/en/hooks
44. `SessionStart` input has `source` (`startup`, `resume`, `clear`, `compact`, `fork`), optional `model` (may be absent, check first) and `session_title`. Output: `additionalContext` = string added to context at conversation start before the first prompt; `initialUserMessage` = first user message in `-p` mode; `sessionTitle` can set the title. Hooks re-run on resume (`source` `"resume"`, or `"fork"` with `--fork-session`). Stdout of `SessionStart`, `UserPromptSubmit`, `UserPromptExpansion` and `PostModelSwitch` hooks is added to Claude's context as plain text on exit 0. https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/hooks-guide
45. `CLAUDE_ENV_FILE` is available to `SessionStart` hooks (and `CwdChanged`/`FileChanged` per the guide): a file path where `export VAR=...` lines persist environment variables for later Bash commands. Guide pattern: `direnv export bash > "$CLAUDE_ENV_FILE"`. https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/hooks-guide
46. Re-inject context after compaction: a `SessionStart` hook with matcher `compact` whose command echoes text to stdout. For every-session context the guide suggests CLAUDE.md instead. https://code.claude.com/docs/en/hooks-guide
47. `UserPromptSubmit` input has `prompt`. Output: top-level `decision: "block"` rejects the prompt (omit to allow) with a top-level `reason`; `hookSpecificOutput` holds `hookEventName: "UserPromptSubmit"`, `additionalContext`, `sessionTitle` and `suppressOriginalPrompt` (reference table: "If `true` when the hook blocks the prompt, leaves the prompt text out of the block message"). Verbatim from the "What a blocked prompt leaves behind" section: "By default the block message shown to the user ends with `Original prompt:` and the submitted prompt. To leave the prompt out of the message, print JSON with `"suppressOriginalPrompt": true` inside `hookSpecificOutput`, whether the hook blocks with `decision: "block"` or by exiting 2." Reference example object: `{"decision": "block", "reason": "Explanation for decision", "hookSpecificOutput": {"hookEventName": "UserPromptSubmit", "additionalContext": "My additional context here", "sessionTitle": "My session title", "suppressOriginalPrompt": true}}`. Correction 2026-11-27: an earlier version of this fact listed `suppressOriginalPrompt` as top-level; the page says it goes inside `hookSpecificOutput`. The prompt can still appear in the session transcript and prompt history: "A blocking hook isn't a way to keep a secret off disk." Exit 2 also blocks the prompt. It has no matcher and also fires on turns Claude Code starts on its own. https://code.claude.com/docs/en/hooks

#### Universal JSON fields, PermissionRequest, defer (added 2026-11, deepening)

48. Universal JSON fields (all hooks): `continue` (default `true`; `false` stops Claude entirely, does not block a PreToolUse call, so also return `permissionDecision: "deny"`), `stopReason` (shown to user when `continue` is false; stays in the conversation), `suppressOutput` (documented as "Has no effect"), `systemMessage` (warning shown to the user; may arrive as `SDKInformationalMessage` in the Agent SDK / `stream-json`), `terminalSequence` (terminal escape such as a desktop notification or bell, restricted to OSC 0/1/2/9/99/777 and BEL, ignored if anything else). https://code.claude.com/docs/en/hooks
49. `PermissionRequest` fires when Claude Code is about to ask for permission. Input: `tool_name`, `tool_input` (no `tool_use_id`), optional `permission_suggestions` array, and `mcp_server` for MCP tools. Exit 2 is NOT a decision here. Output: `hookSpecificOutput.hookEventName: "PermissionRequest"` plus `decision` with `behavior` (`"allow"` or `"deny"`), and for allow `updatedInput` (replaces whole input; re-evaluated against deny/ask rules) and `updatedPermissions` (e.g. `[{type: "setMode", mode: "acceptEdits", destination: "session"}]`), and for deny `message` and `interrupt` (true stops Claude). A hook cannot approve what a deny rule refuses. `AskUserQuestion` and `ExitPlanMode` need `updatedInput`. https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/hooks-guide
50. In a `-p` run with no permission host, outside `dontAsk` mode, a call that would prompt is denied unless something approves it, such as a `PermissionRequest` hook. Keep the matcher narrow: an empty matcher or `.*` auto-approves every prompt. https://code.claude.com/docs/en/hooks-guide
51. `"defer"` (PreToolUse, `-p` only, and only when Claude makes a single tool call in the turn): the turn ends with `stop_reason: "tool_deferred"`, the SDK result carries `deferred_tool_use` (`id`, `name`, `input`), the caller resumes with `claude -p --resume <session-id>`, and the hook then returns `"allow"` with the answer in `updatedInput`. In interactive sessions it logs a warning and is ignored; with several tool calls it is ignored with a warning. There is no timeout; the session stays until `cleanupPeriodDays` (30 days default). https://code.claude.com/docs/en/hooks
52. Permission rules still win over hooks: a PreToolUse `"allow"` does not bypass deny or ask rules; a matching ask rule still prompts. In the other direction, a hook that exits 2 stops the call before permission rules are evaluated, even if an allow rule would permit it. The docs' suggestion: allow `"Bash"` and register a PreToolUse hook that rejects a few commands. https://code.claude.com/docs/en/permissions

#### Handler types in depth: async, prompt, agent, http, mcp_tool, onFailure, exec form (added 2026-11, deepening)

53. `async: true` (command hooks only) runs in the background without blocking. Async hooks cannot block or control Claude: `decision`, `permissionDecision`, `continue` have no effect. `timeout` is not enforced on an async hook. After exit, `additionalContext` and `systemMessage` from its JSON are delivered on the next conversation turn (not shown to the user). Print the JSON alone on stdout or alone on one line (`jq -c`); multi-line needs v2.1.295+. In `-p` mode, running async hooks are killed at teardown with outcome `cancelled`. Completion notices are hidden unless `Ctrl+O` or `--verbose`. https://code.claude.com/docs/en/hooks
54. `asyncRewake: true` runs in the background and wakes Claude on exit code 2; stderr (or stdout if stderr is empty) is shown to Claude as a system reminder, so it can react to a long-running background failure. `timeout` is still enforced on `asyncRewake`. https://code.claude.com/docs/en/hooks
55. Prompt hooks (`type: "prompt"`): fields `prompt` (use `$ARGUMENTS` for the hook input JSON; `\$1.00` for a literal dollar) and optional `model` (default: the model Claude Code uses for background functionality). The model must return `{"ok": true | false, "reason": "...", "impossible": true | false}`. `ok: false` effect by event: `Stop`/`SubagentStop` feed `reason` back so Claude keeps working (unless `impossible: true`, then the stop is allowed); `PreToolUse` denies the call and by default ends the turn with a warning line, while `continueOnBlock: true` returns the reason to Claude as the tool error; `PostToolUse` ends the turn by default, `continueOnBlock: true` feeds the reason back; `PostToolBatch`, `UserPromptSubmit`, `UserPromptExpansion` end the turn with a warning line. https://code.claude.com/docs/en/hooks-guide
56. Agent hooks (`type: "agent"`) spawn a subagent with tools (Read, Grep, Glob...) for up to 50 turns and return `{"ok": true/false}`; default timeout 60 s; no `impossible` and no `continueOnBlock` field; on `ok: false` they behave like a prompt hook with `continueOnBlock: true`. The guide marks them experimental ("prefer command hooks" for production). https://code.claude.com/docs/en/hooks-guide and https://code.claude.com/docs/en/hooks
57. HTTP hooks (`type: "http"`): fields `url` (required), `headers` (values support `$VAR` / `${VAR}` interpolation), `allowedEnvVars` (only listed vars resolve, others become empty strings; required for interpolation), `onFailure`. The endpoint receives the same JSON as stdin and returns the same JSON output format. A 2xx response can carry `hookSpecificOutput` to block; any other status or a failed request is a non-blocking error unless `onFailure: "block"`. https://code.claude.com/docs/en/hooks-guide and https://code.claude.com/docs/en/hooks
58. MCP tool hooks (`type: "mcp_tool"`): fields `server` (configured MCP server name; for a plugin server `plugin:<plugin-name>:<server-name>`), `tool`, optional `input` (strings support `${path}` substitution from the hook JSON, e.g. `"${tool_input.file_path}"`), `onFailure`. Tool text output is treated like command stdout. https://code.claude.com/docs/en/hooks
59. `onFailure` (`"continue"` or `"block"`; command/http need v2.1.295+, `mcp_tool` v2.1.328+): by default a hook that fails to start, exits with a code other than 0 or 2, times out, returns an HTTP non-2xx, or emits unparseable/invalid JSON lets the action proceed, so a policy hook with a wrong script path lets everything through. With `"block"` the failure acts like exit 2 on that event (on `PermissionRequest` it denies). It has no effect on `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle`, or on `async`/`asyncRewake` hooks. A plain-text stdout is not a failure. Also, on PreToolUse a timed-out hook does not block unless `onFailure: "block"`. https://code.claude.com/docs/en/hooks
60. Exec form vs shell form: if `args` is set, `command` is resolved as an executable on PATH and spawned directly with `args` as the argument vector, no shell, no quoting (apostrophes, `$`, backticks pass verbatim). Without `args`, the string goes to `sh -c` (macOS/Linux), Git Bash or PowerShell on Windows; use shell form for pipes and `&&`. Example `{"type":"command","command":"node","args":["${CLAUDE_PLUGIN_ROOT}/scripts/format.js","--fix"]}`. The `shell` field (`"bash"` or `"powershell"`) is ignored when `args` is set. https://code.claude.com/docs/en/hooks

#### Scoped hooks in skills and subagents (added 2026-11, deepening)

61. Hooks can be declared in skill and subagent frontmatter using the settings format. Subagent hooks run only while that subagent runs; a `Stop` hook there is converted to `SubagentStop`. They also fire when the agent runs as the main session via `--agent` or the `agent` setting. Skill hooks do not run before the skill is invoked, and are removed when you exit or use `/clear` or `/resume`. `/hooks` does not list hooks from a skill not yet invoked. https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/sub-agents
62. `once: true` removes the hook after its first successful run (a failed, exit-2 or timed-out run leaves it in place). It is honored only in skill frontmatter; ignored in settings files and agent frontmatter. https://code.claude.com/docs/en/hooks
63. Limits on skill hooks (v2.1.304+): each skill source (project, personal folder, each plugin) can register at most 1,024 hooks and matchers totalling at most 16,384 characters. Under the managed setting `strictPluginOnlyCustomization`, skill frontmatter hooks run only for plugin skills, bundled skills, or skills in the managed settings directory. https://code.claude.com/docs/en/hooks
64. Hooks from project subagent frontmatter are not used until the folder is trusted, with no dialog offered; hooks in settings files are used in `-p` mode even for a never-trusted folder. `--bare` reads no hooks; `--setting-sources user` skips project settings. https://code.claude.com/docs/en/permissions

#### Robust command parsing and why denylists fail (added 2026-11, deepening)

65. Docs warning: "Bash permission patterns that try to constrain command arguments are fragile." Example `Bash(curl http://github.com/ *)` misses options before the URL, `https`, redirects, and variables (`URL=http://github.com && curl $URL`). Listed fixes: deny curl/wget and use `WebFetch(domain:...)`, use PreToolUse hooks to validate URLs, add CLAUDE.md guidance (which "doesn't enforce a boundary"). https://code.claude.com/docs/en/permissions
66. "What a Bash rule doesn't match": `Bash(rm *)` stops `rm -rf build/` but not `/bin/rm -rf build/` or `bash -c 'rm -rf build/'`; `Bash(curl *)` misses `/usr/bin/curl ...` and `sh -c 'curl ...'`; `Bash(git push *)` misses `git -C . push origin main` and `git -c push.default=current push origin main`. A deny rule "isn't a security boundary around the program". For enforcement independent of command text use sandboxing; to inspect full command text with your own logic use a PreToolUse hook. https://code.claude.com/docs/en/permissions
67. Permission rules understand compound commands (`&&`, `||`, `;`, `|`, `|&`, `&`, newlines), strip wrappers `timeout`, `time`, `nice`, `nohup`, `stdbuf`, `command`, `builtin`, `noglob`, bare `xargs`, and leading safe env assignments; deny/ask rules match through any leading `VAR=value`. Runners like `npx`, `docker exec`, `devbox run` are NOT stripped. A hook script receives the raw `tool_input.command` string and gets none of this parsing for free. https://code.claude.com/docs/en/permissions
68. `if` on Bash: leading `VAR=value` assignments are stripped; each subcommand is checked; commands inside `$()` and backticks are checked; a pattern that specifies more than the command name (e.g. `Bash(git push *)`) runs the hook anyway when the command contains `$()`, backticks or `$VAR`; if Claude Code cannot split the command into subcommands, the hook runs regardless. https://code.claude.com/docs/en/hooks
69. Matching MCP tools: names are `mcp__<server>__<tool>` (e.g. `mcp__github__search_repositories`, `mcp__filesystem__read_file`); plugin-bundled servers use `mcp__plugin_<plugin>_<server>__<tool>` (e.g. `mcp__plugin_my-plugin_db__query`). Matchers: `mcp__github__.*` (one server), `mcp__.*__write.*` (across servers). Guide example logs to stderr with `echo "GitHub tool called: $(jq -r '.tool_name')" >&2`. `permissions.deny` also accepts `mcp__*`. https://code.claude.com/docs/en/hooks-guide and https://code.claude.com/docs/en/permissions

#### Environment variables, debug and logging (added 2026-11, deepening)

70. Environment variables mentioned for hooks: `CLAUDE_PROJECT_DIR` (project root where the session started), `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA` (plugin hooks), `CLAUDE_ENV_FILE` (SessionStart/CwdChanged/FileChanged), `CLAUDE_PLUGIN_OPTION_<KEY>` (plugin option in shell form), `CLAUDE_EFFORT` (effort level), `CLAUDE_CODE_REMOTE` (`"true"` in remote web environments), `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`. `$ANTHROPIC_MODEL` is not updated by `/model` and there is no `$CLAUDE_MODEL`. Path placeholders `${CLAUDE_PROJECT_DIR}` etc. can be used in `command` and `args`. https://code.claude.com/docs/en/hooks
71. Common input fields: `session_id`, `prompt_id` (UUID matching the OpenTelemetry `prompt.id` attribute; absent before first user input), `transcript_path` (written asynchronously, may lag; use `last_assistant_message` on `Stop`/`SubagentStop`), `cwd`, `scratchpad_dir` (v2.1.257+), `permission_mode` (`default`, `plan`, `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`; Manual arrives as `default`), `effort` (object with `level`), `hook_event_name`, plus `agent_id`/`agent_type` inside subagents. https://code.claude.com/docs/en/hooks
72. Debug log line format (v2.1.296+): `Hooks: PostToolUse:Write [.claude/hooks/log-write.sh] finished with status 0 (31ms)`; a run can end as `timed out after <N>ms`, `cancelled`, `moved to the background`, or `failed to start`. `CLAUDE_CODE_DEBUG_LOG_LEVEL=verbose` shows hook matcher counts. https://code.claude.com/docs/en/hooks
73. Audit-style logging examples in the docs: `ConfigChange` hook `jq -c '{timestamp: now | todate, source: .source, file: .file_path}' >> ~/claude-config-audit.log` (one JSON line per change); HTTP hook posting every `PostToolUse` to a logging service (`http://localhost:8080/hooks/tool-use`) with a Bearer header via `allowedEnvVars`. The docs do not describe redaction or log rotation (see section 8). https://code.claude.com/docs/en/hooks-guide
74. Notification matchers (when the `Notification` event fires): `permission_prompt` (approval needed, waited about 6 s), `idle_prompt` (finished about 60 s ago, no typing), `auth_success`, `auth_storage_failure`, `elicitation_dialog`, `elicitation_url_dialog`, `elicitation_complete`, `elicitation_response`, `agent_needs_input`, `agent_completed`, `quota_auto_resume_fired`, `quota_auto_resume_stale`, `quota_auto_resume_disabled`, `plugin_notification`. https://code.claude.com/docs/en/hooks-guide
75. Other hook locations and controls: `allowManagedHooksOnly` (managed setting; `/hooks` then shows `Only hooks from managed settings run here`), `disableAllHooks` (reads the value left after settings precedence, so a project file can override yours; managed hooks still run unless set in managed settings too). Hooks load from the current directory's `.claude/` with no parent fallback. https://code.claude.com/docs/en/hooks-guide and https://code.claude.com/docs/en/permissions

## 2. Setup facts

- Claude Code installed and working (taught in 3.1). Hooks need no extra account or cost beyond normal Claude Code use. https://code.claude.com/docs/en/hooks-guide
- `jq` for JSON parsing in Bash examples: `brew install jq` (macOS), `apt-get install jq` (Debian/Ubuntu). Alternative: Python/Node for JSON parsing. https://code.claude.com/docs/en/hooks-guide
- Settings files: project `.claude/settings.json`; user `~/.claude/settings.json`. JSON must be valid (no trailing commas or comments). https://code.claude.com/docs/en/hooks-guide
- Script folder used by the guide: `.claude/hooks/`; make executable with `chmod +x .claude/hooks/protect-files.sh`. https://code.claude.com/docs/en/hooks-guide
- Settings edits are normally picked up automatically; if `/hooks` does not show them after a few seconds, restart the session. https://code.claude.com/docs/en/hooks-guide
- Optional for a "check after edit" example: `npx prettier` (needs Node). Any formatter or test command can replace it. https://code.claude.com/docs/en/hooks-guide
- Env var for debugging/limits: `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` (optional). https://code.claude.com/docs/en/hooks-guide

### 2b. Added setup facts (added 2026-11, deepening)

- Prompt and agent hooks call a Claude model, so they use normal Claude Code usage (no separate account); model defaults to the one Claude Code uses for background functionality, override with `model`. https://code.claude.com/docs/en/hooks
- `defer` examples need `claude -p` (non-interactive) and `claude -p --resume <session-id>`; `AskUserQuestion` in `-p` needs a permission host such as `--permission-prompt-tool`. https://code.claude.com/docs/en/hooks
- HTTP hook example needs a listening endpoint (guide uses `http://localhost:8080/hooks/tool-use`) and an exported env var named in `allowedEnvVars` (e.g. `MY_TOKEN`). https://code.claude.com/docs/en/hooks-guide
- Python alternative to `jq` is acceptable per the guide; the Anthropic example script is Python (see section 3 note). https://code.claude.com/docs/en/hooks-guide
- Version-gated features: `onFailure` v2.1.295+ (mcp_tool: v2.1.328+); skill-hook limits v2.1.304+; per-hook duration debug lines v2.1.296+; `scratchpad_dir` v2.1.257+. https://code.claude.com/docs/en/hooks
- Windows: hooks use Git Bash by default, PowerShell if Git Bash is missing; `shell: "powershell"` is available per hook. https://code.claude.com/docs/en/hooks

## 3. Reference code

### A. Block a risky command (PreToolUse, exit 2). Source: https://code.claude.com/docs/en/hooks-guide ("Hook output")
```bash
#!/bin/bash
INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')

if echo "$COMMAND" | grep -q "drop table"; then
  echo "Blocked: dropping tables is not allowed" >&2  # stderr becomes Claude's feedback
  exit 2                                               # exit 2 = block the action
fi

exit 0  # exit 0 = no decision; the normal permission flow applies
```
Unchanged. (Registration, from the same page's protect-files example, adapted for Bash: `{"hooks":{"PreToolUse":[{"matcher":"Bash","hooks":[{"type":"command","command":"\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/<script>.sh"}]}]}}`. That registration line is my adaptation: matcher changed from `Edit|Write` to `Bash`, script name replaced with a placeholder.)

### B. Log every tool call, and block rm -rf in parallel. Source: https://code.claude.com/docs/en/hooks-guide ("Combine results from multiple hooks")
```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "jq -r .tool_input.command >> ~/.claude/bash.log"
          },
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh"
          }
        ]
      }
    ]
  }
}
```
Unchanged. Note: this logs Bash commands only. To log every tool call, omit `matcher` (matches all); that change is the lesson's exercise, not in the source. The `block-rm-rf.sh` script is not shown on the page.

### C. Run a check after an edit (PostToolUse). Source: https://code.claude.com/docs/en/hooks-guide ("Auto-format code after edits")
```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "f=$(jq -r '.tool_input.file_path') && npx prettier --write --ignore-unknown \"$f\""
          }
        ]
      }
    ]
  }
}
```
Unchanged.

Also useful (not reproduced): protect-files.sh script (PreToolUse on `Edit|Write`, uses `jq -r '.tool_input.file_path // empty'`, exits 2 with `Blocked: $FILE_PATH matches protected pattern '$pattern'`) in the same guide.

### D. PreToolUse rewriting input with `updatedInput` (added 2026-11, deepening). Source: https://code.claude.com/docs/en/hooks ("PreToolUse decision control")
```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "allow",
    "permissionDecisionReason": "My reason here",
    "updatedInput": {
      "field_to_modify": "new value"
    },
    "additionalContext": "Current environment: production. Proceed with caution."
  }
}
```
Unchanged. (Lesson exercise, not in source: replace `field_to_modify` with `command` for a Bash matcher, and remember `updatedInput` replaces the whole object.)

### E. SessionStart additionalContext and UserPromptSubmit context (added 2026-11, deepening). Sources: https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/hooks-guide
```json
{
  "hookSpecificOutput": {
    "hookEventName": "SessionStart",
    "additionalContext": "Current branch: feat/auth-refactor\nUncommitted changes: src/auth.ts, src/login.tsx\nActive issue: #4211 Migrate to OAuth2",
    "sessionTitle": "auth-refactor"
  }
}
```
```json
{
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": "Current branch: release-42. Deploy freeze until Friday."
  }
}
```
Unchanged (first from the reference, second from the guide). Prompt-blocking JSON shape (corrected 2026-11-27, source https://code.claude.com/docs/en/hooks, "UserPromptSubmit decision control"), unchanged from the reference:
```json
{
  "decision": "block",
  "reason": "Explanation for decision",
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": "My additional context here",
    "sessionTitle": "My session title",
    "suppressOriginalPrompt": true
  }
}
```
`decision` and `reason` are top-level; `suppressOriginalPrompt` goes inside `hookSpecificOutput` and also works when the hook blocks by exiting 2. No full prompt-validator script appears in the docs, so that script is the lesson exercise.

### F. PermissionRequest auto-approve (added 2026-11, deepening). Source: https://code.claude.com/docs/en/hooks-guide ("Auto-approve specific permission prompts")
```json
{
  "hooks": {
    "PermissionRequest": [
      {
        "matcher": "ExitPlanMode",
        "hooks": [
          {
            "type": "command",
            "command": "jq -c '{hookSpecificOutput: {hookEventName: \"PermissionRequest\", decision: {behavior: \"allow\", updatedInput: .tool_input}}}'"
          }
        ]
      }
    ]
  }
}
```
Unchanged.

### G. Prompt hook on Stop, agent hook on Stop, async test run (added 2026-11, deepening). Sources: https://code.claude.com/docs/en/hooks-guide and https://code.claude.com/docs/en/hooks
```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "prompt",
            "prompt": "Check if all tasks are complete. If not, respond with {\"ok\": false, \"reason\": \"what remains to be done\"}."
          }
        ]
      }
    ]
  }
}
```
```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write",
        "hooks": [
          {
            "type": "command",
            "command": "/path/to/run-tests.sh",
            "async": true
          }
        ]
      }
    ]
  }
}
```
Unchanged (agent hook variant from the guide uses `"type": "agent"`, `"prompt": "Verify that all unit tests pass. Run the test suite and check the results. $ARGUMENTS"`, `"timeout": 120`; not reproduced in full).

### H. Frontmatter hooks (added 2026-11, deepening). Sources: https://code.claude.com/docs/en/hooks (skill) and https://code.claude.com/docs/en/sub-agents (subagent)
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
Unchanged (subagent example). The skill example in the reference uses `name: secure-operations`, a single `PreToolUse` `Bash` hook and command `'"${CLAUDE_PROJECT_DIR}"/scripts/security-check.sh'`.

Not available from docs (gap for the PostToolUse linter exit-2 audit bullet): no official script that runs a linter/test and exits 2 on PostToolUse was found. The facts to build it are fact 15/33 (PostToolUse exit 2 shows stderr to Claude, tool already ran), and `async` + `asyncRewake` (fact 54). Anthropic's example `bash_command_validator_example.py` (opened) is a Python PreToolUse Bash validator that checks regex rules (blocks commands starting with `grep` and `find ... -name` with a message suggesting `rg`), prints to stderr and exits 2; exits 1 on malformed JSON; exits 0 for non-Bash tools. I could only read a summary of it, not the verbatim code, so no code is reproduced. https://github.com/anthropics/claude-code/blob/main/examples/hooks/bash_command_validator_example.py

## 4. Versions

- Today: 2026-11-25. Docs at https://code.claude.com/docs/en/hooks and /hooks-guide show no single "current Claude Code version". Version-gated items seen: `onFailure` handler field "v2.1.295+" (https://code.claude.com/docs/en/hooks); Notification matchers `quota_auto_resume_*` need v2.1.234+, `auth_storage_failure` needs v2.1.288+ (https://code.claude.com/docs/en/hooks-guide); PostToolUse `classifierContext` needs v2.1.236+. Learner should run `claude --version`; latest version not verified.
- No SDK or package needed for command hooks.
- Re-check 2026-11-27 (added, deepening): REF still shows no single current Claude Code version. Additional version gates seen: `onFailure` v2.1.295+ (`mcp_tool` v2.1.328+); multi-line async JSON v2.1.295+; skill hook limits v2.1.304+; debug duration lines v2.1.296+; `scratchpad_dir` v2.1.257+; `CLAUDE_CODE_BRIDGE_SESSION_ID` v2.1.199+; `PostToolUse` `classifierContext` v2.1.236+ (from earlier run). Model IDs shown in hooks docs matcher examples (`claude-opus-5`, `claude-opus-4-6`) are examples only. https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/hooks-guide

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Automate actions with hooks (guide) | https://code.claude.com/docs/en/hooks-guide | First hook, protect-files, formatter, matchers, `if`, exit codes, JSON output, troubleshooting | 3.4, 1.3 | 45 min | Essential |
| Hooks reference | https://code.claude.com/docs/en/hooks | Event list, stdin schemas, PostToolUse fields, JSON output, env vars, security | Guide | 45 min (skim; page is very long) | Essential |
| Bash command validator example (Anthropic repo) | https://github.com/anthropics/claude-code/blob/main/examples/hooks/bash_command_validator_example.py | Referenced from the guide as "complete reference implementation". Opened 2026-11-27 via the raw URL, summary only: Python PreToolUse Bash validator, regex rules, exit 2 with stderr message | Guide | 10 min | Optional |
| Configure permissions (added 2026-11, deepening) | https://code.claude.com/docs/en/permissions | "What a Bash rule doesn't match", fragile argument patterns, wrappers, "Extend permissions with hooks", precedence of rules vs hooks, workspace trust | 3.4 | 30 min (read the Bash, Extend permissions and trust sections) | Essential |
| Create custom subagents (added 2026-11, deepening) | https://code.claude.com/docs/en/sub-agents | "Hooks in subagent frontmatter" with YAML example | Hooks guide | 10 min (one section) | Optional |
| Extend Claude with skills (added 2026-11, deepening) | https://code.claude.com/docs/en/skills | `hooks` frontmatter field row for skills | Hooks guide | 5 min | Optional |

## 6. Maturity

Established for command hooks on `PreToolUse`/`PostToolUse`/`Stop`: documented, stable concepts (stdin JSON, exit codes). Emerging: prompt and http hooks, many newer events (new ones are being added; version gates appear in the docs). Experimental: `type: "agent"` hooks, which the guide labels "experimental and may change".

Re-rating (added 2026-11, deepening): `updatedInput`, `async`/`asyncRewake`, `onFailure`, exec form (`args`), `prompt`/`http`/`mcp_tool` handlers and many of the 34 events are recent additions with version gates, so rate them Emerging. Hook event names and exit codes for the core events are Established but the event list keeps growing (the earlier run saw fewer events than the 34 now listed).

## 7. Team advice, not from the docs

Added 2026-11, deepening (my own engineering advice, not stated by any source):
- For command parsing, a hook script should treat `tool_input.command` as untrusted text. Teach the failure demo: a `grep -q "rm -rf"` denylist misses `/bin/rm -r -f`, `rm -fr`, `sh -c "..."`, `$(...)` and variable-built commands. Pair hooks with `permissions.deny`, sandboxing and least-privilege, and treat the hook as one layer.
- Prefer `onFailure: "block"` for any hook that enforces policy (fail closed), and test the failure path by pointing at a missing script.
- Never let two hooks rewrite the same tool input; use one hook that owns the rewrite (docs say the winner is not guaranteed).
- Keep `additionalContext` short and factual; Claude reads it as a system reminder, so do not put untrusted text (file contents, web text) into it.
- Audit-grade logging (structured JSONL, redaction of secrets and tokens, rotation with logrotate or by date-stamped filenames) is not described in the docs; build it as `jq -c` one-line records with timestamp, session_id, tool_name, and a redacted or hashed `tool_input`. Topic 10.7 owns the full design.
- For the PostToolUse check that exits 2 (linter/test failing), keep the check fast or use `async` + `asyncRewake`; a slow synchronous check delays every edit.
- Stop hook loops: always test the `stop_hook_active` guard, since the block cap is a safety net and not a design.

- Exercise order: block first (exit 2), then logging, then post-edit check; show each firing with `/hooks` and the log file.
- Teach "hooks enforce, CLAUDE.md asks": put hard rules in a PreToolUse hook or deny rule, not in prose.
- Log to a file outside the repo or gitignored; do not log full `tool_input` for secrets-bearing tools (links to 1.6 and later audit topic 10.7).
- Make every blocking message say what to do instead, since Claude reads stderr.
- Keep hook scripts fast; they run on every matching call.
- Have the learner prove a block by running the script by hand with sample JSON (fact 28) before trying it in Claude Code.
- Fallback if jq is unavailable: a short Python script that reads `json.load(sys.stdin)` (the guide says Python/Node is acceptable).
- Pair hooks with 3.4 `permissions.deny`: the guide itself says shell commands can bypass an `Edit|Write` hook.

## 8. Could not verify

Update (2026-11-27, deepening): the "Exit code 2 behavior per event" table, the first part of "Debug hooks" and the last 1,722 characters of REF were read this run (facts 33, 72). Still not verified or not found:
- Verbatim code of the Anthropic example script (the fetch tool returned a summary only).
- Whether `PreToolUse` exit-2 with JSON on other events behaves identically beyond the cases quoted (fact 34).
- No official page describes audit-grade logging (JSONL schema, redaction, rotation) for hooks; only the `ConfigChange` jq log and HTTP-hook logging examples exist.
- No official PostToolUse linter-that-exits-2 sample script was found.
- Official statement of why regex denylists fail: the permissions page documents that Bash rules and `if` filters are best-effort and list bypasses (facts 65-68), but does not discuss hook-script regexes specifically; that part is team advice.
- Source text of "Match MCP tools" and "Match Monitor commands" reference sections was not located in the pieces read; MCP matching facts come from the guide and permissions page.
- Latest Claude Code version number.

Earlier items, kept as originally written:

- "Exit code 2 behavior per event" table rows for PreToolUse and PostToolUse (the page chunks I received did not contain the table; PreToolUse/PostToolUse behaviour in fact 15 comes from the exit-code summary and guide text).
- Remainder of the "Debug hooks" section beyond its first paragraph; last 1,722 characters of REF.
- Current latest Claude Code version number.
- The GitHub example script (not opened).
- Field list of common stdin fields beyond what REF's first chunk showed (`prompt_id`, `scratchpad_dir`, `effort` also appear there).
- Prerequisite lessons 3.4 and 1.3 do not exist yet (no lesson.md found), so names are not cross-checked.
