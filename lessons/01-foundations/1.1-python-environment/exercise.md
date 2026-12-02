Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`check_layout.py`, `test_acceptance.py`) and the outputs stated for it.

# 1.1 Solo exercise — a test-suite health report

Build this from an empty folder and blank files. Do not copy your lab folder and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 75 to 90 minutes.

**Cost:** none. No account and no API key. You need an internet connection for the installs.

---

## Goal

A team runs several test suites every night. You will write a small Python project that takes each suite's list of results and reports how healthy the suite is.

The real goal is the project around the code: a new folder, its own virtual environment, a pinned dependency, a requirements file, your own automated tests, and proof that the whole thing can be rebuilt from nothing.

All data is synthetic. No real system is touched.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `report.py`.

```python
THRESHOLD = 0.75

NIGHTLY_RUNS = {  # synthetic data
    "checkout": ["pass", "pass", "fail", "pass"],
    "login": ["pass", "pass", "pass", "pass", "pass"],
    "search": ["fail", "skip", "fail", "pass", "error", "pass"],
    "export": [],
}
```

Each value is a list of result strings for one suite.

---

## Requirements

### R1. A new project with its own environment

- A new, empty folder. `work/suite-health` inside this topic folder is fine. It must not be your lab folder.
- A virtual environment named `.venv` inside that folder, created with the `venv` module.
- A `.gitignore` in the project folder that excludes the environment.

### R2. Dependencies, pinned and recorded

- Install `requests` **pinned** to the exact version that your lab's `requirements.txt` recorded. Use the pinned form of the install command from the lesson. If the lab's `requirements.txt` is not available, install `requests` unpinned, read its version from `python3 -m pip freeze`, then reinstall it pinned to that version.
- Install `pytest`.
- Write a `requirements.txt` that lists everything installed in the environment, one `name==version` per line.
- Your code does not import `requests`. As in the lesson, it is installed and recorded only. Calling an API with it is topic 1.5.

### R3. The module `summary.py`

Four functions. The check kit imports these exact names.

| Function | Returns |
|---|---|
| `count_results(results)` | A dictionary with exactly four keys: `total`, `passed`, `failed`, `other`. `"pass"` counts as passed. `"fail"` counts as failed. Any other value counts as other. `total` is the length of the list. |
| `pass_rate(results)` | `passed / (passed + failed)`, rounded to 2 decimal places. Results counted as `other` are left out of the rate. When `passed + failed` is 0, return `0.0`. |
| `verdict(results, threshold)` | `"no data"` when `passed + failed` is 0. Otherwise `"healthy"` when the pass rate is greater than or equal to `threshold`. Otherwise `"unhealthy"`. |
| `report_line(name, results, threshold)` | One string in exactly this form: `checkout: 3 of 4 passed, rate 0.75, healthy` (name, passed, total, rate, verdict). |

- No function may change the list it is given.
- No function prints anything.

### R4. The script `report.py`

- Holds the starter data.
- Imports from `summary.py`.
- When run, prints one report line per suite, in the order of the dictionary, using `THRESHOLD`.

### R5. Your own tests in `test_summary.py`

- At least 6 tests, written by you, before you copy in the check kit.
- Each test imports from `summary.py` and uses `assert`.
- Between them, your tests must cover at least these four cases:
  - an empty list;
  - a list that contains values other than `"pass"` and `"fail"`;
  - a pass rate that needs rounding;
  - a pass rate exactly equal to the threshold.
- Every test passes, and the run ends with exit code 0.

---

## Constraints

- Flat layout: every file sits directly in the project folder. No `src` folder and no pytest config file.
- `summary.py` and `report.py` use only what basic Python gives you. No imports other than `report.py` importing from `summary.py`.
- Run tests with `python -m pytest`, not with bare `pytest`.
- No secrets anywhere. This project needs none. Do not create any file that holds a key or a password.
- Do not use `uv`. This exercise practises the base path.
- Before every install, confirm the interpreter with `which python`.

---

## How to check it works

### Check 1 — the script

```bash
python report.py
```

Expected output, exactly:

```text
checkout: 3 of 4 passed, rate 0.75, healthy
login: 5 of 5 passed, rate 1.0, healthy
search: 2 of 6 passed, rate 0.5, unhealthy
export: 0 of 0 passed, rate 0.0, no data
```

### Check 2 — your own tests

```bash
python -m pytest test_summary.py
echo $?
```

Expected: at least 6 tests collected, all passing, and `0`.

### Check 3 — do your tests catch anything?

A test that can never fail proves nothing. Break `summary.py` in each of these ways, one at a time. After each change run `python -m pytest test_summary.py` and then `echo $?`. Then undo the change.

| Break it like this | Expected |
|---|---|
| Make `verdict` call a suite unhealthy when its rate is exactly equal to the threshold | At least one of your tests fails. Exit code 1 |
| Remove the rounding from `pass_rate` | At least one of your tests fails. Exit code 1 |
| Count `"skip"` as a failure in `count_results` | At least one of your tests fails. Exit code 1 |
| Rename `test_summary.py` to `summary_tests.py` and run `python -m pytest` | No tests collected. Exit code 5. Rename it back |

For each failing run, read the `E` line and the `FAILED` line and say aloud which test failed and what the real value was. If a break does not turn any test red, you are missing a test. Write it, then try the break again.

### Check 4 — the layout check kit

This is test scaffolding, not part of your answer. Copy it into the project folder as `check_layout.py`.

```python
"""Layout checks for the exercise project. Standard library only. Test scaffolding."""
import os
import sys


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def read_lines(path):
    if not os.path.isfile(path):
        return []
    with open(path) as handle:
        return [line.strip() for line in handle if line.strip()]


def is_pinned(line):
    parts = line.split("==")
    return len(parts) == 2 and parts[0] != "" and parts[1] != ""


here = os.path.realpath(os.getcwd())
env_dir = os.path.realpath(sys.prefix)

check("1 this script is running on the project's own .venv interpreter",
      os.path.basename(env_dir) == ".venv" and os.path.dirname(env_dir) == here)
check("2 .venv/pyvenv.cfg exists",
      os.path.isfile(os.path.join(".venv", "pyvenv.cfg")))
check("3 .gitignore has the line .venv/",
      ".venv/" in read_lines(".gitignore"))

requirements = read_lines("requirements.txt")
names = [line.split("==")[0].lower() for line in requirements]
check("4 requirements.txt exists and is not empty", len(requirements) > 0)
check("5 every line of requirements.txt is name==version",
      len(requirements) > 0 and all(is_pinned(line) for line in requirements))
check("6 requirements.txt lists requests and pytest",
      "requests" in names and "pytest" in names)

files = os.listdir(".")
check("7 summary.py, report.py and test_summary.py are in the project folder",
      all(name in files for name in ("summary.py", "report.py", "test_summary.py")))
check("8 no src folder and no pytest config file (flat layout)",
      "src" not in files and "pytest.toml" not in files)
```

Run it from the project folder with the environment active:

```bash
python check_layout.py
```

**Pass mark:** every line starts with `PASS`. If line 1 says `FAIL`, you are not running the environment's interpreter. Check with `which python`.

### Check 5 — the acceptance tests

Do this only after checks 1 to 4 pass. This is test scaffolding too. Copy it into the project folder as `test_acceptance.py`.

```python
"""Acceptance tests for summary.py. Test scaffolding: copy in only after your own tests pass."""
from summary import count_results, pass_rate, report_line, verdict

CHECKOUT = ["pass", "pass", "fail", "pass"]
SEARCH = ["fail", "skip", "fail", "pass", "error", "pass"]


def test_count_results_mixed():
    assert count_results(SEARCH) == {"total": 6, "passed": 2, "failed": 2, "other": 2}


def test_count_results_empty():
    assert count_results([]) == {"total": 0, "passed": 0, "failed": 0, "other": 0}


def test_count_results_does_not_change_its_input():
    data = ["pass", "fail"]
    count_results(data)
    assert data == ["pass", "fail"]


def test_pass_rate_leaves_out_other_results():
    assert pass_rate(SEARCH) == 0.5


def test_pass_rate_rounds_to_two_places():
    assert pass_rate(["pass", "pass", "fail"]) == 0.67


def test_pass_rate_of_empty_list_is_zero():
    assert pass_rate([]) == 0.0


def test_pass_rate_with_only_other_results_is_zero():
    assert pass_rate(["skip", "error"]) == 0.0


def test_verdict_at_the_threshold_is_healthy():
    assert verdict(CHECKOUT, 0.75) == "healthy"


def test_verdict_below_the_threshold_is_unhealthy():
    assert verdict(SEARCH, 0.75) == "unhealthy"


def test_verdict_with_nothing_to_judge_is_no_data():
    assert verdict([], 0.75) == "no data"
    assert verdict(["skip"], 0.75) == "no data"


def test_report_line_format():
    assert report_line("checkout", CHECKOUT, 0.75) == "checkout: 3 of 4 passed, rate 0.75, healthy"
    assert report_line("export", [], 0.75) == "export: 0 of 0 passed, rate 0.0, no data"
```

Run everything:

```bash
python -m pytest
echo $?
```

Expected: your tests plus these 11 are collected, all pass, and the exit code is `0`.

If an acceptance test fails and none of yours did, that is a gap in your own tests. Note which case you missed. You will need it for the rubric.

### Check 6 — rebuild from nothing

```bash
deactivate
python3 -m venv --clear .venv
source .venv/bin/activate
which python
python3 -m pip install -r requirements.txt
python3 -m pip freeze
python -m pytest
echo $?
python report.py
```

Expected: `which python` ends in `.venv/bin/python`. The freeze output matches `requirements.txt` line for line, and the `requests==` line shows the version you pinned. All tests pass, the exit code is `0`, and the report prints the four lines from check 1.

### Then grade yourself

Open `rubric.md` and grade your project. After that, read `solution.md` and compare.

Keep the project folder.

---

# Part B — a command-line tool with exit codes, a locked install and richer tests (added 2026-11, deepening)

Do Part A first and grade it. Part B is a second project, built from blank files, that practises lesson sections 3.8 to 3.16. **Time:** about 75 to 90 minutes. **Cost:** none. No account, no API key, no paid call. All data is synthetic, and nothing here needs a secret or an environment variable. You need the internet for the installs. Do not open `solution.md` Part A2 until your version passes the checks below, or you have been stuck for 30 minutes on one point.

## B. Goal

Turn the health report into a real command. It reads suite results from a text file, prints one report line per suite, and **returns an exit code that a script can trust**. The project around it must be reproducible: a locked, hashed install that rebuilds from nothing, and a `pyproject.toml` that says what the project is.

## B. Input file format

One suite per line: the suite name, a colon, then results separated by commas. Spaces around names and results do not matter. Blank lines are ignored. A suite with nothing after the colon has no results.

```text
checkout: pass,pass,fail,pass
login: pass,pass,pass,pass,pass
search: fail,skip,fail,pass,error,pass
export:
```

## B. Requirements

### B-R1. A new project

- A new empty folder `work/suite-health-cli` inside this topic folder, with its own `.venv`, a `.gitignore` containing `.venv/`, and a copy of your finished `summary.py` from Part A. Copy only that one file. Copying one finished file of your own code is allowed. Copying the whole folder is not.
- Create the three data files by hand: `runs.txt` (the four lines above), `runs_ok.txt` (one line: `login: pass,pass,pass`) and `bad.txt` (one line: `checkout pass,pass`).

### B-R2. The module `health_cli.py`

Standard library plus `summary` only. Every function has type hints. Three functions, and the check kit imports these exact names:

| Function | Behaviour |
|---|---|
| `parse_runs(text)` | Returns a dictionary from suite name to list of result strings, in file order. Strips spaces. Skips blank lines. A line with no colon, or with an empty name, raises `ValueError`. The message must contain `line N`, where N counts from 1 over **all** lines, blank ones included. |
| `evaluate(runs, threshold)` | Returns a tuple `(lines, code)`. `lines` are the `report_line` strings in order. `code` is `0` only when there is at least one suite and **every** suite's verdict is `"healthy"`. Otherwise `1`. A suite with `"no data"` is not healthy. An empty dictionary is not healthy. |
| `main(argv=None)` | `argv` defaults to `sys.argv[1:]`. Takes a file path and an optional threshold (default `0.75`). Prints each report line to standard output. Returns the code from `evaluate`. Returns `2` for any usage problem: wrong number of arguments, a threshold that is not a number, a file that cannot be read, or a bad line in the file. In each of those cases it prints a short message to **standard error**, prints nothing to standard output, and does not raise. |

- `parse_runs` and `evaluate` do not print and do not read files.
- The script ends with the `if __name__ == "__main__":` guard and `sys.exit(main())`. `main` returns an integer in every case.

### B-R3. Tests in `test_health_cli.py`

At least 8 tests, written by you before you copy in the acceptance kit. Between them they must use:

- `@pytest.mark.parametrize` with at least 3 rows;
- `pytest.raises` with `match=` checking the line number;
- a fixture that uses `tmp_path` to write a results file;
- one registered marker named `cli`, applied to every test that calls `main`.

### B-R4. pytest config

A file `pytest.toml` that registers the `cli` marker and makes unregistered markers an error. Nothing else configures pytest in this folder: no `pytest.ini`, and no `[tool.pytest]` table in `pyproject.toml`.

### B-R5. `pyproject.toml`

Write it from the lesson, not from copied text. It must contain:

- a `[build-system]` table;
- a `[project]` table with a name, a version, `requires-python` set to at least 3.11 and `dependencies` listing `requests` with a lower bound taken from **your** `pip freeze`;
- a `[dependency-groups]` table with a `dev` group holding `pytest`.

Hint (updated 2026-12, review fix): `requests` must be installed before its version shows up in `pip freeze`. Install it first (`python3 -m pip install requests`), or fill in the bound after the hashed install in B-R6, reading the version from that `pip freeze`. Then complete `pyproject.toml`.

Do not run `pip install` on it. The lesson did not verify that pip can build a flat two-file project.

### B-R6. A locked, hashed install

- Install `pip-tools` in the environment. Write `requirements.in` listing `requests` and `pytest` (names only, no versions).
- Generate `requirements.txt` with hashes using `pip-compile`.
- Rebuild the environment from nothing and install **only** from that file in hash-checking mode.

### B-R7. A type check

Install `mypy`, run it on `health_cli.py`, and get no lines containing `error:`. Do this before the rebuild in B-R6, because `mypy` is not in your requirements file.

## B. Constraints

- Flat layout. No `src` folder. No `uv` in this part.
- Run tests with `python -m pytest`. Confirm the interpreter with `which python` before every install.
- Do not read or write any file outside the project folder. No secrets in any file.
- Write the checks on exit codes yourself with `echo $?`. Do not add `sys.exit` calls anywhere except the guard.

## B. How to check it works

### B-Check 1 — the command

Run each line and `echo $?` straight after it.

| Command | Standard output | Exit code |
|---|---|---|
| `python health_cli.py runs.txt` | the four lines from Part A check 1, exactly | `1` |
| `python health_cli.py runs_ok.txt` | `login: 3 of 3 passed, rate 1.0, healthy` | `0` |
| `python health_cli.py runs.txt 0.5` | the same four lines, except the third reads `search: 2 of 6 passed, rate 0.5, healthy` | `1` (the `export` suite still has no data) |
| `python -m health_cli runs_ok.txt` | `login: 3 of 3 passed, rate 1.0, healthy` | `0` |
| `python health_cli.py bad.txt` | nothing; a message containing `line 1` on standard error | `2` |
| `python health_cli.py` | nothing; a usage message on standard error | `2` |
| `python health_cli.py missing.txt` | nothing; a message on standard error | `2` |
| `python health_cli.py runs_ok.txt high` | nothing; a message on standard error | `2` |
| `python health_cli.py bad.txt 2>/dev/null` | nothing at all | `2` |

### B-Check 2 — your own tests, markers and flags

```bash
python -m pytest -q
echo $?
python -m pytest -q -m cli
python -m pytest -q -m "not cli"
python -m pytest -q -k "line"
```

Expected: the first run passes with at least 8 tests, exit `0`. The second runs only your `cli` tests. The third runs all the others. The numbers from the second and third runs add up to the number from the first. The fourth runs only tests whose names contain `line`. If none of your test names contain `line`, use a word that does appear in some of them. Then misspell the marker on one test (`@pytest.mark.clii`) and run `python -m pytest -q`. Expected: an error, not a warning. Put it back.

### B-Check 3 — do your tests catch anything?

Break `health_cli.py` one way at a time, run `python -m pytest -q`, then undo.

| Break it like this | Expected |
|---|---|
| Make `evaluate` return code `0` for an empty dictionary | At least one of your tests fails. Exit code 1 |
| Make `evaluate` treat `"no data"` as healthy | At least one of your tests fails |
| Start the line count at 0 in `parse_runs` | At least one of your tests fails |
| Make `main` return the text of the error message instead of `2` | At least one of your tests fails. Run `python health_cli.py bad.txt; echo $?` too, and see the code |
| Delete `--strict-markers` from `pytest.toml`, misspell a marker | A warning, and all tests pass. This is the gap the setting closes |

If a break stays green, you are missing a test. Write it.

### B-Check 4 — the acceptance kit

Do this only after checks 1 to 3 pass. This is test scaffolding. Copy it into the project folder as `test_acceptance_cli.py`.

```python
"""Acceptance tests for health_cli.py. Test scaffolding: copy in only after your own tests pass."""
import pytest

from health_cli import evaluate, main, parse_runs


def test_parse_runs_reads_names_and_results():
    assert parse_runs("a: pass, fail\nb:\n\n") == {"a": ["pass", "fail"], "b": []}


def test_parse_runs_reports_the_line_number():
    with pytest.raises(ValueError, match="line 2"):
        parse_runs("a: pass\nb pass\n")


def test_evaluate_all_healthy_is_zero():
    lines, code = evaluate({"a": ["pass", "pass"]}, 0.75)
    assert lines == ["a: 2 of 2 passed, rate 1.0, healthy"]
    assert code == 0


def test_evaluate_no_data_is_not_a_pass():
    assert evaluate({"a": []}, 0.75)[1] == 1


def test_evaluate_nothing_at_all_is_not_a_pass():
    assert evaluate({}, 0.75) == ([], 1)


def test_evaluate_one_unhealthy_suite_is_one():
    assert evaluate({"a": ["pass"], "b": ["fail"]}, 0.75)[1] == 1


def test_main_usage_error_is_two():
    assert main([]) == 2
    assert main(["a", "0.5", "extra"]) == 2


def test_main_bad_threshold_is_two(tmp_path):
    path = tmp_path / "r.txt"
    path.write_text("a: pass\n")
    assert main([str(path), "high"]) == 2


def test_main_missing_file_is_two(tmp_path):
    assert main([str(tmp_path / "nope.txt")]) == 2


def test_main_bad_line_is_two(tmp_path):
    path = tmp_path / "r.txt"
    path.write_text("a pass\n")
    assert main([str(path)]) == 2


def test_main_good_file_is_zero(tmp_path):
    path = tmp_path / "r.txt"
    path.write_text("a: pass,pass\n")
    assert main([str(path)]) == 0
```

```bash
python -m pytest -q
echo $?
```

Expected: your tests plus these 11 all pass, exit `0`. A failure here with none of yours failing is a gap in your own tests. Note which case you missed.

### B-Check 5 — the type check

```bash
python3 -m pip install mypy
mypy health_cli.py
```

Expected: no line contains `error:`. The wording of a clean run is not in resources.md. Read it.

### B-Check 6 — rebuild from the hashed file

```bash
python3 -m pip install 'pip-tools [stable]'
pip-compile --generate-hashes requirements.in
deactivate
python3 -m venv --clear .venv
source .venv/bin/activate
which python
python3 -m pip install --require-hashes -r requirements.txt
python3 -m pip freeze
python -m pytest -q
echo $?
python health_cli.py runs_ok.txt
```

Expected: `which python` ends in `.venv/bin/python`. The install succeeds. `pip freeze` lists the same pinned names as `requirements.txt` and does not list `pip-tools` or `mypy`. All tests pass, exit `0`, and the command prints its one line. Then do one break. First `cp requirements.txt requirements.good`. Delete every `--hash=` line of one package (and any trailing backslash left behind on that package's line). Run the install again. Expected: an error, because every dependency must be hashed in this mode. Put the file back with `cp requirements.good requirements.txt`. (`pip-tools` is gone after the `--clear`, so you cannot regenerate the file without reinstalling it.)

### Then grade yourself

Open `rubric.md`, section 5 (Part B), and grade your project. After that read `solution.md` Part A2 and compare.

Keep this folder too.
