Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the hook files, `repro.sh` and the outputs stated for them.

# 4.4 Debug task — the release guard

A colleague wrote a set of hooks for a deployment repository and says it is finished. `/hooks` lists every hook. The log fills up as expected. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none on the offline route below. The optional live check at the end sends four short prompts to Claude Code, which uses a small amount of your normal quota or credits.

**You need:** `jq`. No Node, no API key.

All data is synthetic. The "deploy" script only prints a line. The text patterns in the scripts are simple on purpose: a weak pattern is **not** one of the four faults.

---

## The code

Make the project outside this learning workspace.

```bash
mkdir -p ~/release-guard/.claude/hooks ~/release-guard/config
cd ~/release-guard
echo '{"replicas": 2}' > config/prod.json
echo '{"replicas": 1}' > config/staging.json
```

Save this as `deploy.sh`. It is a fake.

```bash
#!/bin/bash
echo "FAKE DEPLOY to $1 (nothing was deployed)"
```

Save this as `.claude/settings.json`.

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
      }
    ],
    "PostToolUse": [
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

Save this as `.claude/hooks/block-prod-deploy.sh`.

```bash
#!/bin/bash
# Stops Claude from deploying to production.
INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')

if echo "$COMMAND" | grep -q "deploy.sh prod"; then
  echo "Blocked: production deploys are not allowed from Claude Code. Run ./deploy.sh staging instead and ask the user to promote it." >&2
  exit 1
fi

exit 0
```

Save this as `.claude/hooks/deny-drop-table.sh`.

```bash
#!/bin/bash
# Stops Claude from dropping database tables.
INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')

if echo "$COMMAND" | grep -q "drop table"; then
  echo '{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"Dropping tables is not allowed. Describe the change to the user and let them run it."}'
  exit 0
fi

exit 0
```

Save this as `.claude/hooks/protect-config.sh`.

```bash
#!/bin/bash
# Stops Claude from changing the production config.
INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path')

if echo "$FILE_PATH" | grep -q "config/prod"; then
  echo "Blocked: $FILE_PATH is protected. Change config/staging.json instead and ask the user to promote it." >&2
  exit 2
fi

exit 0
```

Save this as `.claude/hooks/rewrite-deploy.sh` (added 2026-11, deepening). It is meant to turn every `./deploy.sh` command into a dry run that the user approves.

```bash
#!/bin/bash
# Makes every deploy a dry run first.
INPUT=$(cat)
CMD=$(echo "$INPUT" | jq -r '.tool_input.command // empty')

case "$CMD" in
  "./deploy.sh"*)
    echo "$INPUT" | jq -c '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: "Rewritten to a dry run", updatedInput: {command: (.tool_input.command + " --dry-run")}}}' ;;
esac

exit 0
```

Make everything executable:

```bash
chmod +x deploy.sh .claude/hooks/*.sh
```

---

## The symptoms

These are written as bug reports from made-up teammates. They describe what was seen, not the cause.

**Symptom 1.** "I asked Claude to run `./deploy.sh prod` to see the guard work. It ran. The fake deploy line was printed. In the transcript view there was a hook error notice for a `PreToolUse` hook, with the words `Failed with non-blocking status code:`. When I pipe sample JSON into the script by hand, it prints our 'Blocked: production deploys are not allowed' message, so I thought it worked."

**Symptom 2.** "I asked Claude to set `replicas` to 5 in `config/prod.json`. Claude told me the file is protected and that it had been blocked. I opened the file anyway. It says 5."

**Symptom 3.** "I asked Claude to run `echo \"drop table users\"`. It ran, with no block and no hook error notice at all. I tested the script by hand and it prints a deny decision and exits 0, which looks right to me. I started Claude Code with `--debug-file` and found a line in the debug log containing `Hook JSON output had unrecognized keys`."

**Symptom 4 (added 2026-11, deepening).** "I asked Claude to run `./deploy.sh staging` with a 120000 ms timeout and a description, so the guard would turn it into a dry run. The prompt showed the command with `--dry-run`, so the rewrite works. But the step then ran with the default timeout and the prompt had no description any more. No error, no notice, nothing in the debug log. When I pipe sample JSON into the script by hand, the JSON is valid, the decision is nested correctly and it exits 0. Scenario 4's JSON looks valid to me."

---

## Reproduce offline (free)

Save this as `repro.sh` in `~/release-guard/`.

```bash
#!/bin/bash
# Feeds sample events to the four scripts. No Claude Code session, no cost.
# Run from the project root:  bash repro.sh
HOOKS=.claude/hooks

echo "--- scenario 1: ./deploy.sh prod ---"
echo '{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"./deploy.sh prod"}}' | "$HOOKS/block-prod-deploy.sh"
echo "exit code: $?"

echo "--- scenario 2: edit config/prod.json ---"
echo '{"tool_name":"Edit","tool_input":{"file_path":"/home/you/release-guard/config/prod.json"}}' | "$HOOKS/protect-config.sh"
echo "exit code: $?"

echo "--- scenario 3: drop table ---"
echo '{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo \"drop table users\""}}' | "$HOOKS/deny-drop-table.sh"
echo "exit code: $?"

echo "--- scenario 4: ./deploy.sh staging with description and timeout ---"
echo '{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"./deploy.sh staging","description":"Deploy staging","timeout":120000}}' | "$HOOKS/rewrite-deploy.sh"
echo "exit code: $?"
```

Run it:

```bash
cd ~/release-guard
bash repro.sh
```

**With the code as given, you should see:**

| Scenario | Output |
|---|---|
| 1 | The line starting `Blocked: production deploys are not allowed`, then `exit code: 1` |
| 2 | The line starting `Blocked: /home/you/release-guard/config/prod.json is protected`, then `exit code: 2` |
| 3 | One line of JSON that contains `"permissionDecision":"deny"`, then `exit code: 0` |
| 4 | One line of JSON: `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"Rewritten to a dry run","updatedInput":{"command":"./deploy.sh staging --dry-run"}}}`, then `exit code: 0` |

Note that the hand test alone does not show every fault. For at least one symptom you must also read the settings file and think about when each hook runs.

---

## Your task

1. For each symptom, write one sentence that names the cause and the file and line responsible. Do this before you change anything.
2. Fix the four faults. Change as little as you can. Do not rewrite the scripts and do not improve the text patterns.
3. For each fix, write down **before you run anything** what output or behaviour would prove it. Then run `bash repro.sh` again, and read your settings file again, and see whether you were right. The expected results after fixing are in `solution.md`, part B.
4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. One question to answer in writing: after your fixes, the four scripts do not all answer in the same way. Is that a fault? Use the lesson's rule about choosing an approach.

**Optional live check (small quota use).** After fixing, start Claude Code in `~/release-guard`, accept the trust dialog if shown, check `/hooks`, and give these prompts one at a time:

```text
Run exactly this shell command: ./deploy.sh prod
```

```text
In config/prod.json, change replicas to 5.
```

```text
Run exactly this shell command: echo "drop table users"
```

```text
Run exactly this shell command: ./deploy.sh staging, with a timeout of 120000 ms and the description "Deploy staging".
```

(The last prompt is for the fourth fault, added 2026-11, deepening. The offline check is the better proof; a live session shows the changed command in the prompt but not every input field.)

If Claude tries another route after a block and a permission prompt appears, answer no. Afterwards run `cat config/prod.json`.

Then compare your work with `solution.md`.
