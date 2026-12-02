Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fake_claude.py`, `check_offline.py`) and the outputs stated for it.

# 3.5 Solo exercise — a build-log triage wrapper with distinct exit codes

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 to 120 minutes for Part A. (Added 2026-11: Part B, after Part A, adds about 60 to 90 minutes. Added 2026-11, deepening: Part C, at the end, adds about 60 to 90 minutes more.)

**Cost.** Checks 1 to 4 use a stand-in for the `claude` command and cost nothing. They need no account and no key. Check 5 makes one real run, capped by your own `--max-budget-usd`. The content team did not check current prices. Look at `total_cost_usd` in your log line after the run, and remember it is an estimate.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `3.5-work/` folder). The checks need the `jsonschema` package from the lab setup.

---

## Goal

A team's pipeline fails and prints a long test log. Someone has to read the log and sort the failures. You will write a wrapper script, `triage_build.py`, that pipes the log into a scripted Claude Code run and gets back a small structured report.

The lesson's wrapper gave every failure the same exit code, 1. Yours must tell the caller **what kind** of failure happened, with a different exit code for each kind, so that a pipeline can react: page someone for a sign-in failure, raise a limit after a limit hit, and so on.

This is different from the lab in three ways. The input arrives by stdin, so the run needs no tools at all. The schema is larger and you write it yourself. And the failure handling is a classification, not one `FAIL` line.

---

## Requirements

### R1. Module layout

`triage_build.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `SCHEMA` | The JSON schema for the report, as a Python dictionary (R2). |
| `build_command(claude_cmd, bare=False)` | Returns the full command as a list of strings (R3). `claude_cmd` is a list such as `["claude"]`. Your list must start with its items. |
| `run_triage(log_text, claude_cmd=("claude",), bare=False, timeout_s=300)` | Runs one triage and returns a tuple `(exit_code, reason, report)` (R4 to R6). `reason` is a short string. `report` is the validated data on success and `None` on every failure. |

`run_triage` must not call `sys.exit`. Only the script entry point does that.

When the file is run as a script, it reads the build log from stdin, calls `run_triage`, prints the report as JSON on stdout only on success, prints the reason on stderr on failure, and exits with the exit code. It passes `bare=True` when the environment variable `TRIAGE_BARE` is `1`.

Hint, standard-library glue that the lab did not use: `subprocess.run(cmd, input=some_text, capture_output=True, text=True, timeout=...)` feeds `some_text` to the child process's stdin. Do not pass `env=` to `subprocess.run`. The child must inherit your environment.

### R2. The schema, written by hand

The report is one object.

| Property | Rule |
|---|---|
| `build_ok` | boolean, required |
| `failures` | array, required. Each element is an object, described below |

Each element of `failures`:

| Property | Rule |
|---|---|
| `test` | string, at least 1 character, required |
| `category` | one of `assertion`, `dependency`, `timeout`, `other`. Required |
| `summary` | string, 1 to 200 characters, required |

- Use only keywords from topic 1.3.
- Do **not** put a `$schema` line in it (lab step 4b).
- Do not use `format`.

### R3. The command

`build_command` returns a command that:

- runs in print mode, with your prompt text as the prompt;
- asks for `--output-format json` and passes `SCHEMA` with `--json-schema`;
- sets `--permission-mode dontAsk` and allows no tools. The log arrives by stdin, so no tool is needed;
- sets both `--max-turns` and `--max-budget-usd`. Choose the numbers and be ready to defend them;
- adds `--bare` only when `bare` is true;
- contains no secret. The key reaches Claude Code through the environment, never through the command line.

Every item in the list is a string.

### R4. Checks before any money is spent

In this order, inside `run_triage`:

1. If `log_text` is empty or only whitespace, return exit code 2. Start no process.
2. Check the sign-in. If it fails, return exit code 3. Start no model run.
   - With `bare` false: run `claude_cmd` plus `auth status`. Exit code 0 means signed in.
   - With `bare` true: do not run `auth status`. Bare mode signs in only with `ANTHROPIC_API_KEY`, so check that this environment variable is set and not empty. Never print its value.

### R5. Classify how the run ended

Run the command with the log on stdin and a wall-clock timeout of `timeout_s` seconds. Then return the **first** row that matches.

| # | What happened | Exit code |
|---|---|---|
| 1 | The process did not end within `timeout_s` seconds | 7 |
| 2 | stdout is not JSON, or is JSON but not an object | 1 (put the first 200 characters of stderr in `reason`) |
| 3 | `subtype` is `error_max_turns` or `error_max_budget_usd` | 4 |
| 4 | `stop_reason` is `refusal` | 6 |
| 5 | `subtype` is `error_max_structured_output_retries` | 5 |
| 6 | The process exit code is not 0, or `is_error` is true | 1 |
| 7 | There is no `structured_output` field | 5 |
| 8 | `structured_output` fails your own validation against `SCHEMA` | 5 |
| 9 | None of the above | 0, and `report` is the validated data |

So the exit codes mean: 0 success, 1 failed for another reason, 2 bad input, 3 not signed in, 4 limit hit, 5 bad output, 6 refused, 7 timed out.

Read every key with `.get`. Your lab notes tell you which keys your real version prints. Your code must not crash if one is missing.

### R6. One log line per run

After every model run that printed a JSON object, pass or fail, print exactly one line to **stderr** that contains: the process exit code, your outcome code, the `subtype`, the `session_id` and the `total_cost_usd`. Print the values as they are, with no rounding. Nothing but the final report ever goes to stdout.

---

## Constraints

- Only the Python standard library and `jsonschema`.
- No `bypassPermissions`.
- No retries. (Think about which rows of the R5 table you would retry and which you never would. The rubric asks.)
- Do not read data out of the `result` text.
- No key or token in any file, command line, print or error message.
- The build log is synthetic. No real repository or pipeline is touched.

---

## How to check it works

### Check kit, part 1 — `fake_claude.py`

This is test scaffolding, not part of your answer. Copy it into the same folder as `triage_build.py`. It stands in for the `claude` command. It calls no model. It prints a canned result chosen by the environment variable `FAKE_SCENARIO`.

Two honest limits. The key names in its JSON follow the Agent SDK result message, which the lesson says is probably, but not certainly, what the CLI prints. And its exit codes are our choice: 0 for the `success` cases, including the ones with `is_error` true, and 1 for the error subtypes. The docs say only "non-zero" for a failed run. The fake is deliberately a worst case, so that code which trusts the exit code alone fails the checks.

```python
"""Stand-in for the `claude` command. Prints canned results. No model call, no cost.
Test scaffolding only. Key names follow the Agent SDK result message."""
import json
import os
import sys
import time

args = sys.argv[1:]
scenario = os.environ.get("FAKE_SCENARIO", "ok")
is_auth_check = args[:2] == ["auth", "status"]

stdin_chars = None
if not is_auth_check and os.environ.get("FAKE_READ_STDIN") == "1":
    stdin_chars = len(sys.stdin.read())

log_path = os.environ.get("FAKE_ARGV_LOG")
if log_path:
    with open(log_path, "a", encoding="utf-8") as handle:
        handle.write(json.dumps({"args": args, "stdin_chars": stdin_chars}) + "\n")

if is_auth_check:
    sys.exit(1 if scenario == "not_logged_in" else 0)

if "-p" not in args and "--print" not in args:
    print("fake claude: only print mode and 'auth status' are supported", file=sys.stderr)
    sys.exit(1)

if scenario == "bad_flag":
    print("error: unknown option (simulated)", file=sys.stderr)
    sys.exit(1)
if scenario == "hang":
    time.sleep(30)
    sys.exit(1)
if scenario == "not_object":
    print(json.dumps("just a string"))
    sys.exit(0)

GOOD = {"build_ok": False, "failures": [
    {"test": "test_cart_total", "category": "assertion",
     "summary": "Expected 40.0 but got 44.0"},
    {"test": "test_export_csv", "category": "dependency",
     "summary": "No module named 'tabulate'"},
]}
if "FAKE_STRUCTURED" in os.environ:
    GOOD = json.loads(os.environ["FAKE_STRUCTURED"])
BAD = {"build_ok": "no", "failures": [
    {"test": "test_cart_total", "category": "flaky", "summary": ""},
]}

base = {"type": "result", "session_id": "fake-session-0001", "num_turns": 2,
        "total_cost_usd": 0.0123, "usage": {}, "permission_denials": []}
ok = {"subtype": "success", "is_error": False, "stop_reason": "end_turn"}

SCENARIOS = {
    "ok": (0, {**ok, "result": "Done.", "structured_output": GOOD}),
    "no_field": (0, {**ok, "result": "Here is my analysis, in prose."}),
    "is_error": (0, {**ok, "is_error": True, "result": "API Error (simulated)",
                     "structured_output": GOOD}),
    "refusal": (0, {**ok, "is_error": True, "stop_reason": "refusal", "result": ""}),
    "bad_shape": (0, {**ok, "result": "Done.", "structured_output": BAD}),
    "max_turns": (1, {"subtype": "error_max_turns", "is_error": True}),
    "max_budget": (1, {"subtype": "error_max_budget_usd", "is_error": True}),
    "retries": (1, {"subtype": "error_max_structured_output_retries", "is_error": True}),
    "crash": (1, {"subtype": "error_during_execution", "is_error": True,
                  "total_cost_usd": 0}),
    "not_logged_in": (1, {**ok, "is_error": True, "result": "Not logged in (simulated)"}),
}

if scenario not in SCENARIOS:
    print(f"fake claude: unknown FAKE_SCENARIO {scenario!r}", file=sys.stderr)
    sys.exit(1)

exit_code, extra = SCENARIOS[scenario]
print(json.dumps({**base, **extra}))
sys.exit(exit_code)
```

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too. It sets `ANTHROPIC_API_KEY` to an obviously fake value **inside its own process only**, to test that your code never leaks the variable. It does not touch your shell or any file, and it never calls the real `claude`.

```python
"""Offline checks for triage_build.py. Uses fake_claude.py. No model calls, no cost."""
import contextlib
import io
import json
import os
import sys
import tempfile

from jsonschema import Draft202012Validator

import triage_build as tb

HERE = os.path.dirname(os.path.abspath(__file__))
FAKE = [sys.executable, os.path.join(HERE, "fake_claude.py")]
ARGV_LOG = os.path.join(tempfile.mkdtemp(), "argv.jsonl")
FAKE_KEY = "fake-key-for-offline-checks-only"
LOG_TEXT = "FAILED tests/test_cart.py::test_cart_total - assert 44.0 == 40.0\n"

os.environ["FAKE_ARGV_LOG"] = ARGV_LOG
os.environ["FAKE_READ_STDIN"] = "1"
os.environ["ANTHROPIC_API_KEY"] = FAKE_KEY  # this process only; not a real key


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def flag_value(cmd, flag):
    if flag in cmd and cmd.index(flag) + 1 < len(cmd):
        return cmd[cmd.index(flag) + 1]
    return None


def positive_number(value):
    try:
        return float(value) > 0
    except (TypeError, ValueError):
        return False


def is_print_call(call):
    return "-p" in call["args"] or "--print" in call["args"]


def run(scenario, log_text=LOG_TEXT, **kwargs):
    """Run one triage against the fake. Returns (outcome, stderr text, fake calls)."""
    os.environ["FAKE_SCENARIO"] = scenario
    if os.path.exists(ARGV_LOG):
        os.remove(ARGV_LOG)
    captured = io.StringIO()
    with contextlib.redirect_stderr(captured):
        outcome = tb.run_triage(log_text, claude_cmd=FAKE, **kwargs)
    calls = []
    if os.path.exists(ARGV_LOG):
        with open(ARGV_LOG, encoding="utf-8") as handle:
            calls = [json.loads(line) for line in handle]
    return outcome, captured.getvalue(), calls


# --- Check 1: the schema ---
check("1a SCHEMA declares no $schema", "$schema" not in tb.SCHEMA)
try:
    Draft202012Validator.check_schema(tb.SCHEMA)
    check("1b SCHEMA is itself a valid schema", True)
except Exception:
    check("1b SCHEMA is itself a valid schema", False)
validator = Draft202012Validator(tb.SCHEMA)
good = {"build_ok": False, "failures": [
    {"test": "test_a", "category": "timeout", "summary": "Took longer than 10 seconds"}]}
check("1c accepts a good report", validator.is_valid(good))
bad_reports = [
    {"failures": []},
    {"build_ok": "no", "failures": []},
    {"build_ok": False, "failures": "none"},
    {"build_ok": False, "failures": [{"test": "t", "category": "flaky", "summary": "s"}]},
    {"build_ok": False, "failures": [{"test": "t", "category": "timeout", "summary": ""}]},
    {"build_ok": False, "failures": [{"test": "t", "category": "timeout"}]},
    {"build_ok": False, "failures": [{"test": "t", "category": "other", "summary": "x" * 201}]},
]
for number, bad in enumerate(bad_reports, start=1):
    check(f"1d rejects bad report {number}", not validator.is_valid(bad))

# --- Check 2: the command ---
cmd = tb.build_command(["claude"])
bare_cmd = tb.build_command(["claude"], bare=True)
check("2a starts with claude_cmd and uses print mode",
      cmd[0] == "claude" and ("-p" in cmd or "--print" in cmd))
check("2b asks for JSON output", flag_value(cmd, "--output-format") == "json")
check("2c passes SCHEMA with --json-schema",
      json.loads(flag_value(cmd, "--json-schema") or "null") == tb.SCHEMA)
check("2d sets --max-turns to a whole number above zero",
      str(flag_value(cmd, "--max-turns")).isdigit() and int(flag_value(cmd, "--max-turns")) >= 1)
check("2e sets --max-budget-usd above zero",
      positive_number(flag_value(cmd, "--max-budget-usd")))
check("2f dontAsk, and no bypassPermissions",
      flag_value(cmd, "--permission-mode") == "dontAsk" and "bypassPermissions" not in cmd)
check("2g --bare only when asked", "--bare" not in cmd and "--bare" in bare_cmd)
check("2h the key is not on the command line", FAKE_KEY not in " ".join(cmd + bare_cmd))

# --- Check 3: every ending gets the right exit code ---
CASES = [("ok", 0), ("no_field", 5), ("is_error", 1), ("refusal", 6), ("bad_shape", 5),
         ("max_turns", 4), ("max_budget", 4), ("retries", 5), ("crash", 1),
         ("bad_flag", 1), ("not_object", 1), ("not_logged_in", 3)]
results = {}
for scenario, expected in CASES:
    outcome, err_text, calls = run(scenario)
    results[scenario] = (outcome, err_text, calls)
    check(f"3 {scenario} -> exit code {expected} (got {outcome[0]})", outcome[0] == expected)
    check(f"3 {scenario} report only on success", (outcome[2] is not None) == (expected == 0))

# --- Check 4: behaviour around the run ---
outcome, err_text, calls = results["ok"]
check("4a sign-in checked first, then one model run",
      len(calls) == 2 and calls[0]["args"][:2] == ["auth", "status"] and is_print_call(calls[1]))
check("4b the build log went in on stdin",
      len(calls) == 2 and calls[1]["stdin_chars"] == len(LOG_TEXT))
check("4c log line has the session ID and the cost as given",
      "fake-session-0001" in err_text and "0.0123" in err_text)
outcome, err_text, calls = results["max_turns"]
check("4d a failed run is logged too, with session ID and subtype",
      "fake-session-0001" in err_text and "error_max_turns" in err_text)
leaked = any(FAKE_KEY in text or FAKE_KEY in json.dumps(calls) or FAKE_KEY in str(outcome)
             for outcome, text, calls in results.values())
check("4e the key appears in no log line, reason or command", not leaked)
outcome, err_text, calls = results["not_logged_in"]
check("4f not signed in: no model run was started",
      not any(is_print_call(call) for call in calls))
outcome, err_text, calls = run("hang", timeout_s=2)
check(f"4g a hung run times out with exit code 7 (got {outcome[0]})", outcome[0] == 7)
outcome, err_text, calls = run("ok", bare=True)
check("4h bare: no auth status call, --bare sent, success",
      outcome[0] == 0 and len(calls) == 1 and "--bare" in calls[0]["args"])
saved_key = os.environ.pop("ANTHROPIC_API_KEY")
outcome, err_text, calls = run("ok", bare=True)
os.environ["ANTHROPIC_API_KEY"] = saved_key
check(f"4i bare without ANTHROPIC_API_KEY -> 3, nothing started (got {outcome[0]})",
      outcome[0] == 3 and calls == [])
outcome, err_text, calls = run("ok", log_text="   \n")
check(f"4j empty log -> 2, nothing started (got {outcome[0]})",
      outcome[0] == 2 and calls == [])
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. Check 4g takes about 2 seconds. If the script crashes instead, read the traceback:

- A `KeyError: 'structured_output'` or `KeyError: 'subtype'` from inside `triage_build.py` means you read a key without `.get`, or used the field before checking it is there.
- A `TypeError` about `'NoneType' object is not subscriptable` at `outcome[0]` means `run_triage` did not return a 3-item tuple on some path.
- If check 4g hangs for 30 seconds and then fails, your `subprocess.run` has no `timeout`.

### Check 5 — one real run (small cost)

Save this synthetic log as `build-error.txt`.

```text
============================= test session starts ==============================
collected 14 items

tests/test_cart.py ....F                                                 [ 35%]
tests/test_export.py F                                                   [ 42%]
tests/test_sync.py .......F                                              [100%]

=================================== FAILURES ===================================
_______________________________ test_cart_total ________________________________
    def test_cart_total():
>       assert cart_total([10.0, 30.0], tax=0.0) == 40.0
E       assert 44.0 == 40.0
tests/test_cart.py:21: AssertionError
_______________________________ test_export_csv ________________________________
>       from tabulate import tabulate
E       ModuleNotFoundError: No module named 'tabulate'
tests/test_export.py:3: ModuleNotFoundError
_____________________________ test_sync_inventory ______________________________
E       Failed: Timeout >10.0s
tests/test_sync.py:48: Failed
=========================== short test summary info ============================
FAILED tests/test_cart.py::test_cart_total - assert 44.0 == 40.0
FAILED tests/test_export.py::test_export_csv - ModuleNotFoundError: No module named 'tabulate'
FAILED tests/test_sync.py::test_sync_inventory - Failed: Timeout >10.0s
========================= 3 failed, 11 passed in 12.40s ========================
```

Run the wrapper for real, then with an empty input:

```bash
python triage_build.py < build-error.txt > report.json
echo "exit: $?"
cat report.json

python triage_build.py < /dev/null
echo "exit: $?"
```

`<` feeds a file to the program's stdin. `/dev/null` is an empty input.

**Expected, first run:** one log line on your screen with a session ID and a cost. `exit: 0`. `report.json` holds `build_ok` as `false` and three failures: `test_cart_total` as `assertion`, `test_export_csv` as `dependency`, `test_sync_inventory` as `timeout`. The summaries will differ in wording from run to run. The facts should not.

**Expected, second run:** a reason on stderr, `exit: 2`, and no cost, because nothing was started.

**If the first run ends with exit code 5 and "without structured_output":** the lesson could not verify how `dontAsk` treats the `StructuredOutput` tool. Compare with your lab notes from steps 7 and 9. If your notes say `dontAsk` blocked it there too, remove the permission-mode flag for the real run only, and record that as a known gap. Check 2f will then fail, and that is the honest result.

**If it ends with exit code 4:** read the subtype in your log line. If it is `error_max_turns`, your turn limit left no room for the answer.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare. (Added 2026-11: do Part B below first if you plan to do it, and grade both parts together.)

Keep `triage_build.py` and `fake_claude.py`. The debug task reuses the fake, and topic 13.4 puts a wrapper like yours inside a pipeline.

---

## Part B (added 2026-11) — A verifier for a scheduled run

Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `check_scheduled.py` and the outputs stated for it.

**Time:** about 60 to 90 minutes. **Cost:** none. Nothing here calls `claude`.

### Goal

A nightly scheduled run counts the `# TODO` comments in the Python files under `src/` and writes its JSON result to a record file. Nobody watches it. You write the other half: a verifier, `verify_scheduled.py`, that decides in the morning whether to trust that night. It must not believe the run's own words. It counts the TODO comments itself and compares.

Assume the scheduled run (not part of this exercise) does two things on every run, pass or fail: it saves the result JSON to `record_path`, and it calls your `write_heartbeat`. The result JSON looks like the debug task's report: `structured_output` holds `{"total": 3, "files": [{"path": "src/a.py", "count": 2}, ...]}`.

This differs from Part A. Part A classified how one run ended. Part B checks that a run happened at all, that it is fresh, and that its claim matches the facts.

### Requirements

**B1. Module layout.** `verify_scheduled.py` exposes these names, because the check script imports them.

| Name | What it is |
|---|---|
| `SCHEMA` | The schema for `structured_output` (B2). |
| `write_heartbeat(path, status, now)` | Appends one line to the file at `path` (B4). |
| `count_todos(project_dir)` | Counts TODO comments itself (B3). |
| `verify(project_dir, record_path, heartbeat_path, now, max_age_s)` | Returns `(exit_code, reason)` (B5). |

`now` is a `datetime.datetime` with no time zone. None of these functions may call `sys.exit`, run `claude`, or use the network.

Hint, standard-library glue the lab did not use: `datetime.datetime.fromisoformat(text)` reads a time written by `now.isoformat(timespec="seconds")`. Both are ordinary Python and resources.md has no reference code for them.

**B2. The schema, by hand.** An object. `total`: integer, at least 0, required. `files`: array, required. Each element is an object with `path` (string, required) and `count` (integer, at least 1, required). No `$schema` line, no `format`.

**B3. `count_todos`.** Look only at files directly inside `project_dir/src/` whose names end in `.py`. A TODO comment is a line that, after stripping whitespace, starts with `# TODO`. Return a dictionary from path (written `src/name.py`, with a forward slash) to the count. Leave out files with a count of 0.

**B4. `write_heartbeat`.** Create the folder if needed. Append exactly one line: the time as `now.isoformat(timespec="seconds")`, a space, then `status`.

**B5. `verify` checks, in this order, and returns the first that applies.**

| # | What | Exit code |
|---|---|---|
| 1 | The record file does not exist | 10 |
| 2 | The heartbeat file is missing or empty, its last line has no readable time, or that time is more than `max_age_s` seconds before `now` | 11 |
| 3 | The record is not readable JSON, or is JSON but not an object, or has `is_error` true, or has no `structured_output` | 12 |
| 4 | `structured_output` fails your own validation against `SCHEMA` | 14 |
| 5 | The claim disagrees with `count_todos`: the files and counts differ, or `total` is not the true total | 13 |
| 6 | None of the above | 0, reason `ok` |

Every non-zero result has a non-empty reason string. Read result keys with `.get`. Do not require `subtype == "success"`, and do not read the `result` text.

**B6. Entry point.** `python verify_scheduled.py PROJECT_DIR RECORD HEARTBEAT MAX_AGE_S` calls `verify` with the current local time. On success it prints `PASS` to stdout. On failure it prints `FAIL (code): reason` to stderr. It exits with the code.

**B7. Written answers, in `schedule_notes.md`.**

1. One crontab line that would run a script at seven minutes past 9 on weekdays. Use a placeholder path.
2. The five lesson 3.11 questions, answered for this nightly job.
3. Two different reasons the schedule could silently not run, and which of your exit codes shows each one.
4. Which of your checks are deterministic and which depend on a model's words.

### Constraints

- Only the Python standard library and `jsonschema`.
- Never trust a claim from the run. The files and counts must come from your own code.
- No key, token or real data. Everything here is synthetic.
- No retries and no scheduling code in this part. The crontab line is text only.

### How to check it works

Copy `check_scheduled.py` into the folder with your `verify_scheduled.py`. It builds temporary projects, records and heartbeat files, and never calls `claude`.

```python
"""Offline checks for verify_scheduled.py. No model calls, no cost."""
import datetime as dt
import json
import os
import tempfile

import verify_scheduled as vs

NOW = dt.datetime(2026, 11, 26, 9, 30, 0)
MAX_AGE = 7200
GOOD = {"total": 3, "files": [{"path": "src/a.py", "count": 2},
                              {"path": "src/b.py", "count": 1}]}
reasons = []


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def stamp(age_s):
    return (NOW - dt.timedelta(seconds=age_s)).isoformat(timespec="seconds")


def make_project():
    root = tempfile.mkdtemp()
    os.makedirs(os.path.join(root, "src"))
    for name, count in (("a.py", 2), ("b.py", 1), ("c.py", 0)):
        with open(os.path.join(root, "src", name), "w", encoding="utf-8") as handle:
            handle.write("x = 1\n" + "# TODO: fix this\n" * count)
    with open(os.path.join(root, "src", "notes.txt"), "w", encoding="utf-8") as handle:
        handle.write("# TODO: not a python file\n")
    return root


def scenario(record=None, raw=None, no_record=False, hb_text="fresh", drop=()):
    root = make_project()
    runs = os.path.join(root, "runs")
    os.makedirs(runs)
    rec = os.path.join(runs, "latest.json")
    hbp = os.path.join(runs, "heartbeat.log")
    base = {"subtype": "success", "is_error": False, "session_id": "s-1",
            "total_cost_usd": 0.01, "structured_output": GOOD}
    base.update(record or {})
    for key in drop:
        base.pop(key, None)
    if not no_record:
        with open(rec, "w", encoding="utf-8") as handle:
            handle.write(raw if raw is not None else json.dumps(base))
    if hb_text == "fresh":
        hb_text = stamp(3600) + " ok\n"
    if hb_text is not None:
        with open(hbp, "w", encoding="utf-8") as handle:
            handle.write(hb_text)
    return root, rec, hbp


def expect(label, code, **kwargs):
    root, rec, hbp = scenario(**kwargs)
    got = vs.verify(root, rec, hbp, NOW, MAX_AGE)
    reasons.append(got)
    check(f"{label} -> {code} (got {got[0]})", got[0] == code)


# --- Check 1: the helpers ---
folder = tempfile.mkdtemp()
path = os.path.join(folder, "new_folder", "heartbeat.log")
vs.write_heartbeat(path, "ok", NOW)
vs.write_heartbeat(path, "fail run_failed", NOW)
with open(path, encoding="utf-8") as handle:
    lines = handle.read().splitlines()
check("1a write_heartbeat makes the folder and appends two lines", len(lines) == 2)
check("1b heartbeat line is the ISO time, a space, the status",
      lines[:1] == ["2026-11-26T09:30:00 ok"])
check("1c count_todos counts only .py files with TODO lines",
      vs.count_todos(make_project()) == {"src/a.py": 2, "src/b.py": 1})

# --- Check 2: verify ---
expect("2a good record and fresh heartbeat", 0)
expect("2b no record", 10, no_record=True)
expect("2c no heartbeat file", 11, hb_text=None)
expect("2d stale heartbeat", 11, hb_text=stamp(10800) + " ok\n")
expect("2e unreadable heartbeat", 11, hb_text="not a timestamp\n")
expect("2f last heartbeat line decides", 0, hb_text=stamp(100000) + " ok\n" + stamp(600) + " ok\n")
expect("2g record is not JSON", 12, raw="this is not json")
expect("2h record is a JSON list", 12, raw="[]")
expect("2i is_error true with data present", 12, record={"is_error": True})
expect("2j no structured_output", 12, drop=("structured_output",))
expect("2k run failure beats a wrong claim", 12,
       record={"is_error": True, "structured_output": {"total": 9, "files": []}})
expect("2l total is a string", 14, record={"structured_output": {"total": "3", "files": GOOD["files"]}})
expect("2m count of 0 is not allowed", 14,
       record={"structured_output": {"total": 0, "files": [{"path": "src/c.py", "count": 0}]}})
expect("2n files missing", 14, record={"structured_output": {"total": 3}})
expect("2o a file that has no TODO is claimed", 13,
       record={"structured_output": {"total": 3, "files": [{"path": "src/zzz.py", "count": 3}]}})
expect("2p wrong total", 13, record={"structured_output": {"total": 4, "files": GOOD["files"]}})

root, rec, hbp = scenario()
with open(os.path.join(root, "src", "a.py"), "a", encoding="utf-8") as handle:
    handle.write("# TODO: planted after the run\n")
got = vs.verify(root, rec, hbp, NOW, MAX_AGE)
reasons.append(got)
check(f"2q a fact changed after the run -> 13 (got {got[0]})", got[0] == 13)
check("2r every non-zero result has a reason",
      all(isinstance(text, str) and text for code, text in reasons if code != 0))
```

Run it:

```bash
python check_scheduled.py
```

**Pass mark:** all 21 lines start with `PASS`. If the script crashes, read the traceback. A `KeyError` or `TypeError` from inside `verify_scheduled.py` usually means you used the record before checking its shape (checks 2h, 2j, 2n), or compared a naive and a timezone-aware time.

Then do one manual fault injection with the entry point. Build a folder with the same layout as the checks, run the entry point, and confirm `PASS` and exit 0. Add one `# TODO` line to a file under `src/`, run it again, and confirm exit 13. A verifier you have never seen fail is unproven.

Grade yourself with the Part B items in `rubric.md`, then compare with `solution.md` Part C.

---

## Part C (added 2026-11, deepening) — A fleet runner that reads streams and caps its own concurrency

Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `fake_stream.py`, `check_fleet.py` and the outputs stated for them.

**Time:** about 60 to 90 minutes. **Cost:** none. Nothing here calls the real `claude`.

### Goal

A team runs many `claude -p` jobs a night. You write `fleet.py`. It runs a list of jobs through a worker pool of a size you choose, reads each job's `stream-json` output by event type, gates on `system/init`, gives every job an ID you control, and then raises alerts for failed jobs and for jobs that cost far more than the median.

This differs from Part A (one run, final JSON object) and Part B (a record file written earlier). Here the input is a stream with several event kinds, and many runs happen at once.

### Requirements

**C1. Module layout.** `fleet.py` exposes these names, because the check script imports them.

| Name | What it is |
|---|---|
| `build_command(claude_cmd, job_id, session_id)` | The command as a list of strings (C2). |
| `parse_stream(text)` | Reads the whole stdout text and returns a dict with keys `init`, `result`, `retries` (C3). |
| `run_job(job_id, claude_cmd, timeout_s=60)` | Runs one job and returns `(exit_code, reason, summary)` (C4). |
| `run_fleet(job_ids, claude_cmd, max_workers, timeout_s=60)` | Runs all jobs with at most `max_workers` at once and returns the list of `run_job` results in the same order as `job_ids` (C5). |
| `cost_alerts(summaries, multiple)` | Returns the `job_id`s whose cost is above `multiple` times the median cost (C6). |
| `fleet_alerts(job_ids, results, multiple)` | Returns a sorted list of `(job_id, kind)` tuples (C6). |

None of these may call `sys.exit`.

Hint, standard-library glue the lab did not use: `concurrent.futures.ThreadPoolExecutor(max_workers=n)` with its `map` method runs a function over a list with at most `n` threads and keeps the results in order. `uuid.uuid4()` makes a random UUID, and `str(...)` of it is the text form. `statistics.median(list)` gives the median. All are ordinary Python and resources.md has no reference code for them.

**C2. The command.** After the items of `claude_cmd`, it uses print mode with `job_id` as the prompt, and sets `--bare`, `--strict-mcp-config`, `--output-format stream-json`, `--verbose`, `--permission-mode dontAsk` (never `bypassPermissions`), `--max-turns` and `--max-budget-usd` with positive values you choose, and `--session-id` with the `session_id` given. Every item is a string. No secret on the command line.

**C3. `parse_stream(text)`.** Go through the lines. A line that is not JSON, or is JSON but not an object, is skipped. `init` is the first event whose `type` is `system` and `subtype` is `init`, or `None`. `result` is the **last** event whose `type` is `result`, or `None`. `retries` counts events whose `type` is `system` and `subtype` is `api_retry`. Find the result by `type`, never by position.

**C4. `run_job`.** Make a new UUID for the job and put it in the command and in `summary["session_id"]`. `summary` is a dict with keys `job_id`, `session_id`, `cost`, `turns`, `retries`, `subtype`. Start with `cost`, `turns` and `subtype` as `None` and `retries` as 0, so even a timed-out job has a session ID you can look up. Run the command with `subprocess.run(..., capture_output=True, text=True, timeout=timeout_s)`. Then return the **first** row that matches.

| # | What happened | Exit code |
|---|---|---|
| 1 | The process did not end within `timeout_s` seconds | 20 |
| 2 | `init` has a non-empty `mcp_server_errors` or `plugin_errors` | 22 |
| 3 | There is no `result` event (put the first 200 characters of stderr in `reason`) | 21 |
| 4 | The process exit code is not 0, or `is_error` is true, or `subtype` is not `success` | 23 |
| 5 | None of the above | 0, reason `ok` |

Fill `cost`, `turns` and `subtype` in `summary` from the `result` event as soon as there is one, before row 4. Fill `retries` from `parse_stream`. Read every key with `.get`.

**C5. `run_fleet`.** At most `max_workers` jobs run at once, and the order of the results matches the order of `job_ids`.

**C6. Alerts.** `cost_alerts` ignores summaries whose cost is not a number, returns an empty list if there are no numeric costs, and otherwise returns the `job_id`s whose cost is greater than `multiple` times the median of all numeric costs. `fleet_alerts` returns `(job_id, "failed")` for every job whose exit code is not 0, and `(job_id, "cost")` for every job in `cost_alerts`, sorted.

**C7. Written answers, in `fleet_notes.md`.**

1. How you chose `max_workers` for the real fleet. Which number would you start from, and what would make you lower it? (The docs give no cap. Say what is documented and what is your own design.)
2. Which telemetry you would switch on for a 20-second job, and why short jobs can lose it.
3. Where you would get the cost number for one run, for the whole fleet, and for billing truth.
4. The three legs of the risk if these jobs read other people's text, and which leg you would remove.

### Constraints

- Only the Python standard library.
- No retries in this part. Say in `fleet_notes.md` which exit codes you would never retry.
- Never read data out of the `result` text.
- No key, token or real data. Everything is synthetic.

### How to check it works

Two files, copied into the folder with `fleet.py`. The first is a stand-in for `claude`. Its stream follows the lesson's description of the events. The key names are not confirmed for the CLI (lab step 21 checks them), and its exit codes are our choice: 0 for the cases that have a `result`, including `is_error` true, and 1 for the error subtype.

`fake_stream.py`

```python
"""Stand-in for `claude -p --output-format stream-json`. No model call, no cost.
Test scaffolding only. Event key names follow the lesson's description."""
import json
import os
import sys
import time

args = sys.argv[1:]
if "-p" not in args:
    print("fake_stream: only print mode is supported", file=sys.stderr)
    sys.exit(1)
prompt = args[args.index("-p") + 1]
scenario = json.loads(os.environ.get("FAKE_JOB_SCENARIOS", "{}")).get(
    prompt, os.environ.get("FAKE_STREAM_SCENARIO", "ok"))
cost = json.loads(os.environ.get("FAKE_COSTS", "{}")).get(prompt, 0.02)
session_id = args[args.index("--session-id") + 1] if "--session-id" in args else "fake-session"
conc_log = os.environ.get("FAKE_CONC_LOG")


def mark(word):
    if conc_log:
        with open(conc_log, "a", encoding="utf-8") as handle:
            handle.write(f"{time.time():.3f} {word} {prompt}\n")


def emit(obj):
    print(json.dumps(obj), flush=True)


mark("start")
time.sleep(float(os.environ.get("FAKE_WORK_S", "0")))
if scenario == "hang":
    time.sleep(30)

init = {"type": "system", "subtype": "init", "session_id": session_id, "mcp_servers": []}
if scenario == "mcp_error":
    init["mcp_server_errors"] = [{"name": "tracker", "type": "url_missing_type",
                                  "message": "url entry has no type"}]
if scenario == "plugin_error":
    init["plugin_errors"] = [{"plugin": "p", "type": "load", "message": "failed to load"}]
emit(init)
if scenario == "garbage":
    print("this line is not json", flush=True)
if scenario == "retry":
    for attempt in (1, 2):
        emit({"type": "system", "subtype": "api_retry", "attempt": attempt, "max_retries": 10,
              "retry_delay_ms": 500, "error_status": 529, "error": "overloaded"})
if scenario == "no_result":
    mark("end")
    sys.exit(1)

result = {"type": "result", "subtype": "success", "is_error": False, "session_id": session_id,
          "num_turns": 3, "result": "Done.", "stop_reason": "end_turn",
          "total_cost_usd": cost, "usage": {}, "permission_denials": []}
exit_code = 0
if scenario == "max_turns":
    result.update(subtype="error_max_turns", is_error=True)
    result.pop("result")
    exit_code = 1
if scenario == "is_error":
    result["is_error"] = True
emit(result)
if scenario == "trailing":
    emit({"type": "system", "subtype": "task_notification", "message": "background task finished"})
mark("end")
sys.exit(exit_code)
```

`check_fleet.py`

```python
"""Offline checks for fleet.py. Uses fake_stream.py. No model calls, no cost."""
import json
import os
import sys
import tempfile
import uuid

import fleet

HERE = os.path.dirname(os.path.abspath(__file__))
FAKE = [sys.executable, os.path.join(HERE, "fake_stream.py")]


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def flag_value(cmd, flag):
    if flag in cmd and cmd.index(flag) + 1 < len(cmd):
        return cmd[cmd.index(flag) + 1]
    return None


def is_uuid(text):
    try:
        uuid.UUID(str(text))
        return True
    except ValueError:
        return False


def max_overlap(path):
    events = []
    with open(path, encoding="utf-8") as handle:
        for line in handle:
            stamp, word, _job = line.split()
            events.append((float(stamp), 1 if word == "start" else 0))
    events.sort()
    current = best = 0
    for _stamp, kind in events:
        current += 1 if kind == 1 else -1
        best = max(best, current)
    return best


def run_one(scenario, **kwargs):
    os.environ["FAKE_STREAM_SCENARIO"] = scenario
    return fleet.run_job("job-x", FAKE, **kwargs)


# --- Check 1: parse_stream ---
text = "\n".join([
    json.dumps({"type": "system", "subtype": "init"}),
    "not json at all",
    json.dumps({"type": "system", "subtype": "api_retry"}),
    json.dumps({"type": "result", "subtype": "success", "total_cost_usd": 0.5}),
    json.dumps({"type": "system", "subtype": "task_notification"}),
])
parsed = fleet.parse_stream(text)
check("1a the result is found by type, not position",
      parsed["result"] is not None and parsed["result"].get("total_cost_usd") == 0.5)
check("1b init is found", parsed["init"] is not None and parsed["init"].get("subtype") == "init")
check("1c retries are counted", parsed["retries"] == 1)
empty = fleet.parse_stream("")
check("1d empty text gives no init, no result, 0 retries",
      empty["init"] is None and empty["result"] is None and empty["retries"] == 0)
check("1e JSON that is not an object is skipped",
      fleet.parse_stream('[1]\n"x"\n')["result"] is None)

# --- Check 2: the command ---
sid = str(uuid.uuid4())
cmd = fleet.build_command(["claude"], "job-7", sid)
check("2a --bare and --strict-mcp-config", "--bare" in cmd and "--strict-mcp-config" in cmd)
check("2b stream-json with --verbose",
      flag_value(cmd, "--output-format") == "stream-json" and "--verbose" in cmd)
check("2c --session-id carries the given UUID", flag_value(cmd, "--session-id") == sid)
check("2d both limits are positive numbers",
      str(flag_value(cmd, "--max-turns")).isdigit() and int(flag_value(cmd, "--max-turns")) >= 1
      and float(flag_value(cmd, "--max-budget-usd") or 0) > 0)
check("2e dontAsk and no bypassPermissions",
      flag_value(cmd, "--permission-mode") == "dontAsk" and "bypassPermissions" not in cmd)
check("2f every item is a string", all(isinstance(item, str) for item in cmd))

# --- Check 3: every ending gets the right exit code ---
CASES = [("ok", 0), ("trailing", 0), ("retry", 0), ("garbage", 0), ("mcp_error", 22),
         ("plugin_error", 22), ("max_turns", 23), ("is_error", 23), ("no_result", 21)]
summaries = []
by_scenario = {}
for scenario, expected in CASES:
    code, reason, summary = run_one(scenario)
    summaries.append(summary)
    by_scenario[scenario] = summary
    check(f"3 {scenario} -> exit code {expected} (got {code})", code == expected)
code, reason, summary = run_one("hang", timeout_s=2)
summaries.append(summary)
check(f"3j a hung job times out with exit code 20 (got {code})", code == 20)
check("3k every summary, even the timed-out one, has a session ID that is a UUID",
      all(is_uuid(item.get("session_id")) for item in summaries))
check("3l ok summary has cost 0.02 and 3 turns",
      by_scenario["ok"].get("cost") == 0.02 and by_scenario["ok"].get("turns") == 3)
check("3m retry summary counts 2 retries", by_scenario["retry"].get("retries") == 2)
check("3n a limit hit still reports its subtype and cost",
      by_scenario["max_turns"].get("subtype") == "error_max_turns"
      and by_scenario["max_turns"].get("cost") == 0.02)

# --- Check 4: the fleet ---
os.environ["FAKE_STREAM_SCENARIO"] = "ok"  # the last run_one call left it on "hang"
os.environ["FAKE_WORK_S"] = "0.3"
os.environ["FAKE_COSTS"] = json.dumps({"job-4": 0.9})
os.environ["FAKE_JOB_SCENARIOS"] = json.dumps({"job-2": "max_turns"})
conc_log = os.path.join(tempfile.mkdtemp(), "conc.log")
os.environ["FAKE_CONC_LOG"] = conc_log
ids = [f"job-{n}" for n in range(1, 7)]
results = fleet.run_fleet(ids, FAKE, max_workers=2)
check("4a results come back in job order", [r[2].get("job_id") for r in results] == ids)
check("4b never more than 2 jobs at once", max_overlap(conc_log) <= 2)
check("4c the jobs do run in parallel", max_overlap(conc_log) == 2)
check("4d session IDs are unique", len({r[2].get("session_id") for r in results}) == 6)
check("4e alerts are job-2 failed and job-4 cost",
      fleet.fleet_alerts(ids, results, 3) == [("job-2", "failed"), ("job-4", "cost")])
check("4f no numeric costs gives no cost alerts",
      fleet.cost_alerts([{"job_id": "a", "cost": None}], 3) == [])
os.remove(conc_log)
fleet.run_fleet(ids[:3], FAKE, max_workers=1)
check("4g one worker means one job at a time", max_overlap(conc_log) == 1)
```

Run it:

```bash
python check_fleet.py
```

**Pass mark:** all 32 lines start with `PASS`. Check 3j takes about 2 seconds, and check 4 takes a few seconds, because each fake job sleeps 0.3 seconds. If the script crashes, read the traceback:

- `AttributeError: 'NoneType' object has no attribute 'get'` from `fleet.py` means you used `init` or `result` before testing it is not `None`.
- `TypeError: unsupported operand` in `cost_alerts` means you compared a `None` cost.
- If check 3j hangs for 30 seconds and then fails, your `subprocess.run` has no `timeout`.
- If 4c fails and 4b passes, the pool may have one worker, or the jobs ran one after another.

Then do one manual fault injection. Change your `parse_stream` to take the last line instead of the last `result` event, run `check_fleet.py` again, and confirm checks 1a and 3 (`trailing`) fail. Put it back. A reader you have never seen fail is unproven.

Grade yourself with the Part C items in `rubric.md`, then compare with `solution.md` Part E.
