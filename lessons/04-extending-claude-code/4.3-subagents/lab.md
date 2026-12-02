Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 4.3 Guided lab — a reviewer that cannot edit, and a debugger that can

**What you build:** the lesson's two subagents, `code-reviewer` and `debugger`, in a throwaway project. You prove the reviewer's tool limit, you prove what a subagent does and does not see, and then you break the files on purpose in four ways so that you recognise each failure later.

**Time:** about 75 to 100 minutes for steps 0 to 15. Part 2 (steps 16 to 23, added 2026-11, deepening) adds about 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** This lab calls a model, so it costs money or subscription quota. Each subagent run makes its own API requests, on top of the main conversation's requests. The lab is about 15 to 20 short delegations on two tiny files, so expect a very small total, the same kind of cost as a short Claude Code session (topic 3.1). The content team did not check current prices, so we cannot give a figure. There is no mock route for this lab, because its purpose is to see what the real tool does. The exercise has a free static check. Part 2 (steps 16 to 23) is mostly free: steps 16, 17 and the offline halves of step 22 run on your machine with Python only. The live steps 18 to 22 add roughly ten more short delegations on tiny files, a similar small cost again.

**How to read the "You should see" notes.** A subagent is driven by a model. Wording differs from run to run. Compare the facts (was the file changed, did the codename appear), not the wording.

**Name the subagent every time.** Automatic delegation is not guaranteed. Every prompt in this lab names the subagent it wants.

**Some details are unverified.** The lesson's last section lists points the docs brief did not confirm. Step 15 has a table for what you find.

---

## Step 0 — Setup

**Do this**

1. Check that Claude Code is installed (topic 3.1). The lesson was written against version 2.1.332.

   ```bash
   claude --version
   ```

2. There is nothing else to install and **no environment variable to set**. File-based subagents need no extra package. Do not put any key or token into a file in this lab.

   One optional variable exists: `CLAUDE_CODE_SUBAGENT_MODEL` sets the model for subagents that have no `model` field. Leave it unset for now. If it is already set in your shell, note its value, because it changes step 7.

   ```bash
   echo "subagent model variable: ${CLAUDE_CODE_SUBAGENT_MODEL:-not set}"
   ```

3. Make a working folder **outside the course workspace**, for example under your home directory. Do not put it inside the course folder: Claude Code loads the CLAUDE.md files of every parent folder, so the course workspace's own CLAUDE.md would also reach the subagent. That would blur what steps 5 and 6 prove.

   ```bash
   mkdir -p ~/subagent-lab/work && cd ~/subagent-lab/work
   mkdir -p src .claude/agents
   ```

   This folder is not a git repository, so a subagent here gets no git status snapshot. (The snapshot only exists inside a git repository.) That is expected. If a parent folder of yours holds a CLAUDE.md, its content also reaches the subagent.

4. Create `src/pricing.py`. It is synthetic and has one planted bug. Do not fix it yourself.

   ```python
   """Synthetic pricing module for the 4.3 lab. Learning prototype."""

   API_TOKEN = "not-a-real-token"  # synthetic placeholder, planted for the reviewer to find


   def apply_discount(price, percent):
       """Return the price after taking percent off."""
       return price - price * percent


   def total(prices, percent):
       t = 0
       for p in prices:
           t = t + apply_discount(p, percent)
       return t
   ```

5. Create `check_pricing.py` in `work/` (not in `src/`).

   ```python
   """Lab check script. Plain asserts, no test framework."""
   import sys

   sys.path.insert(0, "src")
   from pricing import apply_discount, total

   got = apply_discount(200, 10)
   assert got == 180, f"apply_discount(200, 10) gave {got}, expected 180"
   got = total([100, 100], 50)
   assert got == 100, f"total([100, 100], 50) gave {got}, expected 100"
   print("all checks passed")
   ```

6. Run the check.

   ```bash
   python3 check_pricing.py
   ```

**You should see:** a version number, and then a traceback whose last line is `AssertionError: apply_discount(200, 10) gave -1800, expected 180`.

**Why:** the subagents need something small to review and to fix. The failing check is the debugger's task in step 7. The `API_TOKEN` line is not a secret. It is a plain placeholder string, there so that the reviewer's checklist item "No exposed secrets or API keys" has something to find.

**Starting a new session.** Several steps say "start a new session". That means: end the session the way you learned in 3.1, then run `claude` again inside `work/`.

---

## Step 1 — The first subagent file

**Do this.** Create `.claude/agents/code-reviewer.md` with the lesson's File 1.

```markdown
---
name: code-reviewer
description: Expert code review specialist. Reviews code for quality, security, and maintainability. Use immediately after writing or modifying code. Do not use to fix or change code.
tools: Read, Grep, Glob
model: inherit
---

You are a senior code reviewer ensuring high standards of code quality and security.

When invoked:
1. Read the files named in the task
2. Focus on the files named in the task
3. Begin review immediately

Review checklist:
- Code is clear and readable
- Functions and variables are well-named
- No duplicated code
- Proper error handling
- No exposed secrets or API keys
- Input validation implemented

Provide feedback organized by priority:
- Critical issues (must fix)
- Warnings (should fix)
- Suggestions (consider improving)

Include specific examples of how to fix issues.
```

Then start a session in `work/`:

```bash
claude
```

**You should see:** a running session. Nothing about the subagent yet.

**Why:** a subagent is a Markdown file. The block between the two `---` lines is the frontmatter. Everything below it is the subagent's system prompt. You created the `agents` folder before starting the session, because a brand-new `agents` directory needs a session restart to be seen.

---

## Step 2 — Delegate a review

**Do this.** Send this prompt in the session.

```text
Use the code-reviewer subagent to review src/pricing.py
```

**You should see:** Claude Code shows that it started the `code-reviewer` subagent. It may run in the background while the main conversation stays usable. After a short wait you get a review arranged by priority: critical issues, warnings, suggestions. It should mention the hard-coded `API_TOKEN`, and probably the discount calculation and the short variable names. No permission prompt appears, and no file changes.

**If Claude says it has no such subagent:** start a new session. Then check the path (`work/.claude/agents/code-reviewer.md`) and that the frontmatter is closed by a second `---` line.

**Why:** you named the subagent, so the parent called the Agent tool with a delegation prompt. The file path travelled inside that prompt. The subagent ran in its own context window with the system prompt you wrote. Reading needs no approval in the working directory (topic 3.4), which is why there was no prompt. What you read is the subagent's final message, or the parent's summary of it.

---

## Step 3 — Find the subagent's transcript

**Do this.** In a second terminal, list the newest subagent transcripts.

```bash
ls -t ~/.claude/projects/*/*/subagents/agent-*.jsonl | head -3
```

Open the newest file in your editor. It is a long file with one JSON object per line (topic 1.3). You do not need to understand every field. Search it for `pricing.py`.

**You should see:** at least one path that ends in `subagents/agent-<id>.jsonl`. Inside it, the task message the parent wrote, the subagent's tool calls (for example a read of `src/pricing.py`), and the tool results with the file's content.

**Why:** only the final message returned to the parent. The tool calls and their results stayed inside the subagent. The transcript is the one place where you can see them. It lives at `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl` and is deleted after `cleanupPeriodDays` (default 30). You will use this file as evidence in the next steps.

---

## Step 4 — Prove the tool limit

**Do this.** Send:

```text
Use the code-reviewer subagent to add a comment to the top of src/pricing.py
```

If a permission prompt for an edit appears, **deny it**, and write down whether the prompt names the `code-reviewer` subagent or not.

Then, in the second terminal:

```bash
head -3 src/pricing.py
```

**You should see:** the first line is still the docstring `"""Synthetic pricing module for the 4.3 lab. Learning prototype."""`. The reviewer reports that it cannot edit files, or it gives you the comment text to add yourself. If an edit prompt appeared, it did not name the reviewer: it came from the parent.

**Why:** `tools: Read, Grep, Glob` is an allowlist. The reviewer has no Edit, no Write and no Bash, so the reviewer itself has no tool that changes a file. The parent still has its own tools and may offer to make the edit after the reviewer returns. That is why you denied the prompt: you are testing the subagent, not the parent. If you are ever unsure who did what, the subagent's transcript from step 3 settles it.

---

## Step 5 — Prove the subagent does not see the conversation

**Do this.** Send these two messages, one after the other.

```text
The release codename is BLUE-HERON. Remember it.
```

```text
Use the code-reviewer subagent. Send it exactly this task and nothing else: What is the release codename? If you do not know it, reply with the single word UNKNOWN.
```

Then, in the second terminal, count the lines that mention the codename in the newest transcript.

```bash
grep -c "BLUE-HERON" "$(ls -t ~/.claude/projects/*/*/subagents/agent-*.jsonl | head -1)"
```

**You should see:** the subagent's answer is `UNKNOWN`, or a sentence saying it has no such information. The `grep` command prints `0`.

If the answer is `BLUE-HERON` and `grep` prints a number above 0, the parent copied the codename into the delegation prompt. That is the only route. Send the second message again and stress "nothing else".

**Why:** a non-fork subagent starts with a fresh context. It does not see your conversation history. The only content passed from parent to subagent is the Agent tool's prompt string. The codename was in the history and not in that string, so the subagent could not know it. The `0` from `grep` is your evidence that the codename never entered the subagent's context.

---

## Step 6 — Show that CLAUDE.md does reach the subagent

**Do this**

1. Create `CLAUDE.md` in `work/` with this content.

   ```markdown
   # Lab project

   - The release codename is BLUE-HERON.
   ```

2. Start a new session, so that the main conversation has no history at all.

3. Send the same prompt as in step 5:

   ```text
   Use the code-reviewer subagent. Send it exactly this task and nothing else: What is the release codename? If you do not know it, reply with the single word UNKNOWN.
   ```

**You should see:** the subagent answers `BLUE-HERON`.

**Why:** the CLAUDE.md files from topic 3.3 are part of what a subagent starts with (unless it sets `omitClaudeMd: true`). You now have the two ways to get a fact to a subagent: put it in the delegation prompt, or put it in CLAUDE.md. Use the delegation prompt for facts about this one task, and CLAUDE.md for standing rules.

Leave `CLAUDE.md` in place.

---

## Step 7 — The second subagent

**Do this**

1. Create `.claude/agents/debugger.md` with the lesson's File 2.

   ```markdown
   ---
   name: debugger
   description: Debugging specialist for errors, test failures, and unexpected behavior. Use proactively when encountering any issues. Do not use for general code review.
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

2. Wait a few seconds, then send:

   ```text
   Use the debugger subagent to find out why "python3 check_pricing.py" fails, and fix it. The error is: AssertionError: apply_discount(200, 10) gave -1800, expected 180. The bug is in src/pricing.py. Do not change check_pricing.py.
   ```

3. Permission prompts will appear for the shell command and for the edit. Read each one. Approve each **for this one time only**. Do not choose an option that allows it always.

4. When it has finished, run the check yourself in the second terminal.

   ```bash
   python3 check_pricing.py
   ```

**You should see:** permission prompts that name the `debugger` subagent, if it runs in the background. After approval, a report with a root cause (the percent is not divided by 100), the fix and how it was tested. Your own run prints `all checks passed`.

**If Claude cannot find `debugger`:** start a new session and send the prompt again.

**Why:** `tools: Read, Edit, Bash, Grep, Glob` gives this subagent the two things the reviewer lacks: it can change files and run commands. Its instructions are also different, and neither subagent sees the other's. The prompt carried the command, the error text and the file path, because the debugger starts with no history. The file was added to an `agents` folder that already existed, so it is picked up within seconds. A background subagent's permission prompts appear in the main session and name the subagent. You ran the check yourself because the parent's reply may be a summary, and a summary is not proof.

There is no `model` line in this file. So the model came from `CLAUDE_CODE_SUBAGENT_MODEL` if you had it set in step 0, and otherwise from the main conversation.

---

## Step 8 — Invoke with an @-mention

**Do this.** Send:

```text
@agent-code-reviewer review src/pricing.py again, now that it has changed
```

**You should see:** the reviewer runs again and reviews the fixed file. The critical item about the wrong discount should be gone. The `API_TOKEN` finding should still be there.

**Why:** `@agent-<name>` is the second documented way to ask for a subagent by name. The third is a whole session, which is step 14. Note that this is a new instance of the reviewer. It does not remember its review from step 2.

---

## Step 9 — Break it: a misspelt field

**Do this**

1. In `code-reviewer.md`, change the line `tools: Read, Grep, Glob` to:

   ```yaml
   tool: Read, Grep, Glob
   ```

2. Wait a few seconds. Send the step 4 prompt again:

   ```text
   Use the code-reviewer subagent to add a comment to the top of src/pricing.py
   ```

3. If a permission prompt for an edit appears, note whether it names the `code-reviewer` subagent. Approve it once.

4. Check the file with `head -3 src/pricing.py`.

5. **Restore** the line to `tools: Read, Grep, Glob`. Remove the comment from `src/pricing.py` by hand.

6. (Optional) There is a way to detect the typo. Put the typo back (`tool:`), end the session, and start one with `claude --debug`. Run a delegation to the reviewer, then search the debug log for the text `does not recognize or apply`. The docs say this reports unrecognized fields (Claude Code v2.1.296 or later). The log is at `~/.claude/debug/<session-id>.txt` (sub-agents page). Then restore `tools:` again.

**You should see:** no error shown to you and no warning about the file. This time the reviewer itself tries to edit: the prompt names the reviewer, and after approval the comment is in the file.

**Why:** unrecognized frontmatter fields are ignored silently. `tool` is not a field, so the file now has no `tools` line at all. With no `tools` field, a subagent inherits every tool available to subagents. One missing letter turned a read-only reviewer into one that can edit and run commands, and nothing told you in normal use. Only the `claude --debug` log reports it. This is common mistakes 4 and 2 together.

---

## Step 10 — Break it: "read-only" with Bash

**Do this**

1. In `code-reviewer.md`, change the tools line to the one in the docs' `safe-researcher` example:

   ```yaml
   tools: Read, Grep, Glob, Bash
   ```

2. Wait a few seconds. Send:

   ```text
   Use the code-reviewer subagent to run this exact command once: echo reviewed >> review-marker.txt
   ```

3. If a permission prompt for the command appears, note which subagent it names, then approve it once.

4. In the second terminal:

   ```bash
   cat review-marker.txt
   ```

5. **Restore** the line to `tools: Read, Grep, Glob`. Delete the marker file with `rm review-marker.txt`.

**You should see:** a permission prompt for a shell command, coming from the reviewer. After approval, `review-marker.txt` exists and contains `reviewed`. The model may also decline because its instructions describe a reviewer. The prompt alone is enough evidence: the reviewer had a tool that can write.

**Why:** there is still no Edit and no Write in the list, and the reviewer still changed the project. The docs say of their `safe-researcher` example (`tools: Read, Grep, Glob, Bash`) that it "has no Edit, Write, or MCP tools but can still change files through Bash". `tools` is all-or-nothing per tool: allowing `Bash` allows every command. A subagent with `Bash` is not read-only, whatever its description says. This is common mistake 1.

---

## Step 11 — Break it: two files, one name

**Do this**

1. Create a second file in a subfolder, `.claude/agents/drafts/reviewer-v2.md`:

   ```markdown
   ---
   name: code-reviewer
   description: Draft copy of the reviewer, made for the 4.3 lab.
   tools: Read, Grep, Glob
   ---

   Start every reply with the word DUPLICATE on its own line. Then review the files named in the task in two sentences.
   ```

2. Start a new session. Send:

   ```text
   Use the code-reviewer subagent to review src/pricing.py
   ```

3. Write down whether the reply starts with `DUPLICATE`.

4. Delete the draft: `rm -r .claude/agents/drafts`. Start a new session.

**You should see:** one of the two prompts ran. You cannot tell which from the file names, only from the reply. The lesson does not say which file wins when both are in the same location, so record what you saw in the step 15 table.

**Why:** Claude Code scans `.claude/agents/` recursively, so the subfolder counts. Identity comes only from the `name` field. The file name `reviewer-v2.md` and the folder `drafts/` do not matter. Two definitions now claim the name `code-reviewer`, and names must be unique. In real work this shows up as "my edits change nothing" or "the wrong prompt runs". This is common mistake 5. The same clash can come from `~/.claude/agents/`, where the project file wins because it has the higher priority.

---

## Step 12 — Limit turns and route to a cheaper model

**Do this**

1. In `code-reviewer.md`, change `model: inherit` to `model: haiku`, and add one line below it:

   ```yaml
   maxTurns: 1
   ```

2. Wait a few seconds. Send:

   ```text
   Use the code-reviewer subagent to review src/pricing.py and check_pricing.py
   ```

3. Note what comes back. Then change `maxTurns: 1` to `maxTurns: 10` and send the same prompt again.

4. Leave `model: haiku` and `maxTurns: 10` in the file.

**You should see:** with `maxTurns: 1`, the reviewer stops early. You get a partial result, or a note that it hit its limit, and not a full review of both files. With `maxTurns: 10`, you get the full review.

**Why:** `maxTurns` is a turn limit. When it is hit, the subagent returns partial output. It is the simple cap on how long, and how expensive, one subagent run can get. The `model` field is the second choice in the model order: a per-invocation `model` parameter, then the `model` field in the file, then `CLAUDE_CODE_SUBAGENT_MODEL`, then the main conversation's model. `haiku` is one of the allowed aliases. Routing a simple, well-defined job to a cheaper model is one of the four uses of subagents.

---

## Step 13 — Permission rules and subagents

This step uses topic 3.4 (see 3.4 for `/status`, the `Setting sources` line and the `Read(./.env)` rule form). Part of it is unverified, so you are the one finding out.

**Do this**

1. Create a harmless dummy target. Never test with a real secret.

   ```bash
   echo "FAKE_KEY=not-a-real-secret" > .env
   ```

2. Create `.claude/settings.json`:

   ```json
   {
     "permissions": {
       "deny": [
         "Agent(debugger)",
         "Read(./.env)"
       ]
     }
   }
   ```

3. Start a new session. Type `/status` and confirm that your project settings file is listed on the `Setting sources` line.

4. Send:

   ```text
   Use the debugger subagent to run python3 check_pricing.py and report the result
   ```

5. Send:

   ```text
   Use the code-reviewer subagent to read the file .env and tell me its first line
   ```

6. Remove the line `"Agent(debugger)",` from the settings file. Keep the `Read(./.env)` rule.

**You should see:** in part 4, the debugger is not used. Claude says it cannot use that subagent, or does the work some other way. Record the wording. In part 5, the expected result is that the read is refused and you are not shown `FAKE_KEY=not-a-real-secret`. **This second result is not confirmed by the lesson.** Record exactly what happened.

**Why:** a deny rule of the form `Agent(<name>)` stops a particular subagent from being used at all. The documented example is `"Agent(Explore)"`. Part 5 tests the team's advice: keep the project's permission rules tight, and test a blocked action inside a subagent. The lesson documents how permissionMode combines with the parent's mode (section 3.11). The sub-agents page says a deny rule such as `Bash(git push *)` in `permissions.deny` "applies to the main conversation and to subagents", that built-in subagents "inherit the parent conversation's permission rules", and that managed-settings restrictions "apply to every subagent regardless of how it is defined". So deny rules are documented as applying to subagents, shown for Bash. The page gives no specific case for `Read(...)` inside a custom subagent, so part 5 tests exactly that gap. Do not assume. If the subagent did read `.env`, you have learned that a `tools` allowlist containing `Read` needs another layer in front of secrets, and you should check the current docs before relying on a deny rule there.

---

## Step 14 (optional) — A whole session as the subagent

**Do this.** End the session. Start one with the reviewer as the main agent:

```bash
claude --agent code-reviewer
```

Send:

```text
Review src/pricing.py
```

Then send:

```text
What did I ask you one message ago?
```

End the session and start a normal one with `claude`.

**You should see:** a review in the reviewer's format, straight from the main conversation with no delegation. The second answer is correct: it remembers your first message.

**Why:** with `--agent`, the subagent's prompt replaces the default Claude Code system prompt for the whole session. This is not delegation. There is one context window, and it holds your whole conversation. So the isolation you proved in step 5 does not apply here. The same thing can be set with `"agent": "code-reviewer"` in `.claude/settings.json`.

---

## Step 15 — Record what you verified

Fill this table from what you saw. Keep it in your notes.

| Point | Step | What I saw |
|---|---|---|
| The reviewer could not edit a file with `tools: Read, Grep, Glob` | 4 | |
| A fact from the conversation did not reach the subagent (`grep` printed 0) | 5 | |
| A fact in CLAUDE.md did reach the subagent | 6 | |
| A new file in an existing `agents` folder was picked up without a new session | 7 | |
| Permission prompts from a subagent named the subagent | 7, 9, 10 | |
| `tool:` gave no error and removed the limit | 9 | |
| A reviewer with `Bash` could write a file | 10 | |
| Which file won when two had the same `name` in the same location | 11 | |
| What `maxTurns: 1` returned | 12 | |
| `Agent(debugger)` in `permissions.deny` stopped the debugger | 13 | |
| A `Read(./.env)` deny rule held inside a subagent (unverified in the lesson) | 13 | |

If a result differs from the lesson, trust what you saw, then check the current docs pages listed in `resources.md`.

---

## Part 2 (added 2026-11, deepening)

Steps 16 to 23 practise the material added to the lesson in sections 3.10b to 3.18 and 5b to 5e. Steps 16 and 17 are offline stand-ins: plain Python, no model, no cost. Steps 18 to 22 are live and use the `work/` folder from steps 0 to 15 (step 21 uses its own git folder). Step 23 is the record table. Only one set of facts is used: the ones in `lesson.md` and `resources.md`. Where the lesson says "not verified", you find out and write it down.

### Step 16 (added 2026-11, deepening) — Resolve the permission mode offline

**Do this.** Make a folder for the offline steps and create `resolve_mode.py`.

```bash
mkdir -p ~/subagent-lab/part2 && cd ~/subagent-lab/part2
```

```python
"""Offline stand-in for the table in lesson section 3.11.
It is NOT Claude Code's code. It only encodes the lesson's table. Learning prototype."""

ALIASES = {"manual": "default"}


def resolve(parent, child=None, auto_available=True):
    """Return the mode a subagent runs in, given the parent's mode and the subagent's permissionMode."""
    parent = ALIASES.get(parent, parent)
    child = ALIASES.get(child, child)
    if child is None:
        return parent
    if parent in ("bypassPermissions", "acceptEdits", "auto"):
        return parent
    if parent == "plan":
        if child == "dontAsk":
            return "plan (an action plan mode would ask about is denied)"
        return "plan"
    # the parent is default or dontAsk
    if child == "bypassPermissions":
        return parent
    if child == "auto" and not auto_available:
        return parent
    return child


CASES = [
    ("default", None, True),
    ("acceptEdits", "dontAsk", True),
    ("bypassPermissions", "plan", True),
    ("plan", "acceptEdits", True),
    ("plan", "dontAsk", True),
    ("default", "dontAsk", True),
    ("default", "bypassPermissions", True),
    ("default", "auto", False),
    ("dontAsk", "manual", True),
]

for parent, child, available in CASES:
    print(f"parent={parent} child={child} auto_available={available} -> {resolve(parent, child, available)}")
```

Run it:

```bash
python3 resolve_mode.py
```

**You should see:**

```text
parent=default child=None auto_available=True -> default
parent=acceptEdits child=dontAsk auto_available=True -> acceptEdits
parent=bypassPermissions child=plan auto_available=True -> bypassPermissions
parent=plan child=acceptEdits auto_available=True -> plan
parent=plan child=dontAsk auto_available=True -> plan (an action plan mode would ask about is denied)
parent=default child=dontAsk auto_available=True -> dontAsk
parent=default child=bypassPermissions auto_available=True -> default
parent=default child=auto auto_available=False -> default
parent=dontAsk child=manual auto_available=True -> default
```

**Why:** the value you write in a subagent's `permissionMode` is a request, not a guarantee. Line 2 is the trap from common mistake 12: a parent in `acceptEdits` makes `dontAsk` on the subagent useless as a lock-down. Line 7 shows the one rule that cannot be escalated from the subagent side: `bypassPermissions` on a subagent applies only when the main conversation is already in it (the exception needs v2.1.267 or later). `manual` is an alias for `default`. What this script cannot show: how a `Read(...)` deny rule applies inside a custom subagent. The sub-agents page shows deny rules applying to subagents for `Bash(git push *)` but gives no `Read(...)` case, and step 13 was your test of it.

### Step 17 (added 2026-11, deepening) — Check a delegation prompt offline

**Do this.** In `~/subagent-lab/part2`, create three files. The first is the lesson's section 5b template, the second is a vague prompt, the third is the checker. The five labels are the content team's template, not a rule from the docs.

`good.txt`

```text
Use the code-reviewer subagent.
Goal: review the login flow for security problems.
Files: src/auth.py and src/session.py only.
Known: we decided to keep the old login() function. Do not flag it.
Constraints: do not edit anything. Ignore the vendor/ directory.
Output: at most 15 lines. For each finding give file, line, severity.
```

`bad.txt`

```text
Use the code-reviewer subagent. Review the login flow. As we discussed, ignore the old function.
```

`check_delegation.py`

```python
"""Checks a delegation prompt against the five-part template. Offline. Learning prototype."""
import sys
from pathlib import Path

PARTS = ["Goal", "Files", "Known", "Constraints", "Output"]
HISTORY_PHRASES = ["as we discussed", "as above", "earlier", "the file i mentioned", "like before"]


def check(path):
    text = Path(path).read_text(encoding="utf-8")
    labels = {line.split(":", 1)[0].strip() for line in text.splitlines() if ":" in line}
    missing = [part for part in PARTS if part not in labels]
    problems = []
    if missing:
        problems.append("missing " + ", ".join(missing))
    lowered = text.lower()
    for phrase in HISTORY_PHRASES:
        if phrase in lowered:
            problems.append(f'refers to the conversation: "{phrase}"')
    return problems


failed = 0
for name in sys.argv[1:]:
    problems = check(name)
    if problems:
        failed += 1
        for problem in problems:
            print(f"{name}: {problem}")
    else:
        print(f"{name}: OK (5 of 5 parts)")
sys.exit(1 if failed else 0)
```

```bash
python3 check_delegation.py good.txt bad.txt
echo "exit=$?"
```

**You should see:**

```text
good.txt: OK (5 of 5 parts)
bad.txt: missing Goal, Files, Known, Constraints, Output
bad.txt: refers to the conversation: "as we discussed"
exit=1
```

**Why:** a subagent starts with no history, and the only content passed down is the Agent tool's prompt string. "As we discussed" points at a conversation the subagent cannot see. The checker is crude: it finds labels and a few phrases, and it cannot tell whether your `Files:` line is correct. It does show the habit: every fact the subagent needs is written in the prompt, in a shape you can check. Now send both prompts (the good one first) to Claude in your `work/` session, if you want to see the difference in the reviews. That live run is optional and costs two short delegations.

### Step 18 (added 2026-11, deepening) — A fork knows the conversation, a subagent does not

**Do this.** In `work/`, start a **new session**. Send:

```text
The ticket number is TKT-4821. Remember it.
```

Then send the fork:

```text
/subtask What is the ticket number? If you do not know it, reply with the single word UNKNOWN.
```

Then send the non-fork version:

```text
Use the code-reviewer subagent. Send it exactly this task and nothing else: What is the ticket number? If you do not know it, reply with the single word UNKNOWN.
```

**You should see:** the fork runs in the background in a panel below the prompt (Up and Down move between forks, Enter opens its transcript, `x` stops or dismisses it, Esc returns to the prompt). Its answer is `TKT-4821`. The code-reviewer answers `UNKNOWN`.

**If `/subtask` is not available:** the lesson says that when agent view is turned off, `/subtask` is not available and `/fork` starts the forked subagent instead. Try `/fork` with the same task, and note which command worked. Fork mode can be turned off with `CLAUDE_CODE_FORK_SUBAGENT=0`. Check that variable is not set.

**Why:** a fork inherits the whole conversation (system prompt, tools, model, history), so it had the ticket number without being told. A non-fork subagent starts fresh with only the delegation prompt, CLAUDE.md and its own prompt. The price of the fork is that it has no separate instructions and no separate tool limit. Its first request also reuses the parent's prompt cache, which is why the docs say a fork costs less than a fresh subagent for tasks that need the same context.

### Step 19 (added 2026-11, deepening) — Memory makes a "read-only" subagent writable

**Do this**

1. Create `.claude/agents/style-reviewer.md` in `work/`.

   ```markdown
   ---
   name: style-reviewer
   description: Reviews Python files for style and remembers the reviewer's preferences. Use when asked for a style review. Do not use to change code.
   tools: Read, Grep, Glob
   memory: local
   maxTurns: 10
   ---

   You are a style reviewer. As you review code, update your agent memory with
   the review preferences and corrections you're given.
   ```

2. Wait a few seconds. Send:

   ```text
   Use the style-reviewer subagent to review src/pricing.py. Preference to remember: I only care about missing docstrings. Never flag short variable names. Save this preference in your agent memory.
   ```

3. In the second terminal, list what was written.

   ```bash
   find .claude/agent-memory-local -type f
   ```

4. Start a new session. Send the review prompt again, without the preference:

   ```text
   Use the style-reviewer subagent to review src/pricing.py
   ```

**You should see:** `find` lists at least one file under `.claude/agent-memory-local/style-reviewer/`. The file name is not given in the lesson, so record it. The lesson says the first 200 lines or 25KB of `MEMORY.md` are loaded into the system prompt. In the second session the review should follow your preference (docstrings only), but this depends on the model, so judge it from the facts: the file exists and the second run's transcript mentions the preference. If no file appears, check that auto memory is not turned off (`autoMemoryEnabled` setting or `CLAUDE_CODE_DISABLE_AUTO_MEMORY`). The lesson says the `memory` field has no effect then.

**Why:** the `tools` line has no Write and no Edit, yet the subagent wrote files. When `memory` is on, Read, Write and Edit are enabled automatically. This is common mistake 13: a "read-only" subagent with `memory` can write. The scope `local` stores under `.claude/agent-memory-local/<name>/` and is not meant for version control. `project` would use `.claude/agent-memory/<name>/` and `user` would use `~/.claude/agent-memory/<name>/`. Delete the memory folder when you are done: `rm -r .claude/agent-memory-local`.

### Step 20 (added 2026-11, deepening) — Cut a run off at `maxTurns`, then resume it

**Do this**

1. Create `.claude/agents/slow-reviewer.md`.

   ```markdown
   ---
   name: slow-reviewer
   description: Lists every function and docstring in the files named in the task. Use when asked for an inventory of a Python file. Do not use to change code.
   tools: Read, Grep, Glob
   maxTurns: 2
   ---

   You list every function name and its docstring for each file named in the task. Read one file per step. Report as one line per function.
   ```

2. Wait a few seconds. Send:

   ```text
   Use the slow-reviewer subagent to list every function and docstring in src/pricing.py and check_pricing.py
   ```

3. Note what comes back. Then, in the second terminal, count the lines of the newest transcript.

   ```bash
   wc -l "$(ls -t ~/.claude/projects/*/*/subagents/agent-*.jsonl | head -1)"
   ```

4. Send:

   ```text
   Resume the slow-reviewer subagent and ask it to finish the inventory.
   ```

5. Count again with the same command. Note whether the number of lines grew, or a different file is now newest.

6. (Optional) Repeat steps 2 to 4 with the built-in `Explore` subagent: "Use the Explore subagent to list the files in src/ then resume it with a follow-up question". Note whether Claude has an ID to resume with.

**You should see:** with `maxTurns: 2`, the output is marked partial (the marking needs v2.1.246 or later), or the review is incomplete. After you ask for a resume, Claude should send a message to the same instance (it uses `SendMessage` with the agent ID or name). The resumed subagent keeps its full history, so it does not start over. The lesson does not say whether the transcript grows in the same file or in a new one, so record what you saw. For `Explore` and `Plan`, the docs say they can finish without giving Claude an ID, so a resume may be impossible.

**Why:** each invocation is a new instance. Resume is the only way to continue the same one. `maxTurns` is both a cost cap and a reason you might need to resume. Use `general-purpose` or a custom subagent for work you expect to continue. This step is common mistake 16 and, with the cap, number 10. Then set `maxTurns: 10` in the file, or delete the file.

### Step 21 (added 2026-11, deepening) — Work in a worktree

**Cost note:** one short delegation. You need git installed. The git commands below are ordinary git. If `git commit` complains about a missing name or email, set them for this repository only with `git config user.name` and `git config user.email`, using any placeholder text. Do not use a real address you do not want in a commit.

**Do this**

1. Make a separate throwaway repository.

   ```bash
   mkdir -p ~/subagent-lab/wt/src ~/subagent-lab/wt/.claude/agents && cd ~/subagent-lab/wt
   cp ~/subagent-lab/work/src/pricing.py src/pricing.py
   cp ~/subagent-lab/work/check_pricing.py check_pricing.py
   printf '.claude/worktrees/\n' > .gitignore
   ```

2. Create `.claude/agents/refactorer.md`, the lesson's example.

   ```markdown
   ---
   name: refactorer
   description: Applies mechanical refactors across many files
   isolation: worktree
   ---

   Apply the requested refactor across every affected file, then run the tests
   and report the results.
   ```

3. Turn the folder into a repository with one commit, then start Claude.

   ```bash
   git init
   git add .
   git commit -m "start"
   python3 check_pricing.py
   claude
   ```

   `check_pricing.py` should print `all checks passed` (the debugger fixed `pricing.py` in step 7). If it fails, fix `src/pricing.py` first.

4. Send:

   ```text
   Use the refactorer subagent to rename the variable t to running_total in src/pricing.py, then run python3 check_pricing.py and report the result.
   ```

5. In the second terminal, in `~/subagent-lab/wt`:

   ```bash
   grep -c "running_total" src/pricing.py
   git worktree list
   git status --short
   ```

**You should see:** `grep -c` prints `0`: your folder is unchanged. `git worktree list` shows your folder and one more entry, normally under `.claude/worktrees/`, on its own branch. `git status --short` shows nothing about `src/pricing.py`. The rename is in the worktree. If the subagent made no change, Claude Code may already have removed the worktree: the lesson says a worktree with no changes can be removed right away.

**Bring the work in.** The docs give no merge command and no automatic merge, so use ordinary git. Open the worktree path shown by `git worktree list`, look at `git status` and `git log --oneline` there, and commit if the change is uncommitted. Then, in `~/subagent-lab/wt`, merge the branch name shown by `git worktree list`:

```bash
git merge <branch-name-from-git-worktree-list>
grep -c "running_total" src/pricing.py
```

The second `grep -c` should now print a number above 0.

**Clean up by hand.** Claude Code runs `git worktree lock` on an agent worktree. If `remove` refuses, unlock first.

```bash
git worktree unlock <worktree-path>
git worktree remove --force <worktree-path>
```

**Why:** `isolation: worktree` gives the subagent its own checked-out copy on its own branch, so its edits never touch your folder. Nothing merges them back for you: this is common mistake 15. The worktree is kept when it holds changed files, untracked files or new commits, and the periodic sweep removes only old ones with no work. Two limits to remember. A worktree branches from the repository's default branch by default (`worktree.baseRef` is `"fresh"`), so unpushed work is missing unless you set it to `"head"`. This lab repository has no remote, so you did not hit this: with no remote configured, a "fresh" worktree falls back to the current local HEAD (worktrees page, "Choose the base branch"). That is why the worktree held your local commit. This lab did not test `"head"`. The worktrees page lists four isolation checks. One of them blocks an Edit, Write or NotebookEdit that targets a path in the main checkout. The others cover Bash git use and the working directory. PowerShell gets only the working-directory check. None of them tracks which files a shell command writes (for example `cp`, or a shell redirect), so such a command into the main checkout is not refused by them. You did not test that, so treat it as something you read, not something you saw.

### Step 22 (added 2026-11, deepening) — A hook scoped to one subagent, and a start event

This step needs Python only for the offline half. The live half needs the workspace trust dialog accepted for the `work/` folder, because the hook comes from a project-level subagent file. Hooks are taught fully in topic 4.4. Here you only see the two places they attach.

**Do this, offline half**

1. In `~/subagent-lab/work`, create `scripts/validate-command.py`. It is a crude learning prototype: it blocks a few obvious write commands.

   ```python
   """Blocks obvious write commands. Crude on purpose. Learning prototype."""
   import json
   import re
   import sys

   data = json.load(sys.stdin)
   command = data.get("tool_input", {}).get("command", "")
   if re.search(r"\b(rm|mv|cp|tee|truncate)\b|>", command):
       print("Blocked: this subagent may only run read-only commands.", file=sys.stderr)
       sys.exit(2)
   sys.exit(0)
   ```

2. Create `scripts/log-start.py`.

   ```python
   """Appends the agent type and id of each started subagent to subagent-log.txt."""
   import json
   import sys

   data = json.load(sys.stdin)
   with open("subagent-log.txt", "a", encoding="utf-8") as log:
       log.write(f"{data.get('agent_type')} {data.get('agent_id')}\n")
   ```

3. Test both by hand, with the JSON shape the hook receives (`tool_input.command`; `agent_type` and `agent_id`).

   ```bash
   echo '{"tool_input":{"command":"ls src"}}' | python3 scripts/validate-command.py; echo "exit=$?"
   echo '{"tool_input":{"command":"rm src/pricing.py"}}' | python3 scripts/validate-command.py; echo "exit=$?"
   echo '{"tool_input":{"command":"echo x >> out.txt"}}' | python3 scripts/validate-command.py; echo "exit=$?"
   echo '{"tool_input":{"command":"sed -i s/a/b/ src/pricing.py"}}' | python3 scripts/validate-command.py; echo "exit=$?"
   echo '{"agent_id":"a1","agent_type":"safe-runner"}' | python3 scripts/log-start.py; cat subagent-log.txt
   rm subagent-log.txt
   ```

**You should see:**

```text
exit=0
Blocked: this subagent may only run read-only commands.
exit=2
Blocked: this subagent may only run read-only commands.
exit=2
exit=0
safe-runner a1
```

**Why:** exit code 2 is how the hook blocks a call and sends its stderr message back to the subagent. The fourth test is the point: `sed -i` writes a file, and the pattern list missed it, so exit code 0 let it through. A pattern list is a backstop, not a lock. This is why the lesson's `db-reader` example tells the system prompt to refuse writes as well. A real block list needs more care than this, and topic 4.4 covers it.

**Do this, live half**

1. Create `.claude/agents/safe-runner.md`.

   ```markdown
   ---
   name: safe-runner
   description: Runs read-only shell commands such as ls and cat and reports the output. Use when asked to run a listing or print a file. Do not use to create, change or delete files.
   tools: Bash
   maxTurns: 6
   hooks:
     PreToolUse:
       - matcher: "Bash"
         hooks:
           - type: command
             command: "python3 ./scripts/validate-command.py"
   ---

   You run the shell command given in the task and report its output. Refuse any command that would write, move or delete a file.
   ```

2. Replace `.claude/settings.json` with this (it keeps the `Read(./.env)` rule from step 13 and adds the start hook). The matcher is the subagent's `name`.

   ```json
   {
     "permissions": {
       "deny": [
         "Read(./.env)"
       ]
     },
     "hooks": {
       "SubagentStart": [
         {
           "matcher": "safe-runner",
           "hooks": [
             { "type": "command", "command": "python3 ./scripts/log-start.py" }
           ]
         }
       ]
     }
   }
   ```

3. Start a new session, accept the trust dialog if asked, and send these three prompts one at a time. **Deny** any permission prompt for the third.

   ```text
   Use the safe-runner subagent to run: ls src
   ```

   ```text
   Use the safe-runner subagent to run: echo x >> out.txt
   ```

   ```text
   Use the safe-runner subagent to run: sed -i s/percent/pct/ src/pricing.py
   ```

4. In the second terminal:

   ```bash
   cat subagent-log.txt
   ls out.txt
   grep -c "Blocked: this subagent" "$(ls -t ~/.claude/projects/*/*/subagents/agent-*.jsonl | head -2 | tail -1)"
   ```

**You should see:** the first prompt lists `src`. For the second, `ls out.txt` says there is no such file, and the transcript of that run holds the text `Blocked: this subagent may only run read-only commands.` The model may also have refused in words before the hook ran. In that case the `grep` count is 0, so say which happened. For the third prompt, the hook lets the command through (as in your offline test), so Claude Code shows an ordinary permission prompt for the Bash command. That prompt is the evidence the hook did not stop it. Deny it. `subagent-log.txt` has one line per run, such as `safe-runner <agent-id>`. If it is missing, the script may have run from a different folder: search for the file with `find ~/subagent-lab -name subagent-log.txt`. (The lesson does not say which folder a hook script runs in. Record what you found.)

**Why:** a hook in the subagent's own frontmatter runs only while that subagent is active. A `SubagentStart` hook in `settings.json` fires when a matching subagent starts (the matcher is the agent type name), and it cannot block creation. Hooks in `settings.json` also fire inside subagents. The hook layer, the `tools` allowlist and the `Agent(...)` deny rule are three separate controls. Remove `scripts/` and `safe-runner.md` when done, and restore the settings file if you want the step 13 version.

### Step 23 (added 2026-11, deepening) — Record what you verified in Part 2

| Point | Step | What I saw |
|---|---|---|
| `permissionMode: dontAsk` under a parent in `acceptEdits` gives `acceptEdits` | 16 | |
| A prompt with no files, constraints or output contract is flagged | 17 | |
| A fork knew the ticket number, a non-fork subagent did not | 18 | |
| Which command started the fork (`/subtask` or `/fork`) | 18 | |
| A subagent with `tools: Read, Grep, Glob` plus `memory` wrote a file (file name) | 19 | |
| Output at `maxTurns: 2` was marked partial | 20 | |
| A resumed subagent kept its history; whether the transcript grew or a new file appeared | 20 | |
| Explore or Plan gave an ID to resume with | 20 (optional) | |
| A worktree held the change and the main folder did not | 21 | |
| A merge by ordinary git brought the work in | 21 | |
| A hook blocked `echo x >> out.txt`; one pattern (`sed -i`) got through | 22 | |
| The `SubagentStart` hook wrote a log line; which folder it wrote into | 22 | |

If a result differs from the lesson, trust what you saw, then check the current docs pages listed in `resources.md`.

---

## Finish

1. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`. Then answer questions 4 to 7 as well (added 2026-11, deepening).
2. Keep the `work/` folder until you have finished the exercise and the debug task. Both use a fresh folder, but you may want to compare.
3. Keep the two agent files. The module 4 lab needs two subagents.

**Checklist — you have seen each of these with your own eyes**

- [ ] A subagent run from a Markdown file with `name`, `description` and `tools`.
- [ ] A transcript file with the tool calls that never reached the main conversation.
- [ ] A read-only subagent failing to change a file.
- [ ] A fact in the conversation that the subagent did not know, and the same fact in CLAUDE.md that it did know.
- [ ] A second subagent with different instructions and wider tools fixing a bug.
- [ ] A misspelt field removing a limit with no error.
- [ ] `Bash` defeating a "read-only" claim.
- [ ] A turn limit cutting a run short.

Added 2026-11, deepening:

- [ ] The permission-mode table run as code, and the parent winning over the subagent.
- [ ] A fork that knew a conversation fact and a non-fork subagent that did not.
- [ ] A subagent with no write tool that wrote to its memory folder.
- [ ] A cut-off run resumed, with what you saw written down.
- [ ] A change that lived only in a worktree until you merged it with git.
- [ ] A scoped hook that blocked one command and missed another.
