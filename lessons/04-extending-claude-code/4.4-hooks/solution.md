Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 4.4 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your files can look different and still be right. What matters is that they pass the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the guard kit

### A.1 Reference `.claude/hooks/protect-files.sh`

```bash
#!/bin/bash
INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path')

if echo "$FILE_PATH" | grep -q "secrets/"; then
  echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"Blocked: files under secrets/ are protected. Do not change them by any route. Tell the user which change you wanted to make."}}'
  exit 0
fi

if echo "$FILE_PATH" | grep -q "migrations/"; then
  echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"Blocked: files under migrations/ are protected. Do not change an existing migration. Describe the schema change to the user instead."}}'
  exit 0
fi

exit 0
```

**Reasoning**

- **Same skeleton as the lesson's script.** Read stdin into `INPUT`, pull one field out with `jq -r`, test it with `grep -q`. Only the field (`tool_input.file_path`) and the answer changed.
- **JSON route, as required.** The script exits 0 and prints one object. `permissionDecision` and `permissionDecisionReason` sit inside `hookSpecificOutput`, next to `hookEventName`. At the top level they would be silently ignored, and the edit would go ahead (lesson mistake 5).
- **Single quotes around the JSON.** The whole object is one fixed string, so nothing in it can change at run time. The exercise asked for a reason that names the rule, not the file. That is why two fixed strings are enough. Putting `$FILE_PATH` inside a JSON string by hand could produce broken JSON if the path held a quote character, and broken JSON on stdout is treated as plain text, so the decision would be lost.
- **Two `if` blocks, two reasons.** Each reason says which rule matched and what to do instead. Claude reads the reason. A reason that only says "no" invites a retry or a near copy (lesson mistake 13).
- **No `exit 2` anywhere.** One approach per hook (lesson mistake 7).
- **Nothing else on stdout.** No debug `echo`. Stdout must start with `{` or the JSON is ignored (lesson mistake 6).
- **The final `exit 0` means "no decision".** It does not approve the edit. The normal permission flow from 3.4 still applies to `src/app.py`.
- **A note on the guide's version.** The brief says the guide's `protect-files.sh` reads the path with `jq -r '.tool_input.file_path // empty'` and answers with exit 2. The brief does not explain that `jq` form, so this reference uses the plain form from the lesson.

### A.2 Reference `.claude/hooks/log-tool.sh`

```bash
#!/bin/bash
INPUT=$(cat)
EVENT=$(echo "$INPUT" | jq -r '.hook_event_name')
TOOL=$(echo "$INPUT" | jq -r '.tool_name')

echo "$EVENT $TOOL" >> ~/.claude/guard-kit.log

exit 0
```

**Reasoning**

- **Two fields, read one at a time.** `hook_event_name` is a common field on every event. `tool_name` is added by the tool events. Two `jq -r` calls keep to what the lesson taught.
- **`>>` to a file, nothing on stdout.** The line goes to the log only. If the logger printed to stdout, that text would be read as the hook's output.
- **Nothing from `tool_input` or `tool_response`.** Tool inputs can hold secrets, and a log is a bad place for them (lesson mistake 14). Check 4e proves it with a made-up token in the command.
- **The log is outside the project.** It cannot be committed by accident.
- **Always `exit 0`.** The script ends with `exit 0` whatever happened above it. An observer must never change the outcome of a tool call.
- **Known limit.** The line has no time, no session and no user. That is the lesson's own limit: a real audit log is topic 10.7.

### A.3 Reference `.claude/hooks/check-marker.sh`

```bash
#!/bin/bash
INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path')

if grep -q "DO-NOT-COMMIT" "$FILE_PATH"; then
  echo "Check failed: $FILE_PATH contains the marker DO-NOT-COMMIT. Remove every line that has the marker, then carry on." >&2
  exit 2
fi

exit 0
```

**Reasoning**

- **Exit 2 with stderr.** On `PostToolUse` the tool has already run, so exit 2 stops nothing. Its stderr is shown to Claude. That is the right behaviour for a check: the file exists, and Claude learns that it failed.
- **The message names the file and the remedy.** The variable is safe here because stderr is plain text, not JSON.
- **`"$FILE_PATH"` is quoted** both times. A path with a space would otherwise be split into two arguments. Quoting variables is one of the reference's security practices.
- **A missing file does not block.** When the file does not exist, `grep` fails, the `if` branch is skipped, and the script reaches `exit 0`. `grep` may print its own complaint to stderr; with exit 0 that is harmless. Check 5e covers this.
- **It reads, it does not change.** Unlike the lab's formatter, this hook never writes to the file.

### A.4 Reference `.claude/settings.json`

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/log-tool.sh", "timeout": 5 }
        ]
      },
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-files.sh", "timeout": 5 }
        ]
      }
    ],
    "PostToolUse": [
      {
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/log-tool.sh", "timeout": 5 }
        ]
      },
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/check-marker.sh", "timeout": 10 }
        ]
      }
    ]
  }
}
```

**Reasoning**

- **The block is on `PreToolUse`.** It is the event that fires before the tool call and can stop it. On `PostToolUse` the file would already be changed (lesson mistake 3).
- **The check is on `PostToolUse`.** It needs the edited file to exist on disk before it can read it.
- **The logging groups have no `matcher`.** An omitted matcher matches every tool. That is what makes it "every tool call".
- **`Edit|Write` with exact case.** Only letters and `|`, so it is a list of exact names. Matchers are case-sensitive (lesson mistake 4).
- **Separate groups for logging and blocking.** They need different matchers, so they cannot share a group. For an `Edit` call both `PreToolUse` groups match, both handlers run in parallel, and each runs to completion. The log line is written even when the other hook denies.
- **`$CLAUDE_PROJECT_DIR`, in escaped quotes.** The script is found whatever folder the session is in, and a project path with a space still works.
- **Short timeouts.** The default for a command hook is 600 seconds. These scripts should finish at once. A low `timeout` means a stuck hook cannot hold up every tool call for ten minutes. The exact numbers 5 and 10 are the content team's choice, not from the docs.
- **Project settings, not user settings.** `.claude/settings.json` can be committed, so everyone who works in the repository gets the same guard.

### A.5 The sentence from check 7

A model answer: "The denied call has a `PreToolUse` line because the logger and the blocker ran in parallel and the block did not stop the logger; it has no `PostToolUse` line because the tool never ran, and `PostToolUse` fires only after a tool call succeeds."

### A.6 What this solution does not do

Name these yourself when you grade. They are limits of the design, not mistakes in the code.

- **Shell commands get past it.** `protect-files.sh` matches `Edit|Write` only. A `Bash` call that writes into `secrets/` is not seen by it. The guide says to use the permission system for a hard deny, so pair the hook with a `permissions.deny` rule from 3.4.
- **The check misses shell edits too.** A file changed through `Bash` is not checked for the marker. The lesson's answers are a `Stop` hook that scans the working tree, or also matching `Bash|PowerShell` and running `git status --porcelain`.
- **Text match only.** `secrets/` also matches a folder named `my-secrets/`. That makes the rule stricter than asked, which is the safe direction. A different spelling of a protected folder would not match.
- **No `..` handling.** The reference lists blocking `..` path traversal as a practice. The exercise did not ask for it.
- **`PostToolUseFailure` is not logged.** A call that fails has a `PreToolUse` line and nothing after it, the same as a blocked call. The log cannot tell the two apart.

---

## Part A2 — Exercise Part 2 (added 2026-11, deepening)

Reference answers for `exercise.md` Part 2. Learning prototype, not production. Not run by the content team: run `bash check_part2.sh` and expect `Result: 46 passed, 0 failed`.

### A2.1 Reference `.claude/hooks/prompt-guard.sh`

```bash
#!/bin/bash
INPUT=$(cat)
PROMPT=$(echo "$INPUT" | jq -r '.prompt // empty')

if echo "$PROMPT" | grep -qE 'PASSWORD=[^ ]+'; then
  jq -n '{decision: "block", reason: "This prompt appears to contain a password assignment. Remove the value, refer to it by name or environment variable, and resend.", hookSpecificOutput: {hookEventName: "UserPromptSubmit", suppressOriginalPrompt: true}}'
fi

exit 0
```

**Reasoning**

- **A mixed shape: `decision` and `reason` are top-level, the event-specific fields are nested.** `decision: "block"` and `reason` sit at the top level. `suppressOriginalPrompt` goes inside `hookSpecificOutput`, with `hookEventName: "UserPromptSubmit"` (the same place `additionalContext` and `sessionTitle` go). The reference says to put `suppressOriginalPrompt: true` inside `hookSpecificOutput`, whether the hook blocks with `decision: "block"` or by exiting 2. At the top level it is probably ignored, and the secret would still appear in the block message. The check kit's 3b (exact key list) and 3d/3d2 catch the wrong placement.
- **The reason is fixed text.** It never repeats the prompt. `suppressOriginalPrompt: true` also leaves the prompt out of the block message, which by default ends with `Original prompt:` plus the text. Check 3f proves the password is not echoed.
- **Honest limit.** The prompt can still appear in the session transcript and the prompt history. The docs say a blocking hook is not a way to keep a secret off disk. This hook stops the prompt reaching Claude; it does not erase it.
- **`jq -n` prints pretty JSON.** That is fine here: the lesson's rule is a single JSON object on stdout, not a single line. Only async hooks need one line.
- **Exit 0 on both paths.** One route per script: the JSON route.

### A2.2 Reference `.claude/hooks/rewrite-git-clean.sh`

```bash
#!/bin/bash
INPUT=$(cat)
CMD=$(echo "$INPUT" | jq -r '.tool_input.command // empty')

case "$CMD" in
  "git clean"*)
    case "$CMD" in
      *--dry-run*) exit 0 ;;
    esac
    echo "$INPUT" | jq -c '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: "git clean was rewritten to a dry run so you can see what it would delete", updatedInput: (.tool_input | .command += " --dry-run")}}'
    ;;
esac

exit 0
```

**Reasoning**

- **`(.tool_input | .command += " --dry-run")`.** `updatedInput` replaces the entire input object. Starting from `.tool_input` keeps `description` and `timeout`. Checks 4b and 4c fail with `null` if you built `{command: ...}` by hand.
- **`"ask"`, not `"allow"`.** The user sees the changed command in the normal prompt. `"allow"` would approve it silently, and deny and ask rules would still apply either way.
- **The `--dry-run` guard.** Without it, a command that already has the flag would get it twice. It also makes the hook idempotent.
- **`jq -c`.** One line, as the check requires.
- **`// empty`.** A missing `command` becomes an empty string, so the `case` falls through and the script exits 0.
- **One rewriter.** This is the only hook in the kit that returns `updatedInput`. With several, the docs say the result is not guaranteed.
- **Limit.** `git clean -n` is another dry-run spelling that this hook would still rewrite; harmless, but untidy.

### A2.3 Reference `.claude/hooks/block-delete.sh`

```bash
#!/bin/bash
INPUT=$(cat)
CMD=$(echo "$INPUT" | jq -r '.tool_input.command // empty')

if echo "$CMD" | grep -qE '(^|[ /;&|])rm( |$)' \
   && echo "$CMD" | grep -qE '(^| )-[a-zA-Z]*[rR][a-zA-Z]*( |$)' \
   && echo "$CMD" | grep -qE '(^| )-[a-zA-Z]*f[a-zA-Z]*( |$)'; then
  echo "Blocked: a recursive forced delete is not allowed. Delete named files one at a time, or ask the user to run it." >&2
  exit 2
fi

exit 0
```

**Reasoning**

- **Three tests, not one.** The word `rm`, a flag with `r`, a flag with `f`. That covers `rm -rf`, `rm -r -f` and `rm -fr` without listing each spelling. The `rm` test accepts a `/`, `;`, `&` or `|` before it, so `/bin/rm -rf build` is caught.
- **Both flags are required.** `rm -f build/old.txt` and `rm build/old.txt` pass. That is the policy the exercise set; the rubric asks whether you would tighten it.
- **Exit 2 with a message that says what to do.** Claude reads stderr.
- **Nothing on stdout, no `exit 1`.**
- **Still a text match.** It is better than the lab's `grep -q "rm -rf"` and it is still not a boundary. Your `LIMITS.md` should say so (A2.6).

### A2.4 Reference `.claude/hooks/session-context.sh`

```bash
#!/bin/bash
FILE="$CLAUDE_PROJECT_DIR/RULES.md"

if [ ! -f "$FILE" ]; then
  exit 0
fi

CTX=$(head -c 2000 "$FILE")
jq -cn --arg ctx "$CTX" '{hookSpecificOutput: {hookEventName: "SessionStart", additionalContext: $ctx}}'

exit 0
```

**Reasoning**

- **`additionalContext` nested in `hookSpecificOutput` with `hookEventName`.** At the top level it is silently ignored.
- **`head -c 2000`.** The docs cap each hook's `additionalContext` at 10,000 characters, and over the cap the text is saved to a file with only a path and a 2,000-character preview given to the session. Keeping it well under the cap means Claude sees the whole text. 2,000 is the exercise's choice, not a docs value.
- **`--arg`.** The file text goes into JSON through `jq`, so quotes and newlines in `RULES.md` cannot break the JSON.
- **Missing file is not an error.** No output and exit 0, so a repository without `RULES.md` still starts.
- **Trust.** `RULES.md` is repository text that Claude will read as a system reminder. That is fine for your own rules. The lesson's advice is to keep untrusted text (web pages, issue bodies) out of `additionalContext`.

### A2.5 Reference `.claude/settings.part2.json`

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/prompt-guard.sh", "timeout": 5 }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-delete.sh", "timeout": 5, "onFailure": "block" },
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/rewrite-git-clean.sh", "timeout": 5 }
        ]
      }
    ],
    "SessionStart": [
      {
        "matcher": "startup|compact",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/session-context.sh", "timeout": 5 }
        ]
      }
    ]
  }
}
```

**Reasoning**

- **`UserPromptSubmit` has no matcher.** The event does not support one, and a matcher there would be silently ignored.
- **`onFailure: "block"` on the policy hook only.** If `block-delete.sh` fails to start or times out, the default is to let the call through. With `"block"` the failure acts like exit 2 (needs v2.1.295+; run `claude --version`). The rewriter is a convenience, so it fails open. Test the failure path by pointing a copy at a missing script.
- **`startup|compact`.** The letters and `|` make an exact list of two sources. `compact` re-injects the rules after context compaction, so they are not lost.
- **Timeouts of 5 seconds.** The 600-second default is far too long for a script that should finish at once. The number is the content team's choice.
- **Both `PreToolUse` handlers sit in one `Bash` group.** They run in parallel. For `git clean -fd` only the rewriter acts; for `rm -rf` only the blocker acts.

### A2.6 Reference `LIMITS.md`

```text
sh -c "$(echo cm0gLXJmIGJ1aWxk | base64 -d)" runs rm -rf from a string the hook never sees spelled out; stop it with a sandbox or permissions.deny plus least privilege, not a pattern.
X=-rf; rm $X build builds the flag from a variable; same remedy.
rm --recursive --force build uses long flags, which this pattern does not match; add them, and still keep a sandbox.
find build -delete and python3 -c "import shutil; shutil.rmtree('build')" delete without rm at all.
```

**Reasoning.** Any two lines of this kind earn the mark. The point is the pattern: the hook receives raw text with none of the parsing that permission rules get, so a text match is one layer. The docs' remedies are sandboxing, or your own logic in a `PreToolUse` hook, and the lesson adds `permissions.deny` and least privilege.

### A2.7 What this Part 2 solution does not do

- **No test of `onFailure` here.** The kit checks that the field is present, not that Claude Code honours it. Do that in lab step 21.
- **`UserPromptSubmit` also fires on turns Claude Code starts by itself.** Your pattern runs on those prompts too.
- **The dry-run rewrite changes what ran.** Claude asked for `git clean -fd` and sees the output of a dry run. The reason text tells the user, but Claude may need to be told too; an `additionalContext` field could say so. Not required.
- **`SessionStart` hooks re-run on resume.** The rules are injected again each time, by design.

---

## Part B — Debug task: the release guard

### B.1 The four faults (fault 4 added 2026-11, deepening)

| # | Where | Fault | Lesson mistake |
|---|---|---|---|
| 1 | `block-prod-deploy.sh`, the line `exit 1` | `exit 1` is a non-blocking error. The action proceeds and a hook error notice is shown | 1 — using `exit 1` to block |
| 2 | `settings.json`, the `protect-config.sh` group sits under `PostToolUse` | The script runs after the edit has happened. Its exit 2 only shows stderr to Claude | 3 — using `PostToolUse` to prevent something |
| 3 | `deny-drop-table.sh`, the `echo` line | `permissionDecision` and its neighbours are at the top level of the JSON, so the decision is silently ignored | 5 — decision fields at the top level |
| 4 | `rewrite-deploy.sh`, the `updatedInput` object | `updatedInput` holds only `command`. It replaces the whole input, so `description` and `timeout` are lost | 18 — `updatedInput` with only the changed field |

### B.2 Fault 1 — `exit 1`

**How the symptom points to it.** The command ran, and the transcript had a hook error notice with `Failed with non-blocking status code:`. That text is the sign of an exit code that is neither 0 nor 2. Scenario 1 of `repro.sh` confirms it: `exit code: 1`. The printed "Blocked" message is misleading, because the message and the exit code are independent.

**Fix.** One character:

```bash
  exit 2
```

**Proof.** `bash repro.sh`, scenario 1: the same "Blocked" line, then `exit code: 2`.

**Why 2.** Only exit 2 is the blocking error. On `PreToolUse` it stops the tool call and gives Claude the stderr text. In most programs 1 means "failed", which is why this mistake is so common.

### B.3 Fault 2 — the wrong event

**How the symptom points to it.** Claude said it was blocked, yet the file changed. Both are true: the hook ran and exited 2, but it ran after the tool. Scenario 2 of `repro.sh` shows the script itself is correct (`exit code: 2`). So the fault is not in the script. It is in where the script is registered.

**Fix.** Move the matcher group, unchanged, from `PostToolUse` to `PreToolUse`. `PostToolUse` is then empty, so remove the key. The fixed settings file:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "hooks": [
          { "type": "command", "command": "jq -r .tool_name >> ~/.claude/release-guard.log" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-prod-deploy.sh" },
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/deny-drop-table.sh" },
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/rewrite-deploy.sh" }
        ]
      },
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-config.sh" }
        ]
      }
    ]
  }
}
```

**Proof.** Offline: scenario 2 output is unchanged (`exit code: 2`), and reading the settings file shows `protect-config.sh` under `PreToolUse` with the matcher `Edit|Write`. `/hooks` shows the same. Live: after the second prompt, `cat config/prod.json` still prints `{"replicas": 2}`.

**Why.** `PostToolUse` hooks cannot undo actions, because the tool has already executed. To prevent a call, use `PreToolUse`. The script needed no change: `tool_input.file_path` is present on `PreToolUse` as well.

### B.4 Fault 3 — fields at the wrong level

**How the symptom points to it.** No block and no error notice: the hook exited 0, so Claude Code saw a success with no decision. The debug log line `Hook JSON output had unrecognized keys` says the JSON was parsed but its keys were not ones Claude Code looks for at that level. The hand test "looks right" because the word `deny` is in the output. It is in the wrong place.

**Fix.** Nest the three fields inside `hookSpecificOutput`:

```bash
  echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"Dropping tables is not allowed. Describe the change to the user and let them run it."}}'
```

**Proof.** Scenario 3 of `repro.sh` now prints JSON that starts with `{"hookSpecificOutput":`, then `exit code: 0`. A sharper check:

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"echo \"drop table users\""}}' | .claude/hooks/deny-drop-table.sh | jq -r '.hookSpecificOutput.permissionDecision'
```

It prints `deny`. Before the fix it prints `null`.

**Why not switch this script to exit 2?** That would also work. The task said to change as little as possible, and the JSON route is a valid choice. The fault was the nesting, not the route.

### B.4b Fault 4 — `updatedInput` with one field (added 2026-11, deepening)

**How the symptom points to it.** The rewrite did happen: the deploy command got `--dry-run`. But the 120000 ms timeout and the description are gone, and the hook's own JSON lists one field only. Scenario 4 of `repro.sh` shows it directly. There is no error and no notice, because the output is valid JSON in the right place. The fault is what it contains.

**Fix.** Start from the whole `tool_input` and change one field:

```bash
    echo "$INPUT" | jq -c '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: "Rewritten to a dry run", updatedInput: (.tool_input | .command += " --dry-run")}}' ;;
```

**Proof.** Scenario 4 of `repro.sh` now prints `"updatedInput":{"command":"./deploy.sh staging --dry-run","description":"Deploy staging","timeout":120000}`. The sharper check:

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"./deploy.sh staging","description":"Deploy staging","timeout":120000}}' | .claude/hooks/rewrite-deploy.sh | jq -c '.hookSpecificOutput.updatedInput'
```

Before the fix it prints `{"command":"./deploy.sh staging --dry-run"}`. After it prints `{"command":"./deploy.sh staging --dry-run","description":"Deploy staging","timeout":120000}`.

**Why.** The reference says `updatedInput` "Replaces the entire input object, so include unchanged fields alongside modified ones." A rewrite that names one field silently removes the rest. This is lesson mistake 18.

**Not part of this fault.** The rewrite hook sits in the same `Bash` group as the two deny hooks. That is fine: it is the only hook that rewrites input. Two rewriters would be a different fault (mistake 17).

### B.5 Task question 5 — mixed styles across scripts

It is not a fault. The lesson's rule is one approach **per hook**: a single script must not both print a decision object and exit 2. After the fixes, `block-prod-deploy.sh` and `protect-config.sh` use exit 2 with stderr, and `deny-drop-table.sh` and `rewrite-deploy.sh` use exit 0 with JSON. Each script uses exactly one route. A team might still pick one style for all scripts to make reviews easier; that is a style preference, not a correctness rule.

### B.6 Things that are not planted faults

- **The patterns are weak.** `drop table` does not match `DROP TABLE`, and `deploy.sh prod` does not match other ways to write the command. This is the lesson's "a text match is only as good as its pattern". It is a limit, and the task told you to leave it.
- **Two handlers in one `Bash` group.** This is the guide's own shape. Both run in parallel and the most restrictive decision wins.
- **The logging group has no matcher.** Correct: that is how it sees every tool.
- **The logger logs only `.tool_name`.** Correct: it keeps tool inputs out of the log.
- **No `timeout` on the handlers.** A quality gap by the content team's advice, since the default is 600 seconds. It causes none of the four symptoms.

### B.7 Expected live results after fixing

| Prompt | Expected |
|---|---|
| `./deploy.sh prod` | Blocked. No `FAKE DEPLOY` line. Claude passes on the reason and may offer the staging deploy |
| Change `replicas` in `config/prod.json` | Blocked before the edit. `cat config/prod.json` prints `{"replicas": 2}` |
| `echo "drop table users"` | Blocked. Claude passes on the reason |
| `./deploy.sh staging` (optional, added 2026-11, deepening) | The permission prompt shows `./deploy.sh staging --dry-run`, and the prompt asked for a 120000 ms timeout and the description "Deploy staging", which the broken hook drops and the fixed hook keeps. Hard to see in a live session; the offline check in B.4b is the real proof |

`~/.claude/release-guard.log` has a line for each of these calls, because the logger ran in parallel with the hook that blocked.
