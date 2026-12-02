Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the two configuration files below and the outcomes stated for them.

# 5.2 Debug task — the team's Everything setup

A colleague set up a shared MCP server for the team and says it is finished. Both files are valid JSON and look sensible. They contain **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost.** Symptom 1 can be investigated and fixed for free, with terminal commands only. Proving the fixes for symptoms 2 and 3 takes about 4 short prompts in a Claude Code session, which is a very small amount of normal model usage. You can also find faults 2 and 3 for free by reading the file against the lesson, and pay only for the final proof. Symptom 4 needs one tool call in a session, plus a `cat` of the log file (free).

**Before you start.** Do this in a **new** folder, `work/debug/`, inside this topic folder. Do not reuse the lab folder. You need Node.js, as in the lab, and the names TOOL_A and TOOL_B that you wrote in `notes.txt` during lab step 4. If you have no `notes.txt`, run `npx @modelcontextprotocol/inspector --cli npx -y @modelcontextprotocol/server-everything --method tools/list` and pick two tool names now (the full names are `mcp__everything__<tool>`).

**Safety.** Use the package names exactly as they appear in the file below. Do not try other misspelt package names of your own: `npx -y` downloads and runs whatever has that name.

All data is synthetic.

---

## What the colleague meant to build

Their note in the pull request:

> Adds the Everything test server for the whole team, project scope. Every tool of the server runs without a prompt, except TOOL_A, which must never run. Every call to the server is also logged to `~/mcp-operations-debug.log` by a hook. Nothing else is touched.

---

## The files

Save this as `work/debug/.mcp.json`.

```json
{
  "mcpServers": {
    "everything": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-everthing"]
    }
  }
}
```

The brief shows no full stdio sample, so this shape is assembled from the field names in `resources.md`. If Claude Code refuses the file for a reason that is not one of the planted faults, compare it with `../mcp-json-reference.json` from lab step 12.

Save this as `work/debug/.claude/settings.json`. Replace the text `TOOL_A` with the short name of your real TOOL_A. Change nothing else on that line.

```json
{
  "permissions": {
    "allow": [
      "mcp__*"
    ],
    "deny": [
      "mcp__everything_TOOL_A"
    ]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__everything",
        "hooks": [
          { "type": "command", "command": "echo 'everything call' >> ~/mcp-operations-debug.log" }
        ]
      }
    ]
  }
}
```

The `hooks` block was added 2026-11 (deepening). It writes only to a log file in your home folder. Delete that file when you finish: `rm -f ~/mcp-operations-debug.log`.

---

## The symptoms

These are written as bug reports from made-up teammates. They describe what was seen, not the cause.

**Symptom 1.** "I pulled the branch, started `claude` and approved the new server. `claude mcp list` shows `✘ Failed to connect` beside `everything`. It is the same on three machines, and restarting does not help."

**Symptom 2.** "The note says every tool runs without a prompt. On my machine, once the server did connect, every single tool call asked me for permission. I did not choose any 'always allow' option."

**Symptom 3.** "TOOL_A is supposed to never run. I can still see it in `/mcp`, Claude can still see it, and when I approved the prompt it ran. `/permissions` does list a deny rule."

**Symptom 4 (added 2026-11, deepening).** "The note says every call to the server is logged. I called two different tools, and `~/mcp-operations-debug.log` was never created. The settings file has a `hooks` block and no error is shown anywhere."

Note: `⏸ Pending approval (run claude to approve)` on the very first `claude mcp list` is **not** a fault. It is the normal state of a project-scoped server before you approve it.

Symptoms 2, 3 and 4 can only be seen live after symptom 1 is fixed.

---

## Your task

1. Reproduce symptom 1.

   ```bash
   cd work/debug
   claude mcp list
   ```

   Start `claude`, approve the server, exit, and list again.

2. For each symptom, write one sentence that names the cause and the exact line responsible. Do this **before** you change a file. For symptom 1, use the fix loop from the lesson and note which step exposed the cause.
3. Fix the four faults. Change as little as you can: one value per fault. Keep the colleague's intent exactly as their note states it.
4. Prove each fix.

   **When all four are fixed, you should see:**

   | Check | Outcome |
   |---|---|
   | `claude mcp list` | `everything` shows `✔ Connected` |
   | In a session, ask Claude to call TOOL_B by its full name | It runs with **no** permission prompt |
   | In a session, ask Claude to call TOOL_A by its full name | It does not run. Claude most likely says it has no such tool |
   | `/permissions` | One allow rule and one deny rule, both from your `settings.json` |
   | After the TOOL_B call, `cat ~/mcp-operations-debug.log` (added 2026-11, deepening) | At least one line, `everything call` |

5. Write down which numbered common mistake from `lesson.md` section 8 each fault matches. (For fault 4, see lesson section 8.)
6. One more question, to answer in writing: with the files exactly as the colleague wrote them, was anything **more** allowed than they intended, or only less? Explain using the order in which rules are checked.

Then compare your work with `solution.md`.

When you are finished, nothing needs removing with `claude mcp remove`: the server is project-scoped and lives only in this folder's `.mcp.json`.
