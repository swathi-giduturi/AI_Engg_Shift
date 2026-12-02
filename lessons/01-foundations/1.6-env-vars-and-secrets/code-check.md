# Code check: 1.6 Environment variables and secrets

- **Date:** 2026-11-27
- **Python:** 3.12.13 (the check kit's virtual environment)
- **Packages used:** anthropic 2.14.0, python-dotenv 1.2.4, pytest 9.2.0, httpx 0.29.0. None were installed during this check.
- **Environment:** `ANTHROPIC_API_KEY`, `WAREHOUSE_API_KEY` and `STOCK_REPORT_API_KEY` were not set before the run. No key was set during the run. No network call was made.
- **Work folder (copies of the samples, this folder was not edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_01-foundations_1.6-env-vars-and-secrets/`

**LIVE samples were not executed.** Only their syntax and imported names were checked. The one LIVE sample in this topic is `lab.md` Step 15 (`sdk_debug.py`), which sends a request to the Claude API.

## Sample table

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | `lesson.md` §5 Part 1 (`app.py`) | OFFLINE | PASS | Key unset: `MissingSecretError` names `ANTHROPIC_API_KEY`, exit 1. Fake key: exit 0, `myapp.log` holds `INFO:root:Client ready. Key was read from ANTHROPIC_API_KEY.` |
| 2 | `lesson.md` §5 Part 2 (`test_secrets.py`) | OFFLINE | PASS | `3 passed` (pytest prints a pytest-asyncio deprecation warning; not a failure). |
| 3 | `lab.md` Step 3 (`app.py`) | OFFLINE | PASS | Same code as sample 1. Success path exit 0 with the expected log line. Empty and never-set keys both raise `MissingSecretError`. |
| 4 | `lab.md` Step 6 (`test_secrets.py`) | OFFLINE | PASS | `3 passed`. |
| 5 | `lab.md` Steps 12 and 13 (`dotenv_demo.py`, `.env`) | OFFLINE | PASS | Shell value `1234` wins over `.env` (`5678`). Shell unset gives `5678`. Step 13 `.env` gives `last 4: MISSING`, `ADMIN_EMAIL: admin@example.org`, `BAD_EMAIL: admin@$DOMAIN`. The `override=True` variant (checked with a `sed` copy of the script) gives `5678` with the shell value set. Note: the script copy included the two Step 13 `print` lines from the start, so Step 12 output was checked for its first line only. |
| 6 | `lab.md` Step 14 (`python -c` one-liners) | OFFLINE | PASS | Prints `from-environ`, then `None` for `os.putenv`. |
| 7 | `lab.md` Step 15 (`sdk_debug.py`) | LIVE | SYNTAX OK | `py_compile` passed. `anthropic.APIStatusError` and `anthropic.APIError` exist. Not executed. |
| 8 | `exercise.md` check kit part 1 (`mock_warehouse.py`) | OFFLINE | PASS | Imports and runs as the mock for samples 9 to 12. |
| 9 | `solution.md` A.1 (reference `stock_client.py`) | OFFLINE | PASS | This is the reference answer, not a learner's file. The check kit was run against it. |
| 10 | `solution.md` A.2 (reference `test_stock_client.py`) | OFFLINE | PASS | `4 passed`. |
| 11 | `exercise.md` Check B (`check_stock.py`) | OFFLINE | PASS | 23 of 23 lines start with `PASS`, exit 0. |
| 12 | `exercise.md` Checks A, C (pass run), D and E (commands) | OFFLINE | PASS | Check A: traceback ends with the `WAREHOUSE_API_KEY` message. Check D: refused key gives a traceback naming `401` and the variable, `grep -c wh-FAKE` prints `0`; good key prints the A1 record, `0`. Check E: `wh-FAKE` matches only in `mock_warehouse.py`, `check_stock.py` and `test_stock_client.py`. |
| 13 | `debug.md` broken code (`buggy_report.py`, `repro.py`) | OFFLINE | PASS | All four scenarios match the table in `debug.md` exactly: 1 `AuthError`, 1 request, True, True; 2 `AuthError`, 1, False, True; 3 `['B2', 'C3']`, 3, False, True; 4 `AuthError`, 1, True, True. `grep -c wh-FAKE buggy_report.py` prints `1` (the planted default). |
| 14 | `solution.md` B.5 (fixed version) | OFFLINE | PASS | B.5 gives only the changed functions. The full file was assembled from them, with the rest unchanged. Scenarios 1 to 4 match the fixed table in `debug.md`: 1 and 2 `MissingSecretError`, 0 requests, False, False; 3 result `['B2', 'C3']`, 3, False, False; 4 `AuthError`, 1, False, False. `grep -c wh-FAKE` on the fixed source prints `0`. |

Summary: 13 OFFLINE samples run, 13 PASS, 0 FAIL, 0 SKIPPED. 1 LIVE sample: SYNTAX OK, not executed.

## Failures

None. Every OFFLINE sample ran and matched the output the text promises.

## Not run

- The planted-leak tests in `exercise.md` Check C (steps 1 to 4) and the planted leaks in `lab.md` Steps 7 to 9. These change the code on purpose, so they were not part of the run.
- The network-off test in `lab.md` Step 3. The network was not switched off.
- `lab.md` Steps 4, 5 and 10 to 11, and the `grep -r` search in Step 11. These are shell commands or fragments, not Python samples. Step 5's `Anthropic()` and bare `os.environ[...]` one-liners were not run.
- The optional `.env` stretch in `exercise.md`, which is a list of instructions and not a runnable sample.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings that contain `(added 2026-11, deepening`, in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`. The `debug.md` and `solution.md` blocks outside those headings were not in scope. `cheatsheet.md` has no marked headings. Failure blocks named in this file: none (the Failures section above is "None").
- **Counts:** 26 blocks in scope. 16 ran (16 PASS, 0 FAIL). 10 NOT RUN: 9 need `pydantic-settings`, which is not in the check venv and was not installed; 1 is a fragment. All 9 package-blocked blocks pass `py_compile`.
- **Environment:** Python 3.12.13 venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`. Offline only. Each run had a 60 second limit. No block binds a port. The three real keys were removed from the environment of each run. Fake keys (`sk-ant-FAKE-1234`, `sk-ant-FAKE-5678`) were set only in the run environment or a `.env` in the run folder, as the lab steps say.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.6/` (one folder per block under `runs/bNN/`; `blocks.json` and `plan.json` hold the extraction).

### Block results

| # | Source and line | File | Result | Notes |
|---|---|---|---|---|
| 1 | `lesson.md` 421 | `test_isolation.py` | PASS | `2 passed` |
| 2 | `lesson.md` 451 | `settings.py` | NOT RUN | Needs `pydantic_settings`. `py_compile` OK. |
| 3 | `lesson.md` 484 | `redact.py` | PASS | Module; imports and runs silently. |
| 4 | `lesson.md` 523 | `test_redact.py` | PASS | `1 passed` |
| 5 | `lab.md` 593 | `test_isolation.py` | PASS | `2 passed` with key set and with key unset (lab table row A and B). |
| 6 | `lab.md` 614 | `test_naive.py` | PASS | `1 passed` with key unset; `1 failed` with key set. Matches lab rows B and A. |
| 7 | `lab.md` 644 | `test_restore.py` | PASS | `2 passed` |
| 8 | `lab.md` 665 | `test_delenv.py` | PASS | `1 failed` with `KeyError`, as the lab says it should. |
| 9 | `lab.md` 690 | `settings.py` | NOT RUN | Needs `pydantic_settings`. `py_compile` OK. |
| 10 | `lab.md` 712 | `settings_demo.py` | NOT RUN | Needs `pydantic_settings`. `py_compile` OK. |
| 11 | `lab.md` 761 | `settings.py` | NOT RUN | Replacement fragment for `load_settings`; uses `Settings` from block 9. Run alone: `NameError`. `py_compile` OK. |
| 12 | `lab.md` 814 | `settings_error_demo.py` | NOT RUN | Needs `pydantic_settings`. `py_compile` OK. |
| 13 | `lab.md` 849 | `check_example.py` | NOT RUN | Needs `pydantic_settings`. `py_compile` OK. |
| 14 | `lab.md` 885 | `redact.py` | PASS | Module; silent. |
| 15 | `lab.md` 914 | `test_redact.py` | PASS | `1 passed` |
| 16 | `lab.md` 955 | `filter_traps.py` | PASS | 4 lines match the lab output exactly. |
| 17 | `lab.md` 1016 | `chain_demo.py` | PASS | 2 lines match. |
| 18 | `lab.md` 1064 | `locals_demo.py` | PASS | 2 lines match. |
| 19 | `lab.md` 1105 | `child_demo.py` | PASS | 3 lines match. Run with `ANTHROPIC_API_KEY` exported to the fake value, as the lab says. |
| 20 | `lab.md` 1156 | `tool_demo.py` | PASS | 3 lines match. Run folder `.env` holds the step 18 fake line. Without it, `FileNotFoundError`. |
| 21 | `exercise.md` 407 | `check_part2.py` | NOT RUN | Needs `pydantic_settings` (imports `settings`). `py_compile` OK. |
| 22 | `solution.md` 194 | `settings.py` | NOT RUN | Needs `pydantic_settings`. `py_compile` OK. |
| 23 | `solution.md` 218 | `redact.py` | PASS | Module; silent. |
| 24 | `solution.md` 247 | `tool_runner.py` | PASS | Module; silent. |
| 25 | `solution.md` 281 | `test_part2.py` | NOT RUN | Needs `pydantic_settings` (collection error). `py_compile` OK. |
| 26 | `solution.md` 438 | fragment | NOT RUN | One argument line for a `subprocess.run(...)` call. Not standalone Python (`IndentationError`). |

**Supplementary run (outside the heading rule):** `debug.md` line 120 (`repro.py`), with `buggy_report.py` (`debug.md` line 31) and `mock_warehouse.py` (`exercise.md` line 38). This covers Symptom 4, whose text is marked but whose code sits under the unmarked "Reproduce" heading. Scenarios 1 to 4 match the table in `debug.md`: `AuthError`, 1, True, True; `AuthError`, 1, False, True; `['B2', 'C3']`, 3, False, True; `AuthError`, 1, True, True. Scenario 5 (the Symptom 4 helper) prints the key name and value, as the broken version should. Result: PASS.

### Failures

| Block | File | Error | Likely cause |
|---|---|---|---|
| None | | | 0 of 16 runnable blocks failed. |

### Not run

- 9 blocks (2, 9, 10, 11, 12, 13, 21, 22, 25) import `pydantic_settings`, which is not installed in the check venv. Installing packages is outside this check, so they were not run. Syntax passed with `py_compile`. To run them, install `pydantic-settings` in the project's own environment and run again.
- Block 26 is a fragment from inside a larger call. It is not standalone Python. Syntax checked; it cannot be run as a file.
- No block was LIVE. No model or network call was made.
