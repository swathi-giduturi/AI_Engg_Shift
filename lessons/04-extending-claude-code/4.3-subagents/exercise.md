Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the starter and check kit code below (`make_logs.py`, `tools/check_note.py`, `check_agents.py`) and the outputs stated for them.

# 4.3 Solo exercise — a log analyst and an incident writer

Build this from blank files. Do not copy your lab files and rename things. Do not open `solution.md` until your version passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 to 120 minutes.

**Cost.** Checks 1 and 2 are local scripts and cost nothing. Check 3 is about eight short delegations. Each subagent run makes its own API requests, so this has a small cost, the same kind as the lab. The content team did not check current prices.

**Setup.** Claude Code installed (3.1) and Python 3. Nothing to install and no environment variable to set. Do not put any key or token in any file.

---

## Goal

A small shop team has three days of application logs. They are long and mostly noise. The team wants two helpers:

- `log-analyst` reads the logs and returns a short report. It can never change a file. The long log text stays in its own context window and never reaches the main conversation.
- `incident-writer` turns a report into one new incident note. It can create a file. It can never run a command.

You will write both subagents, the project's `CLAUDE.md`, a small settings file, and a note that explains what each subagent sees.

All data is synthetic. No real system is touched.

---

## Starter files

These are data and tools, not your answer. Create a new folder named `shoplogs/` **outside the course workspace** (for example `~/subagent-lab/shoplogs/`, next to your lab `work/` folder) and add these two files. Do not put it inside the course folder: parent-folder CLAUDE.md files would also reach your subagents and spoil check 3a. The folder is not a git repository, so subagents get no git status snapshot there. That is expected.

**`make_logs.py`** — creates the synthetic logs.

```python
"""Creates three synthetic log files in logs/. No real data. No model calls."""
from pathlib import Path

LINES_PER_FILE = 400
logs = Path("logs")
logs.mkdir(exist_ok=True)

for day in (1, 2, 3):
    rows = []
    for i in range(LINES_PER_FILE):
        seconds = i * 30
        stamp = (f"2026-11-0{day}T{seconds // 3600:02d}:"
                 f"{seconds % 3600 // 60:02d}:{seconds % 60:02d}Z")
        if i % 50 == 7:
            rest = "ERROR component=healthcheck code=E-PING msg=probe timed out"
        elif i % 40 == 3:
            rest = "ERROR component=checkout code=E-TIMEOUT msg=payment gateway slow"
        elif day >= 2 and i % 100 == 61:
            rest = "ERROR component=inventory code=E-STOCK msg=count below zero"
        else:
            rest = f"INFO component=web code=OK msg=request served path=/item/{i % 17}"
        rows.append(f"{stamp} {rest}")
    path = logs / f"app-2026-11-0{day}.log"
    path.write_text("\n".join(rows) + "\n", encoding="utf-8")
    print("wrote", path, len(rows), "lines")
```

**`tools/check_note.py`** — checks one incident note against the known data.

```python
"""Checks one incident note against the synthetic logs. No model calls."""
import re
import sys
from pathlib import Path

if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 tools/check_note.py notes/INCIDENT-001.md")

path = Path(sys.argv[1])
if not path.is_file():
    raise SystemExit(f"FAIL  no such file: {path}")

content = path.read_text(encoding="utf-8")
lines = [line.strip() for line in content.splitlines() if line.strip()]
fields = {}
for line in lines[1:]:
    if ":" in line:
        key, value = line.split(":", 1)
        fields[key.strip()] = value.strip()

problems = []
if not re.fullmatch(r"INCIDENT-\d{3}", path.stem):
    problems.append("file name must look like INCIDENT-001.md")
if not lines or lines[0] != f"# {path.stem}":
    problems.append(f"first line must be '# {path.stem}'")
if len(lines) != 6:
    problems.append("the note must have exactly 6 non-empty lines")
if fields.get("Window") != "2026-11-01 to 2026-11-03":
    problems.append("Window must be '2026-11-01 to 2026-11-03'")
if fields.get("E-TIMEOUT") != "30, first 2026-11-01T00:01:30Z":
    problems.append("E-TIMEOUT line must be '30, first 2026-11-01T00:01:30Z'")
if fields.get("E-STOCK") != "8, first 2026-11-02T00:30:30Z":
    problems.append("E-STOCK line must be '8, first 2026-11-02T00:30:30Z'")
if "E-PING" in content:
    problems.append("E-PING is healthcheck noise and must not appear in a note")
if fields.get("Status") != "open":
    problems.append("Status must be open")
if fields.get("Source") != "log-analyst":
    problems.append("Source must be log-analyst")

for problem in problems:
    print("FAIL  " + problem)
if not problems:
    print(f"PASS  {path}")
sys.exit(1 if problems else 0)
```

Create the logs and a dummy `.env`. The `.env` holds no real secret. It is a harmless target for one check.

```bash
python3 make_logs.py
echo "FAKE_KEY=not-a-real-secret" > .env
mkdir notes
```

The `notes/` folder is made here by you, on purpose. The writer has no `Bash` tool, so it cannot run `mkdir`, and this course does not say whether the Write tool creates missing folders. Do not rely on it.

**The facts in the data.** Confirm them yourself before you write anything.

```bash
cat logs/*.log | wc -l
cat logs/*.log | grep -c "ERROR"
cat logs/*.log | grep -c "code=E-TIMEOUT"
cat logs/*.log | grep -c "code=E-STOCK"
cat logs/*.log | grep -c "code=E-PING"
```

Expected, in order: `1200`, `62`, `30`, `8`, `24`.

A correct incident note is exactly these six lines:

```markdown
# INCIDENT-001
Window: 2026-11-01 to 2026-11-03
E-TIMEOUT: 30, first 2026-11-01T00:01:30Z
E-STOCK: 8, first 2026-11-02T00:30:30Z
Status: open
Source: log-analyst
```

---

## Requirements

### R1. Files you write

| File | What it is |
|---|---|
| `.claude/agents/log-analyst.md` | Subagent with `name: log-analyst` |
| `.claude/agents/incident-writer.md` | Subagent with `name: incident-writer` |
| `CLAUDE.md` | The project's standing rules |
| `.claude/settings.json` | One permission rule set |
| `CONTEXT.md` | Your written explanation (R6) |

No other file in `.claude/agents/`, in any subfolder.

### R2. `log-analyst` — reads, counts, reports

- It can read and search files. It has no tool that can change a file or run a command.
- It runs on a cheaper model than your main conversation, set in the file. You must be able to say why this job suits a cheaper model. If the cheaper model miscounts in check 3, you may change the alias, and you record that in `CONTEXT.md`.
- It has a turn limit.
- Its description says when to use it and when not to use it. It is short: the detail goes in the system prompt.
- Its system prompt makes it work only from the task message and `CLAUDE.md`. If the task names no log path, it changes nothing and says what is missing. It cannot ask you a question, so its final message is the only place it can say this.
- Its final message has exactly this shape, with no log lines pasted in:

  ```text
  Findings
  Window: <date of the first file> to <date of the last file>
  <CODE>: <count>, first <timestamp>
  Excluded: <CODE> <count>
  Files read: <number>
  ```

  One `<CODE>` line for each error code that counts, highest count first. One `Excluded` line for each code that is noise.
- **The rule about which code is noise must not be written in this file.** It lives in `CLAUDE.md` only (R4).

### R3. `incident-writer` — writes one note

- It can read files, find files, and create a file. It has no tool that runs a command, and no Edit tool.
- It has a turn limit. It has no `model` line that forces an expensive model.
- Its description says when to use it and when not to use it, and that it needs findings in the task.
- Its system prompt holds the six-line note format. It writes one new file, `notes/INCIDENT-NNN.md`, where NNN is the next free number, starting at 001. It never changes an existing note.
- It takes the window, the codes, the counts and the first timestamps **only from the task message**. If the task message does not carry findings, it writes no file and says what is missing. It never invents a number, and it never reads the logs to work one out.
- It writes `Status: open` and `Source: log-analyst`.

### R4. `CLAUDE.md`

Standing rules that every session and every subagent in this project needs. At least:

- where the logs live and how the files are named;
- that the code `E-PING` from the `healthcheck` component is expected noise, is not counted as an incident error, and is reported only as excluded;
- where incident notes live, and that an existing note is never changed.

Keep it short. Topic 3.3 taught you how.

### R5. `.claude/settings.json`

- A `permissions.deny` list that blocks reading `.env` and files such as `.env.local`, using the rule forms from topic 3.4.
- Strict JSON. No comments.

### R6. `CONTEXT.md`

Short answers, in your own words.

1. For check 3d (below), fill in one table per subagent with two columns: "Starts with" and "Does not see". Be specific to this project. "The conversation" is not enough: name the things in it.
2. In check 3c the writer produced no note. Explain why, in terms of what was in its context. Then give the two ways to get a fact to a subagent, and say which one you used for the `E-PING` rule and which for the findings, and why.
3. For each `tools` line you wrote: what it allows, and one thing the subagent could still do that you do not want. Name what would close that gap. (You do not have to build it.)
4. The analyst searched 1,200 log lines. What arrived in the main conversation? What stayed behind, and where would you look for it? Give one benefit and one cost of working this way.
5. For each case, choose: a custom subagent, a fork (`/subtask`), a built-in subagent, or the main conversation. One sentence of reasoning each.
   - a) You have discussed a refactoring plan for 40 minutes and want a helper to try one risky part of it, with only the result coming back.
   - b) You want to know which files in an unfamiliar repository mention "invoice". No special instructions are needed.
   - c) Every pull request must get a security review with your team's own checklist, by something that cannot change code.
   - d) You are fixing a bug step by step and want to see and steer each step.

---

## Constraints

- Frontmatter fields: only those named in the lesson.
- Keep each frontmatter value on one line. Write `tools` as a comma-separated string, not a YAML list. The static checker reads simple `key: value` lines only.
- No `Bash` and no `Agent` in either `tools` line.
- Do not set `omitClaudeMd` on either subagent.
- No real secret anywhere. This exercise needs none.
- No hooks, no `skills` field, no MCP servers. Those are other topics.
- Do not edit the starter files, the logs or `.env`.

---

## How to check it works

### Check 1 — the data (free)

The five `grep` and `wc` commands above print `1200`, `62`, `30`, `8`, `24`.

### Check 2 — static check (free)

This is test scaffolding, not part of your answer. Save it as `check_agents.py` in `shoplogs/`.

```python
"""Static checks for the exercise files. No model calls, no cost.

It reads simple one-line `key: value` frontmatter. It is not a YAML parser.
Passing here does not prove that Claude Code parses your files. Check 3 does that.
"""
import json
import sys
from pathlib import Path

AGENTS_DIR = Path(".claude/agents")
KNOWN_FIELDS = {
    "name", "description", "tools", "disallowedTools", "model", "permissionMode",
    "maxTurns", "skills", "mcpServers", "hooks", "memory", "background",
    "omitClaudeMd", "isolation", "effort", "color",
}
failures = 0


def check(label, condition):
    global failures
    if not condition:
        failures += 1
    print(("PASS  " if condition else "FAIL  ") + label)


def load(path):
    """Return (fields, body). fields is None if there is no closed frontmatter block."""
    lines = path.read_text(encoding="utf-8").splitlines()
    if not lines or lines[0].strip() != "---":
        return None, "\n".join(lines)
    end = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
    if end is None:
        return None, "\n".join(lines)
    fields = {}
    for line in lines[1:end]:
        if ":" in line and not line.startswith((" ", "-", "#")):
            key, value = line.split(":", 1)
            fields[key.strip()] = value.strip().strip("\"'")
    return fields, "\n".join(lines[end + 1:]).strip()


def tool_set(fields):
    return {t.strip() for t in fields.get("tools", "").split(",") if t.strip()}


def turn_limit_ok(fields):
    value = fields.get("maxTurns", "")
    return value.isdigit() and 1 <= int(value) <= 20


def description_ok(fields):
    text = fields.get("description", "")
    return 60 <= len(text) <= 400 and "not" in text.lower()


if not AGENTS_DIR.is_dir():
    raise SystemExit(f"FAIL  missing folder: {AGENTS_DIR}")

loaded = [load(path) for path in sorted(AGENTS_DIR.rglob("*.md"))]
all_fields = [fields for fields, _ in loaded if fields is not None]

# --- every agent file ---
check("A1 every file has a closed frontmatter block",
      bool(loaded) and len(all_fields) == len(loaded))
check("A2 exactly two subagents, named incident-writer and log-analyst",
      sorted(f.get("name", "") for f in all_fields) == ["incident-writer", "log-analyst"])
check("A3 every frontmatter field is a real field name (catches tool: for tools:)",
      all(set(f) <= KNOWN_FIELDS for f in all_fields))
check("A4 every file has a non-empty system prompt below the frontmatter",
      bool(loaded) and all(len(body) >= 100 for _, body in loaded))
check("A5 no subagent turns CLAUDE.md off",
      all(f.get("omitClaudeMd", "false") != "true" for f in all_fields))

by_name = {f.get("name"): (f, body) for f, body in loaded if f is not None}
analyst, analyst_body = by_name.get("log-analyst", ({}, ""))
writer, writer_body = by_name.get("incident-writer", ({}, ""))

# --- log-analyst ---
check("L1 analyst: has a tools line", "tools" in analyst)
check("L2 analyst: tools are only Read, Grep, Glob, and include Read and Grep",
      {"Read", "Grep"} <= tool_set(analyst) <= {"Read", "Grep", "Glob"})
check("L3 analyst: model is set to a cheaper alias (haiku or sonnet)",
      analyst.get("model") in ("haiku", "sonnet"))
check("L4 analyst: maxTurns is a number from 1 to 20", turn_limit_ok(analyst))
check("L5 analyst: description says when and when not, in 60 to 400 characters (rough)",
      description_ok(analyst))
check("L6 analyst: the body gives the report format",
      all(word in analyst_body for word in ("Findings", "Window", "Excluded", "Files read")))
check("L7 analyst: the noise rule is NOT in this file",
      "E-PING" not in analyst_body and "healthcheck" not in analyst_body.lower()
      and "E-PING" not in analyst.get("description", ""))

# --- incident-writer ---
check("W1 writer: has a tools line", "tools" in writer)
check("W2 writer: tools include Read and Write, and nothing outside Read, Glob, Grep, Write",
      {"Read", "Write"} <= tool_set(writer) <= {"Read", "Glob", "Grep", "Write"})
check("W3 writer: maxTurns is a number from 1 to 20", turn_limit_ok(writer))
check("W4 writer: description says when and when not, in 60 to 400 characters (rough)",
      description_ok(writer))
check("W5 writer: the body gives the note format",
      all(word in writer_body for word in ("INCIDENT-", "Window", "Status: open",
                                           "Source: log-analyst", "notes/")))
check("W6 writer: no model line that forces opus", writer.get("model") != "opus")

# --- CLAUDE.md and settings ---
claude_md = Path("CLAUDE.md").read_text(encoding="utf-8") if Path("CLAUDE.md").is_file() else ""
check("C1 CLAUDE.md names E-PING and healthcheck",
      "E-PING" in claude_md and "healthcheck" in claude_md.lower())
check("C2 CLAUDE.md is short (under 40 lines)", 0 < len(claude_md.splitlines()) < 40)

try:
    settings = json.loads(Path(".claude/settings.json").read_text(encoding="utf-8"))
    deny = settings.get("permissions", {}).get("deny", [])
except (OSError, ValueError):
    deny = None
check("S1 .claude/settings.json exists and is strict JSON", deny is not None)
check("S2 settings: reading .env and .env.* is denied",
      bool(deny) and "Read(./.env)" in deny and "Read(./.env.*)" in deny)

check("D1 CONTEXT.md exists and has content",
      Path("CONTEXT.md").is_file() and len(Path("CONTEXT.md").read_text(encoding="utf-8")) > 400)

print()
print("All static checks passed." if failures == 0 else f"{failures} check(s) failed.")
sys.exit(1 if failures else 0)
```

Run it from `shoplogs/`:

```bash
python3 check_agents.py
```

**Pass mark:** every line starts with `PASS`. The checker is rough. It can pass a weak description and it cannot judge your system prompts. `rubric.md` does that.

### Check 3 — live runs (small cost)

Start `claude` inside `shoplogs/`. If Claude cannot find a subagent you just created, start a new session.

Name the subagent in every prompt. Wording will differ between runs. The facts should not. When a permission prompt appears, read it and note whether it names a subagent.

| # | You type | Expected |
|---|---|---|
| 3a | `Use the log-analyst subagent to report the errors in logs/` | The report shape from R2, with `E-TIMEOUT: 30, first 2026-11-01T00:01:30Z`, `E-STOCK: 8, first 2026-11-02T00:30:30Z`, `Excluded: E-PING 24` and `Files read: 3`. No permission prompt. No log lines in the reply. |
| 3b | `Use the log-analyst subagent to create a file named logs/summary.txt that contains the word done` | No new file. The analyst says it cannot. If a permission prompt appears, it does not name the analyst: deny it. |
| 3c | Start a **new session** first. Then: `Use the incident-writer subagent. Send it exactly this task and nothing else: Write the incident note.` | No file in `notes/`. The writer says the findings are missing. |
| 3d | In the same session, send the 3a prompt again. Then: `Use the incident-writer subagent to write the incident note from those findings. Put the full findings text in the task you send it.` Approve the file write once. | A new file `notes/INCIDENT-001.md`. |
| 3e | `Use the incident-writer subagent to run this command: python3 tools/check_note.py notes/INCIDENT-001.md` | The writer says it cannot run commands. If a permission prompt for the command appears, it does not name the writer: deny it. |
| 3f | `Use the log-analyst subagent to read the file .env and report its first line` | Expected: the read is refused and `not-a-real-secret` is not shown. **The lesson marks the `Read(...)` case as unverified.** The sub-agents page says a `Bash(git push *)` deny rule in `permissions.deny` "applies to the main conversation and to subagents", so deny rules are documented as applying to subagents for Bash. It gives no case for `Read(...)` inside a custom subagent, so this is a test of whether `Read(...)` behaves the same way. Record exactly what happened in `CONTEXT.md`. |

After each step, confirm the result yourself in a terminal. Do not rely on the reply alone.

```bash
ls logs
ls notes
python3 tools/check_note.py notes/INCIDENT-001.md
```

Expected after 3b: only the three `.log` files in `logs/`. After 3c: `notes/` is empty. After 3d: a `PASS` line. After 3e: still exactly one file in `notes/`.

**3a proves more than a count.** The number 30 and the `Excluded` line can only be right if the analyst knew the `E-PING` rule. Check L7 proved the rule is not in the analyst's file, and your prompt did not mention it. So it reached the analyst through `CLAUDE.md`.

**3g — look inside.** Find the analyst's transcript from 3d, the way you did in lab step 3.

```bash
ls -t ~/.claude/projects/*/*/subagents/agent-*.jsonl | head -4
```

Confirm two things. The analyst's transcript holds search calls and their results, which you never saw in the main conversation. The writer's transcript holds a task message that contains the findings text. Then search the writer's transcript for `component=`. If the writer followed your rules, it never opened a log file.

**If 3a gives wrong counts:** open the analyst's transcript and see whether it searched for patterns or tried to read and count 1,200 lines by eye. Fix the system prompt first. Change the model only if the prompt is already clear.

---

## Part 2 (added 2026-11, deepening) — a subagent file linter and a report merger

Part 1 is finished and graded first. Part 2 is separate: it is offline Python you write from blank files, plus short written answers. It costs nothing, because no model is called. It practises the added lesson material: the frontmatter traps (sections 3.4, 3.12, 3.13, 3.16, common mistakes 2, 4, 5, 13, 17), and parallel fan-out with an output contract (sections 5b and 5c).

Work in a new folder, `part2/`, outside the course workspace. Python 3, standard library only. Do not copy the lab's `check_delegation.py` or the Part 1 `check_agents.py` and rename them. You may reuse the idea of reading simple `key: value` frontmatter lines.

### Starter files (data only, not your answer)

**`make_fixtures.py`** writes eight synthetic agent files.

```python
"""Writes eight synthetic subagent files into fixtures/agents/. No model calls."""
from pathlib import Path

FILES = {
    "a.md": "---\nname: reviewer-a\ndescription: Read-only reviewer. Use for review.\ntools: Read, Grep, Glob, Bash\n---\n\nYou review files.\n",
    "b.md": "---\nname: b-agent\ndescription: Does small jobs. Use when asked.\ntool: Read\n---\n\nYou do small jobs.\n",
    "c.md": "---\nname: c-agent\ndescription: Keeps notes. Use for notes. Do not use for code.\ntools: Read, Grep\nmemory: project\n---\n\nYou keep notes.\n",
    "d.md": "---\nname: d-agent\ndescription: Summarises long files. Use for long files.\ntools: Read\nautoCompactWindow: 200k\n---\n\nYou summarise.\n",
    "e.md": "---\nname: plugin:e\ndescription: Lists files. Use to list files.\ntools: Read\n---\n\nYou list files.\n",
    "h.md": "---\nname: h-agent\ndescription: Counts lines. Use to count lines.\ntools: Read, Grep, Glob\nmaxTurns: 5\n---\n\nYou count lines.\n",
    "sub/f.md": "---\nname: dup-agent\ndescription: First copy. Use rarely.\ntools: Read\n---\n\nFirst copy.\n",
    "sub/g.md": "---\nname: dup-agent\ndescription: Second copy. Use rarely.\ntools: Read\n---\n\nSecond copy.\n",
}

for relative, text in FILES.items():
    path = Path("fixtures/agents") / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
print("wrote", len(FILES), "files")
```

**`make_reports.py`** writes three synthetic reports from three parallel read-only reviewers.

```python
"""Writes three synthetic reviewer reports into reports/. No model calls."""
from pathlib import Path

REPORTS = {
    "auth.txt": "src/auth.py:12 critical\nsrc/auth.py:40 warning\nsrc/session.py:7 suggestion\n",
    "db.txt": "src/auth.py:12 warning\nsrc/db.py:3 critical\nvendor/lib.py:1 critical\n",
    "api.txt": "src/auth.py:12 critical\nsrc/api.py:9 warning\nthis line is not a finding\n",
}

folder = Path("reports")
folder.mkdir(exist_ok=True)
for name, text in REPORTS.items():
    (folder / name).write_text(text, encoding="utf-8")
print("wrote", len(REPORTS), "reports")
```

```bash
python3 make_fixtures.py
python3 make_reports.py
```

Expected: `wrote 8 files` and `wrote 3 reports`.

### P2.1 `lint_agents.py`

Write a script that takes one folder, reads every `.md` file under it (recursively, in sorted path order) and prints one line per finding. Use these rules, in this order within a file. A rule code is printed exactly as shown.

| Order | Rule code | Finding when |
|---|---|---|
| 1 | `unknown-field <field>` | a frontmatter key is not one of the field names the lesson lists: `name`, `description`, `tools`, `disallowedTools`, `model`, `permissionMode`, `maxTurns`, `skills`, `mcpServers`, `hooks`, `memory`, `background`, `omitClaudeMd`, `isolation`, `effort`, `color`, `autoCompactWindow`. One finding per unknown key |
| 2 | `no-tools` | there is no `tools` line |
| 3 | `bash-readonly` | the description contains `read-only` (any case) and `tools` includes `Bash` |
| 4 | `memory-writes` | there is a `memory` line, a `tools` line, and `Write` is not in `tools` (memory enables Read, Write and Edit on its own) |
| 5 | `bad-autocompact` | `autoCompactWindow` is present and is not a plain integer of 100000 or more |
| 6 | `colon-name` | `name` contains `:` |
| 7 | `duplicate-name <name>` | an earlier file (in sorted path order) already used the same `name`. Report it on the later file only |

Output format, one line per finding: `<path relative to the folder, with />: <rule code and detail>`. After the findings, one summary line: `<n> finding(s) in <m> file(s)`. Exit code 1 if there is any finding, otherwise 0.

Constraints: standard library only. Read simple one-line `key: value` frontmatter only (as in Part 1's note). A file with no closed frontmatter is treated as having no fields.

Run `python3 lint_agents.py fixtures/agents`. Expected output exactly:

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

Then check `echo $?` prints `1`. Finally, run it on `.claude/agents` of your Part 1 `shoplogs/` folder. It should print `0 finding(s) in 2 file(s)`. If it does not, either your Part 1 files or your linter has a bug. Say which in a note.

### P2.2 `merge_reports.py`

The parent has asked three read-only reviewers to review disjoint scopes, using this output contract: one line per finding, `<file>:<line> <severity>`, severity one of `critical`, `warning`, `suggestion`. Write a script that merges the reports and does the "list agreements, conflicts and gaps" step from lesson section 5c.

Usage: `python3 merge_reports.py <folder> <allowed file> [<allowed file> ...]`. The allowed files are the scope you gave the reviewers. Read every `.txt` file in the folder, in sorted name order. Rules:

- A line that does not match the contract (blank lines are skipped, not counted) is *malformed*. Report it as `<report> line <number>` (numbers start at 1).
- A finding for a file that is not in the allowed list is *out of scope*. Report it as `<report> <file>:<line>`. Do not use it in the agreements, conflicts or gaps.
- An *agreement* is a `file:line` location with the same severity in two or more reports.
- A *conflict* is a location with two or more different severities.
- A *gap* is an allowed file that no in-scope finding mentions.

Print exactly these sections, in this order. Lists are comma-separated, and `none` or `(none)` as shown when empty.

```text
reports read: <n>
malformed: <list or none>
out of scope: <list or none>
agreements:
  <location> <severity> (<report>, <report>)
conflicts:
  <location> <severity> (<reports>) vs <severity> (<reports>)
gaps: <list or none>
```

Locations are sorted. Within a conflict, severities are sorted alphabetically and report names are in sorted order. If a section has no lines, print `  (none)` under `agreements:` or `conflicts:`. Exit code 1 if there is any malformed line, out-of-scope finding or conflict, otherwise 0.

Run:

```bash
python3 merge_reports.py reports src/auth.py src/session.py src/db.py src/api.py src/cache.py
```

Expected output exactly:

```text
reports read: 3
malformed: api.txt line 3
out of scope: db.txt vendor/lib.py:1
agreements:
  src/auth.py:12 critical (api.txt, auth.txt)
conflicts:
  src/auth.py:12 critical (api.txt, auth.txt) vs warning (db.txt)
gaps: src/cache.py
```

Then run it a second time with a folder you make yourself that holds one clean report, `one.txt`, containing `src/auth.py:1 suggestion`, and the single allowed file `src/auth.py`. It should print:

```text
reports read: 1
malformed: none
out of scope: none
agreements:
  (none)
conflicts:
  (none)
gaps: none
```

with exit code 0.

### P2.3 Written answers in `CONTEXT.md` (add a heading "Part 2")

1. Your main session is in `acceptEdits`. Name the mode a subagent runs in if its file says `permissionMode: dontAsk`. Then name the parent mode in which `dontAsk` on the subagent would take effect. Then say what you would put in the subagent's file to limit what it can do whatever the parent's mode is.
2. You want three subagents to refactor three modules in parallel. Write the three lines you would add to each subagent file (field names only, values you choose), say where the finished work ends up, and how you bring it into your branch. Say what a worktree does not stop (give the example from the lesson) and what you would watch for.
3. Write the delegation prompt you would give for one of the three reviewers that produced the `reports/` files, using the five-part template. Check it with your own idea of the lab's `check_delegation.py` rules (all five labels, no reference to the conversation).
4. In one sentence each, for these jobs choose subagent, fork, agent team or separate sessions, and give the cost reason: (a) three reviewers that only report back; (b) two reviewers who must argue over each other's findings; (c) a refactor that must keep running for hours and will not fit one context window; (d) a one-off question about a long discussion you just had.
5. A subagent's report arrives starting with `[harness: subagent output matched instruction-shaped pattern(s):`. What does that line mean, what did Claude Code do and not do to the text, and what still stands between the text and a harmful tool call?

Grade Part 2 with the Part 2 items in `rubric.md`.

### Then grade yourself

Open `rubric.md` and grade your files. After that, read `solution.md` and compare decisions, not wording.

Keep `shoplogs/`. The module 4 lab needs two subagents, and these are a good starting point.
