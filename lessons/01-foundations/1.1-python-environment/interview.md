# 1.1 Interview questions — Python working environment

Nine questions an interviewer may ask about this topic: five at the start, and four senior-level ones added 2026-11, deepening (questions 6 to 9, at the end). It supports JD line R1 (design and develop agents): every agent in this curriculum is a Python project with its own packages and its own tests. These questions are often asked as a warm-up, and a shaky answer here colours the rest of the interview.

**Source.** The claims in the notes below come from lesson.md (section 10) and the sources listed in resources.md.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my suite-health project I ..." is stronger than a general statement.

---

## Question 1 — You have an empty folder. Walk me through setting up a Python project in it, up to a passing test

**A strong answer contains**

- The order, with a reason for each step: create the environment (`python3 -m venv .venv`), activate it, **confirm** it with `which python`, install, record, write code and test, run.
- The confirmation step by name. The path must end in `.venv/bin/python`, and you check before installing, because the install goes wherever that path points.
- `python3 -m pip install ...`, and what `-m` means: run this module with this interpreter.
- `requirements.txt` written from `pip freeze`, one `name==version` per line, and `.venv` excluded from version control.
- A test file named to match `test_*.py`, using a plain `assert`, run with `python -m pytest` from the project folder.
- How you know it passed: exit code 0, not "nothing red".

**A common weak answer**

"I make a venv, pip install what I need and run pytest." The steps are right but nothing is checked. It does not say how you know the environment is active, how anyone else could rebuild it, or what "passed" means. An interviewer hears someone who has typed the commands and never had to find out why one of them failed.

---

## Question 2 — Why use a virtual environment at all? What goes wrong without one?

**A strong answer contains**

- The purpose in one sentence: to manage separate package installations for different projects, each isolated from the others.
- The concrete problem: different projects need different packages, and often different versions of the same package. With one shared Python, every project shares one set.
- What the environment is on disk: a folder holding its own interpreter (`bin`), its own `site-packages`, and `pyvenv.cfg`. Nothing more mysterious than that.
- That it is disposable. It is rebuilt from `requirements.txt`, which is why the folder stays out of version control and the list stays in.
- One limit, honestly stated: activation is per terminal, and forgetting it is the most common failure.
- A mention of `--system-site-packages` as an option that works against the isolation.

**A common weak answer**

"It keeps things clean" or "it is best practice." Neither says what is being kept apart from what. The answer cannot explain what breaks, so it cannot explain when a problem in front of you is an environment problem.

---

## Question 3 — "It works on my machine." The tests pass for you and fail for a teammate with a missing-package error. How do you investigate?

**A strong answer contains**

- First suspect: a stale `requirements.txt`. A package was installed and never recorded, because installing and recording are two separate commands.
- Second suspect: the teammate's terminal is not using the project's environment. Ask for the output of `which python` before anything else.
- Third suspect, on your side: the package is not in your environment either. It is in your machine's own Python, installed before you activated, and your code has been finding it there.
- The test that settles it on your own machine: clear the environment (`--clear`), install from `requirements.txt` only, and run the tests. If they fail for you too, the file is the fault.
- The fix and the habit: update the file from `pip freeze` every time you install or upgrade.
- Pinned versions as part of the same answer: `name==version` means everyone installs the same version.

**A common weak answer**

"I would tell them to pip install the missing package." That gets one person past one error. The file is still wrong, so the next person and the build machine hit the same thing. It treats the symptom on their machine and leaves the cause on yours.

---

## Question 4 — A test run shows no failures. Is that a pass? How should an automated job decide?

**A strong answer contains**

- No, not by itself. "No failures" is also what you see when no test ran.
- The exit codes: 0 means all collected tests passed, 1 means some failed, 5 means none were collected. Only 0 is a pass.
- Two ordinary ways to get code 5: a test file whose name does not match `test_*.py` or `*_test.py`, and running pytest from the wrong folder, since it collects from the current directory and below.
- That a person reads the report but a script reads the exit code, so the rule in automation must be "equal to 0", not "not equal to 1".
- An example from your own work. The debug task's gate allowed a merge on code 5 because it only blocked code 1.
- Awareness of the other codes: 2 interrupted, 3 internal error, 4 usage error, 6 maximum warnings exceeded. None of them is a pass.

**A common weak answer**

"Yes, if nothing failed it is green." This is the mistake itself. A slightly better but still weak answer is "check that it says passed", which depends on a person reading text and does not help a script.

---

## Question 5 — You used venv, pip and a requirements file. What are the limits of that setup, and what would you consider instead?

**A strong answer contains**

- Limits, from experience: activation is per terminal. `requirements.txt` is only as good as your habit of updating it. Re-running the create command re-uses the folder and does not reset it. A flat layout with pytest's default import mode needs unique test file names.
- `uv` as an alternative: one tool for the whole flow (`uv init`, `uv add`, `uv run`, `uv sync`), with a lock file, `uv.lock`, that is committed and not edited by hand. The trade-off: a second set of commands and files, and it hides the steps you need to understand first.
- The `src` layout with `--import-mode=importlib`: what the pytest docs strongly suggest for projects and recommend for new ones. The trade-off: more folders and a config file, which is too much for two files.
- A clear statement of when you would switch: when the project grows, or when the team already uses the other tool. Not because it is newer.
- Honesty about maturity: `venv`, `pip` and `pytest` are long-established. If you call `uv` emerging relative to `pip`, say that this is a judgement, not something you measured.

**A common weak answer**

"I would just use uv, it is faster and more modern." This picks a tool without naming a problem it solves for this project, and it makes a claim about speed with no evidence behind it. The opposite weak answer is "pip is the standard, so I use pip", which shows no awareness that the setup has limits at all.

---

## Senior-level questions (added 2026-11, deepening)

## Question 6 — Your agent service installs fine in CI today and broke on a rebuild next week with no code change. How do you make installs reproducible, and how far do you go?

**A strong answer contains**

- The cause named: unpinned or loosely bounded direct dependencies, and above all **transitive** dependencies, which a requirements file written by hand never lists. `pip freeze` does pin the top-level and transitive packages, and says nothing about hashes.
- The split of files: `pyproject.toml` (or `requirements.in`) holds broad requirements. A lock holds exact versions: `uv.lock`, or the `pip-compile` output. Commit the lock. Never commit `.venv`. Never hand-edit `uv.lock`.
- CI behaviour: a flag that fails when the lock is stale (`--locked`, or `uv lock --check` to verify without changing), rather than `--frozen`, which uses the lock without checking it is current. Say that choosing is a judgement and why you picked it.
- The next level, and its price: `pip install --require-hashes` with hashes from `pip-compile --generate-hashes`. It protects against remote tampering and index changes. It requires every dependency pinned with `==` and hashed, or pip errors. Use `--no-deps` when installing your own project. Not worth it for a throwaway script.
- Application versus library: an application commits a full lock. A library keeps wide bounds (`>=` or `~=`). Say this is the team's judgement, not a docs rule.
- An honest limit: you did not verify `pip lock` or constraints files; say what you would check.

**A common weak answer**

"Pin everything in requirements.txt." That pins direct packages at best, says nothing of transitive ones or of how the pin is produced and kept current, and has no answer for what CI does when the pin and `pyproject.toml` disagree. Another weak answer is "use uv because it has a lockfile", which never explains what the lockfile records or how a pipeline uses it.

---

## Question 7 — You write a small command-line tool that a pipeline calls. What does its exit behaviour look like, and how do you test it?

**A strong answer contains**

- A `main() -> int` function and `if __name__ == "__main__": sys.exit(main())`. The guard lets tests import the module without running it. `main` takes `argv` (default from `sys.argv[1:]`), so a test can call it.
- What `sys.exit` does with its argument: an integer is the status, `None` is 0, and any other object is printed to `stderr` and gives 1. So returning a message string is a bug that shows as "always 1".
- A deliberate code scheme: 0 for success, 1 for the thing the tool judges (for example "unhealthy"), 2 for usage errors, which is the Unix convention. Crashes and decisions must not share a code.
- "Nothing happened" is not success: an empty input gives a failing code, as pytest's code 5 does for "no tests collected". Name that parallel.
- Messages for people go to the correct stream: errors to `stderr`, report to `stdout`.
- Testing: call `main([...])` and assert the integer, build input files with `tmp_path`, use `parametrize` for the cases, and `pytest.raises(..., match=...)` for parse errors. A subprocess-style check with `echo $?` is a useful extra, not the main test.

**A common weak answer**

"It prints success or failure." A script cannot read English, and the answer says nothing about the exit status. A slightly better answer "returns 1 on error" still mixes crashes with decisions and does not say how to test it without a shell.

---

## Question 8 — Where do pytest, ruff, mypy and your runtime libraries go in `pyproject.toml`, and why does it matter?

**A strong answer contains**

- Runtime libraries in `[project] dependencies`, with extras and environment markers where needed.
- Dev tools in a dependency group (`[dependency-groups]`, PEP 735 as cited by uv): `uv add --dev pytest` creates `dev`, `uv add --group lint ruff` adds to `lint`. The `dev` group is synced by default. With pip: `pip install -e . --group dev`.
- Why groups and not extras: build backends must not put group data into built distributions. Extras (`[project.optional-dependencies]`) are published, installed as `package[extra]`. A test tool in an extra is shipped to users.
- The pytest side: one config file only. First match wins, never merged. A stray `pytest.ini` hides a `[tool.pytest]` table. Register markers and turn on `--strict-markers` so a typo is an error.
- Maturity honesty: dependency groups are newer than extras, and a tool must support them.
- Admit what the lesson did not verify: whether pip can build a flat project with no package layout, and how `pip install -e .` works internally.

**A common weak answer**

"Everything goes in dependencies, or a requirements-dev.txt." The second is workable, but the answer cannot say what ends up in the published package. It treats the file as a list, not as metadata other tools read.

---

## Question 9 — A new teammate says "I use whatever Python the machine has." What is wrong with that, and what do you put in the repo?

**A strong answer contains**

- `requires-python` in `[project]` as the minimum supported version, and `.python-version` as the team's default for tools that read it. A plain version number is recommended for compatibility with other tools.
- Two tool routes and their costs: uv (`uv python install`, `uv python pin`, `uv python find`, automatic downloads by default with `python-downloads` set to `automatic`, and the order it searches) versus pyenv (builds from source so it needs build dependencies, shims at the front of `PATH`, `PYENV_VERSION` then nearest `.python-version` then the global file, no official Windows support).
- That `.venv` and `VIRTUAL_ENV` take precedence over `PATH` in `uv python find`, and that an activated environment is what `which python` should show.
- A concrete team reason: Python 3.10 is end-of-life, so a project with `>= 3.10` is accepting an unsupported version. Use 3.11 or newer, as the lesson does.
- Honest labelling: uv is 0.x and its docs mark `uv python install --default` as experimental, so calling it Emerging is a judgement and the base path remains `venv` and `pip`.

**A common weak answer**

"Just use pyenv" or "just use uv" with no reason, and no mention of `requires-python`. It also tends to claim that `.python-version` is enforced by Python itself. The sources describe uv and pyenv reading it, not the interpreter.
