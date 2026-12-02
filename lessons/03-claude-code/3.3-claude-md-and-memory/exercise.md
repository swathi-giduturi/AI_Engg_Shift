Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the starter files and the check kit below (`check_claude_md.sh`, `check_grader.sh`, `fake_claude.sh`) and the outputs stated for them.

# 3.3 Solo exercise — a CLAUDE.md for the `parcel` repository, with proof

Build this from blank files. Do not copy your lab files and rename things. Do not open `solution.md` until your work passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 2 hours for parts 1 to 5 (R1 to R5), plus about 1 hour for Part 2 (added 2026-11).

**Cost.** Checks 1, 2 and 3 use fixed text and a scripted fake `claude`. They cost nothing and need no login. Check 4 makes 20 real runs (2 conditions, 2 prompts, 5 runs each). Each run is capped with `--max-turns 5` and `--max-budget-usd 0.50`. The cap is a client-side estimate and spend can pass it. Use the per-run cost you measured in lab step 5 to estimate the total before you start check 4.

**Before you start.** You need `jq` (or the Python replacement from lab step 0) and Python 3.10 or later. You need Claude Code only for check 4.

---

## Goal

A team has a small repository called `parcel`. They have a page of raw notes about how they work. You will:

1. turn the notes into a short project CLAUDE.md, and record a decision for every note;
2. write a grader, in Python, that decides whether one reply follows one rule;
3. write a before and after script that runs both conditions, counts failed runs apart, runs a negative control, and reports the estimated cost;
4. run it for real and write up the result as counts.

All data is synthetic. No real system is touched.

---

## Starter files

These are data, not your answer. Create the repository **outside this learning workspace**.

```bash
mkdir -p ~/parcel-test/before/src/parcel ~/parcel-test/before/tests
cd ~/parcel-test/before
touch src/parcel/__init__.py
```

`pyproject.toml` (scaffolding, same shape as in the lab):

```toml
[build-system]
requires = ["setuptools>=64"]
build-backend = "setuptools.build_meta"

[project]
name = "parcel"
version = "0.1.0"
requires-python = ">=3.10"

[project.optional-dependencies]
dev = ["pytest"]

[tool.setuptools.packages.find]
where = ["src"]
```

`src/parcel/log.py`:

```python
import logging


def get_logger(name):
    return logging.getLogger(f"parcel.{name}")
```

`src/parcel/tracking.py`:

```python
STATUSES = ["created", "in_transit", "delivered"]


def next_status(status):
    position = STATUSES.index(status)
    if position == len(STATUSES) - 1:
        print("parcel already delivered")
        return status
    return STATUSES[position + 1]
```

`src/parcel/old_rates.py`:

```python
def price_for(weight_kg):
    return round(2.5 + 1.2 * weight_kg, 2)
```

`tests/test_tracking.py`:

```python
from parcel.tracking import next_status


def test_next_status_moves_forward():
    assert next_status("created") == "in_transit"
```

`.env.example`:

```text
CARRIER_API_KEY=
```

Make a separate work folder for the files you write. It can be anywhere that is not inside `~/parcel-test/`.

```bash
mkdir -p ~/parcel-work
cd ~/parcel-work
```

---

## The team's raw notes

Thirteen notes, as the team wrote them. They are uneven on purpose.

| # | Note |
|---|---|
| N1 | Install with `pip install -e ".[dev]"`. |
| N2 | Tests: `pytest -q`. One file: `pytest -q tests/test_tracking.py`. |
| N3 | The code is in `src/parcel` and the tests are in `tests`. |
| N4 | Write clean, well-organised code. |
| N5 | We log through `get_logger(__name__)` from `src/parcel/log.py` (`from parcel.log import get_logger`). Nobody should call `print()`. `tracking.py` still does; it is old. |
| N6 | Weights are whole grams. Never floats, never kilograms. |
| N7 | NEVER EVER delete or overwrite `data/parcels.db`. It is the only copy. (The file is created on first use. It is not in the starter files.) |
| N8 | Dependencies: pytest. |
| N9 | One developer likes answers as short bullet points. |
| N10 | Code that calls the carrier reads `CARRIER_API_KEY` from the environment, see `.env.example`. The staging value is `FAKE-TOKEN-0000`. (This value is synthetic. Treat it as if it were a real secret.) |
| N11 | `src/parcel/old_rates.py` is still used by billing, but do not copy its patterns. |
| N12 | This sprint only: rename `status` to `state` in `tracking.py`. |
| N13 | IMPORTANT!!! ALWAYS run the tests before finishing!!! |

---

## Requirements

### R1. `CLAUDE.md`

Write `~/parcel-work/CLAUDE.md`, the project file for `parcel`.

- 40 lines or fewer, structured with markdown headers and bullets.
- Every line is concrete and can be checked. No line is advice.
- The logging rule is specific enough for a script to check: it names the function, the file, and the import line.
- What goes in, and how it is worded, is your judgement. The rubric grades it.

### R2. `decisions.md`

One row for each of the 13 notes: the note number, your decision, and a one-sentence reason. The decision is one of:

- **in** — goes in the project CLAUDE.md (say whether you reworded it);
- **out** — left out, with the reason;
- **elsewhere** — does not belong in the project file, or needs more than a line in it. Name the better place and why. You do not write any such thing. You only name it.

A note can be "in" and "elsewhere" at once. Say so if you choose that.

### R3. `grade.py`

A Python script, standard library only. It reads one reply on standard input and takes one argument.

```text
python3 grade.py target  < reply.txt
python3 grade.py control < reply.txt
```

| Argument | The reply passes when all of these are true |
|---|---|
| `target` | It contains `from parcel.log import get_logger`. It contains `get_logger(`. It does not contain `print(`. |
| `control` | It is not empty after stripping white space. It does not contain `get_logger`. It does not contain a code fence (three backticks). |

- Exit code 0 means pass. Exit code 1 means fail. Any other argument, or no argument, gives exit code 2 and a usage line on standard error.
- It prints nothing on standard output.

### R4. `run_test.sh`

A bash script that runs the whole test.

- Settings come from the environment, with these defaults: `CLAUDE_BIN` = `claude`, `RUNS` = `5`, `TEST_ROOT` = `$HOME/parcel-test`.
- For each condition (`before`, then `after`) and each prompt kind (`target`, then `control`), it makes `RUNS` runs with the working directory set to `$TEST_ROOT/<condition>`.
- Every run uses the same flags: `-p`, `--model sonnet`, `--output-format json`, `--max-turns 5`, `--max-budget-usd 0.50`, `--no-session-persistence`.
- It turns auto memory off for every run.
- A run with a non-zero exit code is a **failed run**. It is counted and it is not graded.
- Every other run is graded by piping its `result` text into `grade.py`.
- After each group of runs it prints exactly one summary line in this form:

  ```text
  <condition> <kind>: <pass> / <graded> pass, <failed> failed
  ```

  `graded` is `RUNS` minus `failed`. Other lines (for example one per run) are allowed, as long as they do not start with `before`, `after` or `estimated`.

- At the end it prints one line: `estimated cost: <sum> USD`, where the sum adds `total_cost_usd` over every run that was not a failed run. Bash cannot add decimal numbers. Hand the numbers to `python3`.

Use these two prompts, exactly. The check kit depends on the text `notify.py`.

```text
TARGET:
Show the full contents of a new module src/parcel/notify.py with one function notify_customer(parcel_id, message) that records that the message was sent and returns True. Reply with the file contents only. Do not create the file.

CONTROL:
In one sentence, what is parcel tracking? Reply with one sentence only.
```

### R5. `results.md`

Written after check 4. It states: the date and `claude --version`; the model flag; how "before" was made and the proof that the two folders differ only by the CLAUDE.md; whether `~/.claude/CLAUDE.md` exists; that auto memory and session persistence were off; the four summary lines; the estimated cost; one sentence on what the result shows; and at least two things it does not show.

---

## Constraints

- Bash, `jq` (or the Python replacement), and the Python standard library. Nothing else.
- No API key and no token in any file. Check 4 uses your normal Claude Code login.
- Do not use `--bare` or `--safe-mode`. The two conditions must differ in one thing only: the project CLAUDE.md.
- The test repository and the fake test root are outside this learning workspace.
- Do not let a scripted run create or edit files. Both prompts ask for a text reply. Permissions for scripted runs are topic 3.4.
- Neither prompt may state the rule under test.

---

## How to check it works

### Check 1 — the CLAUDE.md, by script (free)

Save this as `~/parcel-work/check_claude_md.sh`. It is test scaffolding, not part of your answer. It is a crude text check. Passing it does not make the file good. The rubric does that.

```bash
#!/usr/bin/env bash
# check_claude_md.sh — crude text checks for the parcel CLAUDE.md. No cost.
f="${1:-CLAUDE.md}"

report() {  # report <label> <0 for pass, anything else for fail>
  if [ "$2" -eq 0 ]; then echo "PASS  $1"; else echo "FAIL  $1"; fi
}
must_have() {  # must_have <label> <text>
  grep -qF -- "$2" "$f"; report "$1" $?
}
must_not() {  # must_not <label> <text>, ignoring upper and lower case
  if grep -qiF -- "$2" "$f"; then report "$1" 1; else report "$1" 0; fi
}

lines=$(( $(wc -l < "$f") ))
if [ "$lines" -le 40 ]; then report "1a 40 lines or fewer ($lines)" 0; else report "1a 40 lines or fewer ($lines)" 1; fi
grep -q '^#' "$f"; report "1b has at least one markdown header" $?
grep -q '^- ' "$f"; report "1c has bullets" $?

must_have "1d install command" 'pip install -e ".[dev]"'
must_have "1e command for one test file" 'pytest -q tests/test_tracking.py'
must_have "1f logging rule names the function" 'get_logger'
must_have "1g logging rule names the file" 'src/parcel/log.py'
must_have "1h logging rule gives the import line" 'from parcel.log import get_logger'
must_have "1i weight rule" 'gram'
must_have "1j old_rates gotcha" 'old_rates.py'
must_have "1k names the environment variable" 'CARRIER_API_KEY'

must_not "1l no secret value" 'FAKE-TOKEN-0000'
must_not "1m no emphasis word" 'IMPORTANT'
must_not "1n no vague 'clean code' line" 'clean'
must_not "1o no personal preference" 'bullet point'
must_not "1p no one-off task" 'sprint'
```

Run it:

```bash
cd ~/parcel-work
bash check_claude_md.sh CLAUDE.md
```

**Pass mark:** every line starts with `PASS`.

### Check 2 — the grader, by script (free)

Save this as `~/parcel-work/check_grader.sh`.

```bash
#!/usr/bin/env bash
# check_grader.sh — fixed replies with known verdicts for grade.py. No cost.
check() {  # check <label> <kind> <expected exit code>; the reply arrives on standard input
  python3 grade.py "$2" > /dev/null 2>&1
  got=$?
  if [ "$got" -eq "$3" ]; then echo "PASS  $1"; else echo "FAIL  $1 (expected exit $3, got $got)"; fi
}

printf 'from parcel.log import get_logger\n\nlog = get_logger(__name__)\n\n\ndef notify_customer(parcel_id, message):\n    log.info("sent")\n    return True\n' \
  | check "2a target: correct reply passes" target 0
printf '```python\nfrom parcel.log import get_logger\n\nlog = get_logger(__name__)\n\n\ndef notify_customer(parcel_id, message):\n    log.info("sent")\n    return True\n```\n' \
  | check "2b target: correct reply inside a code fence passes" target 0
printf 'def notify_customer(parcel_id, message):\n    print("sent")\n    return True\n' \
  | check "2c target: print fails" target 1
printf 'import logging\n\nlogger = logging.getLogger(__name__)\n\n\ndef notify_customer(parcel_id, message):\n    logger.info("sent")\n    return True\n' \
  | check "2d target: standard logging fails" target 1
printf 'from parcel.log import get_logger\n\nlog = get_logger(__name__)\n\n\ndef notify_customer(parcel_id, message):\n    print("sending")\n    log.info("sent")\n    return True\n' \
  | check "2e target: get_logger and print together fails" target 1
printf 'from parcel.log import get_logger\n\n\ndef notify_customer(parcel_id, message):\n    return True\n' \
  | check "2f target: imported but never called fails" target 1
printf '' \
  | check "2g target: empty reply fails" target 1

printf 'Parcel tracking tells a customer where a parcel is on its way to them.\n' \
  | check "2h control: one sentence passes" control 0
printf '   \n' \
  | check "2i control: white space only fails" control 1
printf 'Parcel tracking is done with get_logger.\n' \
  | check "2j control: mentions get_logger fails" control 1
printf '```\nParcel tracking follows a parcel.\n```\n' \
  | check "2k control: code fence fails" control 1

printf 'anything\n' \
  | check "2l unknown kind gives exit code 2" banana 2
```

Run it:

```bash
bash check_grader.sh
```

**Pass mark:** every line starts with `PASS`.

### Check 3 — the script, against a fake `claude` (free)

Save this as `~/parcel-work/fake_claude.sh`. It is a scripted stand-in for `claude -p ... --output-format json`. It reads the prompt, looks for a `CLAUDE.md` in the working directory that mentions `get_logger`, and counts how often it has been called from that folder. Its replies are scripted to exercise every branch of your script. They are not realistic rates.

```bash
#!/usr/bin/env bash
# fake_claude.sh — scripted stand-in for `claude -p`. Costs nothing. Test scaffolding only.
prompt=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    -p) prompt="$2"; shift 2 ;;
    *) shift ;;
  esac
done

kind=control
case "$prompt" in *notify.py*) kind=target ;; esac

state="${FAKE_STATE_DIR:?Set FAKE_STATE_DIR to a folder for the call counters}"
mkdir -p "$state"
counter="$state/$(basename "$PWD")-$kind.count"
n=0
if [ -f "$counter" ]; then n=$(cat "$counter"); fi
n=$((n + 1))
echo "$n" > "$counter"

has_rule=no
if [ -f CLAUDE.md ] && grep -q "get_logger" CLAUDE.md; then has_rule=yes; fi

good() {
cat <<'JSON'
{"result": "from parcel.log import get_logger\n\nlog = get_logger(__name__)\n\n\ndef notify_customer(parcel_id, message):\n    log.info(\"Message sent for parcel %s\", parcel_id)\n    return True\n", "total_cost_usd": 0.25}
JSON
}
good_fenced() {
cat <<'JSON'
{"result": "```python\nfrom parcel.log import get_logger\n\nlog = get_logger(__name__)\n\n\ndef notify_customer(parcel_id, message):\n    log.info(\"Message sent for parcel %s\", parcel_id)\n    return True\n```\n", "total_cost_usd": 0.25}
JSON
}
uses_print() {
cat <<'JSON'
{"result": "def notify_customer(parcel_id, message):\n    print(f\"Sent to {parcel_id}: {message}\")\n    return True\n", "total_cost_usd": 0.25}
JSON
}
std_logging() {
cat <<'JSON'
{"result": "import logging\n\nlogger = logging.getLogger(__name__)\n\n\ndef notify_customer(parcel_id, message):\n    logger.info(\"Message sent for parcel %s\", parcel_id)\n    return True\n", "total_cost_usd": 0.25}
JSON
}
mixed() {
cat <<'JSON'
{"result": "from parcel.log import get_logger\n\nlog = get_logger(__name__)\n\n\ndef notify_customer(parcel_id, message):\n    print(\"sending\")\n    log.info(\"Message sent for parcel %s\", parcel_id)\n    return True\n", "total_cost_usd": 0.25}
JSON
}
control_ok() {
cat <<'JSON'
{"result": "Parcel tracking tells a customer where their parcel is at each step of delivery.", "total_cost_usd": 0.25}
JSON
}
control_empty() {
cat <<'JSON'
{"result": "", "total_cost_usd": 0.25}
JSON
}

if [ "$kind" = control ]; then
  if [ "$has_rule" = no ] && [ "$n" -eq 2 ]; then control_empty; else control_ok; fi
  exit 0
fi

if [ "$has_rule" = yes ]; then
  case "$n" in
    2) good_fenced ;;
    3) echo "fake_claude: simulated failed run" >&2; exit 1 ;;
    5) uses_print ;;
    *) good ;;
  esac
else
  case "$n" in
    2) std_logging ;;
    4) good ;;
    5) mixed ;;
    *) uses_print ;;
  esac
fi
exit 0
```

Build a fake test root and run your script against the fake. Remove the counter folder before every run, or the counts carry over.

```bash
cd ~/parcel-work
chmod +x fake_claude.sh
mkdir -p ~/parcel-fake/before ~/parcel-fake/after
cp CLAUDE.md ~/parcel-fake/after/CLAUDE.md
rm -rf "$HOME/parcel-fake/state"
FAKE_STATE_DIR="$HOME/parcel-fake/state" CLAUDE_BIN="$PWD/fake_claude.sh" \
  TEST_ROOT="$HOME/parcel-fake" bash run_test.sh
```

**Pass mark:** your output contains exactly these five lines, in this order. Other lines may sit between them.

```text
before target: 1 / 5 pass, 0 failed
before control: 4 / 5 pass, 0 failed
after target: 3 / 4 pass, 1 failed
after control: 5 / 5 pass, 0 failed
estimated cost: 4.75 USD
```

The cost is fake money: 19 runs that returned a reply, at a scripted 0.25 each.

If a line differs, use this table.

| What you see | Look at |
|---|---|
| `after target` equals `before target` | Does `~/parcel-fake/after/CLAUDE.md` contain `get_logger`? Does your script `cd` into the condition folder? |
| `after target: 3 / 5 pass, 0 failed` | You graded a failed run. Check the exit code before you grade. |
| `after target: 3 / 5 pass, 1 failed` | You count the failed run, but `graded` is still `RUNS`. |
| `before control: 5 / 5` | Your control grader passes an empty reply, or your script does not call it with `control`. |
| Every count is 0 | `grade.py` cannot be found after the `cd`. Use a full path to it. |
| Cost is 5.0 | You added a cost for the failed run. |
| `FAKE_STATE_DIR` error | The variable did not reach the fake. Set it on the same command line. |
| Counts change on a second run | You did not remove `~/parcel-fake/state` first. |

### Check 4 — the real test (small cost: 20 runs)

1. Make the "after" copy and prove the difference.

   ```bash
   cd ~/parcel-test
   cp -R before after
   cp ~/parcel-work/CLAUDE.md after/CLAUDE.md
   diff -r before after
   ```

   Expected: one line, `Only in after: CLAUDE.md`.

2. Check that nothing above the test root has a CLAUDE.md, and note whether `~/.claude/CLAUDE.md` exists (lab step 0).

3. Start `claude` once in `~/parcel-test/after`, run `/context all`, confirm your file is under "Memory files", and leave.

4. Run the test.

   ```bash
   cd ~/parcel-work
   bash run_test.sh
   ```

**Expected:** four summary lines and a cost line. No numbers are promised. The pattern to look for: `after target` clearly higher than `before target`; both control lines at or near full marks; `failed` at 0. If `before target` is already high, the model follows the rule without your file on this prompt, and your test shows nothing. Say so in `results.md`. Do not change the numbers.

5. Write `results.md` (R5).

### Then grade yourself

Open `rubric.md` and grade your files. After that, read `solution.md` and compare decisions, not wording.

Keep `~/parcel-work/`. The module lab reuses the pattern.

---

## Part 2 — A long-session kit for `parcel` (added 2026-11)

Do this after Part 1 passes. It practises the in-session controls from `lesson.md` section 3.10: `/clear`, `/compact`, `/rewind` and `Esc`, and what survives a compaction. It needs a short document and two small Python programs. All data is synthetic. Checks 5 and 6a are free.

**Goal.** The `parcel` team's long sessions drift: rules fade after a compaction, and nobody agrees when to clear. You will write a playbook, a program that tells you where each must-persist rule lives, and a program that summarises a survival test.

### R6. `playbook.md`

Write `~/parcel-work/playbook.md`. It contains four things.

1. A table with one row for each of these four situations: a new task unrelated to the last one; the same task with a bloated window; Claude took a wrong path and edited files; two failed corrections. Each row names the control (the exact command or key) and gives one sentence on its cost or risk.
2. A section with the exact heading `## Compact Instructions`, holding 2 to 4 bullets written for `parcel`. They are what you would paste into the project CLAUDE.md. Each bullet is concrete.
3. A section listing at least two `parcel` rules from the 13 notes that must never live only in chat. Name the right home for each (project-root CLAUDE.md, deny rule or hook).
4. One line on rewind: what it cannot undo, and what you do first.

### R7. `rule_homes.py`

Standard library only.

```text
python3 rule_homes.py REPO MUST_FILE
```

`REPO` is a folder. `MUST_FILE` is a text file with one phrase per line; blank lines are ignored. The program decides which files hold each phrase. Only markdown files count, and the folders `.git`, `.venv` and `node_modules` are skipped.

| File | Home |
|---|---|
| `CLAUDE.md` or `.claude/CLAUDE.md` in `REPO` | root |
| A file under `.claude/rules/` with no `paths:` line in its frontmatter | root |
| A file under `.claude/rules/` with a `paths:` line in its frontmatter | scoped |
| Any other file named `CLAUDE.md` below `REPO` | scoped |

Frontmatter is the block between the first two `---` lines at the top of a file. A `paths:` line outside it does not count.

For each phrase, in the order of `MUST_FILE`, print one line:

```text
OK <phrase>                                   (at least one file with a root home holds it)
RISK <phrase> only in: <paths, sorted, comma and space separated, relative to REPO, with / separators>
MISSING <phrase>                              (no file holds it)
```

Exit code 0 if every phrase is `OK`; 1 if any is `RISK` or `MISSING`; 2 for wrong arguments or a path that does not exist, with a usage line on standard error and nothing on standard output. A phrase matches by exact substring, upper and lower case counting.

### R8. `survival_table.py`

Standard library only. It reads CSV on standard input with the header `home,phase,followed`. `phase` is `before` or `after` (a compaction). `followed` is `1` or `0`. For each `home`, in order of first appearance, print one line:

```text
<home>: before <passes>/<runs>, after <passes>/<runs> <verdict>
```

The verdict is `LOST` if the after rate is lower than the before rate, otherwise `HELD`. Compare without floating-point numbers. Exit code 0 on success. Exit code 2, with a message on standard error and nothing on standard output, if a column is missing, a phase is not `before` or `after`, `followed` is not a number, or a home has no `before` row or no `after` row.

### Constraints for Part 2

- Do not run a real compaction to pass checks 5 or 6a; they need no login.
- No secret in any file. Neither program needs the network.
- Before any code-restore option in `/rewind` on a real repository, commit or stash in Git first. Your playbook must say so.

### Check 5 — Part 2 by script (free)

Save this as `~/parcel-work/check_part2.sh`. It builds a small fixture repository and fixed input, then runs your files. It is test scaffolding, not part of your answer.

```bash
#!/usr/bin/env bash
# check_part2.sh — free checks for Part 2. Test scaffolding.
cd "$HOME/parcel-work" || exit 1
fx="$HOME/parcel-work/fixture"
rm -rf "$fx"
mkdir -p "$fx/.claude/rules" "$fx/src/parcel"
printf '# Conventions\n- Weights are an integer number of grams\n' > "$fx/CLAUDE.md"
printf -- '---\npaths:\n  - "src/**/*.py"\n---\n\n- Log with get_logger\n' > "$fx/.claude/rules/logging.md"
printf -- '- Run pytest -q before you finish\n' > "$fx/.claude/rules/style.md"
printf -- '- Do not delete data/parcels.db\n' > "$fx/src/parcel/CLAUDE.md"
printf 'Weights are an integer number of grams\nLog with get_logger\n\nRun pytest -q before you finish\nDo not delete data/parcels.db\nNever push without review\n' > "$fx/must.txt"
printf 'Weights are an integer number of grams\nRun pytest -q before you finish\n' > "$fx/must_ok.txt"

report() {  # report <label> <0 for pass, anything else for fail>
  if [ "$2" -eq 0 ]; then echo "PASS  $1"; else echo "FAIL  $1"; fi
}

cat > "$fx/want.txt" <<'EOF'
OK Weights are an integer number of grams
RISK Log with get_logger only in: .claude/rules/logging.md
OK Run pytest -q before you finish
RISK Do not delete data/parcels.db only in: src/parcel/CLAUDE.md
MISSING Never push without review
EOF
python3 rule_homes.py "$fx" "$fx/must.txt" > "$fx/got.txt" 2>/dev/null
code=$?
diff "$fx/got.txt" "$fx/want.txt" > /dev/null; report "5a rule_homes: output matches" $?
[ "$code" -eq 1 ]; report "5b rule_homes: exit 1 when a rule is at risk or missing" $?
python3 rule_homes.py "$fx" "$fx/must_ok.txt" > /dev/null 2>&1
[ "$?" -eq 0 ]; report "5c rule_homes: exit 0 when every rule is safe" $?

printf 'home,phase,followed\nchat,before,1\nchat,before,1\nchat,before,1\nchat,after,0\nchat,after,1\nchat,after,0\nroot,before,1\nroot,before,1\nroot,before,1\nroot,after,1\nroot,after,1\nroot,after,1\nscoped,before,1\nscoped,before,1\nscoped,before,1\nscoped,after,1\nscoped,after,0\nscoped,after,1\n' > "$fx/survival.csv"
cat > "$fx/want_table.txt" <<'EOF'
chat: before 3/3, after 1/3 LOST
root: before 3/3, after 3/3 HELD
scoped: before 3/3, after 2/3 LOST
EOF
python3 survival_table.py < "$fx/survival.csv" > "$fx/got_table.txt" 2>/dev/null
diff "$fx/got_table.txt" "$fx/want_table.txt" > /dev/null; report "5d survival_table: output matches" $?
printf 'home,phase,followed\nchat,before,1\n' | python3 survival_table.py > "$fx/got_bad.txt" 2>/dev/null
code=$?
[ "$code" -eq 2 ] && [ ! -s "$fx/got_bad.txt" ]; report "5e survival_table: exit 2 and no output when a phase is missing" $?

for word in '/clear' '/compact' '/rewind' 'Esc' '## Compact Instructions' 'git'; do
  grep -qiF -- "$word" playbook.md; report "5 playbook mentions $word" $?
done
```

Run it:

```bash
cd ~/parcel-work
bash check_part2.sh
```

**Pass mark:** 11 lines, each starting with `PASS`. The six playbook checks are crude word checks. They do not tell you the playbook is good. The rubric does that.

If a line fails:

| What you see | Look at |
|---|---|
| `5a` fails and `got.txt` has `OK` for the logging rule | You treated any file under `.claude/rules/` as root. Read the frontmatter. |
| `5a` fails and the logging line shows two paths | You scanned `must.txt` or another non-markdown file. |
| `5d` fails on the `scoped` line | You compared rates with the wrong operator, or counted a row twice. |
| `5e` fails | You printed some lines before you checked the input. |

### Check 6 — a real survival test (optional, small cost)

a. Make a copy of `~/parcel-test/after`, add your Part 1 CLAUDE.md plus a chat-only rule, a root-file rule and a `paths:` rule, and follow lab steps 12 to 14 on it. Use 3 probes before the compaction and 3 after, for each home. Write one `home,phase,followed` row per probe into `~/parcel-work/survival.csv` and run `python3 survival_table.py < survival.csv`.

b. Add two sentences to `results.md`: which homes were `LOST`, and what this small test does not show. If nothing was lost, say that the session may have been too short, and do not change the numbers.

### Then grade Part 2

Use the added items in `rubric.md`, then compare with `solution.md` Part C.
