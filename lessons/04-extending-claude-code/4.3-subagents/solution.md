Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 4.3 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your files can look different and still be right. What matters is that they pass the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the log analyst and the incident writer

### A.1 Reference `.claude/agents/log-analyst.md`

```markdown
---
name: log-analyst
description: Read-only log analyst. Counts ERROR lines by error code in the log files named in the task and returns a short fixed-format report. Use when someone asks what errors are in the logs. Do not use to write incident notes or to change any file.
tools: Read, Grep, Glob
model: haiku
maxTurns: 12
---

You are a log analyst. You search log files and report counts. You never change a file.

You start with no conversation history. Work only from the task message and the project's CLAUDE.md.

When invoked:
1. Take the log folder or file path from the task message. If the task names no path, do nothing else and reply with one line: "Missing: the path of the log files."
2. Find the log files in that path.
3. Search the files for lines whose level is ERROR. Search for patterns. Do not read whole files and count by eye.
4. Group the ERROR lines by the value after `code=`.
5. Read the project rules in CLAUDE.md about noise codes. A noise code is counted separately and listed only as excluded.
6. For each code that is not noise, find the timestamp at the start of its first line. The files are in date order by name.

Reply with exactly this shape and nothing else:

Findings
Window: <date of the first file> to <date of the last file>
<CODE>: <count>, first <timestamp>
Excluded: <CODE> <count>
Files read: <number>

Write one <CODE> line for each code that is not noise, highest count first.
Write one Excluded line for each noise code.

Rules:
- You cannot ask questions. If something you need is missing, say what is missing in your reply and stop.
- Do not paste log lines into your reply.
- Do not guess a count. If you could not count a code, write "unknown" in place of the number.
```

### A.2 Reference `.claude/agents/incident-writer.md`

```markdown
---
name: incident-writer
description: Writes one new incident note in notes/ from findings given in the task. Use after the log-analyst has reported and someone asks for an incident note. Do not use to analyse logs, and do not use without the findings text in the task.
tools: Read, Glob, Write
maxTurns: 8
---

You write incident notes. You create one new file per task. You never change an existing file.

You start with no conversation history, and you cannot see what any other subagent reported. The findings must be in the task message.

When invoked:
1. Look in the task message for a findings block: a Window line and at least one line of the form "<CODE>: <count>, first <timestamp>".
2. If the findings are not in the task message, write no file. Reply with one line: "Missing: the findings (window, codes, counts, first timestamps)." Do not read the logs to work the numbers out. Do not invent a number.
3. List the files in notes/ and pick the next free number, three digits, starting at 001.
4. Create notes/INCIDENT-NNN.md with exactly these lines:

# INCIDENT-NNN
Window: <window from the findings>
<CODE>: <count>, first <timestamp>
Status: open
Source: log-analyst

Write one <CODE> line for each code in the findings, in the same order, copied exactly.
Leave out every line that starts with "Excluded" or "Files read".

Rules:
- If the file name you picked already exists, stop and say so. Never overwrite a note.
- You cannot run commands and you cannot ask questions.
- Reply with one line: the path of the file you created.
```

**Note on the `notes/` folder.** The exercise setup has the learner run `mkdir notes` first. The writer has `Write` but no `Bash`, so it cannot create the folder, and the course material does not say whether the Write tool creates missing parent folders. Because the learner makes the folder, check 3c expects `notes/` to be empty, and check 3d does not depend on an undocumented behaviour. If you want to find out, delete `notes/`, run 3d again, and record in `CONTEXT.md` whether the folder was created. Treat that result as unverified.

### A.3 Reference `CLAUDE.md`

```markdown
# Shoplogs

- Logs live in `logs/`, one file per day, named `app-YYYY-MM-DD.log`. Timestamps are UTC.
- The error code `E-PING` from the `healthcheck` component is expected noise. Do not count it as an incident error. Report it only as excluded.
- Incident notes live in `notes/`. Never change an existing note.
```

### A.4 Reference `.claude/settings.json`

```json
{
  "permissions": {
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)"
    ]
  }
}
```

### A.5 The reasoning for each decision

**Two subagents, two different jobs.** The analyst's job produces a lot of text that nobody needs to keep: 1,200 log lines and search results. That is the first use of a subagent in the lesson: keep verbose output out of the main conversation. The writer's job is small, but it needs a tool that the analyst must never have. Giving each one its own `tools` line is the second use: enforce tool restrictions.

**`tools: Read, Grep, Glob` on the analyst.** This is the lesson's read-only set. No Edit, no Write, and above all no `Bash`. The docs say of their `safe-researcher` example (`tools: Read, Grep, Glob, Bash`) that it "has no Edit, Write, or MCP tools but can still change files through Bash". A log analyst is exactly where someone adds `Bash` "just for grep". The Grep tool does the searching, so `Bash` is not needed.

**`tools: Read, Glob, Write` on the writer.** `Glob` finds the existing notes so that it can pick the next number. `Write` creates the file. `Read` lets it look at an existing note if it needs to. There is no `Edit`, because it must never change an existing note, and no `Bash`, because it never needs a command. `Grep` would be harmless but it has no use for it. The smallest list that does the job is the rule.

**An explicit `tools` line on both.** With no `tools` field, a subagent inherits every tool available to subagents. Leaving the line out is not a safe default. It is the widest setting there is.

**`model: haiku` on the analyst, no `model` on the writer.** Counting matches is a simple, well-defined job, so it suits a cheaper model. That is the fourth use of a subagent. The writer has no `model` line, so it takes `CLAUDE_CODE_SUBAGENT_MODEL` if set, and otherwise the main conversation's model. `model: inherit` would say the same thing in words. If `haiku` miscounted in your check 3a and a clearer prompt did not fix it, moving to `sonnet` is a fair decision. Say so in `CONTEXT.md`. A cheap wrong count is not a saving.

**`maxTurns` on both.** Each subagent makes its own API requests. A turn limit is the simple cap on one run. 12 gives the analyst room for a few searches per code. 8 is plenty for "list, then write". When the limit is hit you get partial output, which is why the analyst is told to write "unknown" and never to guess.

**Short descriptions, long system prompts.** The description is what Claude reads to decide whether to delegate, and all descriptions share one budget. The system prompt loads only when that subagent runs. So the description says what, when and when not, and everything else is in the body. Each description names the other job as a "do not use" case, so that the two do not compete.

**"Work only from the task message and CLAUDE.md."** A subagent does not see the conversation history, files the parent read, or skills the parent invoked. Writing this into the system prompt does not change what it sees. It stops the subagent from behaving as if it knew more, and it gives it a rule for the case where something is missing.

**"Say what is missing and stop."** `AskUserQuestion` is removed from every subagent. It cannot stop and ask you. The only channel back is its final message. So each body names the exact missing input and the exact one-line reply. That is what makes check 3c pass: the writer got "Write the incident note." and nothing else.

**The noise rule is in `CLAUDE.md`, not in the analyst's file.** It is a standing project rule, and more than one reader needs it: the main conversation, the analyst, and any subagent added later. CLAUDE.md reaches all of them. Had you put it in the analyst's file, the writer and the main conversation would not have it. Check 3a then doubles as proof that CLAUDE.md reaches a subagent.

**The findings travel in the delegation prompt.** They are facts about one task, not standing rules, so CLAUDE.md is the wrong place. The writer cannot see the analyst's report. The path is: analyst's final message, to the parent, to the delegation prompt the parent writes for the writer. That is why prompt 3d says "Put the full findings text in the task you send it." The parent may otherwise pass a summary.

**The writer copies the code lines exactly.** The analyst's report format and the note format share the line shape `<CODE>: <count>, first <timestamp>` on purpose. The writer has nothing to work out, so it has nothing to get wrong. This is a small contract between two agents, and you will build larger ones in topic 6.6.

**The writer does not check its own note.** It has no `Bash`, so it cannot run `tools/check_note.py`. You run it. This is a deliberate trade: a narrower tool list, and the check stays with a person.

**The settings file.** `Read(./.env)` and `Read(./.env.*)` are the rule forms from topic 3.4 (see 3.4 for these forms and for the claim below). A `Read` deny also blocks Edit and Write on the same path. Whether a deny rule holds inside a subagent the same way was not verified by the lesson, which is why check 3f asks you to record what happened and not to assume.

### A.6 Reference `CONTEXT.md`

**1. What each subagent has at check 3d**

`log-analyst`

| Starts with | Does not see |
|---|---|
| Its own system prompt (the body of `log-analyst.md`) plus environment details | The Claude Code system prompt |
| The delegation prompt: "report the errors in logs/" as the parent worded it | My earlier messages in the session, including the 3c exchange |
| `CLAUDE.md`, including the `E-PING` rule | Any file the parent read before delegating |
| A git status snapshot, if the folder is a git repository (`shoplogs/` is not, unless you ran `git init`, so none) | Any skill invoked in the main conversation |
| Then, as it works: its own search calls and their results | The system prompt of `incident-writer` |

`incident-writer`

| Starts with | Does not see |
|---|---|
| Its own system prompt (the body of `incident-writer.md`) plus environment details | The analyst's final message, unless the parent copied it into the task |
| The delegation prompt, which this time contains the findings text | The analyst's searches and the log lines |
| `CLAUDE.md` | My message "write the incident note from those findings" in its original words |
| A git status snapshot, if the folder is a git repository | The system prompt of `log-analyst` |

Neither has a `skills` field, so no skill content is preloaded.

**2. Why 3c produced no note.** The task message was only "Write the incident note." The writer's context held its system prompt, that one sentence and CLAUDE.md. None of them contains a window, a count or a timestamp. Its rules say to write nothing in that case. The two ways to get a fact to a subagent are the delegation prompt and CLAUDE.md. I used CLAUDE.md for the `E-PING` rule, because it is a standing rule for the whole project. I used the delegation prompt for the findings, because they belong to one task and change every time.

**3. Tool lines and the gaps that remain.**

- `log-analyst`, `tools: Read, Grep, Glob`: it can read and search any file it is permitted to read. Gap: it can read files that are none of its business, for example source code or, if the deny rule does not hold, `.env`. What closes it: `Read(...)` deny rules in settings (3.4), tested inside the subagent.
- `incident-writer`, `tools: Read, Glob, Write`: it can create or overwrite a file. Gap: `tools` is all-or-nothing per tool, so `Write` is not limited to `notes/`. It could overwrite `CLAUDE.md` or an existing note. Only its system prompt says not to, and a prompt is not enforcement. What closes it: a hook scoped to the subagent that checks each call (topic 4.4), or an `Edit(...)` deny rule on the paths that must not change (3.4). In the meantime the permission prompt for the write is the human check, so I read the path before approving.

**4. What came back.** One message: the six-line findings block, or the parent's summary of it. The search calls, their results and any log lines stayed inside the analyst. They are in its transcript at `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl`. Benefit: the main context window stays small, so the session can go on longer. Cost: extra API requests for the subagent run, and I see less. If the count is wrong I have to open the transcript to find out why.

**5. Choices.**

- a) A fork (`/subtask`). The helper needs the 40 minutes of history, and I still want only the result back. A custom subagent would start with none of it.
- b) The built-in Explore subagent. It is fast and read-only, and plain exploration needs no instructions of mine.
- c) A custom subagent with a read-only `tools` line. It gives a reusable checklist in the system prompt and an enforced tool limit.
- d) The main conversation. A subagent's intermediate steps do not come back, so I could not watch or steer them.

---

## Part B — Debug task: the docs link kit

### B.1 The faults (three original, one added 2026-11, deepening)

| # | File and line | Fault | Common mistake |
|---|---|---|---|
| 1 | `link-checker.md`, `tools: Read, Grep, Glob, Bash` (and step 1, which needs it) | A subagent described as read-only has `Bash` | 1 |
| 2 | `doc-fixer.md`, steps 1 and 2 of the system prompt | The prompt expects the subagent to know the conversation | 3 |
| 3 | `doc-fixer.md`, `tool: Read, Edit, Glob` | A misspelt field name, ignored silently, so there is no tool limit at all | 4 (which leads to 2) |
| 4 (added 2026-11, deepening) | `link-checker.md`, `memory: project` (and the body line about keeping notes in agent memory) | A "read-only" subagent has `memory`, which enables Read, Write and Edit automatically | 13 |

### B.2 Fault 1 — "read-only" with Bash

**Cause.** `tools` is an allowlist, and `Bash` is on it. Allowing `Bash` allows every command, including `rm`. The description says "Read-only" and "Never changes files", but a description is text for the delegation decision. It enforces nothing. The colleague added `Bash` because step 1 uses `find`.

**Fix.** Remove `Bash`, and change the step that needed it.

```yaml
tools: Read, Grep, Glob
```

```markdown
1. Find every Markdown file under docs/
```

**Why this fix.** `Glob` finds files, so `Bash` was never needed. This is the same change the lesson made to the docs' reviewer example, where "Run git diff" was replaced because it needs `Bash`. The other option in the lesson is to keep `Bash` and add a hook that blocks write commands. That is topic 4.4, and it is more to maintain than removing a tool the job does not need.

**What the reporter did wrong too.** They approved a prompt for `rm` "without thinking". The permission prompt was the last check, and it worked. A tight tool list means that prompt never appears.

### B.3 Fault 2 — the prompt expects the conversation

**Cause.** Steps 1 and 2 say "the report earlier in this conversation" and "the new file name the user has already mentioned". A subagent starts with a fresh context. It has its system prompt, the delegation prompt, CLAUDE.md and, in a git repository, a git status snapshot. It has no conversation history. The rename was typed into the main conversation, so the fixer never had it. With nothing to go on, it either guessed a plausible file (`getting-started.md`) or said it had no report.

**Fix, part 1 — the file.** Rewrite the two steps so that the fixer works from the task message and refuses to guess.

```markdown
When invoked:
1. Take the file path, the broken link target and the new target from the task message. You cannot see the conversation. Use only the task message and CLAUDE.md.
2. If the new target is not given, change nothing. Reply with one line: "Missing: the new target for <old target>." Do not guess from the file names you can see.
3. Edit the link so that it points to the new target
4. Change nothing else in the file
```

**Fix, part 2 — the call.** This is the fault that cannot be fixed in the file alone. No system prompt can make history appear. The request must carry the facts, so that they travel in the delegation prompt:

```text
Use the doc-fixer subagent to fix docs/guide.md: the link target setup.md must become install.md, because docs/setup.md was renamed to docs/install.md.
```

**Why this fix.** The SDK docs say it in one sentence: the only content passed from parent to subagent is the Agent tool's prompt string, so file paths, error messages and decisions must be in that prompt. A rename that will stay true for the life of the project could go in CLAUDE.md. A one-off rename belongs in the request. The "do not guess" rule matters because the subagent cannot ask a question: `AskUserQuestion` is removed from every subagent, so a clear "Missing:" reply is the only safe behaviour.

**Why the wrong edit is worse than no edit.** The reply `docs/guide.md: setup.md -> getting-started.md` looks like success. Nobody reads further. A link checker would also pass it, because the target exists.

### B.4 Fault 3 — the misspelt field

**Cause.** The line reads `tool:`, not `tools:`. Unrecognized frontmatter fields are ignored, so there is no error shown to you. (`claude --debug` logs them: search for `does not recognize or apply`.) The file therefore has no `tools` field, and a subagent with no `tools` field inherits every tool available to subagents. The fixer has `Bash`, `Write` and everything else.

**Fix.** One letter.

```yaml
tools: Read, Edit, Glob
```

**Why this fix.** Nothing else is wrong with the line. The lesson to take away is how to catch it: a setting that "seems to have no effect" and gives no error is the sign. Check every field name against the field list. Then test the limit, as you did in lab step 4: ask the subagent to do the thing it must not be able to do.

### B.4b Fault 4 — a "read-only" subagent with memory (added 2026-11, deepening)

**Cause.** The line `memory: project` turns on a persistent directory, `.claude/agent-memory/link-checker/`. The lesson says that when memory is on, Read, Write and Edit are enabled automatically, on top of the `tools` line. So the `tools: Read, Grep, Glob` allowlist no longer means "cannot write". The body line "keep notes ... in your agent memory" asks the subagent to use that. The files are meant to be shareable through version control for the `project` scope, which is why they showed up in `git status`. Memory works only if auto memory is on, so a machine with it off would hide the fault.

**Fix.** Remove the `memory` line, and the body sentence that asks for notes.

```yaml
tools: Read, Grep, Glob
maxTurns: 10
```

**Why this fix.** A link checker has no use for notes that outlive a run: its answer is a pure function of the files. The alternative is to keep `memory` and stop calling the subagent read-only: say in the description that it writes only to its memory folder, and understand that `tools` cannot narrow Write to that folder. The lesson names no way to limit the memory tools to the folder, so a hook scoped to the subagent (topic 4.4) would be the thing to try, and you would have to test it. Removing the field is cheaper.

**Related trap.** A memory file is text that returns in the system prompt of every later run (the first 200 lines or 25KB of `MEMORY.md`). Anything written into it, including text copied from a doc page, shapes later runs. That is the content team's reasoning, not a statement from the docs.

### B.5 The fixed files

`link-checker.md`

```markdown
---
name: link-checker
description: Read-only link checker for Markdown docs. Finds relative links that point to files that do not exist. Never changes files. Use when someone asks to check the docs. Do not use to fix links.
tools: Read, Grep, Glob
maxTurns: 10
---

You check Markdown files for broken relative links.

When invoked:
1. Find every Markdown file under docs/
2. Read each file and collect every relative link of the form [text](target.md)
3. Check that each target file exists

Reply with one line per broken link:
<file>: <link target> does not exist

If there are none, reply: No broken links.
```

`doc-fixer.md`

```markdown
---
name: doc-fixer
description: Fixes broken relative links in Markdown docs by editing the link target. Use after the link-checker has reported broken links. Do not use to check links or to run commands.
tools: Read, Edit, Glob
maxTurns: 10
---

You fix broken links in Markdown files.

When invoked:
1. Take the file path, the broken link target and the new target from the task message. You cannot see the conversation. Use only the task message and CLAUDE.md.
2. If the new target is not given, change nothing. Reply with one line: "Missing: the new target for <old target>." Do not guess from the file names you can see.
3. Edit the link so that it points to the new target
4. Change nothing else in the file

Reply with one line per edit:
<file>: <old target> -> <new target>
```

### B.6 Which fault is the most dangerous?

A reasoned answer matters more than the choice. The reference answer is **fault 3, the misspelt field**.

- It is silent. No error, no warning, and the subagent works.
- The file looks correct. A reviewer reading `tool: Read, Edit, Glob` sees a limit. Fault 1 at least shows `Bash` in plain sight.
- It gives the widest result possible: every tool, not one tool too many.
- It can hit any field. The same typo on `maxTurns` removes a cost cap.

A fair case can be made for fault 2, because it produces a wrong edit that reports success. The difference is reach: fault 2 damages one link, and fault 3 removes the guardrail for everything the subagent does.

Fault 4 (added 2026-11, deepening) is a close third. It is as silent as fault 3: the tools line looks right. Its reach is narrower (a memory folder), but it persists between runs, it can be committed by accident, and it is read back into later runs.

What protects a team against all four is the same habit: do not trust the file, test the limit. Ask each subagent to do the one thing it must not be able to do, and read its transcript when the reply is not enough.

---

## Part C (added 2026-11, deepening) — Exercise Part 2: the linter, the merger and the written answers

### C.1 Reference `lint_agents.py`

```python
"""Offline lint for subagent files. Learning prototype, not production."""
import sys
from pathlib import Path

KNOWN_FIELDS = {
    "name", "description", "tools", "disallowedTools", "model", "permissionMode",
    "maxTurns", "skills", "mcpServers", "hooks", "memory", "background",
    "omitClaudeMd", "isolation", "effort", "color", "autoCompactWindow",
}


def load(path):
    """Return the frontmatter as a dict, or {} if there is no closed block."""
    lines = path.read_text(encoding="utf-8").splitlines()
    if not lines or lines[0].strip() != "---":
        return {}
    end = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
    if end is None:
        return {}
    fields = {}
    for line in lines[1:end]:
        if ":" in line and not line.startswith((" ", "-", "#")):
            key, value = line.split(":", 1)
            fields[key.strip()] = value.strip().strip("\"'")
    return fields


def lint(folder):
    root = Path(folder)
    files = sorted(root.rglob("*.md"))
    findings = []
    seen_names = set()
    for path in files:
        rel = path.relative_to(root).as_posix()
        fields = load(path)
        description = fields.get("description", "").lower()
        tools = {t.strip() for t in fields.get("tools", "").split(",") if t.strip()}

        for key in fields:
            if key not in KNOWN_FIELDS:
                findings.append(f"{rel}: unknown-field {key}")
        if "tools" not in fields:
            findings.append(f"{rel}: no-tools")
        if "read-only" in description and "Bash" in tools:
            findings.append(f"{rel}: bash-readonly")
        if "memory" in fields and "tools" in fields and "Write" not in tools:
            findings.append(f"{rel}: memory-writes")
        window = fields.get("autoCompactWindow")
        if window is not None and not (window.isdigit() and int(window) >= 100000):
            findings.append(f"{rel}: bad-autocompact")
        name = fields.get("name", "")
        if ":" in name:
            findings.append(f"{rel}: colon-name")
        if name:
            if name in seen_names:
                findings.append(f"{rel}: duplicate-name {name}")
            seen_names.add(name)
    return findings, len(files)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 lint_agents.py <folder>")
    problems, count = lint(sys.argv[1])
    for line in problems:
        print(line)
    print(f"{len(problems)} finding(s) in {count} file(s)")
    sys.exit(1 if problems else 0)
```

Expected output on `fixtures/agents`:

```text
a.md: bash-readonly
b.md: unknown-field tool
b.md: no-tools
c.md: memory-writes
d.md: bad-autocompact
e.md: colon-name
sub/g.md: duplicate-name dup-agent
7 finding(s) in 8 file(s)
```

Exit code 1. On the Part 1 reference agents it prints `0 finding(s) in 2 file(s)` and exits 0.

**Reasoning for each decision**

- **Rule 1 uses a known-field set.** The lesson says unrecognized fields are ignored silently, so a linter is the offline version of the `claude --debug` search for `does not recognize or apply`. The set comes from the lesson's field list, and the same set must be kept in step with the docs. A set that is too small gives false alarms. A set that is too large hides typos. `autoCompactWindow` was added because the lesson names it.
- **Rule 2 uses "no `tools` line".** Without it the subagent inherits every tool available to subagents. It is the widest setting, so a lint should fail it.
- **Rule 3 matches on the word, not the meaning.** The lint cannot tell if a description is honest. It catches the exact lesson mistake: "read-only" plus `Bash`. The honest limit: a description that says "reviewer" with `Bash` slips through. A lint is a backstop for the habit of testing the limit.
- **Rule 4 needs both lines.** With no `tools` line, rule 2 already fires, and the subagent has Write anyway. Memory adds Read, Write and Edit, so only a `tools` line without `Write` is a surprise. The linter does not check `Edit`, which memory also adds. A stricter version could.
- **Rule 5 uses `isdigit` and a number.** `200k` is read as 200, below the minimum of 100000, and is ignored. The docs call for a plain integer of 100000 or more. A value such as `150000` passes. `1e5` and `100_000` fail, because they are not plain integers.
- **Rule 7 reports the later file only.** The first file is not wrong on its own. The lesson says the higher-priority location wins, and within one location the lesson does not say which file wins, so the lint cannot tell you which one will run. It can only say the clash exists.
- **Sorted path order.** `sorted(rglob(...))` makes the output the same on every machine, which is what lets you compare with the expected text.
- **A file with no closed frontmatter gives `{}`.** Then `no-tools` fires, which is the right outcome for a broken file.
- **What the linter cannot see.** Settings in `~/.claude/agents/`, plugins, managed settings and the `--agents` flag. A duplicate there is invisible to a lint of one folder.

### C.2 Reference `merge_reports.py`

```python
"""Merges parallel reviewer reports: agreements, conflicts, gaps. Learning prototype."""
import re
import sys
from collections import defaultdict
from pathlib import Path

LINE = re.compile(r"(\S+):(\d+) (critical|warning|suggestion)")


def merge(folder, allowed):
    reports = sorted(Path(folder).glob("*.txt"))
    seen = defaultdict(lambda: defaultdict(list))  # location -> severity -> report names
    malformed, out_of_scope, mentioned = [], [], set()
    for report in reports:
        text = report.read_text(encoding="utf-8")
        for number, line in enumerate(text.splitlines(), start=1):
            if not line.strip():
                continue
            match = LINE.fullmatch(line.strip())
            if not match:
                malformed.append(f"{report.name} line {number}")
                continue
            file, lineno, severity = match.groups()
            if file not in allowed:
                out_of_scope.append(f"{report.name} {file}:{lineno}")
                continue
            mentioned.add(file)
            seen[f"{file}:{lineno}"][severity].append(report.name)

    agreements, conflicts = [], []
    for location in sorted(seen):
        by_severity = seen[location]
        for severity in sorted(by_severity):
            names = by_severity[severity]
            if len(names) >= 2:
                agreements.append(f"  {location} {severity} ({', '.join(names)})")
        if len(by_severity) >= 2:
            parts = [f"{sev} ({', '.join(by_severity[sev])})" for sev in sorted(by_severity)]
            conflicts.append(f"  {location} " + " vs ".join(parts))
    gaps = sorted(set(allowed) - mentioned)
    return reports, malformed, out_of_scope, agreements, conflicts, gaps


if __name__ == "__main__":
    if len(sys.argv) < 3:
        raise SystemExit("Usage: python3 merge_reports.py <folder> <allowed file> [...]")
    reports, malformed, out_of_scope, agreements, conflicts, gaps = merge(
        sys.argv[1], set(sys.argv[2:]))
    print(f"reports read: {len(reports)}")
    print("malformed: " + (", ".join(malformed) or "none"))
    print("out of scope: " + (", ".join(out_of_scope) or "none"))
    print("agreements:")
    print("\n".join(agreements) or "  (none)")
    print("conflicts:")
    print("\n".join(conflicts) or "  (none)")
    print("gaps: " + (", ".join(gaps) or "none"))
    sys.exit(1 if malformed or out_of_scope or conflicts else 0)
```

Expected output on the starter reports with the five allowed files is the block in `exercise.md`, exit code 1. On a folder with the single clean report `src/auth.py:1 suggestion` and allowed `src/auth.py` it prints `reports read: 1`, `malformed: none`, `out of scope: none`, `agreements:`, `  (none)`, `conflicts:`, `  (none)`, `gaps: none`, and exits 0.

**Reasoning for each decision**

- **A contract makes merging code, not reading.** The lesson says the docs give no required output format, and the content team's advice is to put a standing contract in the subagent file body. If each reviewer wrote prose, the merge would be another model call. With a line shape, a script can do it for free.
- **Malformed lines are reported, not guessed at.** A reviewer that drifts from the contract is a signal to fix its file body. Guessing would hide it.
- **Out-of-scope findings are kept apart.** The scope you gave the reviewers was disjoint. A finding in `vendor/lib.py`, which the template said to ignore, means that reviewer did not follow its constraints. It is not counted as a finding.
- **Agreements and conflicts can be on the same location.** `src/auth.py:12` has two `critical` and one `warning`. Both sections show it, because "two reviewers agree" and "the reviewers do not all agree" are different statements. The parent decides what to do, usually by reading the code at that line.
- **Gaps are allowed files nobody mentioned.** `src/cache.py` has no finding. That could mean it is clean or that nobody looked. The merge cannot tell. A gap is a prompt to ask, not a result. This is the "gaps" half of "agreements, conflicts and gaps".
- **Why the scopes in the reports overlap here.** The starter data lets `auth.txt`, `db.txt` and `api.txt` all comment on `src/auth.py`. In a real fan-out with disjoint scopes this should not happen. The overlap is a symptom: either the scopes were not disjoint, or a reviewer wandered. The script lets you see both.
- **Read-only tools for the reviewers.** Parallel writers would need `isolation: worktree` and a git merge. Parallel readers need nothing but this merge. That is why the lesson advises read-only tools for fan-out.
- **Exit code 1 on conflict, malformed or out of scope.** That makes the script usable as a gate in a larger flow. Agreements and gaps do not fail it.

### C.3 Reference answers for `CONTEXT.md`, Part 2

**1. Permission mode.** The subagent runs in `acceptEdits`. When the parent is in `acceptEdits`, `bypassPermissions` or auto mode, Claude Code uses the parent's mode and ignores `permissionMode`. `dontAsk` on the subagent takes effect when the parent is in `default` or `dontAsk`. (Under a parent in `plan`, the subagent stays in plan mode, and `dontAsk` only turns would-be prompts into denials.) To limit the subagent whatever the parent's mode, use an explicit `tools` allowlist, and `disallowedTools` where useful, because these do not depend on the mode. Add a scoped hook for finer checks. Block a whole subagent with an `Agent(<name>)` deny rule.

**2. Three parallel refactorers.** In each file: `isolation: worktree`, an explicit `tools` line such as `tools: Read, Edit, Grep, Glob, Bash` (it needs Bash to run tests, so I accept the width, and this is the gap to remember), and `maxTurns: 20`. Each subagent gets a disjoint module in its delegation prompt. The finished work stays on each worktree's branch and in its folder. There is no automatic merge-back, so I merge each branch with ordinary git and resolve conflicts by hand. If the subagents must start from my unpushed commits, I set `worktree.baseRef` to `"head"`, because the default `"fresh"` branches from the repository's default branch. A worktree does not stop everything: Edit, Write and NotebookEdit into the main checkout are blocked, but the checks do not track which files a shell command writes (for example `cp`, a shell redirect), so such a command into the main checkout is not refused by them. PowerShell gets only the working-directory check. I would watch for that in the transcripts, keep normal permissions on, add `.claude/worktrees/` to `.gitignore`, and use `.worktreeinclude` only for gitignored files the tests truly need. Also, by default, a subagent in its own worktree under `.claude/worktrees/` does not load the worktree-root `CLAUDE.md`, so standing rules should reach it through the main conversation's instruction files, or be repeated in the delegation prompt.

**3. A delegation prompt for one reviewer.**

```text
Use the code-reviewer subagent.
Goal: review the authentication module for security problems.
Files: src/auth.py and src/session.py only.
Known: we decided to keep the old login() function. Do not flag it.
Constraints: do not edit anything. Ignore the vendor/ directory. Do not review any other file.
Output: at most 15 lines, one per finding, in the form <file>:<line> <severity>, severity one of critical, warning, suggestion. No other text.
```

It has all five labels and does not refer to "earlier" or "as we discussed". The output line is exactly the contract that `merge_reports.py` reads.

**4. Choices.**

- a) Subagents: they report back only, and the results are summarized into the main context, so token cost is lower than a team's.
- b) An agent team: teammates message each other directly and can challenge findings. The price is higher token cost and an experimental, off-by-default feature, so I would try plain subagents plus a merge first.
- c) Separate sessions: the docs name this for work that must keep running in parallel or will not fit one context window.
- d) A fork if the helper needs tools, because it inherits the history and shares the parent's prompt cache. For a pure question about the conversation, `/btw` uses no tools and adds nothing to history.

**5. The `[harness: ...]` line.** The scan found text in the report that looks like instructions or imitates Claude Code output (such as a `<system-reminder>` tag, or lines starting `Human:` or `Assistant:`). Claude Code never removes or rewords the text. It may have put a backslash into imitation tags and prepended that marker line. It does not judge whether the text is malicious. The report reaches Claude under a header saying that instructions or approval claims inside it carry no authority from the user. What still stands between the text and a harmful action is the ordinary permission check on each tool call: the tool allowlist of whichever agent acts, the permission rules and the mode. Do not read the marker as a guarantee of safety, and do not read its absence as one.
