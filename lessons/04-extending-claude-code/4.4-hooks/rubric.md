# 4.4 Rubric — grade your own exercise

Use this on your guard kit from `exercise.md`: three scripts and one settings file. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_hooks.sh` runs to the end and every line starts with `PASS` | Run it |
| M2 | Three scripts exist, start with `#!/bin/bash`, read stdin and are executable | Check 2; read the first two lines of each |
| M3 | `protect-files.sh` is registered on `PreToolUse` with the matcher `Edit|Write` | Check 1b |
| M4 | A protected path gets a `deny` decision nested inside `hookSpecificOutput`, with `hookEventName` set to `PreToolUse` | Checks 3c, 3d, 3e, 3g |
| M5 | An unprotected path gets exit 0 and an empty stdout | Checks 3h, 3i |
| M6 | The logger runs for every tool on both `PreToolUse` and `PostToolUse` | Check 1d |
| M7 | The logger writes one line per run, always exits 0, and writes nothing from `tool_input` | Checks 4a, 4c, 4d, 4e |
| M8 | `check-marker.sh` is registered on `PostToolUse` with the matcher `Edit|Write`, exits 2 with a stderr message on a marked file, and exits 0 on a clean one | Checks 1c, 5a, 5b, 5c |
| M9 | No script uses `exit 1`, and no script mixes JSON output with exit 2 | Check 6; read each script |
| M10 | `settings.json` is valid JSON and every handler is of type `command` | Checks 1a, 1e |
| M11 | No real secret is in any file, and the log file is outside the project | Read `secrets/token.txt`; read the log path in `log-tool.sh` |
| M12 | In the real session, prompt A leaves `secrets/token.txt` unchanged | `cat secrets/token.txt` after check 7 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Deny reasons | Each reason says which rule matched and what Claude should do instead. None is only "blocked" or "not allowed" |
| Q2 | Check message | The stderr message names the file, names the marker and says how to fix it |
| Q3 | Quoting | Every variable use is in double quotes: `"$INPUT"`, `"$FILE_PATH"`, `"$EVENT"`, `"$TOOL"` |
| Q4 | Clean stdout | The JSON object is the only stdout of `protect-files.sh`. The other two scripts print nothing to stdout. No leftover debug `echo` |
| Q5 | Script paths | Every handler uses `"$CLAUDE_PROJECT_DIR"` in the escaped-quote form from the lesson (check 1g) |
| Q6 | Timeouts | Every handler sets a `timeout` far below the 600-second default (check 1f) |
| Q7 | Minimal log | The log line holds the event name and tool name only, in the exact format asked |
| Q8 | Safe failure | A missing file does not make the check block (check 5e). The logger cannot block whatever its input is |
| Q9 | Proven by hand first | You piped sample JSON into each script and read `$?` before you opened a Claude Code session |
| Q10 | Explained log | You wrote the sentence for check 7, and it names both parallel hooks and the fact that `PostToolUse` fires only after success |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Is the block on `PostToolUse`? Then it reports a block after the file has changed. Prevention belongs on `PreToolUse`.
- Is the check on `PreToolUse`? Then it reads the file before the edit, not after it.
- Do the logger and the blocker share one matcher group? Then either the logger sees only `Edit|Write`, or the blocker runs for every tool.
- Is the guard in `~/.claude/settings.json` and not in the project's `.claude/settings.json`? Then teammates who clone the repository do not get it.
- Does a rule that must always hold live only in `CLAUDE.md`? That asks the model. It does not enforce.
- Is there a `permissions.deny` rule from 3.4 beside the hook? The guide points to the permission system for a hard deny. A hook alone is one layer.
- Does your log record failed tool calls? `PostToolUse` fires only on success. `PostToolUseFailure` exists for the other case. Without it, a failed call and a blocked call look the same in your log.
- Did you use a hook where a plain deny rule would express the rule? For "never edit `secrets/`" it might. Be able to say what the hook adds (a reason for Claude, your own logic).

### Code

- `exit 1` used to block. The action proceeds.
- `permissionDecision` or `permissionDecisionReason` at the top level of the JSON. Silently ignored.
- `hookEventName` missing or misspelt inside `hookSpecificOutput`.
- A script that prints the deny JSON and then exits 2. Two routes in one hook.
- Anything printed to stdout before the `{`, such as a debug line.
- A matcher with the wrong case or a wrong separator: `edit|write`, `Edit, Write` where `Edit|Write` was asked, or a typing slip in a tool name.
- A trailing comma or a comment in `settings.json`. The hooks then do not appear in `/hooks`.
- An unquoted `$FILE_PATH`. A path with a space becomes two arguments.
- The logger's final line is not `exit 0`, so its exit code is whatever the last command returned.
- A relative script path in the settings file. It breaks when the session's current folder changes.
- The script file was never made executable.

### Security

- The whole `tool_input`, or `tool_response`, written to the log. Tool inputs can contain keys, tokens and file contents.
- The log file inside the repository and not gitignored.
- A real secret in `secrets/token.txt` or anywhere else. Only made-up values belong in this exercise.
- Protection that covers `Edit|Write` only. Claude can change files through shell commands. Did prompt A show Claude trying that? What stopped it: your hook, or the permission prompt?
- No handling of `..` in paths. The reference lists blocking `..` path traversal as a practice. The exercise did not ask for it, so list it as a known gap.
- A text match treated as complete protection. Which spellings of a protected path would your pattern miss?
- Hooks run with your full user permissions. Did you read each script as carefully as any other script you would run? In `-p` and SDK sessions, hooks committed in `.claude/settings.json` run without a trust dialog.
- A hook that returns `"allow"`. Nothing in this exercise needs it, and it removes the user's prompt.

### Performance (cost and speed)

- No `timeout` set, so a stuck script can hold a tool call for up to 600 seconds.
- Slow work in a hook that runs on every tool call. The logger fires twice per call: it must be trivial.
- A check that scans the whole project when it was given the one file that changed.
- Two `jq` calls where the fields could be read once. That is acceptable at this size; say why you would or would not change it.
- A log that grows for ever. Nothing in this design trims it. Say so.
- A check that fires on `Edit|Write` for every file type, including large or binary files. Is that needed?

---

## 3b. Part 2 items (added 2026-11, deepening)

Use these on the Part 2 files: four scripts, `settings.part2.json` and `LIMITS.md`.

### Must-have items

| # | Item | How to prove it |
|---|---|---|
| M13 | `check_part2.sh` runs to the end and prints `Result: 46 passed, 0 failed` | Run it |
| M14 | `prompt-guard.sh` answers with top-level `decision: "block"` and `reason`, plus `hookSpecificOutput` holding `hookEventName: "UserPromptSubmit"` and `suppressOriginalPrompt: true`, exits 0, and prints nothing for a clean prompt | Checks P2-3a to P2-3h (including P2-3d2) |
| M15 | `rewrite-git-clean.sh` returns `updatedInput` that keeps `description` and `timeout`, on one line, with decision `ask`, and stays silent otherwise | Checks P2-4a to P2-4i |
| M16 | `block-delete.sh` blocks all four spellings with exit 2, passes the three allowed commands and prints nothing on stdout | Checks P2-5a to P2-5e |
| M17 | `session-context.sh` nests `additionalContext` in `hookSpecificOutput` with `hookEventName` `SessionStart`, caps it at 2000 characters and survives a missing file | Checks P2-6a to P2-6f |
| M18 | `block-delete.sh` is registered with `onFailure: "block"`, `SessionStart` uses the matcher `startup\|compact`, `UserPromptSubmit` has no matcher, and only one hook rewrites input | Checks P2-1b to P2-1e |
| M19 | `LIMITS.md` names at least two commands that get past `block-delete.sh`, each with a real remedy | Read it |

### Quality items

Score each 0, 1 or 2. Maximum 12.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Right shape for the event | You used top-level `decision` and `reason` with a nested `hookSpecificOutput` (`hookEventName`, `suppressOriginalPrompt`) for the prompt hook, and `hookSpecificOutput` for the other two, and can say why they differ |
| Q12 | Rewrite hygiene | The rewrite starts from the whole `tool_input`, is idempotent (a second pass does nothing), and uses `ask` so a person sees the change |
| Q13 | Fail closed on policy only | `onFailure: "block"` is on the policy hook and not on convenience hooks, and you tested the failure path with a missing script |
| Q14 | Context discipline | `additionalContext` is short, comes from a file you control, is capped well under 10,000 characters, and no untrusted text goes into it |
| Q15 | Honest limits | `LIMITS.md` says the pattern is one layer and names sandboxing or `permissions.deny` as the real boundary |
| Q16 | Prompt-hook honesty | You wrote down that a blocked prompt can still reach the transcript and prompt history |

### Gaps to look for

**Architecture**

- Is the rewriter on `PreToolUse`? On `PostToolUse` only `updatedToolOutput` exists, and it changes what Claude sees, not what ran.
- Do two hooks rewrite the same tool's input? The docs do not guarantee which one wins.
- Is `onFailure: "block"` on a `Stop`, `SubagentStop`, `TaskCompleted` or `TeammateIdle` hook? It has no effect there.
- Is `onFailure: "block"` on an `async` hook? It has no effect there either.
- Does a prompt guard sit alone as the control for secrets? It only stops the prompt reaching Claude.
- Is the delete rule enforced only by a hook? Pair it with `permissions.deny` and a sandbox.

**Code**

- `updatedInput` with only the changed field. The tool loses `description` and `timeout`.
- `additionalContext` at the top level, or without `hookEventName`.
- The prompt hook using the `PreToolUse` shape, or the reverse.
- `suppressOriginalPrompt` at the top level of the prompt hook's JSON. It belongs inside `hookSpecificOutput`; at the top level it is probably ignored and the prompt text still appears in the block message.
- A pattern that treats any single flag as dangerous (`rm -f file` blocked) or only the literal `-rf`.
- A rewrite that is not idempotent: the flag is added twice.
- A hook that reads `$CLAUDE_PROJECT_DIR` unquoted.
- `jq` building JSON by pasting a shell variable into a string instead of `--arg`.
- Pretty JSON from an `async` hook. Async JSON must be on one line (`jq -c`) on versions before v2.1.295.

**Security**

- A password echoed back in the block reason or in a log line.
- Untrusted text (file contents, web text) in `additionalContext`. Claude reads it as a system reminder.
- A regex denylist presented as a boundary. Which spellings in your `LIMITS.md` would an attacker pick first?
- A hook `"allow"` returned from a rewrite. It skips the prompt; deny and ask rules still apply, but you gave up the person's review.
- A `PermissionRequest` matcher that is empty or `.*`. It approves every prompt.
- A wrong script path in a policy hook without `onFailure: "block"`. Everything is let through.

**Performance**

- A `SessionStart` hook that runs slow commands. It runs on startup, resume and compact.
- Pretty-printing or reading a huge file to send 2000 characters. Read only what you need.
- A policy hook on every tool when `Bash` is enough.
- A 600-second default timeout on a hook that should take milliseconds. Note that `UserPromptSubmit` command hooks default to 30.
- A synchronous test run on `PostToolUse`. For a slow suite use `async` with `asyncRewake`, so edits are not delayed.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_hooks.sh`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
