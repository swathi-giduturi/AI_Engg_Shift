Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.1 Guided lab — one project, from an empty folder to a passing test

**What you build:** the lesson's two-file project (`app.py` and `test_app.py`) in its own virtual environment. Then you break it on purpose in five ways, so that you recognise each failure when you meet it later.

**Time:** about 60 to 75 minutes for steps 0 to 16. Steps 17 to 24 (added 2026-11, deepening) take about 75 to 90 more, and step 25 (src layout, added 2026-11, deepening) about 20 more.

**Code quality:** learning prototype, not production.

**Cost:** none. This lab needs no account, no API key and no payment. It does need an internet connection for the two `pip install` steps.

**Commands in this lab that the lesson does not cover in detail.** They are listed below and marked again at the step where each is used. The Python and shell docs describe them, but this lab did not check your exact output. Run each one and compare with what you see.

| Command or code | Used for | Step |
|---|---|---|
| `python3 --version` | Checking the Python version | 0 |
| `python main.py` | Running a plain script file | 7 |
| `echo $?` | Printing the exit code of the last command. Bash and zsh both document `$?` (zsh manual: "The exit status returned by the last command.", https://zsh.sourceforge.io/Doc/Release/Parameters.html) (updated 2026-11, deepening) | 9 onward |
| `requests.__file__` | Showing which folder an imported package was loaded from | 8 |
| `mkdir`, `cd`, `ls`, `cat`, `mv`, `rm` | Ordinary terminal file commands | throughout |

**Windows.** Windows forms are given only for creating the environment, activating it and `where python`. They are shown beside the macOS command where they exist. For the other commands, look up the Windows form yourself.

---

## Step 0 — Setup

**What to install before you start:** nothing except Python itself. Everything else is installed inside the lab.

**Environment variables to set:** none.

**Do this**

1. Check your Python version.

   ```bash
   python3 --version
   ```

2. Make an empty project folder and move into it. A folder named `work/first-project` inside this topic folder is fine.

   ```bash
   mkdir -p work/first-project
   cd work/first-project
   ls -a
   ```

**You should see:** a version of 3.11 or newer, and a folder listing with no files in it (only `.` and `..`).

**Why:** the current pytest needs Python 3.10 or later, but 3.10 is the minimum pytest accepts and is end-of-life according to devguide.python.org/versions. Use 3.11 or newer. Starting from an empty folder means everything that appears later was put there by a command you ran, so you can account for every file.

**If the version is below 3.11 or the command is not found:** stop. Install a current Python 3 first, from the official Python site. This lesson does not cover installing Python itself.

---

## Step 1 — Create the virtual environment and look inside it

**Do this**

```bash
python3 -m venv .venv
ls -a
ls .venv
cat .venv/pyvenv.cfg
```

Windows, create only: `py -m venv .venv`

**You should see**

- `ls -a` now shows a folder named `.venv`.
- `ls .venv` shows at least `bin`, `lib` and `pyvenv.cfg`. Other names may appear.
- `pyvenv.cfg` has a line starting with `home =` that names a folder of the Python installation you ran the command from, and a line `include-system-site-packages = false`.

**Why:** `python3 -m venv .venv` builds the environment as an ordinary folder. `bin` holds this environment's Python. `lib/pythonX.Y/site-packages` is where packages will be installed. `home` records which Python created the environment. `include-system-site-packages` is `true` only if you pass `--system-site-packages`, and you did not, so this environment cannot see packages installed elsewhere.

---

## Step 2 — Activate it, and prove that it worked

**Do this.** First look at what the terminal uses before activation:

```bash
which python
which python3
```

Write down both outputs. Then activate and look again:

```bash
source .venv/bin/activate
which python
which python3
```

Windows: `.venv\Scripts\activate.bat` (cmd.exe) or `.venv\Scripts\Activate.ps1` (PowerShell), then `where python`.

**You should see**

- Before activation: paths outside your project, or a message that `python` was not found. Neither is a problem.
- After activation: `which python` prints a path ending in `.venv/bin/python`.
- After activation: `which python3` should also print a path inside `.venv/bin/`. The lesson does not state this, so you check it here. If `which python3` points outside `.venv`, stop and use `python -m pip ...` instead of `python3 -m pip ...` for the rest of the lab, because `python3` would install into the wrong place.

Your prompt may also change to show `(.venv)`. Do not rely on that. Rely on `which python`.

**Why:** activating tells this one terminal to use the environment. `which python` is the check the packaging guide gives. Everything you install from here on goes wherever that path points, so you confirm it before installing anything.

---

## Step 3 — Look at the package list before you install anything

**Do this**

```bash
python3 -m pip freeze
```

**You should see:** little or nothing. The exact output for a new environment varies. What matters is that `requests` and `pytest` are not in it.

**Why:** `pip freeze` lists what is installed in the active environment right now. This is your "before" picture. pip itself is already there, because every new environment gets pip by default.

---

## Step 4 — Install your first dependency and find it on disk

**Do this**

```bash
python3 -m pip install requests
python3 -m pip freeze
ls .venv/lib/python*/site-packages
```

**You should see**

- The install ends without an error.
- `pip freeze` now prints a line `requests==` followed by a version number. Other names appear too. They are packages that `requests` itself needs.
- The `site-packages` listing includes a folder named `requests`.

**Why:** `python3 -m pip` means "run the pip module with this interpreter". Because the interpreter is the environment's one, the package lands in the environment's `site-packages` folder. You have just seen all three views of one fact: the install command, the freeze list, and the folder on disk.

---

## Step 5 — Install pytest

**Do this**

```bash
python3 -m pip install -U pytest
python3 -m pip freeze
```

**You should see:** a `pytest==` line in the freeze output, next to the `requests==` line. The pytest 9.2.0 release was current when this lab was written. Yours may be newer.

**Why:** pytest is a dependency like any other. The pytest docs say to install it inside a virtual environment, which is where you are.

---

## Step 6 — Record the dependencies, and exclude the environment

**Do this**

1. Create a file named `requirements.txt` in the project folder. Copy every line of your latest `pip freeze` output into it, one `name==version` per line. Use your own output. Do not type version numbers from memory or from this page.

2. Create a file named `.gitignore` in the project folder with exactly one line:

   ```text
   .venv/
   ```

3. Check both:

   ```bash
   cat requirements.txt
   cat .gitignore
   ```

**You should see:** `requirements.txt` holds the same lines `pip freeze` printed, including `requests==...` and `pytest==...`. `.gitignore` holds the single line `.venv/`.

**Why:** these two files have opposite jobs. `.venv` is large, built for your machine, and can be rebuilt, so it is kept out of version control. `requirements.txt` is the small list that lets anyone rebuild it. Nothing updates this file for you. Installing and recording are two separate actions, and step 15 will test whether you did the second one properly.

---

## Step 7 — Write the code and run it as a script

**Do this.** Create `app.py`:

```python
def add_one(x):
    return x + 1
```

Create `main.py`:

```python
from app import add_one

print(add_one(3))
```

Run it:

```bash
python main.py
```

**You should see:** one line of output, `4`.

**Why:** `python main.py` asks the interpreter to read that file and run it from top to bottom. `python` here is the environment's interpreter, because you activated in step 2. The `from app import add_one` line works because, for `python script.py`, Python puts the script's own folder at the start of its module search path (`sys.path`), and `app.py` sits in that folder (resources.md key fact 29, from docs.python.org/3/library/sys.html). Keep `app.py` and `main.py` in the same folder.

This is a manual check. You ran the code and looked at the result yourself. Step 9 turns that look into a test the computer repeats for you.

---

## Step 8 — Prove the dependency is importable, and prove where it lives

**Do this.** Create `check_env.py`. (`requests.__file__` should hold the path a module was loaded from; this is not verified from a source page, so compare with what you see.)

```python
import requests

print("requests loaded from:", requests.__file__)
```

Run it three ways.

1. With the environment active:

   ```bash
   python check_env.py
   ```

2. After leaving the environment:

   ```bash
   deactivate
   which python3
   python3 check_env.py
   ```

3. Still not activated, using the environment's interpreter by its full path:

   ```bash
   .venv/bin/python check_env.py
   ```

Then activate again and confirm:

```bash
source .venv/bin/activate
which python
```

**You should see**

1. A path that contains `.venv/lib/python` and `site-packages/requests`.
2. `which python3` points outside `.venv`. The script most likely stops with an error that says there is no module named `requests`. If it prints a path outside your project, your machine's own Python has its own copy of `requests`. That is the shared-packages situation a virtual environment exists to avoid.
3. The same path as in run 1, even though nothing is activated.
4. `which python` ends in `.venv/bin/python` again.

**Why:** run 2 is the lesson's mistakes 1 and 2 on purpose. Outside the environment, Python looks in a different `site-packages` folder. Run 3 shows that activation is a convenience and not a requirement: the environment's own interpreter always uses the environment's packages. Automation often works this way.

This script only imports the package. Making a real HTTP call with it is topic 1.5.

---

## Step 9 — Write the test and run it

**Do this.** Create `test_app.py`:

```python
from app import add_one


def test_add_one():
    assert add_one(3) == 4
```

Run pytest, then print its exit code. (`echo $?` prints the exit code of the command that ran just before it. The zsh manual describes `$?` as "The exit status returned by the last command." (https://zsh.sourceforge.io/Doc/Release/Parameters.html); Bash documents it too. (updated 2026-11, deepening) Run it as the very next command, or it will report on something else.)

```bash
python -m pytest
echo $?
```

**You should see:** a report that says one test passed, with no `FAILED` line and no `E` line. The exact wording varies, so read yours. `echo $?` prints `0`.

**Why:** pytest collected `test_app.py` because the name matches `test_*.py`. It ran `test_add_one`, and the `assert` was true. Exit code 0 means every collected test passed. `python -m pytest` also adds the current folder to `sys.path`.

---

## Step 10 — Break the test on purpose and read the failure

**Do this.** In `test_app.py`, change `4` to `5`. Run again:

```bash
python -m pytest
echo $?
```

**You should see**

- A line like `E       assert 4 == 5`.
- A summary line beginning `FAILED test_app.py::test_add_one - assert 4 == 5`.
- `echo $?` prints `1`.

Before you fix it, answer these from the output alone: which file, which test, what value did your code really return, and what value did the test want?

Then change `5` back to `4`, run both commands again, and confirm exit code `0`.

**Why:** the `E` line shows the real values after your code ran: `add_one(3)` gave `4`, and the test asked for `5`. The `FAILED` line names the file, the test and the reason in one place. Exit code 1 means some tests failed. Reading a failure is half of the skill.

---

## Step 11 — Give the test file a name pytest does not collect

**Do this**

```bash
mv test_app.py app_tests.py
python -m pytest
echo $?
```

**You should see:** a report that says no tests ran, with no failure listed. `echo $?` prints `5`.

Now put it back and confirm:

```bash
mv app_tests.py test_app.py
python -m pytest
echo $?
```

**You should see:** the passing run again, and `0`.

**Why:** `app_tests.py` matches neither `test_*.py` nor `*_test.py`, so pytest never opened it. Look at how the first run reads to a person in a hurry: no red, no `FAILED`. That is the lesson's mistakes 4 and 5. "No failures" and "passed" are different statements. Only exit code 0 means passed. Code 5 means nothing was collected.

---

## Step 12 — Run pytest from the wrong folder

**Do this**

```bash
mkdir scratch
cd scratch
python -m pytest
echo $?
cd ..
rm -r scratch
```

**You should see:** no tests ran, and `echo $?` prints `5`. (`rm -r` is used because pytest may leave a `.pytest_cache` folder inside `scratch`, and `rmdir` would then fail.)

**Why:** pytest collects from the current directory and its subdirectories. `scratch` is empty, and pytest does not look upwards into the project folder. This is the lesson's mistake 6. When a run finds nothing, check where you are before you check anything else.

---

## Step 13 — Add a second test, then run less than everything

**Do this.** Add a second test to the end of `test_app.py`:

```python
def test_add_one_negative():
    assert add_one(-1) == 0
```

Run everything, then one file, then one test:

```bash
python -m pytest
python -m pytest test_app.py
python -m pytest test_app.py::test_add_one_negative
```

**You should see:** the first two runs report two passing tests. The third reports one.

**Why:** the usage page gives three ways to narrow a run: a file, a `file::test` name, and a `file::Class::method` name. The lesson writes them with the bare `pytest` command. Here they follow `python -m pytest`, which the docs describe as almost the same command. Running one test is how you work quickly on one failure without waiting for the rest.

---

## Step 14 — Open a new terminal

**Do this.** Leave this terminal open. Open a second terminal window, move into the same project folder, and run:

```bash
which python
which python3
python3 -m pytest
```

Then, still in the second terminal:

```bash
source .venv/bin/activate
which python
python -m pytest
echo $?
```

**You should see**

- Before activating: `which` shows paths outside `.venv`, or "not found". `python3 -m pytest` most likely fails with a message that there is no module named `pytest`. If it runs, your machine's own Python has pytest installed and you have just run your tests with the wrong interpreter.
- After activating: `which python` ends in `.venv/bin/python`, the tests pass and the exit code is `0`.

**Why:** activation lasts only for the terminal it was done in. The environment on disk was never broken, so you activate again. You do not create it again. This is the lesson's mistake 2, and it is the most common one.

Close the second terminal and go back to the first.

---

## Step 15 — Rebuild the environment from `requirements.txt`

This step tests step 6. If your `requirements.txt` is incomplete, you find out now.

**Do this.** First show that the create command does not reset anything:

```bash
deactivate
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip freeze
```

**You should see:** `requests` and `pytest` are still listed.

**Why:** when the target folder already exists, `venv` re-uses it. This is the lesson's mistake 10.

**Do this.** Now clear it for real:

```bash
deactivate
python3 -m venv --clear .venv
source .venv/bin/activate
which python
python3 -m pip freeze
python -m pytest
```

**You should see:** `which python` ends in `.venv/bin/python`. `pip freeze` no longer lists `requests` or `pytest`. The pytest command fails, most likely with a message that there is no module named `pytest`.

**Why:** `--clear` deletes the contents of the environment folder before creating it again. Your code and your `requirements.txt` are outside `.venv`, so they are untouched.

**Do this.** Rebuild from the list:

```bash
python3 -m pip install -r requirements.txt
python3 -m pip freeze
python -m pytest
echo $?
python check_env.py
```

**You should see:** the freeze output matches your `requirements.txt` line for line. Two tests pass. The exit code is `0`. `check_env.py` prints a path inside `.venv` again.

**Why:** this is what a new team member or a build machine does. The environment is disposable. The list is not. If a package had been missing from `requirements.txt`, this is where it would show (the lesson's mistake 9).

---

## Step 16 — Check what you have, and explain it back

**Do this**

```bash
ls -a
```

**You should see** these names (a `__pycache__` or `.pytest_cache` folder may also be there; Python and pytest create them):

```text
.gitignore
.venv
app.py
check_env.py
main.py
requirements.txt
test_app.py
```

Then, without looking at the lesson, write your answers to the three questions in `lesson.md` section 9. Use what you saw in this lab as your evidence: step 8 for question 1 and 2, steps 11 and 12 for question 3.

**Keep this project.** Later topics build on it. (Added 2026-11, deepening: steps 17 to 24 below keep working in this same folder, so the file list above will grow. Do step 16 first, while the list is still short.)

---

## What you have now seen

| Step | What it showed | Lesson mistake |
|---|---|---|
| 2 | `which python` is the proof of activation | 1 |
| 8 | Outside the environment the package is not found; the full-path interpreter always finds it | 1, 2, 3 |
| 10 | `E` line, `FAILED` line, exit code 1 | — |
| 11 | A wrongly named test file gives exit code 5 and no red | 4, 5 |
| 12 | The wrong folder gives exit code 5 | 6 |
| 14 | A new terminal is not activated | 2 |
| 15 | Re-running the create command resets nothing; `--clear` does; `requirements.txt` rebuilds it | 9, 10 |

**If your results differed from the "You should see" text anywhere,** write down the step, the command and the output. This lab was not run before you, so the official docs in resources.md are the authority. Check them for the step.

---

# Deepening steps 17 to 24 (added 2026-11, deepening)

These steps practise lesson sections 3.8 to 3.16 and Parts 6 to 12. Everything here runs offline except the installs (`pip`, `uv`, `pip-tools`, `mypy`, `ruff`), which need the internet. **Cost: none.** No account, no API key, no paid call. Nothing in steps 17 to 24 needs a secret or an environment variable.

Start in `work/first-project` with the environment active. Check with `which python` first. If it does not end in `.venv/bin/python`, run `source .venv/bin/activate`.

**More commands used here that the lesson does not describe:** `2>/dev/null` (a shell redirect that throws away error output), `python -c "..."` (the lesson's `sys.path` fact names `-c`, but the lab did not check your output), `which uv`. For anything printed that these steps do not state, run it, read it, and compare with the docs in resources.md. Where a step says "not in resources.md", that output was not checked by the content team, so read it yourself.

---

## Step 17 — A script with a real exit code (added 2026-11, deepening)

**Part 1 — verify the lesson's Part 6 version first (updated 2026-12, review fix).** Lesson Part 6 has a `cli.py` whose `main()` returns a string for the usage error, and it says "verify that in the lab". Do that now. If you already made that file, keep it. If not, create `cli.py` from lesson Part 6 (`main() -> int | str`, using `sys.argv`). Run:

```bash
python3 cli.py 3
echo $?
python3 cli.py
echo $?
```

**You should see:** `4` then `0`; then `usage: python cli.py NUMBER` then `1`. A returned string is printed to `stderr` and the exit code is 1 (resources.md fact 82). Write both exit codes down. In Part 2 you replace this file, and the usage error will exit with 2 instead.

**Part 2 — replace `cli.py` with the integer-only version.** Overwrite `cli.py` with the file below. From here on the lab, and its expected numbers, use this version.

**Do this.** Create `cli.py`:

```python
import sys

from app import add_one

USAGE = "usage: python cli.py NUMBER"


def main(argv=None):
    if argv is None:
        argv = sys.argv[1:]
    if len(argv) != 1:
        print(USAGE, file=sys.stderr)
        return 2
    try:
        number = int(argv[0])
    except ValueError:
        print(f"not a whole number: {argv[0]!r}", file=sys.stderr)
        return 2
    print(add_one(number))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

Create `exit_demo.py`:

```python
import sys

sys.exit("some error message")
```

Run each line, and run `echo $?` as the very next command after each one:

```bash
python cli.py 3
echo $?
python cli.py
echo $?
python cli.py abc
echo $?
python cli.py 2>/dev/null
echo $?
python -m cli 3
echo $?
python exit_demo.py
echo $?
python -c "import cli"
echo $?
```

**You should see**

| Command | Printed | `echo $?` |
|---|---|---|
| `python cli.py 3` | `4` | `0` |
| `python cli.py` | `usage: python cli.py NUMBER` | `2` |
| `python cli.py abc` | `not a whole number: 'abc'` | `2` |
| `python cli.py 2>/dev/null` | nothing at all | `2` |
| `python -m cli 3` | `4` | `0` |
| `python exit_demo.py` | `some error message` | `1` |
| `python -c "import cli"` | nothing | `0` |

**Why:** `main()` returns an integer and `sys.exit(main())` turns it into the process exit status (`__main__` docs). Errors go to `stderr` with `file=sys.stderr`, so they vanish with `2>/dev/null` while the exit code stays `2`. Two is the Unix convention for command-line syntax errors (sys.exit docs). `sys.exit("some error message")` prints the text to `stderr` and exits with 1, because any non-integer object does that. The last line shows the `if __name__ == "__main__":` guard at work: importing `cli` ran nothing, so a test can import `main` safely. `python -m cli 3` starts from the current directory on `sys.path`, `python cli.py 3` from the script's folder. They are the same folder here.

**Break it on purpose (mistake 13).** Change `return 0` at the end of `main` to `return "done"`. Run `python cli.py 3` then `echo $?`. You should see `4`, then `done` (on `stderr`), then `1`: a success that reports failure. Change it back and confirm `0` again.

---

## Step 18 — `parametrize`, `raises`, a fixture, `tmp_path` and the selection flags (added 2026-11, deepening)

**Do this.** Create a new file `test_more.py`. Do not edit `test_app.py`.

```python
import pytest

import cli
from app import add_one


@pytest.mark.parametrize("given,expected", [(3, 4), (0, 1), (-1, 0)])
def test_add_one_many(given, expected):
    assert add_one(given) == expected


def test_add_one_rejects_text():
    with pytest.raises(TypeError, match="str"):
        add_one("3")


@pytest.fixture
def numbers():
    return [1, 2, 3]


def test_fixture_and_tmp_path(numbers, tmp_path):
    out = tmp_path / "out.txt"
    out.write_text(",".join(str(add_one(n)) for n in numbers))
    assert out.read_text() == "2,3,4"


def test_cli_main_good_input_returns_zero():
    assert cli.main(["3"]) == 0


def test_cli_main_wrong_argument_count_returns_two():
    assert cli.main([]) == 2
```

Run it and the flags:

```bash
python -m pytest -q
echo $?
```

**You should see:** a line of dots, `[100%]`, and a summary reading `9 passed` with a time that differs on your machine (2 tests from `test_app.py` plus 7 here). Exit code `0`. If the count differs, you have a different number of tests in `test_app.py`. Count them.

Now break one parametrize row. Change `(-1, 0)` to `(-1, 5)` and run:

```bash
python -m pytest -q
echo $?
python -m pytest -x -q
python -m pytest --lf -q
```

**You should see**

- First run: a `FAILED test_more.py::test_add_one_many[-1-5]` line, an `E` line with `assert 0 == 5` in some form, a summary of `1 failed, 8 passed`, exit code `1`. The id `[-1-5]` is the parameters joined with a hyphen, as in the docs' `test_eval[6*9-42]`.
- `-x` run: stops at the first failure. `test_app.py` runs first (alphabetical order of collection is expected, not stated in the docs), so the summary should read `1 failed, 4 passed`. The other four tests never ran.
- `--lf` run: only the one test that failed last time runs.

Fix the row back to `(-1, 0)`. Then run these in order and write down the number of tests each runs:

```bash
python -m pytest --lf -q
python -m pytest --lf -q
python -m pytest -k "many" -v
python -m pytest -k "no_such_name" -q
echo $?
```

**You should see**

- First `--lf`: the one previously failed test runs and passes. Second `--lf`: no test failed at the last run, so all 9 run. This is the documented help text: "If no tests failed (or no cached data exists), all tests are run."
- `-k "many" -v`: three tests, with ids `test_add_one_many[3-4]`, `[0-1]` and `[-1-0]`, each `PASSED`.
- `-k "no_such_name"`: every test is deselected. Write down the exit code. This is not in resources.md, so compare it with the table in lesson section 3.7 and say which mistake from section 8 this resembles. (Mistake 5.)

**Sub-step: move the fixture to `conftest.py` (added 2026-12, review fix).** A fixture in `conftest.py` is available to every test module in that directory (resources.md fact 63). First record the count with `python -m pytest -q` (it should read `9 passed`). Then:

1. Create `conftest.py` in the project folder:

   ```python
   import pytest


   @pytest.fixture
   def numbers():
       return [1, 2, 3]
   ```

2. Delete the `numbers` fixture (the `@pytest.fixture` line and the function under it) from `test_more.py`. Leave `test_fixture_and_tmp_path` as it is. It still asks for `numbers` by name.
3. Add a second user of the fixture to `test_app.py`, which does not import it:

   ```python
   def test_numbers_fixture_is_shared(numbers):
       assert [add_one(n) for n in numbers] == [2, 3, 4]
   ```

4. Run `python -m pytest -q`.

**You should see:** `10 passed`: the 9 from before plus the one new test, and the moved fixture still works in `test_more.py` with no import. Without step 3 the count is unchanged at 9; with it, one higher. If you see `fixture 'numbers' not found`, `conftest.py` is in the wrong folder or has a typo. The rest of this lab counts from `test_more.py` onward as the lab says, so after confirming, delete the test you added in step 3 and rerun to get back to `9 passed`.

**Why:** `parametrize` makes one test per tuple, which is how you add cases without copying a function. `pytest.raises(..., match=...)` passes only if the exception happens and its message matches by `re.search`. A fixture is requested by naming it as a parameter. It is a local list here, not a network connection (mistake 24). `tmp_path` gives each test its own empty folder. `-x` and `--lf` are how you work on one failure without waiting for the rest.

---

## Step 19 — Markers, strict markers and which config file wins (added 2026-11, deepening)

**Check your pytest version first.** Run `python -m pytest --version`. Parts (a) to (c) all need pytest 9.0 or newer: `pytest.toml` itself was added in pytest 9.0 (resources.md fact 73, customize page), and `[tool.pytest]` with native TOML values arrived in 9.0 too. (updated 2026-12, review fix) If yours is older, run `python3 -m pip install -U pytest`.

**(a) Register a marker.** Create `pytest.toml`:

```toml
[pytest]
markers = ["slow: marks tests as slow (deselect with '-m \"not slow\"')"]
addopts = ["--strict-markers"]
```

Append to `test_more.py`:

```python
@pytest.mark.slow
def test_pretend_slow():
    assert add_one(41) == 42
```

```bash
python -m pytest -q -m slow
python -m pytest -q -m "not slow"
```

**You should see:** the first run executes 1 test (`1 passed, 9 deselected`). The second executes the other 9 (`9 passed, 1 deselected`). Both exit `0`.

**(b) Make a typo.** Change `@pytest.mark.slow` to `@pytest.mark.slwo` and run `python -m pytest -q`. **You should see** an error that names the unknown marker, no tests run, and a non-zero exit code. Write the code down. (The exact text is not in resources.md. Read it.) Then delete the `addopts` line from `pytest.toml` and run again. **You should see** a warning about the unregistered mark, and the tests pass. Put the `addopts` line back. That is the gap `--strict-markers` closes: a typo becomes an error, not a warning you scroll past (mistake 16).

**(c) Move the config and meet "first match wins".** Create `pyproject.toml`:

```toml
[tool.pytest]
markers = ["slow: marks tests as slow (deselect with '-m \"not slow\"')"]
addopts = ["--strict-markers"]
```

Delete `pytest.toml`. With the typo still in place, run `python -m pytest -q`. **You should see** the same strict error as in (b): the config now comes from `pyproject.toml`.

Now create `pytest.ini` containing only this line:

```ini
[pytest]
```

Run `python -m pytest -q` again. **You should see** that the strict error is gone and you get only a warning: pytest took `pytest.ini` first (the lesson's discovery order puts it before `pyproject.toml`), and files are never merged, so your `[tool.pytest]` table was ignored. If you still see the error, write down what you see and check the customize page in resources.md. Delete `pytest.ini`. Change `slwo` back to `slow`. Run `python -m pytest -q`: `10 passed`, exit `0`.

**Why:** this is mistakes 15 and 16 on purpose. Config silently ignored is hard to see unless you know the rule. Keep one config file.

---

## Step 20 — Describe the project in `pyproject.toml` and read version specifiers (added 2026-11, deepening)

**Do this.** Add the following to the **top** of your existing `pyproject.toml` (above `[tool.pytest]`). Do **not** run `pip install` on it. Whether pip can build a flat two-file project like this is not covered by any source read, so this step is for reading and writing only.

```toml
[project]
name = "first-project"
version = "0.1.0"
requires-python = ">= 3.11"
dependencies = ["requests"]

[dependency-groups]
dev = ["pytest"]
```

Run `python -m pytest -q`.

**You should see:** `10 passed` again. pytest reads only the `[tool.pytest]` table and ignores `[project]`.

**Predict before you read on.** For the installed version `1.1.post1`, which of these specifiers match?

| Specifier | Matches? |
|---|---|
| `== 1.1` | ? |
| `== 1.1.post1` | ? |
| `== 1.1.*` | ? |
| `!= 1.1` | ? |
| `!= 1.1.*` | ? |
| `~= 2.2` is the same as which pair of specifiers? | ? |

**Answers (version specifiers spec):** `== 1.1` does not match. `== 1.1.post1` matches. `== 1.1.*` matches. `!= 1.1` matches. `!= 1.1.*` does not match. `~= 2.2` is approximately `>= 2.2, == 2.*`.

Now answer in your own words: (1) Why is `pytest` in `[dependency-groups]` and not in `dependencies`? (2) The file says `requests` with no version, while your `requirements.txt` says `requests==X.Y.Z`. Which file is for people who want to know what the project accepts, and which is for rebuilding exactly what you tested? (Lesson 3.9: bounds for libraries and as a statement of what you accept; a full pin for an application you run.)

**Why:** `pyproject.toml` says what the project is and accepts. `requirements.txt` from `pip freeze` says what was installed, including transitive packages. They have different jobs.

---

## Step 21 — Locked, hashed installs with pip-tools, in a throwaway folder (added 2026-11, deepening)

**Do this.** Leave the first project and make a separate folder, so a mistake costs nothing:

```bash
deactivate
cd ..
mkdir hash-demo
cd hash-demo
python3 -m venv .venv
source .venv/bin/activate
which python
python -m pip install 'pip-tools [stable]'
echo "requests" > requirements.in
pip-compile --generate-hashes requirements.in
cat requirements.txt
```

**You should see:** `pip-compile` finishes without error. `requirements.txt` has pinned lines like `requests==...` followed by `--hash=sha256:...` lines, and `# via` comments naming which package asked for each one. There are more packages than the one in `requirements.in`. Those extra ones are transitive dependencies.

Now rebuild a clean environment and install in hash-checking mode:

```bash
deactivate
python3 -m venv --clear .venv
source .venv/bin/activate
which python
python3 -m pip install --require-hashes -r requirements.txt
python3 -m pip freeze
```

**You should see:** the install succeeds, and `pip freeze` lists the same pinned names as `requirements.txt`. `pip-tools` is not there, because you cleared the environment and `requirements.txt` does not list it.

**Break it two ways.** Make a copy first: `cp requirements.txt requirements.good`.

1. **Remove a dependency's hashes.** Pick one package. Delete all of its `--hash=` lines. Make sure that package's line no longer ends with a backslash, or it will run into the next line. Run `python3 -m pip install --require-hashes -r requirements.txt` again. The docs say an unhashed dependency "will result in an error". Read the message. Restore with `cp requirements.good requirements.txt`.
2. **Change one hash.** Alter one character of one `--hash=sha256:` value. Run the same install. Read the message and say what protection this shows. (What pip prints for a changed hash is not in resources.md.) Restore again.

**Why:** a pinned `==` install still trusts the index not to change a package without a version change. Hashes guard against that. Hash mode is strict: every dependency must be pinned with `==` and have a hash, or pip stops. If one package keeps several hash lines and you delete only one of them, I expect the install may still pass. That is expected, not from a source; check it yourself. That is why break 1 says delete all of them. On `pip-sync`, the pip-tools page says: "`pip-sync` will not upgrade or uninstall packaging tools like `setuptools`, `pip`, or `pip-tools` itself." It also says it will "install/upgrade/uninstall everything necessary to match the `requirements.txt` contents." To confirm, reinstall pip-tools, run `pip-sync`, and read `pip freeze`. pip-tools should still be listed. Report what you see.

---

## Step 22 — The same project with uv: lock, check, pin Python (added 2026-11, deepening)

**You need uv.** Check with `which uv`. If it is missing, the docs list: `brew install uv`, `pipx install uv` (recommended over `pip install uv`), `pip install uv`, or `curl -LsSf https://astral.sh/uv/install.sh | sh`. The curl form runs a script you download, so read it first if you prefer. The page does not show a version check. If uv is already installed, skip this paragraph. uv is Emerging in the lesson's judgement (a 0.x version), so some output may differ from what is written here.

**Do this.** Leave the hash-demo and start a new project:

```bash
deactivate
cd ..
uv init example-app
cd example-app
ls -a
uv add requests
uv add --dev pytest
ls -a
cat pyproject.toml
uv run pytest
echo $?
```

**You should see**

- After `uv init`: files such as `.python-version`, `README.md`, `pyproject.toml` and a package folder or `main.py`. The init page shows a `src/` layout for the default app (`src/example_app/__init__.py`, with a `uv_build` build system), while `--no-package` gives `main.py` (resources.md facts 56 and 57; the pages agree, the flag is the difference). Write down what yours made. (updated 2026-12, review fix) Neither `.venv` nor `uv.lock` yet.
- After the two `uv add` commands: `.venv/` and `uv.lock` now exist.
- `pyproject.toml` lists `requests` under `[project]` `dependencies` with a lower bound such as `requests>=...`, and `pytest` under a `dev` group in `[dependency-groups]`, not in `dependencies`.
- `uv run pytest` with no test files should say no tests ran, and `echo $?` should print `5`. If uv's template already made a test file, you will see a pass instead. That is the lab's step 11 again, in a new tool.

Add a test and run it:

```bash
echo 'def test_smoke(): assert 1 + 1 == 2' > test_smoke.py
uv run pytest
echo $?
```

**You should see:** one test passed, exit `0`.

**Lock checks.** Open `pyproject.toml` and add `"idna"` as a second entry in `dependencies` by hand (keep the commas right). Do not touch `uv.lock`. Then:

```bash
uv lock --check
echo $?
uv run --locked pytest
echo $?
```

**You should see:** `uv lock --check` reports that the lockfile does not match and exits non-zero. Write down the number. `uv run --locked pytest` raises an error "instead of updating the lockfile" and exits non-zero. Now repair and verify:

```bash
uv lock
uv lock --check
echo $?
uv run --locked pytest
echo $?
```

**You should see:** `uv lock` updates the file. `uv lock --check` then exits `0`, and `uv run --locked pytest` passes with `0`. Read the flag table in lesson section 4 and say which of `--locked`, `--frozen` and `uv lock --check` you would put in a CI job, and why. (Lesson: a check that fails on drift is the safer starting point. That is team judgement.)

**Pin a Python.** Use a version your machine already has. uv downloads Pythons automatically by default, so pinning one you do not have can cause a download on the next run.

```bash
uv python list --only-installed
uv python pin 3.12
cat .python-version
uv python find
```

Replace `3.12` with a version from the first command's list. **You should see:** `.python-version` holds a plain version number. `uv python find` prints a path. Because `.venv` takes precedence over `PATH`, expect a path inside `.venv`.

**Why:** `pyproject.toml` holds broad requirements and `uv.lock` holds exact versions, so the lock is what makes a rebuild identical. `uv run` checks the lock and the environment before every run. `--locked` turns a stale lock into an error, which is what you want from an automated job. Commit `uv.lock`. Never edit it by hand (mistakes 18 and 19).

---

## Step 23 — Type check with mypy and lint with ruff (added 2026-11, deepening)

**(a) mypy, in the first project.** Go back and reactivate:

```bash
deactivate
cd ../first-project
source .venv/bin/activate
which python
python3 -m pip install mypy
```

Create `typed_demo.py`, adapted from the mypy getting-started example:

```python
def greeting(name: str) -> str:
    return "Hello " + name


greeting(3)
```

```bash
mypy typed_demo.py
python typed_demo.py
```

**You should see:** mypy reports an error whose text contains `Argument 1 to "greeting" has incompatible type "int"; expected "str"`, with the file name and a line number in front. Running the file then raises a `TypeError` at runtime. mypy found the same bug without running the code. Delete `typed_demo.py` afterwards, or add it to nothing. Running `mypy app.py` says little, because `add_one` has no type hints. Topic 1.2 teaches hints.

**(b) ruff, in the uv project.** Open the uv project and create `messy.py`:

```bash
deactivate
cd ../example-app
uv add --dev ruff
```

```python
import os


def  add(a,b):
    return a+b
```

```bash
uv run ruff check
uv run ruff check --fix
uv run ruff format
cat messy.py
```

**You should see:** `ruff check` reports at least one finding. Expect it to name the unused `import os`. The docs page for this lesson does not list ruff's default rules, so if you see nothing, note it. `--fix` removes what it can fix. `ruff format` rewrites the spacing, so `cat messy.py` shows `def add(a, b):` and `return a + b`.

**Not in this lab:** pre-commit. It needs a Git repository, which topic 13.1 teaches. After that: `pip install pre-commit`, a `.pre-commit-config.yaml`, `pre-commit install`, `pre-commit run --all-files`.

**Why:** a type checker and a linter find a class of bugs before a test or a user does. They complement tests. They do not replace them.

---

## Step 24 — Prove the first project still rebuilds (added 2026-11, deepening)

You installed `mypy` into the first project's environment in step 23. That is exactly the "installed but not recorded" situation from mistake 9, in a smaller form.

**Do this.**

```bash
deactivate
cd ../first-project
source .venv/bin/activate
which python
python3 -m pip freeze
```

Update `requirements.txt` from this output. Then:

```bash
deactivate
python3 -m venv --clear .venv
source .venv/bin/activate
which python
python3 -m pip install -r requirements.txt
python -m pytest -q
echo $?
```

**You should see:** `10 passed` and exit `0`. The tests still pass after a clean rebuild, with the strict-marker config coming from `pyproject.toml`.

**Why:** the whole lab keeps coming back to one idea: the environment is disposable and the list is not.

---

## Step 25 — The src layout, run two ways: `pythonpath` and an editable install (added 2026-11, deepening)

This step makes the `src` layout the lesson only points to, and runs the editable install. **Cost: none.** It uses the internet only for `pip install`. It uses a new throwaway folder, so your first project is not touched. Use commands from resources.md facts 21 to 23 and 74. Two things are **not verified by any source read** and are marked below: whether the `setuptools` backend finds a package under `src/` without more settings, and the exact error text. Read your own output.

**Setup.** From `work/first-project`, deactivate and make the folder:

```bash
deactivate
cd ..
mkdir -p src-demo/src/firstpkg src-demo/tests
cd src-demo
cp ../first-project/app.py src/firstpkg/app.py
touch src/firstpkg/__init__.py
```

Create `.gitignore` containing `.venv/`. Create `tests/test_app.py`:

```python
from firstpkg.app import add_one


def test_add_one():
    assert add_one(3) == 4
```

Create a new environment and install only pytest:

```bash
python3 -m venv .venv
source .venv/bin/activate
which python
python3 -m pip install -U pytest
python -m pytest --version
```

**You should see:** `which python` ends in `.venv/bin/python`. The version output is 9.0 or newer. (Part A below needs 9.0 because it uses `pytest.toml`.)

**(a) Run 1: no configuration.**

```bash
python -m pytest -q
echo $?
```

**You should see:** an error while collecting `tests/test_app.py`, a message that there is no module named `firstpkg`, and a non-zero exit code. Write the code down (not in resources.md for this case; compare with the exit-code table in the lesson). **Why:** the package sits in `src/`, which is not on `sys.path`. `python -m pytest` adds the current folder (`src-demo`), but `firstpkg` is one level down, inside `src`. The layout deliberately prevents the code from being importable by accident (fact 21 recommends this layout).

**(a) Run 2: `pythonpath = ["src"]`.** Create `pytest.toml` (fact 22):

```toml
[pytest]
pythonpath = ["src"]
```

```bash
python -m pytest -q
echo $?
```

**You should see:** `1 passed`, exit `0`. **Why:** `pythonpath` tells pytest to add `src` to the import path for the run. This is the route "without an editable install". It affects only pytest runs: `python -c "import firstpkg"` from this folder still fails. Check that.

**(b) Run 3: an editable install.** Delete `pytest.toml`, so the pass can only come from the install. Confirm with `python -m pytest -q` that it fails again. Then create `pyproject.toml` (build-system and project pieces from resources.md facts 32 and 33 and reference code H; the `dev` group from fact 23):

```toml
[build-system]
requires = ["setuptools >= 77.0.3"]
build-backend = "setuptools.build_meta"

[project]
name = "firstpkg"
version = "0.1.0"
requires-python = ">= 3.11"

[dependency-groups]
dev = ["pytest"]
```

Install the project in editable mode, with the dev group (fact 23). First upgrade pip, because `--group` is a newer pip option and the pip your venv bundled may be too old (the minimum pip version was not verified; the pip install reference documents `--group` but gives no "added in" version). If pip says it has no such option, this upgrade is the fix:

```bash
python3 -m pip install -U pip
python3 -m pip install -e . --group dev
python3 -m pip freeze
python -m pytest -q
echo $?
python -c "import firstpkg; print(firstpkg.__file__)"
ls -a
```

**You should see:** the install finishes without an error, `pip freeze` lists `firstpkg` (the form of that line is not in resources.md, so read it), `1 passed` with exit `0`, and a path ending `src/firstpkg/__init__.py` inside your `src-demo` folder, not under `.venv`. **Not verified by any source read:** that the `setuptools` backend finds `src/firstpkg` with only this `pyproject.toml`. If the install or the import fails, copy the error, and check the packaging guide and the pytest good-practices page in resources.md. Do not skip to a different layout. Part (a) already showed the layout works with `pythonpath`. Note: this `pyproject.toml` has no `[tool.pytest]` table. On pytest 9.0+ it can still be picked as the config file and set the rootdir when no other config file exists (resources.md fact 73), so `python -m pytest -q` may print a `configfile: pyproject.toml` line. Read the header and compare.

Now prove it is editable. In `src/firstpkg/app.py` change `x + 1` to `x + 2`. Do **not** reinstall. Run `python -m pytest -q`.

**You should see:** the test fails with an `E` line showing `5 == 4` in some form. The change took effect without a reinstall. Change it back and confirm `1 passed`.

**(c) Optional: a console script (not verified by any source read).** Create `src/firstpkg/cli.py`:

```python
def main():
    print("hello from firstpkg")
    return 0
```

Add to `pyproject.toml`:

```toml
[project.scripts]
firstpkg-hello = "firstpkg.cli:main"
```

Scripts are project metadata, so reinstall, then run the command and read its exit code:

```bash
python3 -m pip install -e . --group dev
firstpkg-hello
echo $?
```

**You should see:** `hello from firstpkg` and `0`. The generated command should call `sys.exit()` on the return value of `main()` (lesson 3.8 and the pip template). Change `return 0` to `return 3`, with no reinstall, and expect `echo $?` to print `3`. If the command is not found, check that the venv is active and read pip's output.

**Also look for** (fact 75): some backends, setuptools among them, leave a `.egg-info` folder in the project directory. Run `ls -a` and `ls src` and write down what you find. Add it to `.gitignore` if it is there.

**Why:** an editable install "allow[s] you to install your project without copying any files": the development folder is added to Python's import path (fact 74). You need to install again only if project metadata changes, such as the version. For CI and deployments the same page recommends regular installs, because they mirror a built distribution more closely (fact 75). The two ways to make `src` importable: `pythonpath` is simple and local to pytest. The editable install makes the package importable everywhere in that environment, but depends on the build backend (mistake: assuming the two behave the same).

**Clean up** if you like: `deactivate`, then `cd ../first-project`.

### What steps 17 to 25 showed

| Step | What it showed | Lesson mistake or section |
|---|---|---|
| 17 | Exit codes from `main()`, `sys.exit("text")` gives 1, import guard, string return gives 1 | 13, 14; section 3.13 |
| 18 | `parametrize`, `raises`, fixture, `tmp_path`, `-x`, `--lf`, `-k` | 24; section 3.14 |
| 19 | Registered and strict markers, first config file wins | 15, 16; section 3.14 |
| 20 | `[project]`, `[dependency-groups]`, specifier matching | 21; sections 3.8, 3.9, 3.11 |
| 21 | `pip-compile --generate-hashes`, `--require-hashes` errors | 20; section 3.10 |
| 22 | `uv.lock`, `--locked`, `uv lock --check`, `.python-version` | 18, 19; sections 3.10, 3.12 |
| 23 | mypy finds a type bug without running; ruff lints and formats | section 3.16 |
| 24 | Clean rebuild after adding a tool | 9 |
| 25 | `src` layout: fails without config, works with `pythonpath = ["src"]` and with `pip install -e . --group dev` | section 6 (src layout), 3.15 |

Next: `exercise.md`.
