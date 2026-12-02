Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the four project files below and the outputs stated for them.

# 1.1 Debug task — the merge gate

A colleague wrote a small project and says it is finished and "all green". It decides, from the exit code of a pytest run, whether a code change may be merged. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 40 minutes.

**Cost:** none. No account and no API key.

All data is synthetic.

---

## Setup (yours, not part of the colleague's work)

Nothing in this section is a planted fault.

```bash
mkdir -p work/merge-gate
cd work/merge-gate
python3 -m venv .venv
source .venv/bin/activate
which python
python3 -m pip install -U pytest
```

`which python` must end in `.venv/bin/python` before you install.

Then create `requirements.txt` from your `python3 -m pip freeze` output, and a `.gitignore` with the line `.venv/`, as in the lab.

---

## The colleague's project

Save each of these files in `work/merge-gate`, with exactly these names. (Four files first. A fifth, `gate_cli.py`, was added 2026-11, deepening, and sits after `RUNNING.md`.)

**`gate.py`**

```python
"""Decides whether a change may be merged, from the exit code of a pytest run.
Learning prototype."""

MEANINGS = {
    0: "all tests passed",
    1: "some tests failed",
    2: "interrupted by the user",
    3: "internal error",
    4: "command-line usage error",
    5: "no tests collected",
    6: "maximum warnings exceeded",
}


def describe(exit_code):
    return MEANINGS.get(exit_code, "unknown exit code")


def can_merge(exit_code):
    # Block the merge when tests failed.
    return exit_code != 1
```

**`gate_checks.py`**

```python
from gate import can_merge, describe


def test_passing_run_allows_merge():
    assert can_merge(0)


def test_failing_run_blocks_merge():
    assert not can_merge(1)


def test_describe_known_code():
    assert describe(5) == "no tests collected"


def test_describe_unknown_code():
    assert describe(42) == "unknown exit code"
```

**`demo.py`**

```python
from gate import can_merge, describe

for code in range(7):
    decision = "merge allowed" if can_merge(code) else "merge BLOCKED"
    print(code, describe(code), "->", decision)
```

**`RUNNING.md`**

```text
# Running the merge-gate checks

First time only:

    python3 -m venv .venv
    source .venv/bin/activate
    python3 -m pip install -r requirements.txt

Every time after that:

    python3 -m pytest
```

**`gate_cli.py`** (added 2026-11, deepening). A command a build script calls with the exit code of a test run.

```python
"""Command-line front end for gate.py. Learning prototype."""
import sys

from gate import can_merge, describe


def main():
    if len(sys.argv) != 2:
        print("usage: python gate_cli.py EXIT_CODE", file=sys.stderr)
        return 2
    code = int(sys.argv[1])
    print(describe(code))
    if can_merge(code):
        return "merge allowed"
    return "merge BLOCKED"


if __name__ == "__main__":
    sys.exit(main())
```

---

## The symptoms

These are written as reports from made-up teammates. They describe what was seen, not the cause.

**Symptom 1.** The colleague says: "I ran the tests before I handed this over. Nothing failed. It is green." A teammate ran the same command in a script that reads the exit code, and the script marked the run as not passed. Both of them are describing the same run.

**Symptom 2.** Last week someone deleted a project's only test file by accident. The gate was given the exit code of that run and answered "merge allowed". The change was merged with no test having run.

**Symptom 3.** "It worked on the day I set it up. The next morning I opened a terminal, went to the folder, followed the 'every time after that' part of `RUNNING.md`, and got an error saying there is no module named pytest."

**Symptom 4** (added 2026-11, deepening). The build script runs `python gate_cli.py 0` and then reads `$?`. A passing run is reported by the script as a failure. A run that really should block the merge is reported the same way. A teammate who runs the command by hand sees the words "merge allowed" or "merge BLOCKED" on the screen and says it works. When the same teammate sends the error stream to the bin with `2>/dev/null`, the "merge" words disappear.

---

## Reproduce the symptoms

**Symptom 1.** With the environment active, in the project folder:

```bash
python -m pytest
echo $?
```

With the code as given, you should see a run with no `FAILED` line, and an exit code that is not `0`.

**Symptom 2.**

```bash
python demo.py
```

With the code as given, you should see:

```text
0 all tests passed -> merge allowed
1 some tests failed -> merge BLOCKED
2 interrupted by the user -> merge allowed
3 internal error -> merge allowed
4 command-line usage error -> merge allowed
5 no tests collected -> merge allowed
6 maximum warnings exceeded -> merge allowed
```

**Symptom 3.** Open a **new** terminal window. Go to `work/merge-gate`. Do only what the "Every time after that" part of `RUNNING.md` says:

```bash
python3 -m pytest
```

With the notes as given, you should most likely see an error that says there is no module named `pytest`. If the command runs instead, your machine's own Python has pytest installed. The fault is still there. Run `which python3` in that terminal and look at which interpreter just ran the tests.

**Symptom 4** (added 2026-11, deepening). Run these, each followed by `echo $?`:

```bash
python gate_cli.py 0
echo $?
python gate_cli.py 1
echo $?
python gate_cli.py 5 2>/dev/null
echo $?
```

With the code as given, you should see this. Run 1 prints `all tests passed`, then `merge allowed`, then `1`. Run 2 prints `some tests failed`, then `merge BLOCKED`, then `1`. Run 3 prints only `no tests collected`, then `1`: the "merge" words went to the stream you threw away. Every run gives the same exit code, whatever the decision.

---

## Your task

1. For each symptom, write one sentence that names the cause and the file or line responsible. Do this before you change anything.
2. Fix the four faults. Change as little as you can.
3. For symptom 2, write a test that fails **before** you change `gate.py`. Run it and read the `E` line. Only then fix the code. Once you know the cause, add tests for every case it affects.
4. Prove each fix.

**When all four are fixed, you should see:**

| Check | Result |
|---|---|
| `python -m pytest` then `echo $?` | At least 5 tests collected, all passing, and `0` |
| `python demo.py` | Only the line for code `0` says `merge allowed`. The other six say `merge BLOCKED` |
| A new terminal, following your corrected `RUNNING.md` from the "every time" part only | The tests run on the project's own interpreter and pass |
| `python gate_cli.py 0` then `echo $?` (added 2026-11, deepening) | `all tests passed`, `merge allowed` on standard output, and `0` |
| `python gate_cli.py 5` then `echo $?` | `no tests collected`, `merge BLOCKED` on standard output, and `1` |
| `python gate_cli.py` then `echo $?` | A usage message on standard error and `2` |

For symptom 4, also write a test that calls `main` with an argument list and checks the integer it returns. You will need to change how `main` gets its arguments to do that. Say why that change is needed.

5. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

Then compare your work with `solution.md`.
