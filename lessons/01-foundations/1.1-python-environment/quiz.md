# 1.1 Quiz — Python working environment

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Write the macOS command that creates a virtual environment inside the current project folder, using the folder name the packaging guide suggests. Which built-in Python module does the work?

**2. (easy)** You have just activated an environment. Which command confirms it, and what should its output end with?

**3. (easy)** Which of these files does pytest collect? For each one it does not, say why.

- a) `test_cart.py`
- b) `cart_test.py`
- c) `cart_tests.py`
- d) `tests_cart.py`
- e) `check_cart.py`

**4. (easy)** Name the three things inside a `.venv` folder that the lesson describes, and say what each is for.

**5. (medium)** Give the meaning of pytest exit codes 0, 1 and 5. Which of them count as a pass?

**6. (medium)** Yesterday everything worked. Today you open a terminal, go to the project folder and run your tests, and you get an error that says there is no module named `pytest`. What is the most likely cause, and what do you do? Name one thing you should not do.

**7. (medium)** What is the one difference the pytest docs state between running `pytest` and running `python -m pytest`? What reason does the lesson give (as team advice) for using the `python -m pytest` form?

**8. (medium)** A test contains this line:

```python
assert total([3, 4]) == 8
```

The run prints:

```text
E       assert 7 == 8
FAILED test_cart.py::test_total - assert 7 == 8
```

From the output alone: which file and which test failed, what did the code really return, and what did the test want? Can you tell from this output whether the code or the test is wrong?

**9. (hard)** Your environment is in a bad state, so you run `python3 -m venv .venv` again to get a clean one. Afterwards `python3 -m pip freeze` still lists all the old packages. Why? Give the full sequence of commands that gets you a clean environment with the project's dependencies back in it.

**10. (hard)** Your tests pass on your laptop. A teammate takes your project files, creates a fresh environment, runs `python3 -m pip install -r requirements.txt`, and their test run stops with an import error for a package. Give the most likely cause and the fix. Then say why the teammate did not simply receive your `.venv` folder along with the code.

---

## Added questions 11 to 17 (added 2026-11, deepening)

These cover lesson sections 3.8 to 3.16. They do not change the pass mark above. Aim for 6 of 7, with questions 14 to 17 answered in full sentences. Answers are in the answer section.

**11. (medium)** A script ends with `sys.exit(main())`. `main()` prints `ok` and returns the string `"bad input"`. What exit code does the shell see, and where does the text go? What would `return 0` do?

**12. (medium)** The installed version is `1.1.post1`. For each specifier say match or no match: `== 1.1`, `== 1.1.*`, `!= 1.1`, `!= 1.1.*`. Then say what `~= 2.2` is equivalent to.

**13. (medium)** Name three files: `pyproject.toml`, `requirements.txt` made by `pip freeze`, and `uv.lock`. Which are for broad requirements and which hold exact versions? Which of the three would you commit, and what folder should never be committed?

**14. (hard)** Your project's `pyproject.toml` lists `pytest` under `dependencies` and a colleague says it belongs in a dependency group. State the difference between a dependency group and an extra, and say which one is included in the metadata of a built package. Give the uv command that adds `pytest` the right way.

**15. (hard)** You put `addopts = ["--strict-markers"]` under `[tool.pytest]` in `pyproject.toml`. Your tests with a misspelled marker still only warn. A `pytest.ini` file is in the folder. Explain why, and give the discovery order, at least its first three entries.

**16. (hard)** Your CI job should fail if the lockfile is out of date, and a second job should check the lock without changing anything. Which uv flag or command fits each? What does `--frozen` do, and why is it a weaker choice for a gate?

**17. (hard)** After `python -m pytest -x -q`, one test failed. You fix it. Explain what `python -m pytest --lf` runs the first time you use it, what it runs the second time, and why. Then say the difference between `-k` and `-m`.

---
---

## Answers

**1.** `python3 -m venv .venv`. The module is `venv`. The packaging guide suggests creating the environment inside the project folder and calling it `.venv`. (Windows: `py -m venv .venv`.) — Lesson 3.2, section 5 part 1.

**2.** `which python` (Windows: `where python`). The output should end with `.venv/bin/python` (Windows: `.venv\Scripts\python`). — Lesson 3.3.

**3.** Collected: a and b. pytest collects files named `test_*.py` or `*_test.py`. Not collected: c ends in `_tests.py`, with an extra `s`, so it does not match `*_test.py`. d starts with `tests_`, not `test_`. e matches neither pattern. — Lesson 3.6.

**4.** `bin` (`Scripts` on Windows) holds the Python executable for this environment, as a copy or a symlink. `lib/pythonX.Y/site-packages` is where installed packages go. `pyvenv.cfg` is a small settings file: its `home` key names the Python installation the create command was run from, and `include-system-site-packages` is `true` only if `--system-site-packages` was given. — Lesson 3.2.

**5.** 0: all tests were collected and passed. 1: some tests failed. 5: no tests were collected. Only 0 is a pass. Code 5 is not a pass, because no test ran. — Lesson 3.7.

**6.** The new terminal is not activated. Activation lasts only for the terminal it was done in, and closing the shell deactivates the environment. Run `source .venv/bin/activate`, confirm with `which python`, and run the tests again. Do not create the environment again, and do not install pytest before activating, because it would go into the machine's own Python. — Lesson 3.3, mistakes 2 and 3.

**7.** `python -m pytest` also adds the current directory to `sys.path`, the list of folders Python searches when it meets an `import`. The lesson's own reason, which is team advice and not a pytest doc claim: this form runs pytest with the interpreter you checked with `which python`. — Lesson section 5 part 4, mistake 7.

**8.** File `test_cart.py`, test `test_total`. The code returned 7. The test wanted 8. No, the output cannot tell you which side is wrong. It only shows that they disagree. You decide by working out the right answer yourself: 3 + 4 is 7, so here the test's expected value is the mistake, unless `total` is meant to do something other than add. — Lesson 3.6, section 5 part 4.

**9.** When the target folder already exists, `venv` re-uses it. It does not empty it. The sequence:

```bash
deactivate
python3 -m venv --clear .venv
source .venv/bin/activate
which python
python3 -m pip install -r requirements.txt
```

`--clear` deletes the contents of the environment folder first. The packages come back from `requirements.txt`. — Lesson section 4 step 1, section 7, mistake 10.

**10.** Most likely cause: a stale `requirements.txt`. You installed the package on your laptop and did not record it. Installing and recording are two separate commands, and nothing updates the file for you. Fix: with the environment active, run `python3 -m pip freeze`, update `requirements.txt` from it, and hand over the new file. Do this every time you install or upgrade something. The teammate did not receive `.venv` because the environment folder is excluded from version control (for example with `.gitignore`). It is the disposable part. `requirements.txt` is the list that lets anyone rebuild it. — Lesson 3.5, section 6, mistakes 8 and 9.

### Answers to added questions 11 to 17 (added 2026-11, deepening)

**11.** The shell sees exit code 1. Any object that is not an integer or `None` is printed to `stderr` and gives exit code 1. `ok` goes to standard output as usual, and `bad input` goes to `stderr`. `return 0` would make `sys.exit(0)`, exit status 0, success. A script that reads `$?` cannot tell "bad input" from any other failure by the text, which is why real code returns integers and prints messages itself. — Lesson 3.13, mistake 13.

**12.** `== 1.1`: no match. `== 1.1.*`: match. `!= 1.1`: match. `!= 1.1.*`: no match. `~= 2.2` is approximately equivalent to `>= 2.2, == 2.*`. — Lesson 3.9 (version specifiers spec).

**13.** `pyproject.toml` holds broad requirements (and project metadata). `requirements.txt` from `pip freeze` holds exact versions, direct and transitive. `uv.lock` holds the exact resolved versions, and uv says it should be committed and never edited by hand. All three are commonly committed, with `uv.lock` committed when you use uv. The thing that should not be committed is the `.venv` folder. — Lesson 3.10.

**14.** A dependency group (`[dependency-groups]`) is for local development only. Build backends must not put group data in the built package's metadata. An extra (`[project.optional-dependencies]`) is published and installed as `package[extra]`, so users can request it. Only extras are in the built package's metadata. Put `pytest` in a group with `uv add --dev pytest`, which creates the `dev` group. — Lesson 3.11, mistake 21.

**15.** pytest takes the first config file it finds and never merges files. The order starts `pytest.toml`, `.pytest.toml`, `pytest.ini`, then `.pytest.ini`, `pyproject.toml`, `tox.ini`, `setup.cfg`. Because `pytest.ini` comes before `pyproject.toml`, the `[tool.pytest]` table is never read. Fix: keep one config file. — Lesson 3.14, mistake 15.

**16.** The gate job: `--locked`, which raises an error "instead of updating the lockfile" when it is out of date. The check-only job: `uv lock --check`, which verifies the lock is current without changing it (the same as `--locked` on other commands). `--frozen` uses the lockfile without checking that it is current, so a stale lock passes silently. Which one a CI job should use is team judgement in the lesson. A check that fails on drift is the safer starting point. — Lesson 4 lock flags, section 6, mistake 19.

**17.** The first `--lf` runs only the test that failed last time. After it passes, the next `--lf` finds that nothing failed at the last run, so it runs all tests. The help text says: "If no tests failed (or no cached data exists), all tests are run." `-k` selects tests by a keyword expression matched against names (for example `-k 'MyClass and not method'`). `-m` selects tests by marker (for example `-m slow`). A typo in a marker name is caught only if markers are registered and `--strict-markers` is on. — Lesson 3.14, mistake 16.
