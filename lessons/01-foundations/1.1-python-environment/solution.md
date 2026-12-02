Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.1 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the test-suite health report

### A.1 The commands, in order

```bash
mkdir -p work/suite-health
cd work/suite-health
python3 -m venv .venv
source .venv/bin/activate
which python
python3 -m pip install 'requests==X.Y.Z'
python3 -m pip install -U pytest
python3 -m pip freeze
```

Replace `X.Y.Z` with the version on the `requests==` line of your lab's `requirements.txt`. Then copy the freeze output into `requirements.txt`, and create `.gitignore` with the line `.venv/`.

**Reasoning**

- **A new folder and a new environment.** One environment per project is the point of the tool. Re-using the lab's `.venv` would have passed most checks and taught nothing. Check 4, line 1 exists to catch it.
- **`which python` before the first install.** If the path does not end in `.venv/bin/python`, the install goes somewhere else. Checking costs two seconds. Finding the problem later costs much more.
- **The pinned install.** `'requests==X.Y.Z'` names one exact version, so this project and the lab project hold the same one. The quotes are as the packaging guide writes them.
- **`requirements.txt` from `pip freeze`, not from memory.** The file must describe what is installed, and `pip freeze` is the tool that reports what is installed. It also lists the packages that `requests` and `pytest` brought with them. That is why your file has more than two lines.
- **`.gitignore` now, before any version control exists.** Topic 13.1 adds Git. The exclusion should already be in place on that day.

### A.2 Reference `summary.py`

```python
"""Summaries of test-suite results. Learning prototype, not production."""


def count_results(results):
    passed = 0
    failed = 0
    other = 0
    for result in results:
        if result == "pass":
            passed += 1
        elif result == "fail":
            failed += 1
        else:
            other += 1
    return {"total": len(results), "passed": passed, "failed": failed, "other": other}


def pass_rate(results):
    counts = count_results(results)
    decided = counts["passed"] + counts["failed"]
    if decided == 0:
        return 0.0
    return round(counts["passed"] / decided, 2)


def verdict(results, threshold):
    counts = count_results(results)
    if counts["passed"] + counts["failed"] == 0:
        return "no data"
    if pass_rate(results) >= threshold:
        return "healthy"
    return "unhealthy"


def report_line(name, results, threshold):
    counts = count_results(results)
    rate = pass_rate(results)
    status = verdict(results, threshold)
    return f"{name}: {counts['passed']} of {counts['total']} passed, rate {rate}, {status}"
```

**Reasoning**

- **One function does the counting.** `pass_rate`, `verdict` and `report_line` all call `count_results`. The rule for what counts as a pass is written once. If it changes, it changes in one place, and one test tells you.
- **The zero check comes before the division.** An empty list, or a list of only `"skip"` values, makes `passed + failed` equal to 0. Dividing by it would stop the program with an error. The requirement says to return `0.0`.
- **`verdict` checks for "no data" first.** A rate of `0.0` from an empty suite is not the same as a rate of `0.0` from a suite where everything failed. Without the first check, the `export` suite would be reported as unhealthy, which is a false alarm.
- **`>=`, not `>`.** The requirement says "greater than or equal to". The `checkout` suite sits exactly on the threshold, which is why the starter data includes it.
- **Functions return values and do not print.** A returned value can be checked with `assert`. Printed text cannot, with what this lesson teaches. This is the reason `report_line` exists: the line is built by a function you can test, and `report.py` only prints it.
- **Nothing changes the input list.** The functions only read `results`.

### A.3 Reference `report.py`

```python
"""Prints a health line for each nightly test suite. Learning prototype."""
from summary import report_line

THRESHOLD = 0.75

NIGHTLY_RUNS = {  # synthetic data
    "checkout": ["pass", "pass", "fail", "pass"],
    "login": ["pass", "pass", "pass", "pass", "pass"],
    "search": ["fail", "skip", "fail", "pass", "error", "pass"],
    "export": [],
}

for name, results in NIGHTLY_RUNS.items():
    print(report_line(name, results, THRESHOLD))
```

**Reasoning**

- **The script is thin.** It holds data and a loop. All logic is in `summary.py`, where tests can reach it.
- **Run with `python report.py`.** The lab supplied this command. It works because `summary.py` is in the same folder as the script.

**Working the expected output by hand**

| Suite | total | passed | failed | other | passed / (passed + failed) | Verdict at 0.75 |
|---|---|---|---|---|---|---|
| checkout | 4 | 3 | 1 | 0 | 3 / 4 = 0.75 | healthy (equal counts as healthy) |
| login | 5 | 5 | 0 | 0 | 5 / 5 = 1.0 | healthy |
| search | 6 | 2 | 2 | 2 | 2 / 4 = 0.5 | unhealthy |
| export | 0 | 0 | 0 | 0 | nothing to divide | no data |

Note the `search` line: it prints `2 of 6 passed` and `rate 0.5`. The "of" number is the total, and the rate leaves out the two `other` results. Both follow from the requirement table. If your line says `rate 0.33`, you divided by the total.

### A.4 Reference `test_summary.py`

```python
from summary import count_results, pass_rate, report_line, verdict


def test_count_results_counts_each_kind():
    counts = count_results(["pass", "fail", "skip", "pass"])
    assert counts == {"total": 4, "passed": 2, "failed": 1, "other": 1}


def test_count_results_of_empty_list_is_all_zero():
    assert count_results([]) == {"total": 0, "passed": 0, "failed": 0, "other": 0}


def test_pass_rate_leaves_out_other_results():
    assert pass_rate(["pass", "skip", "fail", "error"]) == 0.5


def test_pass_rate_is_rounded_to_two_places():
    assert pass_rate(["pass", "fail", "fail"]) == 0.33


def test_pass_rate_of_empty_list_is_zero():
    assert pass_rate([]) == 0.0


def test_verdict_equal_to_threshold_is_healthy():
    assert verdict(["pass", "fail"], 0.5) == "healthy"


def test_verdict_below_threshold_is_unhealthy():
    assert verdict(["pass", "fail", "fail"], 0.5) == "unhealthy"


def test_verdict_of_empty_list_is_no_data():
    assert verdict([], 0.5) == "no data"


def test_report_line_format():
    assert report_line("login", ["pass", "pass"], 0.75) == "login: 2 of 2 passed, rate 1.0, healthy"
```

**Reasoning**

- **The file name matches `test_*.py`.** Otherwise pytest never opens it and the run ends with exit code 5.
- **Every test imports from `summary`.** The tests check the real code, not a copy of it.
- **One idea per test, and the name says the idea.** When `test_verdict_equal_to_threshold_is_healthy` appears on a `FAILED` line, you know what broke before you read the `E` line.
- **The four required cases each have a test.** Empty list: tests 2, 5 and 8. Other values: tests 1 and 3. Rounding: test 4, where 1 / 3 must come out as `0.33`. Exactly at the threshold: test 6.
- **Each test maps to a break in check 3.** Changing `>=` to `>` fails test 6. Removing the rounding fails test 4. Counting `"skip"` as a failure fails tests 1 and 3. That is how you know each test can fail.
- **Expected values were worked out by hand, not by running the code.** If you run the function, copy what it prints into the `assert`, and call that a test, the test only proves that the code does what the code does.
- **Different data from the acceptance tests.** Your tests and the kit's tests then check the same rules from two directions.

### A.5 The rebuild (check 6)

`python3 -m venv --clear .venv` deletes the contents of the environment. `python3 -m pip install -r requirements.txt` puts back exactly what the file lists. If the tests pass after that, the file is complete. If pytest is "not found" after the rebuild, your `requirements.txt` was written before you installed pytest: a stale file, the lesson's mistake 9.

### A.6 What this answer does not do

- It does not use `requests` in code. Same limit as the lesson.
- It does not reject bad input, such as a number in the list or a threshold above 1. Anything that is not `"pass"` or `"fail"` is counted as `other`. Rejecting bad input with a clear error is topic 1.2.
- It uses the flat layout. A larger project would move to the `src` layout the pytest docs suggest.
- `report_line` counts the list three times (once itself, once in `pass_rate`, once in `verdict`). For lists this size it does not matter, and the code is easier to read this way.

---

## Part A2 — Exercise Part B: the health command (added 2026-11, deepening)

Not run by the content team. The code below was written to match `exercise.md` Part B and was checked only by reading. Your code can differ and still be right if it passes the checks.

### A2.1 The commands, in order

```bash
mkdir -p work/suite-health-cli
cd work/suite-health-cli
python3 -m venv .venv
source .venv/bin/activate
which python
cp ../suite-health/summary.py .
python3 -m pip install -U pytest
python3 -m pip install 'pip-tools [stable]'
python3 -m pip install mypy
python3 -m pip install requests
python3 -m pip freeze
```

(Updated 2026-12, review fix.) `requests` is installed here, before the first `pip freeze`, so that the freeze output contains a `requests==X.Y.Z` line to read the version from when you fill in `pyproject.toml` (exercise B-R5). If you install `requests` later instead, read the version from the `pip freeze` after the hashed install, then fill in `pyproject.toml`.

Then create `.gitignore` (`.venv/`), the three data files, and `requirements.in`:

```text
requests
pytest
```

Later, after the checks pass, generate the locked file and rebuild:

```bash
pip-compile --generate-hashes requirements.in
deactivate
python3 -m venv --clear .venv
source .venv/bin/activate
which python
python3 -m pip install --require-hashes -r requirements.txt
python3 -m pip freeze
python -m pytest -q
```

**Reasoning**

- **`requirements.in` lists only what you choose.** `pip-compile` works out the transitive dependencies and writes them, with hashes, into `requirements.txt`. You never type a hash.
- **`pip-tools` and `mypy` are not in `requirements.in`.** They are development helpers for this session. After the `--clear` they are gone, which proves the file describes the project and not your tool collection. (If you want them kept, they belong in a dev group, not in the runtime list.)
- **Hash mode is all or nothing.** Every line pinned with `==` and hashed. That is exactly what `pip-compile --generate-hashes` writes, so the install passes. Hand-written files usually fail it.
- **One file for both `requests` and `pytest` is a simplification.** It is not wrong for an application's own rebuild. In `pyproject.toml` the two are kept apart, which is what matters for anything others install.

### A2.2 Reference `health_cli.py`

```python
"""Reads suite results from a text file and reports their health. Learning prototype."""
import sys

from summary import report_line, verdict

DEFAULT_THRESHOLD = 0.75
USAGE = "usage: python health_cli.py PATH [THRESHOLD]"


def parse_runs(text: str) -> dict[str, list[str]]:
    runs: dict[str, list[str]] = {}
    for number, line in enumerate(text.splitlines(), start=1):
        if not line.strip():
            continue
        name, separator, rest = line.partition(":")
        name = name.strip()
        if not separator or not name:
            raise ValueError(f"line {number}: expected 'name: result,result'")
        runs[name] = [item.strip() for item in rest.split(",") if item.strip()]
    return runs


def evaluate(runs: dict[str, list[str]], threshold: float) -> tuple[list[str], int]:
    lines = [report_line(name, results, threshold) for name, results in runs.items()]
    all_healthy = bool(runs) and all(
        verdict(results, threshold) == "healthy" for results in runs.values()
    )
    return lines, 0 if all_healthy else 1


def main(argv: list[str] | None = None) -> int:
    if argv is None:
        argv = sys.argv[1:]
    if len(argv) not in (1, 2):
        print(USAGE, file=sys.stderr)
        return 2
    try:
        threshold = float(argv[1]) if len(argv) == 2 else DEFAULT_THRESHOLD
    except ValueError:
        print(f"threshold must be a number, got {argv[1]!r}", file=sys.stderr)
        return 2
    try:
        with open(argv[0]) as handle:
            runs = parse_runs(handle.read())
    except OSError as error:
        print(f"cannot read {argv[0]}: {error}", file=sys.stderr)
        return 2
    except ValueError as error:
        print(f"bad file {argv[0]}: {error}", file=sys.stderr)
        return 2
    lines, code = evaluate(runs, threshold)
    for line in lines:
        print(line)
    return code


if __name__ == "__main__":
    sys.exit(main())
```

**Reasoning**

- **Three layers.** `parse_runs` turns text into data. `evaluate` turns data into lines and a code. `main` does the file, the printing and the arguments. The first two have no printing and no files, so tests can call them with plain values. Only `main` needs `tmp_path`.
- **Line numbers count all lines.** `enumerate(text.splitlines(), start=1)` counts blank lines too, so the number in the message matches what the editor shows.
- **The empty-name check.** `": pass"` has a colon but no name. Without the `not name` test it would produce a suite called `""`.
- **`bool(runs) and all(...)`.** `all([])` is `True` in Python (resources.md fact 85: the docs say `all` returns `True` "if all elements of the iterable are true (or if the iterable is empty)", https://docs.python.org/3/library/functions.html#all), so an empty file would pass without the `bool(runs)` guard. This is the lesson's mistake 5 hiding inside a function: "nothing ran" is not "everything passed".
- **`"no data"` is not healthy.** The same rule, applied per suite.
- **Everything not 0 or 1 is 2.** A caller can tell "the suites are unhealthy" (1) from "I could not run the check" (2).
- **Error text goes to `stderr`, report lines to `stdout`.** `2>/dev/null` then hides errors but never the report.
- **Exception order.** `FileNotFoundError` is an `OSError`. A `UnicodeDecodeError` is a `ValueError`, so a binary file lands in the "bad file" branch. Both return 2. (Source, resources.md fact 84: the built-in exceptions page, https://docs.python.org/3/library/exceptions.html, lists `FileNotFoundError` under `OSError` and `UnicodeDecodeError` under `UnicodeError` under `ValueError`. Putting the more specific `except` before the general one is a conclusion, not a page quote. Here the two classes are unrelated, so the order between them does not change the result.) (updated 2026-12, review fix)
- **`argv=None` default.** The function can be called by a test with a list, and by the script with nothing. This is the same change fault 4 needed.
- **The guard and `sys.exit(main())`.** Tests import the module without running it. The return value becomes the exit status.

**Working the table by hand**

| Command | Stdout | Exit |
|---|---|---|
| `runs.txt` | four lines, `search` unhealthy at 0.5 (below 0.75), `export` no data | 1 |
| `runs_ok.txt` | `login: 3 of 3 passed, rate 1.0, healthy` | 0 |
| `runs.txt 0.5` | `search ... rate 0.5, healthy` (0.5 >= 0.5), `export` still no data | 1 |
| `bad.txt` | none; `bad file bad.txt: line 1: expected ...` on stderr | 2 |

### A2.3 Reference `test_health_cli.py`

```python
import pytest

from health_cli import evaluate, main, parse_runs


@pytest.fixture
def runs_file(tmp_path):
    path = tmp_path / "runs.txt"
    path.write_text("login: pass,pass\nexport:\n")
    return path


@pytest.mark.parametrize(
    "text,expected",
    [
        ("a: pass,fail\n", {"a": ["pass", "fail"]}),
        ("a:\n", {"a": []}),
        ("\n\na: pass\n\n", {"a": ["pass"]}),
        ("a:  pass , skip \n", {"a": ["pass", "skip"]}),
    ],
)
def test_parse_runs_accepts(text, expected):
    assert parse_runs(text) == expected


@pytest.mark.parametrize(
    "text,bad_line",
    [("a pass\n", 1), ("a: pass\nb pass\n", 2), (": pass\n", 1), ("a: pass\n\nb pass\n", 3)],
)
def test_parse_runs_names_the_bad_line(text, bad_line):
    with pytest.raises(ValueError, match=f"line {bad_line}"):
        parse_runs(text)


def test_evaluate_empty_dictionary_is_not_a_pass():
    assert evaluate({}, 0.75) == ([], 1)


def test_evaluate_all_healthy_is_zero():
    assert evaluate({"a": ["pass"], "b": ["pass", "pass"]}, 0.75)[1] == 0


@pytest.mark.cli
def test_main_returns_one_when_a_suite_has_no_data(runs_file):
    assert main([str(runs_file)]) == 1


@pytest.mark.cli
@pytest.mark.parametrize("argv", [[], ["a", "0.5", "extra"]])
def test_main_wrong_argument_count_is_two(argv):
    assert main(argv) == 2


@pytest.mark.cli
def test_main_missing_file_is_two(tmp_path):
    assert main([str(tmp_path / "nope.txt")]) == 2
```

**Reasoning**

- **Requirement coverage.** `parametrize` with 4 and 4 rows, `pytest.raises` with `match` on the line number, a fixture using `tmp_path`, and the `cli` marker on every test that calls `main`. That is 14 test items from 7 functions. The requirement's "at least 8 tests" counts run items, the number pytest reports. If your reviewer counts functions only, add one more function.
- **The blank-line row.** `("a: pass\n\nb pass\n", 3)` is the case that catches counting only non-blank lines.
- **Expected values worked out by hand.** For example the `"a:  pass , skip "` row is written from the format rules, not from the output of `parse_runs`.
- **Each break in B-Check 3 maps to a test.** Empty dictionary returns 0: `test_evaluate_empty_dictionary_is_not_a_pass`. `"no data"` counted as healthy: `test_main_returns_one_when_a_suite_has_no_data`. Line count from 0: the bad-line test. `main` returning text instead of 2: the usage and missing-file tests.

### A2.4 `pytest.toml`

```toml
[pytest]
markers = ["cli: tests that call main()"]
addopts = ["--strict-markers"]
```

**Reasoning**

- **Registered, then strict.** Registration alone stops the warning. `--strict-markers` turns a typo such as `clii` into an error, so `-m cli` can never silently run fewer tests than you think.
- **One config file.** pytest takes the first config file it finds and never merges. `pytest.toml` is first in the order, so it wins; a `pytest.ini` or a `[tool.pytest]` table would then be silently ignored. Keep a single file. (updated 2026-12, review fix)
- **Run-count check.** `-m cli` and `-m "not cli"` together must cover every test. If the two numbers do not add up to the total, a marker is missing or misspelled.

### A2.5 `pyproject.toml`

```toml
[build-system]
requires = ["setuptools >= 77.0.3"]
build-backend = "setuptools.build_meta"

[project]
name = "suite-health-cli"
version = "0.1.0"
requires-python = ">= 3.11"
dependencies = ["requests>=X.Y"]

[dependency-groups]
dev = ["pytest"]
```

Replace `X.Y` with the major and minor version in your `pip freeze`.

**Reasoning**

- **`[build-system]` needs only `requires`.** `build-backend` is included because the packaging guide's own example has both. The `setuptools` line is the guide's example, not a recommendation for your project.
- **A lower bound, not a pin.** `pyproject.toml` says what the project accepts. The exact versions you tested live in the hashed `requirements.txt`. That is the application split from lesson 3.9: broad requirements here, a full lock there. The split is team judgement, not a docs rule.
- **`pytest` in a group.** Groups are never included in built distributions, so a user who installs your project does not get your test tool. An extra would be published.
- **Not installed.** This lesson did not verify that pip builds a flat two-file project, so the file is a statement of intent here.

### A2.6 The type check

`mypy health_cli.py` should print no `error:` lines. If it complains about `argv[1]` or the return type, read the message. Common causes: a function without an annotation, or `main` returning something other than an integer on one path. The success wording is not in resources.md.

### A2.7 What this answer does not do

- It does not validate that results are only `pass`, `fail`, `skip` or `error`. Anything else counts as `other`, as in Part A. Strict input models are topic 1.2.
- It reads the whole file into memory. Fine for this size.
- It does not use `requests`. As in Part A, it is installed and recorded only.
- It does not run in CI. Topic 13.2 does that, and it would use the same exit codes.
- It does not set up `pre-commit`. That needs Git (topic 13.1).

---

## Part B — Debug task: the merge gate

### Fault 1 — the test file has a name pytest does not collect

**Where:** the file name `gate_checks.py`.

**Cause:** pytest collects files named `test_*.py` or `*_test.py`. `gate_checks.py` matches neither, so no test is collected. The run shows no failures because no test ran. The exit code is 5, "no tests collected", which is why the teammate's script marked it as not passed.

**Fix**

```bash
mv gate_checks.py test_gate.py
python -m pytest
echo $?
```

Four tests are collected and pass. The exit code is `0`.

**Matches:** common mistake 4 (a test file with the wrong name). The colleague's "nothing failed, so it is green" is common mistake 5.

**Reasoning:** rename the file. Do not add configuration to make pytest accept the old name. The lesson teaches the naming rule, and the smallest fix is to follow it.

### Fault 2 — the gate treats every exit code except 1 as a pass

**Where:** `gate.py`, the last line: `return exit_code != 1`.

**Cause:** this is "reading 'no tests ran' as 'nothing failed'", written as code. Exit code 5 is not 1, so the gate allows the merge. So do 2, 3, 4 and 6. Only exit code 0 means all collected tests passed.

Notice that the four original tests pass even with this fault. They check codes 0 and 1 only, and the faulty line is right for both.

**First, a test that fails.** Add to `test_gate.py`:

```python
def test_no_tests_collected_blocks_merge():
    assert not can_merge(5)
```

Run `python -m pytest`. This test fails, the `FAILED` line names `test_gate.py::test_no_tests_collected_blocks_merge`, and the exit code is 1. Now you have proof of the fault that does not depend on anyone's eyes.

**Fix**

```python
def can_merge(exit_code):
    # Only exit code 0 means every collected test passed.
    return exit_code == 0
```

**More tests**

```python
def test_other_non_zero_codes_block_merge():
    for code in (2, 3, 4, 6):
        assert not can_merge(code)


def test_unknown_code_blocks_merge():
    assert not can_merge(42)
```

`python demo.py` now prints `merge allowed` for code 0 only.

**Matches:** common mistake 5.

**Reasoning**

- **Name what is allowed. Do not list what is blocked.** `!= 1` lists one bad case and lets everything else through, including codes nobody thought of. `== 0` names the one good case and blocks the rest, including an unknown code such as 42.
- **Test first, then fix.** If you fix the line first, you never see the new test fail, and you cannot be sure it is able to.
- **The old comment was part of the fault.** "Block the merge when tests failed" sounds right, and it is how the mistake got through. The new comment states the rule from the exit-code table.

### Fault 3 — the running notes treat activation as a one-time step

**Where:** `RUNNING.md`. `source .venv/bin/activate` is under "First time only".

**Cause:** activation lasts only for the terminal it was done in. Closing the shell deactivates the environment. The next morning's terminal is not activated, so `python3` is the machine's own Python, which has no pytest. (If it does have pytest, the tests run on the wrong interpreter, which is worse because nothing looks wrong.)

Running the create command again does nothing useful: an existing environment folder is re-used. Reinstalling is wasted time as well. Only the activate line is needed in each new terminal.

**Fix: a corrected `RUNNING.md`**

```text
# Running the merge-gate checks

First time only:

    python3 -m venv .venv
    source .venv/bin/activate
    python3 -m pip install -r requirements.txt

In every new terminal:

    source .venv/bin/activate
    which python          (must end with .venv/bin/python)

Then, as often as you like:

    python -m pytest      (exit code 0 means passed; 5 means no tests were collected)
```

**Prove it:** open a new terminal, go to the folder, and follow only the last two blocks. The tests pass.

**Matches:** common mistake 2 (a new terminal and expecting the environment to still be active). Common mistake 1 is the same fault seen from the other side.

**Reasoning**

- **Split by how often a step is needed.** Creating and installing happen once. Activating happens once per terminal. Running tests happens many times. The original notes had two groups where there are three.
- **The check is written into the notes.** `which python` is cheap, and it turns "I think it is active" into something you can see.
- **`python -m pytest` after activation.** This follows the lesson's advice: the run uses the interpreter you just checked.

### Fault 4 — `main()` returns a message instead of an exit code (added 2026-11, deepening)

**Where:** `gate_cli.py`, the two `return "merge allowed"` and `return "merge BLOCKED"` lines.

**Cause:** the file ends with `sys.exit(main())`. `sys.exit` treats an integer as the exit status, but any other object is printed to `stderr` and gives exit code 1. So both decisions exit with 1, and the words go to `stderr`. A person watching a terminal sees the words, because the terminal shows both streams. A script reads `$?` and sees 1 every time. `2>/dev/null` removes the words and leaves the exit code. This is common mistake 13.

Two smaller defects hide behind it. `main` reads `sys.argv` directly, so a test cannot give it arguments. And `int(sys.argv[1])` raises an uncaught `ValueError` for a non-number, which prints a traceback and exits 1, a code that now also means "merge BLOCKED". The fix below handles the second as the lesson's exit-code convention (2 for a usage problem).

**Fix**

```python
"""Command-line front end for gate.py. Learning prototype."""
import sys

from gate import can_merge, describe


def main(argv=None):
    if argv is None:
        argv = sys.argv[1:]
    if len(argv) != 1:
        print("usage: python gate_cli.py EXIT_CODE", file=sys.stderr)
        return 2
    try:
        code = int(argv[0])
    except ValueError:
        print(f"not a whole number: {argv[0]!r}", file=sys.stderr)
        return 2
    print(describe(code))
    if can_merge(code):
        print("merge allowed")
        return 0
    print("merge BLOCKED")
    return 1


if __name__ == "__main__":
    sys.exit(main())
```

**Prove it**

```bash
python gate_cli.py 0
echo $?
python gate_cli.py 5
echo $?
python gate_cli.py
echo $?
```

Expected: `all tests passed`, `merge allowed`, `0`. Then `no tests collected`, `merge BLOCKED`, `1`. Then the usage line on `stderr` and `2`. The first two depend on the fault 2 fix being in place. With the old `can_merge`, code 5 would say `merge allowed` and exit 0, which is the symptom-2 bug seen through the command line.

**A test** (add to `test_gate.py`):

```python
import pytest

from gate_cli import main


@pytest.mark.parametrize("argv,expected", [(["0"], 0), (["1"], 1), (["5"], 1), ([], 2), (["x"], 2)])
def test_main_returns_an_integer_exit_code(argv, expected):
    assert main(argv) == expected
```

Against the broken file this cannot even run: `main()` takes no arguments, so the call raises `TypeError`. After you add the `argv` parameter but keep the string returns, the first row fails with `AssertionError` because `"merge allowed" != 0`. That second failure is the one that proves the fault. It shows why `main` must take `argv`: a function that reads `sys.argv` itself cannot be called with test data.

**Matches:** common mistake 13 (and, in the guard line, the correct version of mistake 14: the `if __name__ == "__main__":` guard is already there and is right).

**Reasoning**

- **The decision is the exit code.** A script cannot read English. Print the words for the human, and return the number for the machine.
- **Return an integer in every path.** Mixed `int | str` returns, as in the lesson's Part 6, are a teaching device. In real code return only integers.
- **Words for a human go to standard output, errors to standard error.** The usage message is an error, so it goes to `stderr` and returns 2, the Unix convention for command-line syntax errors.
- **Keep 1 for one meaning.** If a crash and "merge BLOCKED" both exit 1, a script cannot tell them apart. Catching the bad input and returning 2 keeps 1 for the decision.

### Summary

| Symptom | Fault | Where | Lesson mistake |
|---|---|---|---|
| 1 | Test file name not collected | `gate_checks.py` | 4 |
| 2 | Any exit code but 1 treated as a pass | `gate.py`, `can_merge` | 5 |
| 3 | Activation listed as first-time-only | `RUNNING.md` | 2 |
| 4 (added 2026-11, deepening) | `main()` returns text, so `sys.exit` gives 1 for every decision | `gate_cli.py` | 13 |

**The order mattered.** Fault 1 hid fault 2. While no test was collected, no test could ever have shown that `can_merge` was wrong. A project whose tests do not run tells you nothing about its code.
