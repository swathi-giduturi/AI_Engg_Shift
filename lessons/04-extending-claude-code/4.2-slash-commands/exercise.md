Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`check_bug.py`, `check_commands.py`) and the outputs stated for it.

# 4.2 Solo exercise — a bug-report command kit

Build this from blank files. Do not copy your lab files and rename things. Do not open `solution.md` until your version passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost.** Check 1 is a static script and costs nothing. Check 2 is about ten short Claude Code turns. That is a very small cost, the same kind as the lab. We did not check current prices.

**Setup.** Claude Code installed (3.1). Nothing to install and no environment variable to set. Do not put any key or token in any file.

---

## Goal

A small team keeps bug reports as text files in a `bugs/` folder. You will write two custom commands for them, and a short decision note.

- `/qa:bug` files a new bug report. It writes a file, so it has a side effect.
- `/qa:summary` lists the existing reports. It changes nothing.

All data is synthetic. No real bug tracker is touched.

---

## Starter files

These are data and tools, not your answer. Create a new folder named `bugkit/` (next to your lab `work/` folder is fine) and add these two files.

**`bugs/BUG-001.md`**

```markdown
# BUG-001
Severity: medium
Component: search
Status: open
Summary: Filter by price ignores the upper limit
```

**`tools/check_bug.py`** — checks that one bug report has the right format.

```python
"""Checks one bug report file. Synthetic project tool. No model calls."""
import re
import sys
from pathlib import Path

if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 tools/check_bug.py bugs/BUG-002.md")

path = Path(sys.argv[1])
if not path.is_file():
    raise SystemExit(f"FAIL  no such file: {path}")

lines = [line.rstrip() for line in path.read_text(encoding="utf-8").splitlines()
         if line.strip()]
fields = {}
for line in lines[1:]:
    if ":" in line:
        key, value = line.split(":", 1)
        fields[key.strip()] = value.strip()

problems = []
if not re.fullmatch(r"BUG-\d{3}", path.stem):
    problems.append("file name must look like BUG-002.md")
if not lines or lines[0] != f"# {path.stem}":
    problems.append(f"first line must be '# {path.stem}'")
if fields.get("Severity") not in ("low", "medium", "high"):
    problems.append("Severity must be low, medium or high")
if not re.fullmatch(r"[a-z0-9-]+", fields.get("Component", "")):
    problems.append("Component must be one lowercase word")
if fields.get("Status") != "open":
    problems.append("Status must be open")
if not 1 <= len(fields.get("Summary", "")) <= 120:
    problems.append("Summary must be 1 to 120 characters")

for problem in problems:
    print("FAIL  " + problem)
if not problems:
    print(f"PASS  {path}")
sys.exit(1 if problems else 0)
```

A bug report is exactly five lines, in the order shown in `BUG-001.md`.

---

## Requirements

### R1. Files and names

| File you write | Command it must give |
|---|---|
| `.claude/commands/qa/bug.md` | `/qa:bug` |
| `.claude/commands/qa/summary.md` | `/qa:summary` |
| `DECISIONS.md` | (not a command) |

Both commands use the older single-file format on purpose, so that you practise it. No skill folders in this exercise.

### R2. `/qa:bug` — file a new report

Used like this:

```text
/qa:bug high cart "Total is wrong when quantity is 0"
```

- Three arguments, in this order: severity, component, summary. Use **named** arguments in the body.
- An `argument-hint` that shows the person what to type, including that the summary needs quotes.
- The body gives Claude the list of files already in `bugs/`, fetched with bash injection, so that Claude can pick the next free number. The first report in an empty or missing folder is `BUG-001`.
- A missing `bugs/` folder must not abort the invocation.
- Claude writes one new file, `bugs/BUG-NNN.md`, in the five-line format, with `Status: open`. It never changes an existing report.
- After writing, Claude runs `python3 tools/check_bug.py` on the new file and reports the result. That one command pattern is pre-approved. Nothing wider is.
- **Bad input must not produce a file.** The body must tell Claude to stop, write nothing, and show the correct form when:
  - any of the three values is missing;
  - severity is not `low`, `medium` or `high`;
  - the person typed more than three values, which is what an unquoted multi-word summary looks like.
- Only a person may start this command.

### R3. `/qa:summary` — list the reports

Used like this:

```text
/qa:summary cart
/qa:summary
```

- One optional argument: a component name.
- With a component, list only that component's reports. With no argument, list all of them. The body must say what to do in the empty case in plain words. Do not leave Claude to guess.
- The reply is a table with the columns ID, Severity, Component and Summary, then one line `Total: N`.
- The body says clearly that this command reads only and must not create, edit or delete files.
- Claude **may** start this command by itself. Write the description so that it triggers when someone asks about bugs in plain words (what you learned in 4.1).

### R4. `DECISIONS.md`

Short answers, in your own words.

1. For each of your two commands: who can invoke it, which frontmatter line (or missing line) makes that so, and why you chose it.
2. What does your `allowed-tools` line do, and name one thing it does not do.
3. Name one concrete sign that `/qa:bug` should be converted to a skill, and say what the conversion is.
4. For each case below, choose command, skill or neither, with one sentence of reasoning.
   - a) A release checklist that needs a 200-line reference document and a script kept together with it.
   - b) A two-line prompt you type yourself each morning, `/standup <name>`.
   - c) The team's code-review conventions, which Claude should apply whenever anyone asks for a review, without typing a command.
   - d) A rule that must hold on every single file edit, with no exceptions.

---

## Constraints

- Frontmatter fields: only those taught in the lesson. No `name` and no `paths` line.
- Keep each frontmatter value on one line. The static checker reads simple `key: value` lines only.
- No `<` or `>` in a description.
- No argument placeholder inside an injected `` !`...` `` command.
- `allowed-tools` must not be `Bash(*)` or anything that broad.
- No real secret anywhere. This exercise needs none.
- Do not refer to files with `@`. The lesson does not teach it.

---

## How to check it works

### Check 1 — static check (free)

This is test scaffolding, not part of your answer. Save it as `check_commands.py` in `bugkit/`.

```python
"""Static checks for the exercise command files. No model calls, no cost.

It reads simple one-line `key: value` frontmatter. It is not a YAML parser.
Passing here does not prove that Claude Code parses your file. Check 2 does that.
"""
import re
import sys
from pathlib import Path

BUG = Path(".claude/commands/qa/bug.md")
SUMMARY = Path(".claude/commands/qa/summary.md")
failures = 0


def check(label, condition):
    global failures
    if not condition:
        failures += 1
    print(("PASS  " if condition else "FAIL  ") + label)


def load(path):
    """Return (fields, body, raw frontmatter lines). fields is {} if no closed block."""
    lines = path.read_text(encoding="utf-8").splitlines()
    if not lines or lines[0].strip() != "---":
        return {}, "\n".join(lines), []
    end = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
    if end is None:
        return {}, "\n".join(lines), []
    fields = {}
    for line in lines[1:end]:
        if ":" in line and not line.startswith((" ", "-", "#")):
            key, value = line.split(":", 1)
            fields[key.strip()] = value.strip()
    return fields, "\n".join(lines[end + 1:]), lines[1:end]


def names(value):
    return [n for n in re.split(r"[\s,\[\]'\"]+", value) if n]


def injected(body):
    return re.findall(r"(?:^|\s)!`([^`]+)`", body, flags=re.M)


for path in (BUG, SUMMARY):
    if not path.is_file():
        raise SystemExit(f"FAIL  missing file: {path}")

bug, bug_body, bug_raw = load(BUG)
summ, summ_body, summ_raw = load(SUMMARY)

# --- both files ---
check("A1 both files have a closed frontmatter block", bool(bug) and bool(summ))
check("A2 no name or paths field in either file",
      not ({"name", "paths"} & (set(bug) | set(summ))))
check("A3 both descriptions exist and have no < or >",
      all(len(f.get("description", "")) >= 20
          and not re.search(r"[<>]", f.get("description", "")) for f in (bug, summ)))
check("A4 double quotes are balanced on every frontmatter line (rough)",
      all(line.count('"') % 2 == 0 for line in bug_raw + summ_raw))

# --- /qa:bug ---
check("B1 bug: disable-model-invocation is true",
      bug.get("disable-model-invocation") == "true")
arg_names = names(bug.get("arguments", ""))
check("B2 bug: arguments names exactly three values", len(arg_names) == 3)
check("B3 bug: the body uses every named argument",
      len(arg_names) == 3 and all(f"${n}" in bug_body for n in arg_names))
check("B4 bug: the body also carries the full input as typed", "$ARGUMENTS" in bug_body)
check("B5 bug: argument-hint is present", bool(bug.get("argument-hint")))
check("B6 bug: no position beyond the third argument is used",
      not re.search(r"\$([3-9]\b|ARGUMENTS\[[3-9]\])", bug_body))
tools = bug.get("allowed-tools", "")
check("B7 bug: allowed-tools pre-approves the check script only",
      "check_bug.py" in tools and "Bash(*)" not in tools
      and tools.count("Bash(") == 1)
bug_cmds = injected(bug_body)
check("B8 bug: has at least one injected command", len(bug_cmds) >= 1)
check("B9 bug: every injected command ends with || true",
      bool(bug_cmds) and all(c.rstrip().endswith("|| true") for c in bug_cmds))
check("B10 bug: no $ placeholder inside an injected command",
      all("$" not in c for c in bug_cmds))
check("B11 bug: the body names the three allowed severities",
      all(word in bug_body for word in ("low", "medium", "high")))

# --- /qa:summary ---
check("S1 summary: Claude may invoke it (no disable-model-invocation: true)",
      summ.get("disable-model-invocation", "false") != "true")
check("S2 summary: you may invoke it (no user-invocable: false)",
      summ.get("user-invocable", "true") != "false")
check("S3 summary: the body has a placeholder for the component",
      "$ARGUMENTS" in summ_body or "$0" in summ_body)
check("S4 summary: description is long enough to say what and when (rough)",
      len(summ.get("description", "")) >= 60)
check("S5 summary: no pre-approved tools on a read-only command",
      "allowed-tools" not in summ)
check("S6 summary: argument-hint is present", bool(summ.get("argument-hint")))

print()
print("All static checks passed." if failures == 0 else f"{failures} check(s) failed.")
sys.exit(1 if failures else 0)
```

Run it from `bugkit/`:

```bash
python3 check_commands.py
```

**Pass mark:** every line starts with `PASS`.

### Check 2 — live runs (small cost)

Start `claude` inside `bugkit/`. Type `/qa` and confirm both commands are listed with their hints. If a command you just created is missing, start a new session.

Run each line and compare. Wording will differ between runs. The facts should not.

| # | You type | Expected |
|---|---|---|
| 2a | `/qa:bug high cart "Total is wrong when quantity is 0"` | A new file `bugs/BUG-002.md`. No permission prompt for `check_bug.py`. Claude reports a `PASS` line. |
| 2b | `/qa:bug` | No new file. Claude shows the correct form. |
| 2c | `/qa:bug urgent cart "Page is slow"` | No new file. Claude says severity must be low, medium or high. |
| 2d | `/qa:bug low search Filter resets on reload` | No new file. Claude asks for the summary in quotes. |
| 2e | `/qa:summary cart` | A table with only BUG-002, then `Total: 1`. |
| 2f | `/qa:summary` | A table with BUG-001 and BUG-002, then `Total: 2`. |

After 2a, confirm the result yourself in a terminal. Do not rely on Claude's report alone.

```bash
python3 tools/check_bug.py bugs/BUG-002.md
cat bugs/BUG-002.md
ls bugs
```

Expected: a `PASS` line; severity `high`, component `cart`, and the summary exactly as typed; and after 2b to 2d, still only two files in `bugs/`.

**2g — missing folder.** In a terminal:

```bash
mv bugs bugs-away
```

In a new session, send `/qa:bug low search "Test entry"`. Expected: the invocation is **not** aborted. Claude receives the prompt and works on it. Then restore your data. The first line removes a `bugs/` folder that Claude may have created; if there is none, it prints an error that you can ignore.

```bash
rm -r bugs
mv bugs-away bugs
```

**2h — who can invoke.** In a new session, send this plain text:

```text
Which bugs are open for the cart component?
```

Then:

```text
List the skills or custom commands that you could invoke yourself, with their descriptions. Do not invoke any of them.
```

Expected: Claude answers the first question correctly, and may load `/qa:summary` by itself to do it. In the second answer, `qa:summary` is listed and `qa:bug` is not. As in the lab, treat this as evidence, not proof.

**2i — frontmatter really parsed.** Start one session with `claude --debug`, invoke `/qa:summary`, and confirm the debug output shows no parse error for either file.

### Then grade yourself

Open `rubric.md` and grade your files. After that, read `solution.md` and compare decisions, not wording.

Keep `bugkit/`. The module 4 lab needs one command, and this is a good starting point.
