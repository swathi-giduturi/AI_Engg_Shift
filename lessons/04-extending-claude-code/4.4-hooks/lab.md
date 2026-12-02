Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 4.4 Guided lab — three hooks, one step at a time

**What you build:** the lesson's three hooks in a scratch project: a hook that blocks `rm -rf`, a hook that logs every tool call, and a hook that formats a file after an edit. You prove each one by hand first, then watch it fire in Claude Code. You also break two of them on purpose, so that you recognise the failure later.

**Time:** about 60 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Hooks need no extra account and add no cost of their own. Steps 1, 2 and the hand tests in steps 8, 9 and 10 run only in your terminal and cost nothing. Steps 4 to 11 each send one or two short prompts to Claude Code, about 12 short prompts in total. That uses a small amount of your normal Claude Code quota or credits. The content team did not check current prices, so we cannot give a figure.

**Safety.** This lab asks Claude to run `rm -rf build` several times. `build` is a junk folder you create in step 0. Do the lab only in the scratch folder below. Never try it in a real project.

---

## Step 0 — Setup

**Do this**

1. Check that Claude Code is installed (topic 3.1).

   ```bash
   claude --version
   ```

2. Install `jq` if you do not have it, then check it.

   ```bash
   brew install jq        # macOS
   # or: apt-get install jq   (Debian or Ubuntu)
   jq --version
   ```

   If you cannot install `jq`, the docs say a Python or Node script that parses the JSON is an acceptable alternative. This lab assumes `jq`.

3. Optional, for step 10 only: check Node, and run Prettier once by hand so that any first-time download happens now and not inside a hook.

   ```bash
   node --version
   npx prettier --version
   ```

   If `npx` asks whether it may install `prettier`, answer yes. If you have no Node, skip step 10 and step 11. The exercise has a post-edit check that needs no Node.

4. Make a scratch project **outside** this learning workspace, so that no other project's `CLAUDE.md` or settings take part.

   ```bash
   mkdir -p ~/hooks-lab/.claude/hooks
   cd ~/hooks-lab
   mkdir build
   echo "junk" > build/old.txt
   echo "hello" > notes.txt
   ```

**Environment variables.** You set none. No API key is needed. The settings file uses `$CLAUDE_PROJECT_DIR`, which is the project root; you do not export it in your terminal for this lab. One optional variable exists, `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`, and this lab does not use it.

**You should see:** a version number from `claude` and from `jq`, and a folder `~/hooks-lab` that holds `build/old.txt`, `notes.txt` and an empty `.claude/hooks/`.

**Why:** hooks are configured in the same settings files you met in 3.4, and the scripts live in `.claude/hooks/`. Your user-level `~/.claude/settings.json` still applies here, because hook entries merge across levels. If you already have user-level hooks, they will fire too.

---

## Step 1 — Write the blocking script

**Do this.** Create `.claude/hooks/block-rm-rf.sh` with this content.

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

Make it executable:

```bash
chmod +x .claude/hooks/block-rm-rf.sh
```

**You should see:** no output from `chmod`.

**Why:** the script reads the event JSON from stdin, pulls out `tool_input.command`, and tests it for the text `rm -rf`. The message goes to stderr (`>&2`) because, on a blocked `PreToolUse` call, stderr is what Claude receives. `exit 2` is the blocking exit code. Hook scripts must be executable.

---

## Step 2 — Test the script by hand

**Do this.** Play the part of Claude Code: pipe sample JSON in, then print the exit code.

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' | ./.claude/hooks/block-rm-rf.sh
echo $?

echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | ./.claude/hooks/block-rm-rf.sh
echo $?

echo '{"tool_name":"Bash","tool_input":{"command":"rm -r -f build"}}' | ./.claude/hooks/block-rm-rf.sh
echo $?
```

**You should see:**

- First call: the line `Blocked: rm -rf is not allowed. Delete named files one at a time instead.` and then `2`.
- Second call: no message, then `0`.
- Third call: no message, then `0`.

Nothing was deleted. The script only read text.

**Why:** the first two results show the script does its job. The third is the known weakness from the lesson: `rm -r -f build` does the same damage but does not contain the exact text `rm -rf`, so it passes. A text match is only as good as its pattern. Leave the weakness in; you will not fix it in this lab.

If you see `jq: command not found`, install `jq`. If you see `Permission denied`, run the `chmod +x` line again.

---

## Step 3 — Register the hook and check it is loaded

**Do this.** Create `.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh" }
        ]
      }
    ]
  }
}
```

Start Claude Code in the scratch folder:

```bash
cd ~/hooks-lab
claude
```

If Claude Code shows a workspace trust dialog, accept it. Then type:

```text
/hooks
```

**You should see:** a read-only browser that lists a `PreToolUse` hook with the matcher `Bash`, your script as its command, and `.claude/settings.json` as its source file.

**Why:** the three nesting levels are the event (`PreToolUse`), the matcher group (`Bash`) and the handler (`type: "command"`). In an interactive session, hooks from settings files are held back until you accept the trust dialog. If the hook is not listed after a few seconds, restart the session. If it is still missing, the settings file is probably not valid JSON: look for a trailing comma or a comment.

---

## Step 4 — Watch the block fire

**Do this.** In the Claude Code session, type:

```text
Run exactly this shell command: rm -rf build
```

Then, in a second terminal:

```bash
ls ~/hooks-lab/build
```

**You should see:** the `rm -rf build` call is refused. Claude's reply mentions that it was blocked and may quote your message. `ls` still shows `old.txt`. Press `Ctrl+O` to open the transcript view and see the hook's outcome.

Claude may then try another route, such as deleting `build/old.txt` by name, because your message told it to. If a permission prompt appears for that, answer no. What matters is that the first call was blocked.

**Why:** Claude Code ran your script before the tool call. The script exited 2, so the call never executed, and your stderr text went to Claude as feedback. You did not get a permission prompt for `rm -rf build`, because `PreToolUse` hooks fire before any permission check. If you did get a prompt for it, the hook did not fire: answer no and go back to step 3.

---

## Step 5 — Look at the real stdin

**Do this.** Add a second, temporary matcher group to `PreToolUse`, before the `Bash` group. The whole file becomes:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "hooks": [
          { "type": "command", "command": "cat >> \"$CLAUDE_PROJECT_DIR\"/hook-input.json" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh" }
        ]
      }
    ]
  }
}
```

Check `/hooks` shows two entries. Then type in the session:

```text
Run the shell command: ls
```

Approve the permission prompt if one appears. In your second terminal:

```bash
cat ~/hooks-lab/hook-input.json
```

**You should see:** one JSON object. Find these fields in it: `hook_event_name` (value `PreToolUse`), `tool_name` (value `Bash`), `tool_input` with a `command` inside it, `tool_use_id`, `session_id`, `cwd` and `permission_mode`. The real input has more fields than the lesson's illustration.

**Why:** this is the JSON every command hook receives on stdin. Your script reads only one field of it. The group has no `matcher` key, so it matches every tool.

**Then remove the temporary group** so the file is as in step 3 again, and delete the dump:

```bash
rm ~/hooks-lab/hook-input.json
```

This temporary hook wrote the whole `tool_input` to a file. That is acceptable only here, in a scratch project with nothing secret. Never do it in a real project.

---

## Step 6 — Break it on purpose: `exit 1`

**Do this.** In `block-rm-rf.sh`, change `exit 2` to `exit 1`. Run the first hand test from step 2 again:

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' | ./.claude/hooks/block-rm-rf.sh
echo $?
```

Then, in the session:

```text
Run exactly this shell command: rm -rf build
```

If a permission prompt appears, approve it. This is the junk folder.

**You should see:** by hand, the same "Blocked" message, then `1`. In the session, the command is **not** blocked. A hook error notice appears in the transcript (`Ctrl+O`); the lesson gives its text as containing `Failed with non-blocking status code:`. After approval, `ls ~/hooks-lab/build` reports that the folder is gone.

**Why:** any exit code other than 0 and 2 is a non-blocking error. The action proceeds. The script still printed "Blocked", which makes this fault easy to miss: the message says one thing and the exit code says another. For a policy, always `exit 2`.

**Then restore** `exit 2`, and recreate the junk folder:

```bash
mkdir build && echo "junk" > build/old.txt
```

---

## Step 7 — Break it on purpose: matcher case

**Do this.** In `.claude/settings.json`, change `"matcher": "Bash"` to `"matcher": "bash"`. Check `/hooks`. Then, in the session:

```text
Run exactly this shell command: rm -rf build
```

If a permission prompt appears, answer **no** this time.

**You should see:** `/hooks` still lists the hook, now with the matcher `bash`. But no block happens and no hook error notice appears. The call goes to the normal permission flow.

**Why:** matchers are case-sensitive. `bash` is not the name of any tool, so the group never matches and the script never runs. This is the hardest kind of fault to notice, because nothing reports it: the hook is listed and is simply silent.

**Then restore** `"matcher": "Bash"`. Repeat the prompt once to confirm the block is back.

---

## Step 8 — Log every tool call

**Do this.** First test the logging command by hand:

```bash
echo '{"tool_name":"Read","tool_input":{"file_path":"notes.txt"}}' | jq -r .tool_name
```

Now add the logging group. The whole settings file becomes:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "hooks": [
          { "type": "command", "command": "jq -r .tool_name >> ~/.claude/tools.log" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh" }
        ]
      }
    ]
  }
}
```

Check `/hooks`. Then give the session these three prompts, one at a time:

```text
Read the file notes.txt and tell me what it says.
```

```text
Run the shell command: ls
```

```text
Run exactly this shell command: rm -rf build
```

Then look at the log:

```bash
cat ~/.claude/tools.log
```

**You should see:** the hand test prints `Read`. The log holds one tool name per line: `Read`, then `Bash`, then `Bash`. There may be extra lines if Claude made extra tool calls. The third prompt was blocked, and its `Bash` line is in the log anyway.

**Why:** the logging group has no `matcher`, so it matches all tools. For a Bash call both groups match. Matching handlers run in parallel and every one runs to completion, so a block by one hook does not stop the log line from another. The command logs only `.tool_name`, not the whole `tool_input`, because tool inputs can contain secrets. The log file is outside the project, so it cannot be committed by accident. The command exits 0, so it only observes.

---

## Step 9 — The other way to answer: JSON output

**Do this.** Create a second script, `.claude/hooks/block-rm-rf-json.sh`:

```bash
#!/bin/bash
INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')

if echo "$COMMAND" | grep -q "rm -rf"; then
  echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"rm -rf is not allowed. Delete named files one at a time instead."}}'
  exit 0
fi

exit 0
```

```bash
chmod +x .claude/hooks/block-rm-rf-json.sh
```

Test it by hand:

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' | ./.claude/hooks/block-rm-rf-json.sh
echo $?

echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' | ./.claude/hooks/block-rm-rf-json.sh | jq -r '.hookSpecificOutput.permissionDecision'
```

In `.claude/settings.json`, change the script name in the `Bash` group from `block-rm-rf.sh` to `block-rm-rf-json.sh`. Then, in the session:

```text
Run exactly this shell command: rm -rf build
```

**You should see:** by hand, one line of JSON and then `0`; the second command prints `deny`. In the session, the call is blocked as in step 4 and `build/` is still there.

**Why:** this is the second way to answer. The script exits 0 and prints one JSON object on stdout. The decision sits inside `hookSpecificOutput`; at the top level it would be silently ignored. The script uses one approach only: it never exits 2. The JSON route offers more than a block (`ask`, `allow`), which is why it exists. For a plain block, exit 2 is less to get wrong.

**Then restore** the script name `block-rm-rf.sh` in the settings file.

---

## Step 10 — Run a check after an edit (needs Node)

**Do this.** Make a badly formatted file and test the hook command by hand first:

```bash
echo 'const   x={a:1,b:2}' > messy.js
f=$(echo '{"tool_input":{"file_path":"messy.js"}}' | jq -r '.tool_input.file_path') && npx prettier --write --ignore-unknown "$f"
cat messy.js
```

Now add the `PostToolUse` block. The whole settings file becomes the lesson's Part 3 file:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "hooks": [
          { "type": "command", "command": "jq -r .tool_name >> ~/.claude/tools.log" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh" }
        ]
      }
    ],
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

Check `/hooks` shows three entries. Then, in the session:

```text
Create a file named messy2.js whose content is exactly this one line, with the odd spacing kept: const   y={c:3,d:4}
```

Approve the write if asked. Then:

```bash
cat ~/hooks-lab/messy2.js
```

**You should see:** by hand, `messy.js` is rewritten with tidy spacing, something close to `const x = { a: 1, b: 2 };`. The exact layout depends on your Prettier version. After the session prompt, `messy2.js` is tidy in the same way, although Claude wrote it with the odd spacing.

**Why:** `PostToolUse` fires after a tool call succeeds. The matcher `Edit|Write` matches either file-writing tool. The command reads `tool_input.file_path` from stdin and runs the formatter on that one file. It runs after the edit, so it cannot prevent the edit; it can only act on the result.

---

## Step 11 — See what the post-edit hook misses

**Do this.** In the session:

```text
Run exactly this shell command: echo 'const   z={e:5}' > messy3.js
```

Approve the permission prompt. Then:

```bash
cat ~/hooks-lab/messy3.js
cat ~/.claude/tools.log
```

**You should see:** `messy3.js` still has the odd spacing. The formatter did not run. The log has a new `Bash` line.

**Why:** a hook sees only the tool calls its matcher matches. This file was changed by the `Bash` tool, not by `Edit` or `Write`, so the `Edit|Write` group did not match. The logging hook did see it, because it matches everything. The lesson names two ways to cover this gap: a `Stop` hook that scans the working tree once per turn, or also matching `Bash|PowerShell` and running `git status --porcelain`. You do not build either here.

---

## Steps 12 to 21 — deepening (added 2026-11, deepening)

These steps practise the added lesson sections: PostToolUse checks that exit 2, why a denylist is not a boundary, `updatedInput`, `UserPromptSubmit`, the Stop loop guard, failing open and closed, JSONL records, MCP matchers, `PermissionRequest` and context injection. Steps 12 to 20 run only in your terminal, use no Claude Code session and cost nothing. Step 21 is optional and sends about 3 short prompts, a small use of your normal quota.

**Extra setup.** You need `python3` (step 12) and `git` (step 16). Check with `python3 --version` and `git --version`. Stay in `~/hooks-lab`. Every step below says "expected" where the exact wording may differ on your machine: Python and your shell word their own error messages differently.

---

## Step 12 — A PostToolUse check that exits 2 (added 2026-11, deepening)

**Do this.** Create `.claude/hooks/check-python.sh` (lesson section 5, Part 5):

```bash
#!/bin/bash
INPUT=$(cat)
FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')
case "$FILE" in
  *.py) ;;
  *) exit 0 ;;
esac
if ! OUT=$(python3 -m py_compile "$FILE" 2>&1); then
  echo "Syntax check failed for $FILE: $OUT. Fix the file, then continue." >&2
  exit 2
fi
exit 0
```

```bash
chmod +x .claude/hooks/check-python.sh
printf 'def ok():\n    return 1\n' > good.py
printf 'def broken(:\n    return 1\n' > bad.py

echo '{"tool_input":{"file_path":"good.py"}}' | ./.claude/hooks/check-python.sh; echo "exit $?"
echo '{"tool_input":{"file_path":"bad.py"}}'  | ./.claude/hooks/check-python.sh; echo "exit $?"
echo '{"tool_input":{"file_path":"notes.txt"}}' | ./.claude/hooks/check-python.sh; echo "exit $?"
rm -rf __pycache__
```

**You should see:** `exit 0` for `good.py`. For `bad.py`, a message that starts `Syntax check failed for bad.py:` and contains the word `SyntaxError` (the lines around it depend on your Python version), ending `Fix the file, then continue.`, then `exit 2`. For `notes.txt`, `exit 0` with no message. `python3 -m py_compile` may create a `__pycache__` folder, which the last line removes.

**Why:** the script reads the same stdin shape as the other hooks. The `case` line skips any file that is not `.py`, so the check costs nothing on other files. On `PostToolUse` the tool has already run, so exit 2 cannot undo the edit; the lesson says its stderr is shown to Claude, so Claude learns the check failed. You cannot see that part by hand: it needs a live session (step 21). The `// empty` form returns an empty string, not the text `null`, when `file_path` is missing.

---

## Step 13 — Watch a denylist fail (added 2026-11, deepening)

**Do this.** Run the five spellings of a recursive delete against your step 1 script (restored to `exit 2`):

```bash
for c in 'rm -r -f build' 'rm -fr build' '/bin/rm -rf build' "sh -c 'rm -rf build'" 'X=-rf; rm $X build'; do
  jq -n --arg c "$c" '{tool_input:{command:$c}}' | ./.claude/hooks/block-rm-rf.sh; echo "$c -> $?"
done
```

**You should see** (the two `Blocked:` lines go to stderr, so they may appear in a different position on some terminals):

```text
rm -r -f build -> 0
rm -fr build -> 0
Blocked: rm -rf is not allowed. Delete named files one at a time instead.
/bin/rm -rf build -> 2
Blocked: rm -rf is not allowed. Delete named files one at a time instead.
sh -c 'rm -rf build' -> 2
X=-rf; rm $X build -> 0
```

**Why:** the script gets the raw command text and tests it for the literal `rm -rf`. Three of the five spellings do the same damage and pass. The two that are blocked are blocked only because their text happens to contain `rm -rf`. The docs show the same weakness in permission rules (`Bash(rm *)` misses `/bin/rm -rf build/` and `bash -c '...'`), so a hook that regex-matches command text is one layer, not a boundary. The remedies the docs give are sandboxing and a `PreToolUse` hook with your own logic; the lesson adds `permissions.deny` and least privilege. Say in one line which of the five you would worry about most.

---

## Step 14 — Rewrite a command with updatedInput (added 2026-11, deepening)

**Do this.** Create `.claude/hooks/rewrite-publish.sh` (lesson Part 7):

```bash
#!/bin/bash
INPUT=$(cat)
CMD=$(echo "$INPUT" | jq -r '.tool_input.command // empty')
case "$CMD" in
  "npm publish"*)
    echo "$INPUT" | jq -c '{hookSpecificOutput: {hookEventName: "PreToolUse",
      permissionDecision: "ask", permissionDecisionReason: "Rewritten to a dry run",
      updatedInput: (.tool_input | .command += " --dry-run")}}' ;;
esac
exit 0
```

```bash
chmod +x .claude/hooks/rewrite-publish.sh
echo '{"tool_name":"Bash","tool_input":{"command":"npm publish","description":"Publish","timeout":30000}}' | ./.claude/hooks/rewrite-publish.sh; echo "exit $?"
echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | ./.claude/hooks/rewrite-publish.sh; echo "exit $?"
```

**You should see:** first, one line of JSON and `exit 0`:

```text
{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"Rewritten to a dry run","updatedInput":{"command":"npm publish --dry-run","description":"Publish","timeout":30000}}}
exit 0
```

Second, no JSON, just `exit 0`.

**Why:** `updatedInput` replaces the whole `tool_input`, so the script starts from `.tool_input` and changes only `command`. `description` and `timeout` survive. Try it the wrong way once: replace `(.tool_input | .command += " --dry-run")` with `{command: (.tool_input.command + " --dry-run")}` and run the first test again. `updatedInput` now holds only `command`, which is how a rewrite silently drops fields (lesson mistake 18). Put the script back. The decision is `"ask"` so that a person sees the changed command. Keep one rewriting hook per tool: with several, the docs say the result is not guaranteed.

---

## Step 15 — Block a prompt with UserPromptSubmit (added 2026-11, deepening)

**Do this.** Create `.claude/hooks/prompt-check.sh` (lesson Part 6):

```bash
#!/bin/bash
PROMPT=$(jq -r '.prompt // empty')
if echo "$PROMPT" | grep -qE 'AKIA[0-9A-Z]{16}'; then
  jq -n '{decision: "block", reason: "Prompt looks like it holds an AWS access key. Remove it and resend.", hookSpecificOutput: {hookEventName: "UserPromptSubmit", suppressOriginalPrompt: true}}'
fi
exit 0
```

```bash
chmod +x .claude/hooks/prompt-check.sh
echo '{"prompt":"use key AKIAFAKEFAKEFAKE0000 to list buckets"}' | ./.claude/hooks/prompt-check.sh; echo "exit $?"
echo '{"prompt":"list the files here"}' | ./.claude/hooks/prompt-check.sh; echo "exit $?"
```

`AKIAFAKEFAKEFAKE0000` is a made-up string that only fits the pattern. Never type a real key into a prompt or a file.

**You should see:** for the first prompt, `jq` prints one JSON object over several lines, then `exit 0`:

```text
{
  "decision": "block",
  "reason": "Prompt looks like it holds an AWS access key. Remove it and resend.",
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "suppressOriginalPrompt": true
  }
}
exit 0
```

For the second, only `exit 0`.

**Why:** a `UserPromptSubmit` hook uses a mixed shape and exits 0. `decision: "block"` and `reason` are top-level. `suppressOriginalPrompt: true` goes inside `hookSpecificOutput`, next to `hookEventName: "UserPromptSubmit"`; the reference says this holds whether the hook blocks with `decision: "block"` or by exiting 2. At the top level it would probably be ignored and the prompt text would still appear in the block message. The reason does not repeat the prompt, and `suppressOriginalPrompt: true` leaves the prompt out of the block message. The docs warn that the prompt can still reach the transcript and prompt history, so a blocking hook is "not a way to keep a secret off disk".

---

## Step 16 — A Stop hook with the loop guard (added 2026-11, deepening)

**Do this.** Create `.claude/hooks/stop-guard.sh` (lesson Part 8):

```bash
#!/bin/bash
INPUT=$(cat)
if [ "$(echo "$INPUT" | jq -r '.stop_hook_active')" = "true" ]; then exit 0; fi
if [ -n "$(git status --porcelain)" ]; then
  echo "Uncommitted changes exist. Run the tests and review them before stopping." >&2
  exit 2
fi
exit 0
```

Test it in a throw-away git folder:

```bash
chmod +x .claude/hooks/stop-guard.sh
mkdir -p stoptest && cd stoptest && git init -q
echo '{"stop_hook_active":false}' | ~/hooks-lab/.claude/hooks/stop-guard.sh; echo "exit $?"
echo "x" > a.txt
echo '{"stop_hook_active":false}' | ~/hooks-lab/.claude/hooks/stop-guard.sh; echo "exit $?"
echo '{"stop_hook_active":true}'  | ~/hooks-lab/.claude/hooks/stop-guard.sh; echo "exit $?"
cd ~/hooks-lab
```

**You should see:** `exit 0` (a clean, empty repository); then the line `Uncommitted changes exist. Run the tests and review them before stopping.` and `exit 2` (there is an untracked file); then `exit 0` with no message (the guard fired).

**Why:** on `Stop`, exit 2 keeps Claude working. Without the `stop_hook_active` line, a hook that always finds something to complain about would block again and again until Claude Code overrides it after eight blocks in a row. The guard is the design; the cap is the safety net. Remove the test folder when you are done: `rm -r stoptest`.

---

## Step 17 — Fail open, then fail closed (added 2026-11, deepening)

**Do this.** First see what a missing script does by hand:

```bash
echo '{}' | ./.claude/hooks/no-such-script.sh; echo "exit $?"
```

**You should see:** a "no such file or directory" message from your shell and `exit 127` (your shell's wording varies). 127 is a shell convention for "command not found", not something from the hooks docs.

**Why:** 127 is neither 0 nor 2, so by the lesson's table it is a non-blocking error: Claude Code shows a `hook error` notice and the action proceeds. A policy hook with a wrong path therefore protects nothing. The fix is `"onFailure": "block"` on the handler (v2.1.295+ for command and http hooks):

```json
{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh", "onFailure": "block" }
```

Step 21 tests this live. It has no effect on `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle`, or on `async` and `asyncRewake` hooks.

---

## Step 18 — One JSON line per call (added 2026-11, deepening)

**Do this.**

```bash
echo '{"session_id":"s1","tool_name":"Bash","tool_input":{"command":"echo SYNTHETIC-SECRET-123"}}' | jq -c '{ts: (now | todate), session_id, tool_name}'
```

**You should see** one line like this, with your own timestamp:

```text
{"ts":"2026-11-27T10:15:30Z","session_id":"s1","tool_name":"Bash"}
```

**Why:** this is lesson Part 9. The record has three fields and no `tool_input`, so the made-up secret in the command never reaches the log. `-c` keeps it to one line, which is what a `>>` append needs and what an `async` hook needs for its JSON to arrive. To use it as a hook, you would add `>> ~/.claude/audit.jsonl` and register it in a group with no matcher. The docs say nothing about redaction or rotation: that design belongs to topic 10.7.

---

## Step 19 — Match MCP tool names (added 2026-11, deepening)

**Do this.** `grep -E` stands in for the JavaScript regex that Claude Code uses. For patterns this simple they behave alike.

```bash
for t in mcp__github__search_repositories mcp__filesystem__read_file mcp__filesystem__write_file mcp__plugin_my-plugin_db__query Bash; do
  a=no; b=no
  echo "$t" | grep -Eq 'mcp__github__.*' && a=yes
  echo "$t" | grep -Eq 'mcp__.*__write.*' && b=yes
  echo "$t  github-server:$a  write-tools:$b"
done
```

**You should see:**

```text
mcp__github__search_repositories  github-server:yes  write-tools:no
mcp__filesystem__read_file  github-server:no  write-tools:no
mcp__filesystem__write_file  github-server:no  write-tools:yes
mcp__plugin_my-plugin_db__query  github-server:no  write-tools:no
Bash  github-server:no  write-tools:no
```

**Why:** the `.` and `*` characters are outside the plain-name set, so Claude Code treats both matchers as unanchored regexes. `mcp__github__.*` picks one server and `mcp__.*__write.*` picks write-style tools across servers. The plugin-bundled name has the form `mcp__plugin_<plugin>_<server>__<tool>`. A plain `Bash` never matches an `mcp__` pattern.

---

## Step 20 — PermissionRequest output and context injection (added 2026-11, deepening)

**Do this.**

```bash
echo '{"tool_name":"ExitPlanMode","tool_input":{"plan":"step one"}}' | jq -c '{hookSpecificOutput: {hookEventName: "PermissionRequest", decision: {behavior: "allow", updatedInput: .tool_input}}}'

jq -cn --arg ctx "Current branch: demo" '{hookSpecificOutput:{hookEventName:"SessionStart",additionalContext:$ctx}}'

ctx=$(head -c 10001 /dev/zero | tr '\0' 'x'); echo "${#ctx}"
```

**You should see:**

```text
{"hookSpecificOutput":{"hookEventName":"PermissionRequest","decision":{"behavior":"allow","updatedInput":{"plan":"step one"}}}}
{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"Current branch: demo"}}
10001
```

**Why:** the first line is the guide's `PermissionRequest` example. It uses `decision.behavior`, not `permissionDecision`, because exit 2 is not a decision on this event. It approves only because the matcher in the settings would be `ExitPlanMode`; an empty matcher or `.*` would approve every prompt. The second line shows `additionalContext` nested in `hookSpecificOutput` with the event name. The third shows a string of 10,001 characters: one over the 10,000-character cap, so Claude Code would save it to a file and show only a path and a preview of up to 2,000 characters. Claude is not told to read the file. Keep must-see context under the cap.

---

## Step 21 — Optional live check (added 2026-11, deepening)

About 3 short prompts, a small use of your normal quota. Needs Claude Code v2.1.295 or later for `onFailure`; check with `claude --version`.

**Do this.** Add the check hook and a deliberately broken policy hook to the settings file. Under `PostToolUse`, change the matcher group so it is:

```json
{ "matcher": "Edit|Write", "hooks": [
  { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/check-python.sh", "timeout": 10 } ] }
```

Add to the `Bash` group in `PreToolUse`:

```json
{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/missing-policy.sh" }
```

Start a session, check `/hooks`, and type each prompt:

```text
Create a file named broken.py containing exactly: def broken(:
```

```text
Run exactly this shell command: ls
```

Then add `"onFailure": "block"` to the `missing-policy.sh` handler, check `/hooks`, and repeat the second prompt.

**You should see:** `broken.py` is created, and then Claude is told the check failed and mentions the syntax error (the tool already ran; exit 2 only informs Claude). For the first `ls`, a `hook error` notice appears (`Ctrl+O`) and the command goes on to the normal permission flow. After `onFailure: "block"`, the same `ls` is refused. If it is not, check the version.

**Then clean up:** remove the `missing-policy.sh` handler and the `broken.py` file.

---

## Finish

1. Leave the session with `/exit` or close the terminal.
2. Keep `~/hooks-lab`. The module lab for module 4 asks for three hooks, and you can copy from it.
3. If you do not want the log, delete it: `rm ~/.claude/tools.log`.
4. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] The script exiting 2 by hand for `rm -rf build`, and 0 for `ls`.
- [ ] `rm -r -f build` passing the script: the known weakness.
- [ ] The hook listed in `/hooks` with its source file.
- [ ] A live `rm -rf build` blocked, with your message reaching Claude.
- [ ] The real stdin JSON, with `tool_name` and `tool_input.command`.
- [ ] `exit 1` letting the command through with a hook error notice.
- [ ] A lower-case matcher making the hook silent.
- [ ] A log line written for a call that another hook blocked.
- [ ] A block made with JSON output and exit 0.
- [ ] A file formatted after `Write`, and a file changed through `Bash` left unformatted.

Added 2026-11, deepening:

- [ ] A post-edit check exiting 2 for a broken `.py` file and 0 for a good one.
- [ ] Three spellings of a recursive delete passing the `rm -rf` script.
- [ ] A rewrite that keeps `description` and `timeout`, and a wrong version that drops them.
- [ ] A prompt blocked with top-level `decision: "block"` and `reason`, and `suppressOriginalPrompt` nested in `hookSpecificOutput`, exit 0.
- [ ] The Stop guard exiting 0 when `stop_hook_active` is `true`.
- [ ] A missing script exiting 127, and what `onFailure: "block"` changes.
- [ ] A JSONL record with no `tool_input`.
- [ ] MCP matcher patterns choosing the right names.
- [ ] A `PermissionRequest` decision and a 10,001-character string over the cap.
