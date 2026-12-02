# 4.4 Hooks — Cheat Sheet

**What it is:** a hook is a user-defined shell command that Claude Code (not the model) runs at a fixed point in its lifecycle, so "hooks enforce, CLAUDE.md asks".

## 1. Key terms

| Term | Meaning |
|---|---|
| Hook | Shell command Claude Code runs at a set lifecycle point |
| Hook event | Named lifecycle point (`PreToolUse`, `PostToolUse`, `Stop`, ...) |
| Matcher group | Filter on tool name, holds one or more handlers |
| Hook handler | The thing that runs (`type`: command, http, mcp_tool, prompt, agent) |
| Matcher | Tool-name filter: exact name, `A\|B` list, or JS regex; case-sensitive |
| stdin JSON | Event data the command hook reads (`tool_name`, `tool_input`, ...) |
| Exit code | 0 = success (action goes ahead; on `PreToolUse` it means "no decision"), 2 = block, anything else = non-blocking error |
| `hookSpecificOutput` | JSON wrapper for the hook's answer; the lesson's `PreToolUse` shape holds `hookEventName`, `permissionDecision`, `permissionDecisionReason` (`additionalContext` must also sit inside it) |
| `$CLAUDE_PROJECT_DIR` | Project root, used to find scripts from any folder |

## 2. How it works

1. Claude decides to call a tool (e.g. `Bash` with `rm -rf build`).
2. Claude Code merges `PreToolUse` matcher groups from all settings levels and compares each matcher to the tool name.
3. All matching handlers run in parallel, each to completion; one `deny` does not stop the others.
4. Each handler reads event JSON on stdin and answers with an exit code, or exit 0 plus one JSON object.
5. Answers combine; most restrictive wins: `deny` > `defer` > `ask` > `allow`.
6. Blocked: tool does not run, Claude gets the reason. Not blocked: normal permission flow (exit 0 is not approval).
7. Tool runs. Success fires `PostToolUse` (cannot undo); failure fires `PostToolUseFailure`.
8. When Claude finishes responding, `Stop` hooks run (not on interrupt).

`PreToolUse` fires before any permission-mode check.

## 3. Syntax and commands

Config shape (event > matcher group > handler), in `.claude/settings.json`:

```json
{ "hooks": { "PreToolUse": [ {
  "matcher": "Bash",
  "hooks": [ { "type": "command",
    "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh" } ]
} ] } }
```

Block script (exit 2, stderr goes to Claude):

```bash
#!/bin/bash
INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')
if echo "$COMMAND" | grep -q "rm -rf"; then
  echo "Blocked: rm -rf is not allowed. Delete named files one at a time instead." >&2
  exit 2
fi
exit 0
```

JSON route (exit 0, one object on stdout; do not mix with exit 2):

```json
{"hookSpecificOutput":{"hookEventName":"PreToolUse",
 "permissionDecision":"deny","permissionDecisionReason":"..."}}
```

Log every tool (no `matcher` = all) and post-edit command:

```json
{ "type": "command", "command": "jq -r .tool_name >> ~/.claude/tools.log" }
{ "type": "command", "command": "f=$(jq -r '.tool_input.file_path') && npx prettier --write --ignore-unknown \"$f\"" }
```

Setup, test, debug:

```bash
chmod +x .claude/hooks/block-rm-rf.sh
echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' | ./.claude/hooks/block-rm-rf.sh
echo $?
```

- `/hooks` = read-only browser of loaded hooks. `Ctrl+O` = transcript view.
- `claude --debug-file <path>` writes debug log. `claude --debug` logs to `~/.claude/debug/<session-id>.txt`.
- Off switch: `"disableAllHooks": true` (or `--settings '{"disableAllHooks": true}'`).
- Config files: `~/.claude/settings.json` (all projects), `.claude/settings.json` (project, committable), `.claude/settings.local.json` (project, gitignored), managed policy (org). Entries merge across levels.
- Stdin fields: common = `session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name`. `PreToolUse` adds `tool_name`, `tool_input`, `tool_use_id`. `PostToolUse` adds `tool_response`, `duration_ms`. Bash: `tool_input.command`. Edit/Write: `tool_input.file_path`.
- `permissionDecision` values: `deny` (cancel, reason to Claude), `ask` (normal prompt), `allow` (skip prompt; deny/ask rules still apply), `defer` (only with `-p`).
- Matcher rules: `*` / `""` / omitted = all. Letters, digits, `_ - , |` and spaces = exact name or list. Any other char = unanchored JS regex (`mcp__github__.*`). `Stop` and `UserPromptSubmit` have no matcher support.

## 4. Decision rules

- Use a **`PreToolUse` hook** when you must prevent or modify a call; not `PostToolUse` (tool already ran).
- Use **`PostToolUse`** for after-edit checks or formatting; not for blocking.
- Use **`permissions.deny`** when a fixed pattern expresses the rule (no script to own); use a hook when you need your own logic, a log, or a reason Claude can act on.
- Use **exit 2 + stderr** for simple blocks; use **exit 0 + JSON** when you need `ask`/`allow`/`additionalContext`. Never both in one hook.
- Use **`CLAUDE.md`** for advice and style; not for hard rules.
- Use a **`Stop` hook** (scan working tree) or match `Bash|PowerShell` + `git status --porcelain` when files can change via shell; an `Edit|Write` matcher misses those.
- Use the **`if` field** only on events that support it (`PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `PermissionDenied`, `PreSkillShellCommand`); on any other event the hook does not run. Not for hard allow/deny.
- Skip a hook when the work is slow: it delays every matching call.

### 4b. Added 2026-11, deepening

**34 events (matcher filters on):** `SessionStart` (startup/resume/clear/compact/fork), `Setup`, `UserPromptSubmit` (none), `UserPromptExpansion`, `PreSkillShellCommand`, `PreToolUse`/`PermissionRequest`/`PermissionDenied`/`PostToolUse`/`PostToolUseFailure` (tool name), `PostToolBatch` (none), `Notification` (type), `MessageDisplay`, `SubagentStart`/`SubagentStop` (agent type), `TaskCreated`/`TaskCompleted`, `Stop` (none), `StopFailure`, `TeammateIdle`, `InstructionsLoaded`, `ConfigChange`, `CwdChanged`, `DirectoryAdded`, `FileChanged`, `WorktreeCreate`/`WorktreeRemove`, `PreCompact`/`PostCompact` (manual/auto), `PreModelSwitch`/`PostModelSwitch`, `Elicitation`/`ElicitationResult`, `SessionEnd`. Matcher on a no-matcher event is silently ignored.

**Exit 2 blocks on:** `PreToolUse`, `UserPromptSubmit`, `UserPromptExpansion`, `PreSkillShellCommand`, `Stop`, `SubagentStop`, `TeammateIdle`, `TaskCreated`, `TaskCompleted`, `ConfigChange` (not `policy_settings`), `PostToolBatch`, `PreCompact`, `PreModelSwitch`, `Elicitation(Result)`, `WorktreeCreate/Remove`.
**Exit 2 does NOT block on:** `PermissionRequest` (use `decision` object), `PostToolUse`/`PostToolUseFailure` (stderr to Claude), `PermissionDenied`, `Notification`, `StopFailure`, `Setup`, `InstructionsLoaded` (ignored), `SessionStart`, `SubagentStart`, `SessionEnd`, `CwdChanged`, `FileChanged`, `PostCompact`, `PostModelSwitch` (stderr to user), `MessageDisplay`.
On `PreToolUse`, exit 2 beats JSON `"allow"` / `continue:false`. On `Stop`, `continue:false` beats exit 2.

**Handler types:**
- `command`: shell form (`sh -c`, pipes ok) or exec form (`args` set: no shell, no quoting). `async: true` = background, cannot block, no timeout, JSON on one line (`jq -c`). `asyncRewake: true` = background, exit 2 wakes Claude.
- `prompt`: model returns `{"ok":bool,"reason":..,"impossible":bool}`; `$ARGUMENTS` = hook JSON; `continueOnBlock: true` feeds reason back on Pre/PostToolUse. Default timeout 30 s.
- `agent` (Experimental): subagent, up to 50 turns, 60 s; prefer command hooks.
- `http`: POST event JSON to `url`; `headers` with `$VAR` only if in `allowedEnvVars`; non-2xx = non-blocking.
- `mcp_tool`: `server`, `tool`, `input` (`${tool_input.file_path}`).
- `onFailure: "block"` = fail closed (v2.1.295+; mcp_tool v2.1.328+). Default = fail open (bad path, timeout, exit 1, bad JSON all proceed). No effect on `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle`, async hooks.
- Timeouts: 600 command/http/mcp_tool (30 on `UserPromptSubmit`/model switches, 10 on `MessageDisplay`), 30 prompt, 60 agent.

**PreToolUse rewrite:** `hookSpecificOutput.updatedInput` replaces the WHOLE input (copy unchanged fields); pair with `allow` or `ask`; ignored with `defer`; several rewriters = no guaranteed winner.
**PostToolUse:** `updatedToolOutput` changes only what Claude sees; `decision:"block"` only adds `reason`.
**Universal JSON:** `continue`, `stopReason`, `systemMessage`, `terminalSequence` (OSC 0/1/2/9/99/777, BEL); `suppressOutput` has no effect.
**PermissionRequest:** exit 2 is not a decision. `hookSpecificOutput.decision.behavior` = `allow`/`deny`; allow takes `updatedInput`, `updatedPermissions`; deny takes `message`, `interrupt`. Keep matcher narrow (`.*` approves all). Cannot override a deny rule.
**defer:** `-p` only, single tool call; ends turn with `stop_reason: "tool_deferred"`; resume with `claude -p --resume <id>`, hook then returns `allow` + `updatedInput`.
**Context:** `additionalContext` (inside `hookSpecificOutput`) = system reminder; 10,000-char cap per field, spill to file with 2,000-char preview. `SessionStart` input `source`; `compact` matcher re-injects after compaction; `CLAUDE_ENV_FILE` persists `export` lines. `UserPromptSubmit`: `{"decision":"block","reason":..,"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","suppressOriginalPrompt":true}}`; prompt may still reach transcript/history.
**Scoped hooks:** in skill/subagent frontmatter; subagent `Stop` becomes `SubagentStop`; `once: true` only in skill frontmatter; skill limits 1,024 hooks / 16,384 matcher chars (v2.1.304+).
**Precedence:** hook exit 2/deny runs before permission rules; hook `allow` never beats deny/ask rules.
**Command parsing:** the hook gets the raw command string. `rm -rf` text match misses `/bin/rm`, `sh -c`, `rm -fr`, variables. `if` on Bash runs anyway when it sees `$()`, backticks, `$VAR`. Layer with `permissions.deny` + sandbox.
**MCP match:** `mcp__github__.*`, `mcp__.*__write.*`; plugin servers `mcp__plugin_<plugin>_<server>__<tool>`.
**Env vars:** `CLAUDE_PROJECT_DIR`, `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA`, `CLAUDE_ENV_FILE`, `CLAUDE_EFFORT`, `CLAUDE_CODE_REMOTE`, `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`. No `$CLAUDE_MODEL`.
**Debug:** log line `Hooks: PostToolUse:Write [script] finished with status 0 (31ms)` (v2.1.296+); `CLAUDE_CODE_DEBUG_LOG_LEVEL=verbose`.
**Audit logging:** `jq -c '{ts:(now|todate),session_id,tool_name}' >> ~/.claude/audit.jsonl` (our adaptation). Docs do not cover redaction or rotation (topic 10.7).
**Controls:** `allowManagedHooksOnly`, `disableAllHooks` (project file can override yours).

## 5. Common mistakes

- `exit 1` to block → use `exit 2` (1 is non-blocking, action proceeds).
- Thinking exit 0 on `PreToolUse` approves → it means "no decision"; return `allow` JSON to skip the prompt (deny rules still win).
- Prevention on `PostToolUse` → move to `PreToolUse`.
- `bash` instead of `Bash` → matchers are case-sensitive.
- `permissionDecision` at top level of JSON → nest in `hookSpecificOutput` (debug log: `Hook JSON output had unrecognized keys`).
- Stdout not starting with `{` (e.g. profile echo) → keep JSON the only stdout (`Hook output does not start with {`).
- Mixing exit 2 and JSON → pick one per hook.
- Script not executable or `jq` missing → `chmod +x`, install jq.
- Trailing commas or comments in settings → settings must be valid JSON.
- `Stop` hook loops → read `stop_hook_active`, exit 0 early if `true`.
- Block message only says "no" → say what to do instead; Claude reads stderr.
- Logging whole `tool_input` → log only needed fields, keep log outside repo or gitignored.
- Literal text match (`rm -rf` misses `rm -r -f`) → known weakness; pair with deny rules.
- Expecting exit 2 to block on `PostToolUse`/`Notification`/`PermissionRequest` → see the exit-2 table in 4b.
- Policy hook with a bad path silently lets calls through → `onFailure: "block"`, test with a missing script.
- Two hooks rewriting one input, or `updatedInput` with only the changed field → one rewriter, copy the whole `tool_input`.
- Multi-line JSON from an async hook → `jq -c`.
- Over 10,000 characters of context → spilled to a file, Claude not told to read it.

## 6. Numbers and limits

- Command hook default `timeout`: 600 s; prompt 30 s; agent 60 s (resources.md fact 11; lesson states 600). Set lower for your own hooks.
- `Stop` hook overridden after 8 consecutive blocks with no tool call in between; raise with `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` (lesson section 7).
- Exit codes: 0 / 2 / other (lesson 3.8).
- Command hooks run with your full user permissions (reference).
- 10,000-character cap on each hook's `additionalContext`/`systemMessage`/stdout; skill hooks max 1,024.
- Not verified by the content team: latest Claude Code version (run `claude --version`); audit-grade logging and a PostToolUse linter sample are not in the docs; the Anthropic example script was only summarised.

## 7. Interview one-liners

- **CLAUDE.md vs deny rule vs hook?** CLAUDE.md asks the model; deny rule and hook are enforced by Claude Code. Deny rule first for fixed patterns; hook for custom logic/logging; use both.
- **What happens when a hook blocks?** `PreToolUse` handlers get event JSON on stdin, run in parallel, answer exit 2 + stderr or JSON `deny`; most restrictive wins; tool does not run; Claude gets the reason.
- **Log every tool call?** `PreToolUse` group with no matcher appending the tool name to a file outside the repo; always exit 0; never log whole inputs.
- **Blocking hook doesn't work?** Checks from the lesson: hand-test by piping sample JSON and reading `$?`; `/hooks` and the debug log; common mistakes (matcher case, exit 1 vs 2, `PostToolUse`, JSON nesting).
- **Limits of hooks as guardrails?** Only sees matched tools, pattern gaps, `PostToolUse` cannot undo, full user permissions, committed hooks run in `-p`/CI, cannot loosen a deny rule, Stop loops.

## 8. Links

- Guide (Essential, 45 min): https://code.claude.com/docs/en/hooks-guide
- Reference (Essential, 45 min skim): https://code.claude.com/docs/en/hooks
- Permissions (Essential): https://code.claude.com/docs/en/permissions
- Subagents, hooks in frontmatter (Optional): https://code.claude.com/docs/en/sub-agents
- Bash validator example (Optional, summary only, not read verbatim): https://github.com/anthropics/claude-code/blob/main/examples/hooks/bash_command_validator_example.py

## 9. Maturity and verification

Maturity: command hooks on `PreToolUse` / `PostToolUse` / `Stop` = **Established**. `prompt`, `http`, `mcp_tool` hooks, `updatedInput`, `async`/`asyncRewake`, `onFailure`, exec form, many newer events = **Emerging**. `type: "agent"` = **Experimental** ("experimental and may change"). All code in the lesson is a learning prototype, **not run by the content team**, so you verify it in the lab.
