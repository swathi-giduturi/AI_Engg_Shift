# Code check: 1.1 Python working environment

**Date:** 2026-11-27
**Python used:** 3.12.13 (run venv in the scratchpad coderun environment; the lesson asks for 3.11 or newer)
**Packages in the run venv that the samples use:** pytest 9.2.0, requests 2.34.2
**Work folder (copies of the samples, outputs and logs):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_01-foundations_1.1-python-environment/`
**Files in this lesson folder that were edited:** none. This file is the only file created.

**Summary:** 20 sample rows. 20 OFFLINE, 0 LIVE. 20 PASS, 0 FAIL, 0 SKIPPED. **LIVE samples were not executed.** This folder has no LIVE samples, so none needed a syntax-only check. Every sample file was also checked with `py_compile`, and no sample imports `anthropic`, `mcp`, `claude_agent_sdk` or `pydantic`.

## Results

| # | Source file and section | Mode | Result | What was run and what was seen |
|---|---|---|---|---|
| 1 | lab.md, Step 7 (`app.py`) | OFFLINE | PASS | Imported by `main.py`. No output expected, none shown. |
| 2 | lab.md, Step 7 (`main.py`) | OFFLINE | PASS | `python main.py` printed `4`, exit 0. Matches the text. |
| 3 | lab.md, Step 8 (`check_env.py`) | OFFLINE | PASS | Printed `requests loaded from: .../.venv/lib/python3.12/site-packages/requests/__init__.py`. Run with the environment's interpreter only. The two "not activated" runs are shell steps and were not run. |
| 4 | lab.md, Step 9 (`test_app.py`, one test) | OFFLINE | PASS | The same text, run alone as `lesson_run/test_app.py`, gave 1 passed, exit 0. |
| 5 | lab.md, Step 13 (second test appended) | OFFLINE | PASS | Whole file: 2 passed, exit 0. Node id `test_app.py::test_add_one_negative`: 1 passed. |
| 6 | lesson.md, Part 3 (`app.py`) | OFFLINE | PASS | Same code as row 1. |
| 7 | lesson.md, Part 3 (`test_app.py`) | OFFLINE | PASS | `python -m pytest`: 1 passed, exit 0. |
| 8 | solution.md, A.2 (`summary.py`) | OFFLINE | PASS | Imports cleanly. Prints nothing. |
| 9 | solution.md, A.3 (`report.py`) | OFFLINE | PASS | Output matches exercise.md Check 1 line for line: `checkout: 3 of 4 passed, rate 0.75, healthy`, `login: 5 of 5 passed, rate 1.0, healthy`, `search: 2 of 6 passed, rate 0.5, unhealthy`, `export: 0 of 0 passed, rate 0.0, no data`. Exit 0. |
| 10 | solution.md, A.4 (`test_summary.py`) | OFFLINE | PASS | 9 passed, exit 0. |
| 11 | exercise.md, Starter data (`report_starter.py`) | OFFLINE | PASS | Data-only block. Runs silently, exit 0. The exercise states no output for it. |
| 12 | exercise.md, Check 4 (`check_layout.py`) | OFFLINE | PASS | Run from a fixture project with a `.venv` (created with `--without-pip`), `summary.py`, `report.py`, `test_summary.py`, `.gitignore`. All 8 lines printed PASS, exit 0. Caveat: the fixture's `requirements.txt` was generated from the run venv, so checks 4 to 6 test the fixture, not a learner's file. |
| 13 | exercise.md, Check 5 (`test_acceptance.py`) | OFFLINE | PASS | Run against solution `summary.py`: 11 passed, exit 0. Matches the "these 11" count in the text. |
| 14 | debug.md, "The colleague's project" (`gate.py`, broken) | OFFLINE | PASS | Symptom 2 reproduced. `demo.py` printed the seven lines in the text, and codes 2 to 6 say "merge allowed". |
| 15 | debug.md (`gate_checks.py`, broken, as named) | OFFLINE | PASS | Symptom 1 reproduced. `python -m pytest`: "no tests ran", exit 5, no FAILED line. |
| 16 | debug.md (`demo.py`) | OFFLINE | PASS | Output matches the Symptom 2 block in debug.md. |
| 17 | solution.md, Fault 2, first failing test (broken `gate.py`, file `test_gate.py`) | OFFLINE | PASS | Fails as the text says: `FAILED test_gate.py::test_no_tests_collected_blocks_merge - assert not True`, exit 1. |
| 18 | solution.md, Fault 2, fixed `can_merge` | OFFLINE | PASS | Replaces the broken function in `gate.py`. Part of the fixed run in row 19. |
| 19 | solution.md, Fault 2, extra tests and Fault 1 rename (`gate_checks.py` to `test_gate.py`) | OFFLINE | PASS | Fixed project: 7 passed, exit 0. Includes the 4 original tests, the failing-first test and the 2 extra tests. |
| 20 | solution.md, fixed project `demo.py` | OFFLINE | PASS | Only code 0 says "merge allowed". Codes 1 to 6 say "merge BLOCKED". Matches the text. |

## Failures

None. No sample failed.

## Not checked

- **Symptom 3 in debug.md** (a new terminal, where `python3 -m pytest` has no pytest). This depends on the shell and the user's machine, not on the code. It was not run.
- **Shell steps in lab.md**: `which python`, `deactivate`, `echo $?`, `mv`/`rm` steps, and the `python3 check_env.py` run outside the environment. These were not run as shell steps. Only the Python they run was checked.
- **LIVE samples**: none exist in this folder. Nothing was executed against any API, and no ANTHROPIC_API_KEY was used or set.

## Notes (not failures)

- The run venv has the `pytest-asyncio` plugin installed. On each pytest run it prints a `PytestDeprecationWarning` about the fixture loop scope. The test results and exit codes were not affected. The final runs used `-p no:warnings` to keep the output clean.
- The run venv also has packages the lesson does not use (for example `anthropic`, `mcp`, `claude-agent-sdk`). They were not imported by any sample. A learner's fresh venv will not have them, and that does not affect these samples.
- One command was mistyped during the check (a redirect to a path outside the work folder). It failed on a read-only file system, wrote nothing, and was re-run correctly. It did not affect any result.

## Deepening run (2026-11-27)

**Scope:** every Python code block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. Bash, TOML, INI, text and mermaid blocks are not Python and were not run. Blocks named as failures in this file: none. This file lists "Failures: None" for the earlier run.

**Python used:** 3.12.13 in the scratchpad run venv. pytest 9.2.0. No other packages were installed or imported.
**Work folders:** one folder per block under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.1/` (for example `P06_lab_step19_slow/`). Raw results: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.1/results_0_27.json`.
**Support files:** each block ran beside the earlier files it imports, copied from non-deepening blocks: `app.py` (lesson.md, Part 3), `summary.py` (solution.md, A.2), and `gate.py` (debug.md, with the Fault 2 `can_merge` fix from solution.md). The lab's Step 17 `cli.py` was used where Step 18 imports `cli`. Table commands from lab.md and exercise.md were run against the matching block, because the Python block itself prints nothing.

**Summary:** 14 Python blocks. 14 OFFLINE, 0 LIVE. 13 PASS, 1 FAIL (the cheatsheet fragment, see below). 32 command runs plus 1 extra check. Every run had a 60 second limit. None hit it. No API, network service, Docker, or cloud CLI was used. No package was installed. Port 8000 was not needed.

## Deepening failures

| # | Source and line | Block | Result | What was seen |
|---|---|---|---|---|
| 1 | cheatsheet.md, line 168 (section 8b) | pytest snippet (`@pytest.mark.parametrize`, `pytest.raises`, `@pytest.fixture`) | FAIL as written | `NameError: name 'pytest' is not defined`, exit 1. The snippet has no `import pytest`. It compiles (py_compile OK). With `import pytest` added as a line above it, pytest reports `Failed: DID NOT RAISE TypeError` at collection, because the module-level `with pytest.raises(...): ...` line has an empty body. The snippet is a pattern fragment with no expected output, so this is a problem with how it is written, not a bug in the lesson's code. Suggest: add the import, and wrap the `pytest.raises` line in a test function. |

## Deepening results by block

| # | Source and line | Block | Result | Notes |
|---|---|---|---|---|
| 1 | lesson.md, 505 | Part 6 `cli.py` | PASS | `cli.py 3` printed 4, exit 0. `cli.py` printed the usage text on stderr, exit 1. `-m cli 3` printed 4. |
| 2 | lesson.md, 546 | Part 7 tests | PASS | 5 passed, exit 0. Run as its own file, so the count is 5, not the lab's combined count. |
| 3 | lab.md, 518 | Step 17 `cli.py` | PASS | Every row in the Step 17 table matched: printed text, stderr, and exit code 0 or 2. |
| 4 | lab.md, 547 | Step 17 `exit_demo.py` | PASS | Nothing on stdout, `some error message` on stderr, exit 1. |
| 5 | lab.md, 594 | Step 18 `test_more.py` | PASS | 7 passed, exit 0. The lab's "9 passed" also counts the 2 tests in `test_app.py`. |
| 6 | lab.md, 688 | Step 19 `test_pretend_slow` | PASS | Appended to the Step 18 file with `pytest.toml`. `-m slow`: 1 passed, 7 deselected. `-m "not slow"`: 7 passed, 1 deselected. Counts differ from the lab's 1/9 because `test_app.py` is not present. |
| 7 | lab.md, 892 | Step 23 `typed_demo.py` | PASS | Runtime `TypeError: can only concatenate str (not "int") to str`, exit 1. The text says a `TypeError` is raised. mypy was not run. |
| 8 | lab.md, 915 | Step 23 `messy.py` | PASS | Ran as Python: no output, exit 0. ruff was not run. |
| 9 | exercise.md, 421 | Part B-Check 4 acceptance kit | PASS | 11 passed against the reference `health_cli.py` and `summary.py`. |
| 10 | solution.md, 239 | A2.2 `health_cli.py` | PASS | All 9 B-Check 1 table rows matched: stdout lines and exit codes (0, 1, 2). |
| 11 | solution.md, 324 | A2.3 `test_health_cli.py` | PASS | 14 passed, exit 0. Pytest printed 3 warnings about the unregistered `cli` marker because no `pytest.toml` was present in this run. They did not change the result. |
| 12 | solution.md, 562 | Fault 4 `gate_cli.py` | PASS | "Prove it" commands: `0` gave "all tests passed / merge allowed", exit 0. `5` gave "no tests collected / merge BLOCKED", exit 1. No arguments gave usage on stderr, exit 2. |
| 13 | solution.md, 607 | Fault 4 test | PASS | 5 passed, exit 0. |
| 14 | cheatsheet.md, 168 | 8b pytest snippet | FAIL as written | See failure 1 above. |

## Not run and not checked

- The shell and `uv` steps, bash blocks, and all `mypy`, `ruff` and `pip-compile` commands. They are not Python blocks. Their output was not checked.
- The `pytest.ini` and `pyproject.toml` snippets, which are TOML and INI.
- Nothing in these blocks calls an API. No `ANTHROPIC_API_KEY` was used or set.
