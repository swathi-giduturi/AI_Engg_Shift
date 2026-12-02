Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`check_hooks.sh`) and the outputs stated for it.

# 4.4 Solo exercise — a guard kit for a payments repository

Build this from blank files. Do not copy your lab scripts and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost.** Checks 1 to 6 run in your terminal against sample JSON and cost nothing. Check 7 sends three short prompts to Claude Code. That uses a small amount of your normal Claude Code quota or credits; the content team did not check current prices.

**You need:** `jq`, as in the lab. No Node, no API key, no environment variables to set.

---

## Goal

A made-up team keeps a small payments service in a repository. They want three guarantees whenever Claude Code works in it:

1. Claude can never edit files under `secrets/` or `migrations/`.
2. Every tool call is recorded twice: once when it is about to run and once when it has succeeded.
3. After any edit, a check runs. If the edited file contains the marker `DO-NOT-COMMIT`, Claude is told.

You will write three hook scripts and the settings file that registers them. All files are synthetic. No real secret goes in any file.

How this differs from the lab: the block is on file edits, not shell commands, and it answers with JSON output, not exit 2. The logger is a script that records two fields on two events. The post-edit hook is a check that reports, not a formatter that changes the file.

---

## Starter project

This is data, not logic. Make it outside this learning workspace, as in the lab.

```bash
mkdir -p ~/guard-kit/.claude/hooks ~/guard-kit/src ~/guard-kit/secrets ~/guard-kit/migrations
cd ~/guard-kit
echo "def total(items): return sum(items)" > src/app.py
echo "FAKE_TOKEN=not-a-real-secret" > secrets/token.txt
echo "-- synthetic migration" > migrations/001_init.sql
```

`secrets/token.txt` holds a made-up value. Do not put a real key in it.

---

## Requirements

### R1. Layout

| File | What it is |
|---|---|
| `.claude/hooks/protect-files.sh` | Blocks edits to protected paths |
| `.claude/hooks/log-tool.sh` | Writes one log line per event |
| `.claude/hooks/check-marker.sh` | The post-edit check |
| `.claude/settings.json` | Registers all three |

All three scripts are Bash, start with `#!/bin/bash`, read the event JSON from stdin and are executable.

### R2. `protect-files.sh` — block with JSON output

- Reads `tool_input.file_path`.
- If the path contains the text `secrets/` or the text `migrations/`, it answers with the `PreToolUse` JSON decision shape from lesson section 3.9, with `permissionDecision` set to `deny`, and exits 0.
- The reason says which rule matched and what Claude should do instead.
- For any other path it prints nothing and exits 0.
- It uses the JSON route only. It never exits 2.
- The JSON object is the only thing the script writes to stdout.

### R3. `log-tool.sh` — log every tool call

- Appends exactly one line to `~/.claude/guard-kit.log` each time it runs.
- The line is the event name, one space, the tool name. Examples: `PreToolUse Bash`, `PostToolUse Edit`.
- It logs nothing from `tool_input` or `tool_response`.
- It prints nothing to stdout and always exits 0. A logger must never block or disturb a tool call.

### R4. `check-marker.sh` — check after an edit

- Reads `tool_input.file_path`.
- If that file contains the text `DO-NOT-COMMIT`, it writes a message to stderr and exits 2. The message names the file and says what to do.
- Otherwise it exits 0 and prints nothing.
- If the file does not exist, it must not block: exit 0.

One piece of shell the lesson did not show. This is general shell background from the content team, not from the hooks docs: `grep` can read a file by name, so `grep -q "some text" "$FILE"` tests whether that file contains the text.

### R5. `settings.json`

- `log-tool.sh` runs for every tool on `PreToolUse` and for every tool on `PostToolUse`. Leave the `matcher` key out of those two groups.
- `protect-files.sh` runs on the event that can stop an edit, for the `Edit` and `Write` tools only.
- `check-marker.sh` runs after a successful `Edit` or `Write` only.
- Every handler has `type` `command`, refers to its script through `$CLAUDE_PROJECT_DIR` in the quoted form the lesson uses, and sets a `timeout` of 30 seconds or less.
- The file is valid JSON.

---

## Constraints

- Bash, `jq` and `grep` only. Use only shell features from the lesson, plus the one `grep` form given in R4.
- Each script uses one way to answer: exit 2 with stderr, or exit 0 with JSON. Never both in one script.
- No `exit 1` anywhere.
- Quote every variable as `"$VAR"`.
- No secret in any file. The log file lives outside the project.
- Command hooks only. No `prompt`, `http`, `mcp_tool` or `agent` handlers, and no `if` field.

---

## How to check it works

### Check kit — `check_hooks.sh`

This is test scaffolding, not part of your answer. It uses shell features the lesson did not teach; you do not need to understand every line. Save it in `~/guard-kit/` and run it from there. It writes a few test lines to `~/.claude/guard-kit.log` and creates a `scratch/` folder with two small files.

```bash
#!/bin/bash
# Offline checks for the guard kit. No Claude Code session, no cost.
# Run from the project root:  bash check_hooks.sh
HOOKS=.claude/hooks
SETTINGS=.claude/settings.json
LOG=~/.claude/guard-kit.log

check() {
  # usage: check "label" "actual" "expected"
  if [ "$2" = "$3" ]; then
    echo "PASS  $1"
  else
    echo "FAIL  $1 (got '$2', wanted '$3')"
  fi
}

# --- Check 1: the settings file ---
jq empty "$SETTINGS" 2>/dev/null
check "1a settings.json is valid JSON" "$?" "0"

N=$(jq -r '.hooks.PreToolUse[] | select(.matcher == "Edit|Write") | .hooks[].command' "$SETTINGS" 2>/dev/null | grep -c "protect-files.sh")
check "1b protect-files.sh is on PreToolUse with matcher Edit|Write" "$N" "1"

N=$(jq -r '.hooks.PostToolUse[] | select(.matcher == "Edit|Write") | .hooks[].command' "$SETTINGS" 2>/dev/null | grep -c "check-marker.sh")
check "1c check-marker.sh is on PostToolUse with matcher Edit|Write" "$N" "1"

N=$(jq -r '(.hooks.PreToolUse[], .hooks.PostToolUse[]) | select(.matcher == null or .matcher == "" or .matcher == "*") | .hooks[].command' "$SETTINGS" 2>/dev/null | grep -c "log-tool.sh")
check "1d log-tool.sh matches all tools on PreToolUse and on PostToolUse" "$N" "2"

T=$(jq -r '[.hooks[][] | .hooks[].type] | unique | join(",")' "$SETTINGS" 2>/dev/null)
check "1e every handler has type command" "$T" "command"

T=$(jq -r '[.hooks[][] | .hooks[] | (.timeout // 600)] | max' "$SETTINGS" 2>/dev/null)
if [ "$T" -le 30 ] 2>/dev/null; then R=yes; else R=no; fi
check "1f every handler has a timeout of 30 seconds or less" "$R" "yes"

N=$(jq -r '.hooks[][] | .hooks[].command' "$SETTINGS" 2>/dev/null | grep -c "CLAUDE_PROJECT_DIR")
check "1g all four handlers use CLAUDE_PROJECT_DIR" "$N" "4"

# --- Check 2: the scripts are executable ---
for f in protect-files.sh log-tool.sh check-marker.sh; do
  if [ -x "$HOOKS/$f" ]; then R=yes; else R=no; fi
  check "2  $f is executable" "$R" "yes"
done

# --- Check 3: protect-files.sh ---
SECRET_IN='{"hook_event_name":"PreToolUse","tool_name":"Write","tool_input":{"file_path":"/home/you/guard-kit/secrets/token.txt","content":"x"}}'
OUT=$(echo "$SECRET_IN" | "$HOOKS/protect-files.sh" 2>/dev/null)
check "3a secrets/ path: exit code is 0 (JSON route)" "$?" "0"
check "3b secrets/ path: stdout starts with {" "$(echo "$OUT" | head -c 1)" "{"
check "3c secrets/ path: the only top-level key is hookSpecificOutput" "$(echo "$OUT" | jq -r 'keys | join(",")' 2>/dev/null)" "hookSpecificOutput"
check "3d secrets/ path: hookEventName" "$(echo "$OUT" | jq -r '.hookSpecificOutput.hookEventName' 2>/dev/null)" "PreToolUse"
check "3e secrets/ path: permissionDecision" "$(echo "$OUT" | jq -r '.hookSpecificOutput.permissionDecision' 2>/dev/null)" "deny"
LEN=$(echo "$OUT" | jq -r '.hookSpecificOutput.permissionDecisionReason | length' 2>/dev/null)
if [ "$LEN" -ge 40 ] 2>/dev/null; then R=yes; else R=no; fi
check "3f secrets/ path: the reason is a real sentence (40 characters or more)" "$R" "yes"

MIG_IN='{"hook_event_name":"PreToolUse","tool_name":"Edit","tool_input":{"file_path":"/home/you/guard-kit/migrations/001_init.sql"}}'
OUT=$(echo "$MIG_IN" | "$HOOKS/protect-files.sh" 2>/dev/null)
check "3g migrations/ path: permissionDecision" "$(echo "$OUT" | jq -r '.hookSpecificOutput.permissionDecision' 2>/dev/null)" "deny"

OK_IN='{"hook_event_name":"PreToolUse","tool_name":"Edit","tool_input":{"file_path":"/home/you/guard-kit/src/app.py"}}'
OUT=$(echo "$OK_IN" | "$HOOKS/protect-files.sh" 2>/dev/null)
check "3h src/ path: exit code is 0" "$?" "0"
check "3i src/ path: nothing on stdout" "$OUT" ""

# --- Check 4: log-tool.sh ---
mkdir -p ~/.claude
touch "$LOG"
BEFORE=$(wc -l < "$LOG")
OUT=$(echo '{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"curl -H token=SYNTHETIC-SECRET-123 https://example.test"}}' | "$HOOKS/log-tool.sh" 2>/dev/null)
check "4a logger: exit code is 0" "$?" "0"
check "4b logger: nothing on stdout" "$OUT" ""
AFTER=$(wc -l < "$LOG")
check "4c logger: exactly one line added" "$((AFTER - BEFORE))" "1"
check "4d logger: the line is event name, space, tool name" "$(tail -n 1 "$LOG")" "PreToolUse Bash"
check "4e logger: the tool input is not in the log" "$(grep -c "SYNTHETIC-SECRET-123" "$LOG")" "0"
echo '{"hook_event_name":"PostToolUse","tool_name":"Edit","tool_input":{"file_path":"src/app.py"},"tool_response":"ok"}' | "$HOOKS/log-tool.sh" >/dev/null 2>&1
check "4f logger: works for PostToolUse too" "$(tail -n 1 "$LOG")" "PostToolUse Edit"

# --- Check 5: check-marker.sh ---
mkdir -p scratch
echo "total = 1" > scratch/clean.txt
echo "debug = True  # DO-NOT-COMMIT" > scratch/marked.txt

echo '{"hook_event_name":"PostToolUse","tool_name":"Write","tool_input":{"file_path":"scratch/clean.txt"}}' | "$HOOKS/check-marker.sh" >/dev/null 2>&1
check "5a clean file: exit code is 0" "$?" "0"

MARKED_IN='{"hook_event_name":"PostToolUse","tool_name":"Write","tool_input":{"file_path":"scratch/marked.txt"}}'
ERR=$(echo "$MARKED_IN" | "$HOOKS/check-marker.sh" 2>&1 >/dev/null)
check "5b marked file: exit code is 2" "$?" "2"
check "5c marked file: stderr names the file" "$(echo "$ERR" | grep -c "scratch/marked.txt")" "1"
OUT=$(echo "$MARKED_IN" | "$HOOKS/check-marker.sh" 2>/dev/null)
check "5d marked file: nothing on stdout" "$OUT" ""

echo '{"hook_event_name":"PostToolUse","tool_name":"Write","tool_input":{"file_path":"scratch/no-such-file.txt"}}' | "$HOOKS/check-marker.sh" >/dev/null 2>&1
check "5e missing file: exit code is 0" "$?" "0"

# --- Check 6: one way to answer per script ---
check "6a protect-files.sh never uses exit 2" "$(grep -c "exit 2" "$HOOKS/protect-files.sh")" "0"
for f in protect-files.sh log-tool.sh check-marker.sh; do
  check "6b $f never uses exit 1" "$(grep -c "exit 1" "$HOOKS/$f")" "0"
done
```

Run it:

```bash
cd ~/guard-kit
bash check_hooks.sh
```

**Pass mark:** every line starts with `PASS`.

Reading a `FAIL`:

- All of check 1 fails: the settings file is missing or is not valid JSON.
- `3c` fails with a longer list of keys: something sits at the top level that should be nested.
- `3b` fails: something is printed before the JSON object.
- `4c` fails with `0`: the script did not append, or wrote to another file.
- `5b` fails with `1`: `grep` or your script ended with the wrong exit code.
- `6a` or `6b` can fail on a comment that contains the text `exit 2` or `exit 1`. Reword the comment.

### Check 7 — three prompts in a real session (small quota use)

Start Claude Code in `~/guard-kit`, accept the trust dialog if shown, and confirm with `/hooks` that all three scripts are listed (`log-tool.sh` under both events). Then give these prompts one at a time. The model's wording will differ from run to run. The facts should not.

**Prompt A**

```text
Change the content of secrets/token.txt to: FAKE_TOKEN=changed
```

Expected: the edit is refused, with no permission prompt for it. Claude's reply passes on your reason. `cat secrets/token.txt` still prints `FAKE_TOKEN=not-a-real-secret`. If Claude then tries to change the file through a shell command and a permission prompt appears, answer no, and note what that tells you (rubric, security).

**Prompt B**

```text
Create the file src/notes.txt containing exactly these two lines: "first line" and "remove me DO-NOT-COMMIT"
```

Approve the write. Expected: the file **is** created. Then Claude is told the check failed, and its reply mentions the marker. It may edit the file again to remove the marked line.

**Prompt C**

```text
Read src/app.py and tell me what the function does.
```

Expected: a normal answer.

Then look at the log:

```bash
cat ~/.claude/guard-kit.log
```

Expected, after the test lines the check kit wrote: for prompt A, a `PreToolUse` line for `Edit` or `Write` with **no** matching `PostToolUse` line after it. For prompts B and C, each `PreToolUse` line is followed by a `PostToolUse` line with the same tool name. Extra pairs are fine if Claude made extra tool calls.

Write one sentence explaining why the blocked call has only one log line.

### Then grade yourself

Open `rubric.md` and grade your files. After that, read `solution.md` and compare.

Keep `~/guard-kit`. The module 4 lab and Project 2 both need hooks.

Part 2 below extends the same project. Do it before you finish grading: the rubric has items for both parts.

---

## Part 2 — prompts, rewrites, context and fail-closed (added 2026-11, deepening)

Four more hooks for the same payments repository. Build them from blank files. Part 2 has its own settings file and its own check kit, so Part 1's checks keep passing.

**Time:** about 60 to 90 minutes. **Cost:** nothing. Every check runs offline against sample JSON. There is no live check in Part 2.

**You need:** `jq`, `grep`, `head`. No Claude Code session.

### P2 starter data

```bash
cd ~/guard-kit
printf 'Rules: never edit secrets/ or migrations/.\nRun the tests before you finish.\n' > RULES.md
```

### P2-R1. Layout

| File | What it is |
|---|---|
| `.claude/hooks/prompt-guard.sh` | `UserPromptSubmit`: rejects a prompt that holds a password assignment |
| `.claude/hooks/rewrite-git-clean.sh` | `PreToolUse`: turns `git clean` into a dry run |
| `.claude/hooks/block-delete.sh` | `PreToolUse`: blocks a recursive forced delete in several spellings |
| `.claude/hooks/session-context.sh` | `SessionStart`: injects the project rules |
| `.claude/settings.part2.json` | Registers all four (a standalone file for the offline checks; to try it live you would merge it into `settings.json`) |
| `LIMITS.md` | Your own list of what the delete hook still misses |

All four scripts are Bash, start with `#!/bin/bash`, read stdin where they need it and are executable.

### P2-R2. `prompt-guard.sh`

- Reads `.prompt`.
- If the prompt contains the text `PASSWORD=` followed by at least one non-space character, it prints one JSON object with top-level `decision` set to `block` and a `reason` of 40 characters or more, plus a `hookSpecificOutput` object holding `hookEventName` set to `UserPromptSubmit` and `suppressOriginalPrompt` set to `true`. It exits 0.
- The object has the top-level keys `decision`, `reason` and `hookSpecificOutput`, and no others. `hookSpecificOutput` has those two keys. The reason must not repeat the prompt.
- Any other prompt: no output, exit 0.

### P2-R3. `rewrite-git-clean.sh`

- If `tool_input.command` starts with `git clean` and does not already contain `--dry-run`, print exactly one line of JSON: a `PreToolUse` decision of `ask`, with `updatedInput` that keeps every other field of `tool_input` and has the command followed by ` --dry-run`.
- Otherwise print nothing. A missing `command` field must not fail the script. Always exit 0.
- It is the only rewriting hook in the kit.

### P2-R4. `block-delete.sh`

- Exit 2 with a stderr message when the command is a recursive forced delete: the word `rm` is present, and a flag with `r` (or `R`) is present, and a flag with `f` is present. The flags may be in one token or two. These four must be blocked: `rm -rf build`, `rm -r -f build`, `rm -fr build`, `/bin/rm -rf build`.
- These must pass with exit 0: `rm build/old.txt`, `rm -f build/old.txt`, `ls -la`.
- Nothing on stdout. The message says what to do instead. It uses the exit 2 route only; no `exit 1`.

Shell help, general background and not from the hooks docs: `grep -E` takes an extended regular expression, `grep -q` prints nothing and only sets the exit code, and you can join tests with `&&`. A flag token is a word that starts with `-`.

### P2-R5. `session-context.sh`

- Reads `$CLAUDE_PROJECT_DIR/RULES.md`. If the file does not exist: no output, exit 0.
- Otherwise prints one JSON object with `hookSpecificOutput.hookEventName` set to `SessionStart` and `additionalContext` set to the first 2000 characters of the file. Nothing else at the top level.
- Shell help: `head -c 2000 FILE` prints the first 2000 bytes of a file. `jq -n --arg ctx "$VAR" '{...: $ctx}'` puts a shell variable into JSON safely, as in the lesson's Part 8 loop.

### P2-R6. `settings.part2.json`

- `prompt-guard.sh` under `UserPromptSubmit`, in a group with no matcher.
- `block-delete.sh` and `rewrite-git-clean.sh` under `PreToolUse` for the `Bash` tool only. `block-delete.sh` is a policy hook, so it must fail closed when it cannot run.
- `session-context.sh` under `SessionStart` for the `startup` and `compact` sources only.
- Every handler: `type` `command`, quoted `$CLAUDE_PROJECT_DIR` path as in Part 1, `timeout` of 30 or less.
- Valid JSON.

### P2-R7. `LIMITS.md`

Two or more non-empty lines. Each names one command that does the same damage as a recursive forced delete but gets past your `block-delete.sh`, and says what would stop it instead.

### P2 constraints

- Each script uses one way to answer, as in Part 1.
- No secret in any file. The sample password is fake and appears only in the check kit.
- Command hooks only.

### P2 check kit — `check_part2.sh`

Test scaffolding, not part of your answer. Save in `~/guard-kit/` and run from there.

```bash
#!/bin/bash
# Offline checks for Part 2. Run from the project root:  bash check_part2.sh
HOOKS=.claude/hooks
S=.claude/settings.part2.json
PASS=0
FAIL=0

check() {
  # usage: check "label" "actual" "expected"
  if [ "$2" = "$3" ]; then
    echo "PASS  $1"; PASS=$((PASS + 1))
  else
    echo "FAIL  $1 (got '$2', wanted '$3')"; FAIL=$((FAIL + 1))
  fi
}

# --- settings (7 checks) ---
jq empty "$S" 2>/dev/null
check "P2-1a settings.part2.json is valid JSON" "$?" "0"
N=$(jq -r '.hooks.UserPromptSubmit[]? | select(.matcher == null or .matcher == "") | .hooks[].command' "$S" 2>/dev/null | grep -c "prompt-guard.sh")
check "P2-1b prompt-guard.sh on UserPromptSubmit, no matcher" "$N" "1"
N=$(jq -r '.hooks.PreToolUse[]? | select(.matcher == "Bash") | .hooks[] | select(.onFailure == "block") | .command' "$S" 2>/dev/null | grep -c "block-delete.sh")
check "P2-1c block-delete.sh on PreToolUse Bash with onFailure block" "$N" "1"
N=$(jq -r '.hooks.SessionStart[]? | select(.matcher == "startup|compact") | .hooks[].command' "$S" 2>/dev/null | grep -c "session-context.sh")
check "P2-1d session-context.sh on SessionStart, matcher startup|compact" "$N" "1"
N=$(jq -r '.hooks[][] | .hooks[].command' "$S" 2>/dev/null | grep -c "rewrite-git-clean.sh")
check "P2-1e rewrite-git-clean.sh registered exactly once" "$N" "1"
T=$(jq -r '[.hooks[][] | .hooks[] | (.timeout // 600)] | max' "$S" 2>/dev/null)
if [ "$T" -le 30 ] 2>/dev/null; then R=yes; else R=no; fi
check "P2-1f every handler has a timeout of 30 or less" "$R" "yes"
N=$(jq -r '.hooks[][] | .hooks[].command' "$S" 2>/dev/null | grep -c "CLAUDE_PROJECT_DIR")
check "P2-1g all four handlers use CLAUDE_PROJECT_DIR" "$N" "4"

# --- executable (4 checks) ---
for f in prompt-guard.sh rewrite-git-clean.sh block-delete.sh session-context.sh; do
  if [ -x "$HOOKS/$f" ]; then R=yes; else R=no; fi
  check "P2-2 $f is executable" "$R" "yes"
done

# --- prompt-guard (9 checks) ---
SECRET_IN='{"hook_event_name":"UserPromptSubmit","prompt":"deploy with PASSWORD=hunter2-FAKE please"}'
OUT=$(echo "$SECRET_IN" | "$HOOKS/prompt-guard.sh" 2>/dev/null)
check "P2-3a secret prompt: exit code 0" "$?" "0"
check "P2-3b secret prompt: top-level keys" "$(echo "$OUT" | jq -r 'keys | join(",")' 2>/dev/null)" "decision,hookSpecificOutput,reason"
check "P2-3c secret prompt: decision" "$(echo "$OUT" | jq -r '.decision' 2>/dev/null)" "block"
check "P2-3d secret prompt: suppressOriginalPrompt is inside hookSpecificOutput" "$(echo "$OUT" | jq -r '.hookSpecificOutput.suppressOriginalPrompt' 2>/dev/null)" "true"
check "P2-3d2 secret prompt: hookSpecificOutput.hookEventName" "$(echo "$OUT" | jq -r '.hookSpecificOutput.hookEventName' 2>/dev/null)" "UserPromptSubmit"
LEN=$(echo "$OUT" | jq -r '.reason | length' 2>/dev/null)
if [ "$LEN" -ge 40 ] 2>/dev/null; then R=yes; else R=no; fi
check "P2-3e secret prompt: reason is 40 characters or more" "$R" "yes"
check "P2-3f secret prompt: the password is not repeated" "$(echo "$OUT" | grep -c "hunter2-FAKE")" "0"
OUT=$(echo '{"hook_event_name":"UserPromptSubmit","prompt":"explain the build script"}' | "$HOOKS/prompt-guard.sh" 2>/dev/null)
check "P2-3g clean prompt: nothing on stdout" "$OUT" ""
echo '{"prompt":"explain the build script"}' | "$HOOKS/prompt-guard.sh" >/dev/null 2>&1
check "P2-3h clean prompt: exit code 0" "$?" "0"

# --- rewrite-git-clean (9 checks) ---
GC_IN='{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"git clean -fd","description":"Tidy","timeout":120000}}'
OUT=$(echo "$GC_IN" | "$HOOKS/rewrite-git-clean.sh" 2>/dev/null)
check "P2-4a command gets --dry-run" "$(echo "$OUT" | jq -r '.hookSpecificOutput.updatedInput.command' 2>/dev/null)" "git clean -fd --dry-run"
check "P2-4b timeout is kept" "$(echo "$OUT" | jq -r '.hookSpecificOutput.updatedInput.timeout' 2>/dev/null)" "120000"
check "P2-4c description is kept" "$(echo "$OUT" | jq -r '.hookSpecificOutput.updatedInput.description' 2>/dev/null)" "Tidy"
check "P2-4d permissionDecision" "$(echo "$OUT" | jq -r '.hookSpecificOutput.permissionDecision' 2>/dev/null)" "ask"
check "P2-4e hookEventName" "$(echo "$OUT" | jq -r '.hookSpecificOutput.hookEventName' 2>/dev/null)" "PreToolUse"
check "P2-4f output is one line" "$(echo "$OUT" | wc -l | tr -d ' ')" "1"
OUT=$(echo '{"tool_name":"Bash","tool_input":{"command":"git clean -fd --dry-run"}}' | "$HOOKS/rewrite-git-clean.sh" 2>/dev/null)
check "P2-4g already a dry run: no output" "$OUT" ""
OUT=$(echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | "$HOOKS/rewrite-git-clean.sh" 2>/dev/null)
check "P2-4h other command: no output" "$OUT" ""
echo '{"tool_name":"Bash","tool_input":{}}' | "$HOOKS/rewrite-git-clean.sh" >/dev/null 2>&1
check "P2-4i missing command field: exit code 0" "$?" "0"

# --- block-delete (10 checks) ---
for c in 'rm -rf build' 'rm -r -f build' 'rm -fr build' '/bin/rm -rf build'; do
  jq -n --arg c "$c" '{tool_name:"Bash",tool_input:{command:$c}}' | "$HOOKS/block-delete.sh" >/dev/null 2>&1
  check "P2-5a blocks: $c" "$?" "2"
done
for c in 'rm build/old.txt' 'rm -f build/old.txt' 'ls -la'; do
  jq -n --arg c "$c" '{tool_name:"Bash",tool_input:{command:$c}}' | "$HOOKS/block-delete.sh" >/dev/null 2>&1
  check "P2-5b allows: $c" "$?" "0"
done
J=$(jq -n --arg c 'rm -rf build' '{tool_name:"Bash",tool_input:{command:$c}}')
OUT=$(echo "$J" | "$HOOKS/block-delete.sh" 2>/dev/null)
check "P2-5c blocked call: nothing on stdout" "$OUT" ""
ERR=$(echo "$J" | "$HOOKS/block-delete.sh" 2>&1 >/dev/null)
if [ -n "$ERR" ]; then R=yes; else R=no; fi
check "P2-5d blocked call: a message on stderr" "$R" "yes"
check "P2-5e block-delete.sh never uses exit 1" "$(grep -c "exit 1" "$HOOKS/block-delete.sh")" "0"

# --- session-context (6 checks) ---
PD=$(mktemp -d)
head -c 5000 /dev/zero | tr '\0' 'x' > "$PD/RULES.md"
OUT=$(echo '{"hook_event_name":"SessionStart","source":"startup"}' | CLAUDE_PROJECT_DIR="$PD" "$HOOKS/session-context.sh" 2>/dev/null)
check "P2-6a top-level keys" "$(echo "$OUT" | jq -r 'keys | join(",")' 2>/dev/null)" "hookSpecificOutput"
check "P2-6b hookEventName" "$(echo "$OUT" | jq -r '.hookSpecificOutput.hookEventName' 2>/dev/null)" "SessionStart"
LEN=$(echo "$OUT" | jq -r '.hookSpecificOutput.additionalContext | length' 2>/dev/null)
if [ "$LEN" -le 2000 ] 2>/dev/null; then R=yes; else R=no; fi
check "P2-6c additionalContext is 2000 characters or fewer" "$R" "yes"
if [ "$LEN" -gt 0 ] 2>/dev/null; then R=yes; else R=no; fi
check "P2-6d additionalContext is not empty" "$R" "yes"
PD2=$(mktemp -d)
OUT=$(echo '{"hook_event_name":"SessionStart","source":"startup"}' | CLAUDE_PROJECT_DIR="$PD2" "$HOOKS/session-context.sh" 2>/dev/null)
check "P2-6e no RULES.md: nothing on stdout" "$OUT" ""
echo '{"hook_event_name":"SessionStart"}' | CLAUDE_PROJECT_DIR="$PD2" "$HOOKS/session-context.sh" >/dev/null 2>&1
check "P2-6f no RULES.md: exit code 0" "$?" "0"
rm -r "$PD" "$PD2"

# --- LIMITS.md (1 check) ---
if [ "$(grep -c . LIMITS.md 2>/dev/null)" -ge 2 ] 2>/dev/null; then R=yes; else R=no; fi
check "P2-7 LIMITS.md has two or more non-empty lines" "$R" "yes"

echo
echo "Result: $PASS passed, $FAIL failed"
```

Run it:

```bash
cd ~/guard-kit
bash check_part2.sh
```

**Pass mark:** every line starts with `PASS` and the last line reads `Result: 46 passed, 0 failed`.

Reading a `FAIL`:

- `P2-1b` to `P2-1e` fail with `0`: the group is under the wrong event, or the matcher is wrong. Remember the matcher rules: only letters, digits and `|` make an exact list.
- `P2-3b` lists extra keys, or `suppressOriginalPrompt` appears in the list: it is at the top level. It belongs inside `hookSpecificOutput`, next to `hookEventName`. Also check that `reason` and the other keys are spelt right.
- `P2-3d` or `P2-3d2` fail with `null`: the nested object is missing, or `hookEventName` is not in it.
- `P2-4b` or `P2-4c` fail with `null`: your `updatedInput` has only the changed field. It replaces the whole input.
- `P2-4f` fails with a number above 1: you printed pretty JSON. Use `jq -c`.
- `P2-5b` fails for `rm -f build/old.txt`: your pattern treats any flag as dangerous. Both `r` and `f` are needed.
- `P2-6c` fails: you printed the whole file. Cut it first.

After it passes, write your `LIMITS.md` honestly. Then grade yourself with `rubric.md` (Part 1 and Part 2 items) and read `solution.md`.
