Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_todo_report.py`, `repro.py`, `buggy_nightly.sh` (added 2026-11) and the outputs stated for them.

# 3.5 Debug task — the nightly TODO report

A colleague wrote this wrapper for a nightly job and says it is finished. It looks careful: it has a schema, a spend limit, a timeout, a permission mode and a log line. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8. (Added 2026-11: a second, separate script, Part 2, has 2 more. Added 2026-11, deepening: a third, Part 3 at the end, has 2 more.)

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You need no account and no key for it.

**Before you start.** You need `fake_claude.py` from `exercise.md` (section "Check kit, part 1"). If you have done the exercise, it is already in your folder. If not, copy only that one code block.

All data is synthetic.

---

## The code

Save this as `buggy_todo_report.py`, in the same folder as `fake_claude.py`.

```python
"""Nightly TODO report. Runs Claude Code over the repository and returns a
structured count of TODO comments. Learning prototype."""
import json
import subprocess
import sys

PROMPT = ("Count the TODO comments in the Python files under src/. "
          "Report the total and the count for each file. "
          "Leave out files that have no TODO comments.")

SCHEMA = {
    "type": "object",
    "properties": {
        "total": {"type": "integer", "minimum": 0},
        "files": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "path": {"type": "string"},
                    "count": {"type": "integer", "minimum": 1},
                },
                "required": ["path", "count"],
            },
        },
    },
    "required": ["total", "files"],
}


def build_command(claude_cmd):
    return list(claude_cmd) + [
        "-p", PROMPT,
        "--output-format", "json",
        "--json-schema", json.dumps(SCHEMA),
        "--allowedTools", "Read,Grep,Glob",
        "--permission-mode", "dontAsk",
        "--max-turns", "1",
        "--max-budget-usd", "0.50",
    ]


def run_report(claude_cmd=("claude",), timeout_s=300):
    """Returns (exit_code, reason, report). report is None on failure."""
    try:
        proc = subprocess.run(build_command(claude_cmd), capture_output=True,
                              text=True, timeout=timeout_s)
    except subprocess.TimeoutExpired:
        return 1, f"timed out after {timeout_s} seconds", None

    try:
        data = json.loads(proc.stdout)
    except json.JSONDecodeError:
        return 1, f"exit {proc.returncode}, no JSON on stdout: {proc.stderr[:200]}", None

    print("session:", data.get("session_id"), "subtype:", data.get("subtype"),
          "cost estimate:", data.get("total_cost_usd"), file=sys.stderr)

    if proc.returncode != 0:
        return 1, f"exit {proc.returncode}, subtype {data.get('subtype')}", None

    report = data["structured_output"]
    if (not isinstance(report, dict) or not isinstance(report.get("total"), int)
            or not isinstance(report.get("files"), list)):
        return 1, "structured_output has the wrong shape", None
    return 0, "ok", report


if __name__ == "__main__":
    code, reason, report = run_report()
    if code == 0:
        print(json.dumps(report, indent=2))
    else:
        print(f"FAIL: {reason}", file=sys.stderr)
    sys.exit(code)
```

---

## The symptoms

These are written as bug reports from made-up colleagues. They describe what was seen, not the cause.

**Symptom 1.** "On Tuesday the nightly job was green and it published a report. On Wednesday someone opened the saved JSON output of that run, and it said `"is_error": true`. The job had exited 0. Nobody was told that anything went wrong."

**Symptom 2.** "Some nights the job dies with a Python traceback. The last line is `KeyError: 'structured_output'`. The pipeline shows a crash, with no reason anyone can act on. The log line just above the traceback says `subtype: success`."

**Symptom 3.** "Since we pointed the job at the real repository, it has never produced a report. Every run ends with `FAIL: exit 1, subtype error_max_turns`. The cost in the log line is not zero, so Claude is doing something."

---

## Reproduce the symptoms offline (free)

Save this as `repro.py` in the same folder.

```python
"""Reproduces the three symptoms with the fake claude. No model calls, no cost."""
import json
import os
import sys
import tempfile

from buggy_todo_report import run_report

HERE = os.path.dirname(os.path.abspath(__file__))
FAKE = [sys.executable, os.path.join(HERE, "fake_claude.py")]
SCENARIOS = {"1": "is_error", "2": "no_field", "3": "max_turns"}

if len(sys.argv) != 2 or sys.argv[1] not in SCENARIOS:
    raise SystemExit("Usage: python repro.py 1|2|3")

argv_log = os.path.join(tempfile.mkdtemp(), "argv.jsonl")
os.environ["FAKE_ARGV_LOG"] = argv_log
os.environ["FAKE_SCENARIO"] = SCENARIOS[sys.argv[1]]
os.environ["FAKE_STRUCTURED"] = json.dumps(
    {"total": 3, "files": [{"path": "src/billing.py", "count": 2},
                           {"path": "src/users.py", "count": 1}]})

code, reason, report = run_report(claude_cmd=FAKE)
print("exit code:", code)
print("reason:", reason)
print("report:", report)

with open(argv_log, encoding="utf-8") as handle:
    sent = json.loads(handle.readline())["args"]
print("--max-turns sent:", sent[sent.index("--max-turns") + 1])
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
```

**With the code as given**, you should see:

| Scenario | What the script prints |
|---|---|
| 1 | A `session:` line, then `exit code: 0`, `reason: ok` and a report with `total` 3 |
| 2 | A `session:` line that says `subtype: success`, then a traceback ending in `KeyError: 'structured_output'` |
| 3 | A `session:` line that says `subtype: error_max_turns`, then `exit code: 1`, `reason: exit 1, subtype error_max_turns`, `report: None` and `--max-turns sent: 1` |

To see the canned result behind a scenario, run the fake by hand. This is the kind of thing the colleague found on Wednesday:

```bash
FAKE_SCENARIO=is_error python fake_claude.py -p "x"
```

Remember the two limits of the fake, stated in `exercise.md`: its key names follow the Agent SDK result message, and its exit codes are a worst case that we chose.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_todo_report.py`. Change as little as you can. Do not rewrite the schema or the prompt, and keep the return shape `(exit_code, reason, report)`.
3. Prove each fix by running the three scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | `exit code:` is not 0, `report: None`, no traceback |
| 2 | `exit code:` is not 0, `report: None`, no traceback |
| 3 | The fake still returns its canned result, so the exit code stays non-zero. Decide what else in the output should change |

4. For scenario 3, write down how you chose the number you used and why it is enough for this task.
5. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**Optional, with a small cost:** after fixing, prove fault 3 for real. Make a folder with a `src/` subfolder, put two or three small Python files in it with a few `# TODO` comments, copy your fixed script there, and run `python buggy_todo_report.py` from that folder. The run is capped by `--max-budget-usd 0.50`. Expect a report whose `total` matches the TODO comments you wrote.

Then compare your work with `solution.md`.

---

## Part 2 (added 2026-11) — The nightly test-fixer

The three faults above are in the TODO report. This second, separate script has **2 more planted faults**, one for each of two scheduling mistakes in `lesson.md` section 8. Same rules: symptoms only here, answers in `solution.md`. It does not change Part 1.

**Time:** about 30 minutes. **Cost:** none for the offline route.

**Before you start.** You need the lab's `verify-demo/` folder from steps 12 and 13 (`calc.py`, `test_calc.py`, `stub_claude.py`). Work in a copy so the lab files stay clean. Run this from `3.5-work/` with the venv active:

```bash
cp -r verify-demo debug-nightly && cd debug-nightly
rm -rf runs
python3 -c "open('calc.py','w').write('def add(a, b):\n    return a - b\n')"
mkdir -p .claude
```

That leaves `calc.py` with a real bug, so the tests fail. Save this as `.claude/settings.json`:

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "python3 -m pytest -q 1>&2 || exit 2" }
        ]
      }
    ]
  }
}
```

Save this as `buggy_nightly.sh` and run `chmod +x buggy_nightly.sh`:

```bash
#!/bin/bash
# Learning prototype. Nightly fix-the-tests run.
cd "$(dirname "$0")" || exit 1
mkdir -p runs
CLAUDE_CMD="${CLAUDE_CMD:-claude}"
stamp=$(date +%Y-%m-%dT%H:%M:%S)

$CLAUDE_CMD --bare -p "Fix the failing test in calc.py. Reply OK or FAIL." \
  --allowedTools "Read,Edit,Bash(python3 -m pytest *)" \
  --permission-mode dontAsk --max-turns 15 --max-budget-usd 0.50 \
  --output-format json > runs/latest.json 2> runs/stderr.txt

if grep -q '"result": *"OK"' runs/latest.json; then
  echo "$stamp ok" >> runs/heartbeat.log
  echo "Nightly fix succeeded"
  exit 0
fi
echo "$stamp fail" >> runs/heartbeat.log
echo "Nightly fix failed"
exit 1
```

### The symptoms

**Symptom 4.** "The hook works when I run Claude Code by hand in this folder: it refuses to finish while pytest fails. In the nightly job it never seems to run. Twice now Claude ended its turn with a failing test in the folder, and nothing pushed it back to work."

**Symptom 5.** "Wednesday's job printed `Nightly fix succeeded` and wrote an `ok` heartbeat. On Thursday morning the tests in the repository were still red."

### Reproduce symptom 5 offline (free)

The stand-in always says `OK` and always succeeds, which is what a confident but wrong run looks like:

```bash
CLAUDE_CMD="python3 stub_claude.py" STUB_SCENARIO=ok ./buggy_nightly.sh
echo "exit: $?"
python3 -m pytest -q
```

With the code as given you should see `Nightly fix succeeded`, `exit: 0`, and then pytest reporting a failure. Symptom 4 cannot be reproduced offline, because the stand-in has no hooks. You can only find it by reading the script against the lesson, or with an optional real run like lab step 16.

### Your task

1. For each symptom, write one sentence that names the cause and the line responsible, before you change anything.
2. Fix both faults with the smallest change. Do not touch `calc.py` or `test_calc.py`.
3. Prove fix 5: re-run the offline command above. The script must now exit non-zero, because the tests fail.
4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. The heartbeat lines are written on both the success and the failure path. Say whether that is correct, and why.

---

## Part 3 (added 2026-11, deepening) — The streamed nightly reader

Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_stream_report.py`, `repro_stream.py` and the outputs stated for them.

A third, separate script. It has **2 more planted faults**, one for each of two mistakes in `lesson.md` section 8. Same rules: symptoms only here, answers in `solution.md`. It does not change Parts 1 or 2.

**Time:** about 30 minutes. **Cost:** none. **Before you start:** you need `fake_stream.py` from `exercise.md` Part C (the code block named `fake_stream.py`). Copy only that block if you have not done Part C.

### The code

Save as `buggy_stream_report.py`, in the same folder as `fake_stream.py`.

```python
"""Nightly job reader. Reads a stream-json run and returns its cost and turns.
Learning prototype."""
import json
import subprocess


def build_command(claude_cmd, prompt):
    return list(claude_cmd) + [
        "-p", prompt, "--bare", "--strict-mcp-config", "--mcp-config", "./mcp.json",
        "--output-format", "stream-json", "--verbose",
        "--permission-mode", "dontAsk",
        "--max-turns", "10", "--max-budget-usd", "0.50",
    ]


def read_run(claude_cmd=("claude",), prompt="job-1", timeout_s=120):
    """Returns (exit_code, reason, report). report is None on failure."""
    try:
        proc = subprocess.run(build_command(claude_cmd, prompt), capture_output=True,
                              text=True, timeout=timeout_s)
    except subprocess.TimeoutExpired:
        return 1, f"timed out after {timeout_s} seconds", None

    lines = [line for line in proc.stdout.splitlines() if line.strip()]
    if not lines:
        return 1, f"exit {proc.returncode}, no output: {proc.stderr[:200]}", None
    last = json.loads(lines[-1])

    if proc.returncode != 0 or last.get("is_error"):
        return 1, f"run failed: subtype {last.get('subtype')}", None
    return 0, "ok", {"cost": last.get("total_cost_usd"), "turns": last.get("num_turns")}
```

### The symptoms

**Symptom 6.** "On some nights the dashboard shows an empty cost and an empty turn count for the job, yet the job is green and exits 0. It only happens on nights when a background task finished just as the run ended. Nobody was alerted."

**Symptom 7.** "The job loads its MCP servers from `./mcp.json` (see `--mcp-config` in `build_command`). A report that relies on a tool from one of those servers has been missing its data for a week. The job is green every night. Exit code 0, a cost, a turn count. Nothing in the log looks wrong."

### Reproduce offline (free)

Save as `repro_stream.py`:

```python
"""Reproduces symptoms 6 and 7 with the fake stream. No model calls, no cost."""
import os
import sys

from buggy_stream_report import read_run

HERE = os.path.dirname(os.path.abspath(__file__))
FAKE = [sys.executable, os.path.join(HERE, "fake_stream.py")]
SCENARIOS = {"6": "trailing", "7": "mcp_error"}

if len(sys.argv) != 2 or sys.argv[1] not in SCENARIOS:
    raise SystemExit("Usage: python repro_stream.py 6|7")

os.environ["FAKE_STREAM_SCENARIO"] = SCENARIOS[sys.argv[1]]
code, reason, report = read_run(claude_cmd=FAKE)
print("exit code:", code)
print("reason:", reason)
print("report:", report)
```

```bash
python repro_stream.py 6
python repro_stream.py 7
```

**With the code as given**, you should see:

| Scenario | What the script prints |
|---|---|
| 6 | `exit code: 0`, `reason: ok` and `report: {'cost': None, 'turns': None}` |
| 7 | `exit code: 0`, `reason: ok` and `report: {'cost': 0.02, 'turns': 3}` |

To see what the fake printed in scenario 6, run `FAKE_STREAM_SCENARIO=trailing python fake_stream.py -p job-1`. To see scenario 7's first line, run it with `mcp_error`. The fake follows the lesson's description of the events. Its key names are not confirmed for the CLI.

### Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible, before you change any code.
2. Fix both faults with the smallest change. Keep the return shape `(exit_code, reason, report)`, and keep `build_command` as it is (the `--mcp-config` entry is correct for this job). The fake ignores `./mcp.json`, so no file is needed offline.
3. Prove each fix by running both scenarios again. When both are fixed: scenario 6 prints `exit code: 0` and `report: {'cost': 0.02, 'turns': 3}`. Scenario 7 prints an exit code that is not 0 and `report: None`.
4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Run scenarios `garbage` and `no_result` as well (set `FAKE_STREAM_SCENARIO` by hand and call `read_run` from a Python prompt, or edit `SCENARIOS`). Your fixed reader must not crash on either.
