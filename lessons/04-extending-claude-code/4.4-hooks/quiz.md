# 4.4 Quiz — hooks

10 core questions, from easy to hard, plus 5 deepening questions (11 to 15, added 2026-11). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Who runs a hook: the model or Claude Code? In one sentence, say why that difference matters when you compare a hook with an instruction in `CLAUDE.md`.

**2. (easy)** Name the three nesting levels of a hook configuration, from the outside in, and the top-level settings key they sit under.

**3. (easy)** A `PreToolUse` command hook ends with each of these exit codes. Say what happens to the tool call in each case.

- a) `0`
- b) `1`
- c) `2`

**4. (easy)** Which of these `matcher` values make a `PreToolUse` group run for the `Bash` tool?

- a) `"Bash"`
- b) `"bash"`
- c) `"Edit|Bash"`
- d) `""`
- e) no `matcher` key at all

**5. (medium)** How does a command hook receive its input? Name the field that holds the shell command for a `Bash` call and the field the guide's scripts read for an `Edit` or `Write` call.

**6. (medium)** Your `PreToolUse` hook checks a command, finds nothing wrong and exits 0. The user still gets a permission prompt for that command. Is the hook broken? Explain, and say what a hook would have to return to skip the prompt.

**7. (medium)** One `Bash` call matches two `PreToolUse` handlers. The first appends the tool name to a log file. The second exits 2. Is the log line written? Is the call blocked? Give the rule behind each answer.

**8. (medium)** A hook prints this on stdout and exits 0. The command it was meant to stop runs anyway, with no error notice. What is wrong, how would you confirm it, and what is the corrected output?

```json
{"permissionDecision": "deny", "permissionDecisionReason": "Not allowed."}
```

**9. (hard)** A teammate registers a script on `PostToolUse` with the matcher `Edit|Write`. The script exits 2 with the message "Blocked: this file is protected" when a protected file is touched. Describe exactly what happens when Claude edits a protected file. Then give the fix, and name one way a protected file could still be changed after the fix.

**10. (hard)** A user starts Claude Code with `--dangerously-skip-permissions`. The project has (i) a `PreToolUse` hook that denies commands containing `rm -rf`, and (ii) a second `PreToolUse` hook that returns `"allow"` for every `Bash` call. The settings also hold a `permissions.deny` rule for one specific command. Answer three things: Does hook (i) still block `rm -rf`? If both hooks match the same call, which decision wins? Can hook (ii) get the denied command past the deny rule?

### Deepening questions (added 2026-11, deepening)

Questions 11 to 15 cover the added lesson sections. Pass mark for this set: 4 out of 5.

**11. (medium)** A `PreToolUse` policy hook is registered with a script path that has a typo, so the script cannot start. By default, what happens to the tool call? How do you change that, what version does the change need, and for which hooks does the change have no effect?

**12. (medium)** A hook exits 2 on each of these events. For each, say whether anything is blocked and where the stderr goes.

- a) `PostToolUse`
- b) `Stop`
- c) `UserPromptSubmit`
- d) `Notification`
- e) `PermissionRequest`

**13. (hard)** A `PreToolUse` hook prints this and exits 0. The tool call had `{"command": "npm publish", "description": "Publish", "timeout": 30000}`.

```json
{"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "allow", "updatedInput": {"command": "npm publish --dry-run"}}}
```

Name two problems. Then say what happens if a second `PreToolUse` hook also returns `updatedInput` for the same tool.

**14. (hard)** A `SessionStart` hook returns an `additionalContext` string of 25,000 characters with your project rules. What reaches Claude, and is Claude told to read the rest? Name two ways to fix the design. Then: an `async` hook should add a short reminder on the next turn. Where must its JSON sit on stdout, and can it block anything?

**15. (hard)** Your teammate says "the `rm -rf` hook is a security boundary, because hooks are deterministic". Say what is true in that statement and what is not. Give two commands that do the same damage and get past `grep -q "rm -rf"`, and name two controls that sit around the hook.

---
---

## Answers

**1.** Claude Code runs the hook. The model does not decide whether it runs. A `CLAUDE.md` instruction asks the model to behave a certain way and nothing enforces it; a hook makes the action happen every time. "Hooks enforce, CLAUDE.md asks." — Lesson 3.1.

**2.** Hook event (for example `PreToolUse`), then matcher group (for example `Bash`), then hook handler (for example a `command`). They sit under the top-level key `hooks`. — Lesson 3.3.

**3.** a) The hook made no decision. The call goes on to the normal permission flow; exit 0 does not approve it. b) A non-blocking error: the call still goes ahead and a hook error notice appears. c) A blocking error: the tool call is blocked and Claude receives the hook's stderr as the reason. — Lesson 3.8.

**4.** a, c, d and e. `Bash` is an exact name. `Edit|Bash` is a list that includes it. An empty string and an omitted matcher both match everything. b does not match, because matchers are case-sensitive. — Lesson 3.5.

**5.** As JSON on stdin. For `Bash`, `tool_input.command`. For `Edit` and `Write`, `tool_input.file_path`. — Lesson 3.7.

**6.** The hook is not broken. Exit 0 on `PreToolUse` means "no decision from me", so the call still goes through the allow, ask and deny rules and the permission mode from 3.4. To skip the interactive prompt the hook would exit 0 and print JSON with `permissionDecision` set to `"allow"` inside `hookSpecificOutput`. Deny and ask rules from settings would still apply. — Lesson 3.8, 3.9, mistake 2.

**7.** Yes to both. The log line is written because matching handlers run in parallel and every one runs to completion; one block does not stop the others. The call is blocked because, when results are combined for `PreToolUse`, the most restrictive decision wins. — Lesson section 4, steps 3 and 6.

**8.** The decision fields are at the top level of the JSON. They must be nested inside `hookSpecificOutput`, and at the top level they are silently ignored. The hook exited 0, so Claude Code saw success with no decision. Confirm it by searching the debug log (start with `claude --debug-file <path>`) for `Hook JSON output had unrecognized keys`. Corrected output:

```json
{"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": "Not allowed."}}
```

A better reason would also say what to do instead. — Lesson 3.9, mistakes 5 and 13.

**9.** The edit happens first, because `PostToolUse` fires after the tool call succeeds. Then the script runs and exits 2. On `PostToolUse` nothing can be stopped, so the stderr text is shown to Claude. Claude may tell the user it was blocked, but the file is already changed. Fix: register the same script on `PreToolUse` with the same matcher. A protected file can still be changed through a shell command, because an `Edit|Write` matcher does not see `Bash` calls; pair the hook with a `permissions.deny` rule. A file whose path the script's text pattern does not match is a second valid answer. — Lesson 3.8, section 7, mistakes 3 and 10.

**10.** Yes, hook (i) still blocks. `PreToolUse` hooks fire before any permission-mode check, so a hook deny holds in every mode, including `bypassPermissions` and `--dangerously-skip-permissions`. When both hooks match, `deny` wins: the order is `deny`, `defer`, `ask`, `allow`, most restrictive first. No, hook (ii) cannot get the command past the deny rule: a hook `"allow"` cannot override a deny rule from settings. A hook can make things stricter than the permission rules, never looser than a deny rule. — Lesson 3.10, section 4 step 6.

**Answers to the deepening questions (added 2026-11, deepening)**

**11.** By default the hook fails open: a hook that fails to start (also: times out, exits with a code other than 0 or 2, returns an HTTP non-2xx, or prints unparseable JSON) lets the call proceed, and only a `hook error` notice appears. Set `"onFailure": "block"` on the handler so the failure acts like exit 2 (on `PermissionRequest` it denies). It needs v2.1.295+ for command and http hooks and v2.1.328+ for `mcp_tool` hooks. It has no effect on `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle`, or on `async` and `asyncRewake` hooks. Test the failure path with a missing script. — Lesson 3.6b, section 8 mistake 16.

**12.** a) Nothing is blocked: the tool already ran, so stderr is shown to Claude. b) Exit 2 prevents Claude from stopping, so the conversation continues (read `stop_hook_active` to avoid a loop). c) The prompt is blocked. d) Nothing: exit 2 is ignored on `Notification`. e) Nothing: exit 2 is not read as a decision on `PermissionRequest`; return a `decision` object with `behavior` `"allow"` or `"deny"` instead. — Lesson 3.2b, mistake 15.

**13.** Problem one: `updatedInput` replaces the entire input object, so `description` and `timeout` are lost; the fix is to copy `tool_input` and change only `command`. Problem two: `"allow"` approves the rewritten call without the user seeing the change (deny and ask rules still apply); use `"ask"` so a person sees the changed command. If a second hook also returns `updatedInput` for the same tool, Claude Code does not merge the rewrites and does not guarantee which one the tool runs with, so keep one rewriting hook per tool. — Lesson 3.9b, mistakes 17 and 18.

**14.** Over the 10,000-character cap, Claude Code saves the output to a file in the session directory and replaces it with the file path plus a preview of up to the first 2,000 characters. It does not ask Claude to read the file, so most of the rules are effectively lost. Fixes: shorten the text under the cap, or put the long, every-session content in `CLAUDE.md` and inject only a short summary; a `SessionStart` hook with the matcher `compact` can re-inject the key rules after compaction. For the async hook: print the JSON alone on stdout, or alone on one line with `jq -c` (multi-line needs v2.1.295+). It cannot block or control anything: `decision`, `permissionDecision` and `continue` have no effect on an async hook, and its `additionalContext` arrives on the next turn. — Lesson 3.9d, 3.6b, mistakes 20 and 22.

**15.** True: a hook always runs, because Claude Code runs it and the model does not decide. Not true: the hook only sees the text it is given and only the tool calls its matcher matches, so a text pattern is not a boundary. `rm -r -f build`, `rm -fr build`, `/bin/rm -r -f build` and a command built from a variable all pass `grep -q "rm -rf"`. The docs show the same weakness in permission rules (`/bin/rm` and `bash -c '...'`). Controls around the hook: `permissions.deny`, sandboxing (enforcement independent of command text), least privilege, and `onFailure: "block"` so the hook cannot fail open. — Lesson 3.13, mistake 19.
