# 1.1 Rubric — grade your own exercise

Use this on your `suite-health` project from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the file, the line or the line of terminal output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | The project is in its own folder with its own `.venv`. It is not the lab folder | `check_layout.py` lines 1 and 2 |
| M2 | With the environment active, `which python` ends in `.venv/bin/python` | Run it |
| M3 | `requests` is installed at the exact version you pinned, and `pytest` is installed | `python3 -m pip freeze` |
| M4 | `requirements.txt` lists every installed package as `name==version` | `check_layout.py` lines 4 to 6 |
| M5 | `.gitignore` contains the line `.venv/` | `check_layout.py` line 3 |
| M6 | `python report.py` prints the four expected lines exactly | Check 1 |
| M7 | `test_summary.py` has at least 6 tests you wrote, each importing from `summary.py` | Read the file |
| M8 | `python -m pytest` collects your tests and the 11 acceptance tests, all pass, and the exit code is 0 | Check 5 |
| M9 | After `--clear` and `python3 -m pip install -r requirements.txt`, the tests pass again | Check 6 |
| M10 | No file in the project holds a key, a password or any other secret | Read your file list |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Required cases | Your own tests cover all four: empty list, other values, rounding, exactly at the threshold |
| Q2 | Tests that can fail | Each of the three code breaks in check 3 turned at least one of **your** tests red, with exit code 1 |
| Q3 | No surprises from the kit | Every acceptance test passed the first time you ran it, or you can name the case you had missed |
| Q4 | Test names | Each name says what is being checked, so a `FAILED` line makes sense without opening the file |
| Q5 | Hand-worked expectations | You can show the sum behind each expected value. None was copied from the function's own output |
| Q6 | Logic in one place | Counting is written once, in `count_results`, and the other functions use it |
| Q7 | Thin script | `report.py` holds data and a loop. It has no counting or dividing of its own |
| Q8 | Requirements file is exact | `pip freeze` after the rebuild matches `requirements.txt` line for line |
| Q9 | Habits | You ran `which python` before each install, and used `python -m pytest` every time |
| Q10 | Reading failures | For each break in check 3 you could say, from the output alone, which test failed and what the real value was |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own project. An honest list of gaps is worth more than a high score.

### Architecture

- Is logic sitting in `report.py`, where no test imports it? Anything the script works out for itself is untested.
- Does any function print where it should return? A printed value cannot be checked with `assert` using what this lesson teaches.
- Is the pass-or-fail rule written in more than one function? Then a change to the rule must be made in several places, and one will be missed.
- Does your code depend on anything outside the project folder: a file elsewhere on your machine, or a package that is installed but not listed in `requirements.txt`? Check 6 finds the second kind.
- Did you re-use the lab's environment? Then two projects share one set of packages, which is the problem a virtual environment exists to solve.
- Did you add a `src` folder or a pytest config file? The lesson says to keep the first project flat.

### Code

- A division with no zero check before it. Try an empty list and a list of only `"skip"`.
- `verdict` returning `"unhealthy"` for a suite with nothing to judge. That is a false alarm.
- `>` where the requirement says greater than or equal to.
- The rate worked out as `passed / total`. The requirement leaves `other` results out of the rate. The `search` suite shows the difference: 0.5, not 0.33.
- Rounding done in `report_line` only, so `pass_rate` returns a long decimal.
- A function that changes the list it was given, for example by removing items from it.
- A test with no `assert`, or with an `assert` that can never be false. Such a test passes whatever the code does.
- Two tests that check the same case with the same data. The count goes up and the cover does not.
- A test file whose name does not match `test_*.py` or `*_test.py`. It is never collected.
- A test that copies the function body and checks the copy. It does not import from `summary.py`, so it does not test your code.

### Security

- A secret in any file. This project needs none, so the right number is zero. From topic 1.6 on, keys come from environment variables and never from files.
- `.gitignore` missing, or holding `venv/` without the leading full stop, so the environment would be recorded in version control.
- A dependency that is not pinned to a version. People would then install different versions of it and get different behaviour.
- A package installed before you activated, so it went into your machine's own Python. To check: `deactivate`, then `python3 -m pip freeze`, and look for anything you installed during this topic. Activate again afterwards.
- An environment created with `--system-site-packages`. Open `.venv/pyvenv.cfg`: `include-system-site-packages` should be `false`. `true` works against the isolation.
- Packages in `requirements.txt` that you cannot explain. You should be able to say that each line is one you installed, or one that `requests` or `pytest` brought with it. To find out which, compare the freeze output from before and after each install, as you did in the lab.

### Performance (speed and wasted work)

- Running the whole test set while fixing one test. Use the `file::test` form for that, and run everything once at the end.
- Creating the environment again, or reinstalling, in every new terminal. Activating is enough and takes no time.
- Rebuilding with `--clear` as a routine. It is a check and a repair tool, and it downloads everything again.
- A test that needs the network, a real system or a pause. None of these tests should. A test set that is slow gets run less often.
- Worrying about `report_line` counting the same short list three times. It is not a real cost at this size. Be able to say why you left it.

---

## 5. Part B: the health command (added 2026-11, deepening)

Use this on your `suite-health-cli` project from `exercise.md` Part B. Same rule as above: point at a file, a line or terminal output for each item.

### Must-have items (Part B)

| # | Item | How to prove it |
|---|---|---|
| MB1 | New folder, own `.venv`, `.gitignore` with `.venv/`, only `summary.py` copied in | `ls -a`, read `.gitignore` |
| MB2 | The nine commands in B-Check 1 give the stated output and exit codes | Run them with `echo $?` |
| MB3 | `main` returns an integer on every path. The only `sys.exit` call is the guarded `sys.exit(main())` | Read the file |
| MB4 | Errors go to standard error and nothing is printed to standard output on a code-2 path | `2>/dev/null` run in B-Check 1 |
| MB5 | `parse_runs` and `evaluate` neither print nor open files | Read the file |
| MB6 | Your tests use `parametrize` (3+ rows), `pytest.raises` with `match=`, a `tmp_path` fixture and the `cli` marker, and your count is 8 or more | Read the file, `python -m pytest -q` |
| MB7 | `pytest.toml` registers `cli` and sets `--strict-markers`. No other pytest config file exists | Read the folder |
| MB8 | `pyproject.toml` has `[build-system]`, `[project]` (with `requires-python` and `requests` with a lower bound from your freeze) and `[dependency-groups]` with `pytest` in `dev` | Read the file |
| MB9 | `requirements.txt` was generated by `pip-compile --generate-hashes`, and the clean rebuild with `--require-hashes` passed, with all tests green | B-Check 6 |
| MB10 | Your tests plus the 11 acceptance tests all pass, exit 0 | B-Check 4 |
| MB11 | `mypy health_cli.py` prints no line containing `error:` | B-Check 5 |
| MB12 | No secret in any file | Read the file list |

### Quality items (Part B), 0 to 2 each, maximum 20

| # | Item | What "fully" looks like |
|---|---|---|
| QB1 | Empty means fail | An empty file and an empty suite both give code 1, and you have a test for each, written before the kit was copied in |
| QB2 | Code meanings are distinct | 0 is "all healthy", 1 is "not healthy", 2 is "could not check". No path mixes them |
| QB3 | Tests that can fail | All five breaks in B-Check 3 turned something red or showed the warning as stated |
| QB4 | Line numbers | A test with a blank line before the bad line proves the count includes blanks |
| QB5 | Marker discipline | `-m cli` plus `-m "not cli"` adds up to the total, and the typo test gave an error |
| QB6 | Fixture use | The fixture builds data, with no network and no path outside `tmp_path` |
| QB7 | Honest `pyproject.toml` | A broad bound there, an exact lock in `requirements.txt`, and you can say why they differ |
| QB8 | Dev tools kept out | `pytest` in a dependency group, not in `dependencies`, and you can say why groups never reach the built package |
| QB9 | Hash mode understood | You can say what `--require-hashes` rejects and show the error you got when you deleted a package's hashes |
| QB10 | Reading failures | For each break you could say from the output alone which test failed and what the real value was |

**Reading your score:** 16 to 20 with all must-haves is strong. 11 to 15: fix the zeros and re-run. 10 or below: redo lesson sections 3.8 to 3.14 and the lab steps 17 to 21.

### Gaps to look for (Part B)

#### Architecture

- Does `main` do parsing and judging itself? Then those are untested without a file. `parse_runs` and `evaluate` should be callable with plain values.
- Does `main` read `sys.argv` directly, with no `argv` parameter? Then a test cannot call it. This is the same shape as the debug task's fault 4.
- Are there two config files for pytest, or a `[tool.pytest]` table plus a `pytest.ini`? Only the first one found is used, so one of them is dead.
- Did you put `pytest` in `dependencies`? A user installing the project would get your test tool.
- Is the pin only in `pyproject.toml`, with nothing locked? Then two people can install different transitive versions.

#### Code

- `all(...)` on an empty collection is true. Did an empty dictionary give code 0?
- A `"no data"` suite counted as healthy.
- The line count starting from 0, or counting only non-blank lines.
- `main` returning a string or `None` on some path. `sys.exit(None)` is 0, which silently reports success.
- Printing an error message to standard output, so `2>/dev/null` does not hide it and a script that parses output gets noise.
- A bare `except:` or `except Exception:` that turns a bug into code 2.
- `int | str` or missing type hints on a function, and a `mypy` run you did not do.
- Tests that assert on a value they computed with the function under test.

#### Security

- A secret in any file. The right number is zero.
- Unpinned entries in the file you install from, or hash mode skipped. Without hashes, a changed package at the same version is not noticed.
- `requirements.txt` edited by hand instead of regenerated, so a hash no longer matches what you tested.
- If you ever install your own project in hash mode, forgetting `--no-deps`. The pip docs advise it to avoid unchecked downloads. (This exercise does not install the project, so say so rather than claim it.)
- A `.gitignore` that lacks `.venv/`.
- Reading a path from the command line and opening it without catching errors. Here it is a local tool and reads only, but name the risk: with a real service you would not open a caller-supplied path at all.

#### Performance

- Re-running the full set while fixing one test. Use `-x`, `--lf` or `file::test`.
- Rebuilding with `--clear` on every edit. It is a check, and it downloads everything again.
- Running `pip-compile` on every change. Run it only when `requirements.in` changes.
- Slow or network tests. A test that needs the network should not be in this suite.
- Reading the whole file into memory. Not a real cost at this size. Be able to say why you left it.

---

## 4. After grading

1. Fix every must-have gap and re-run checks 1 to 6.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
