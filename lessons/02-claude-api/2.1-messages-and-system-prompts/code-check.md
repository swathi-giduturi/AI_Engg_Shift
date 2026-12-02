# Code check: 2.1 Messages and system prompts

**Date:** 2026-11-27
**Python:** 3.12.13 (scratch venv, `anthropic` 2.14.0, pydantic 2.14.4, pytest 9.2.0)
**Scope:** Python code blocks in `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md`.
**Work folder (scratch, not this lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_02-claude-api_2.1-messages-and-system-prompts/`

**Plain statement: LIVE samples were not executed.** No API key was set and no real API call was made. LIVE samples were checked for syntax only (`py_compile`) and their `anthropic` names were checked for existence.

## Summary

| Category | Count |
|---|---|
| Python blocks found | 23 |
| OFFLINE, ran, PASS | 6 |
| OFFLINE, ran, FAIL | 0 |
| LIVE, SYNTAX OK (not run) | 13 |
| SKIPPED (fragment or data, not runnable alone) | 4 |
| Failures | 0 |

## Sample table

| Source file and section | Category | Result | Notes |
|---|---|---|---|
| lab.md, Step 1 (`tutor.py`) | LIVE | SYNTAX OK | Full script, calls API |
| lab.md, Step 2 (`text_of` def) | LIVE | SYNTAX OK | Fragment, inserted into `tutor.py` |
| lab.md, Step 2 (`print` line) | LIVE | SYNTAX OK | One-line fragment |
| lab.md, Step 3 (follow-up appended) | LIVE | SYNTAX OK | Fragment, appended |
| lab.md, Step 4 (`tutor.py` loop) | LIVE | SYNTAX OK | Full replacement script, calls API |
| lab.md, Step 5 (max_tokens probe) | LIVE | SYNTAX OK | Fragment, appended |
| lab.md, Step 6 (stop_sequence probe) | LIVE | SYNTAX OK | Fragment, appended |
| lab.md, Step 7 (SYSTEM change) | LIVE | SYNTAX OK | Fragment |
| lab.md, Step 7 (planted messages) | LIVE | SYNTAX OK | Fragment |
| lab.md, Step 7 (fourth question string) | LIVE | SKIPPED | Indented one-line fragment, not valid Python alone (IndentationError) |
| lab.md, Step 8a (`break_it.py`) | LIVE | SYNTAX OK | Full script, expects HTTP 400 from API |
| lab.md, Step 8b (messages argument) | LIVE | SKIPPED | Indented argument fragment, not valid Python alone (IndentationError) |
| lab.md, Step 8c (messages argument) | LIVE | SKIPPED | Indented argument fragment, not valid Python alone (IndentationError) |
| lab.md, Step 9 (`mid_system.py`) | LIVE | SYNTAX OK | Full script, calls API |
| lesson.md, Part 1 (setup and report) | LIVE | SYNTAX OK | Calls API |
| lesson.md, Part 2 (conversation and probes) | LIVE | SYNTAX OK | Meant to sit below Part 1; the combined file also passes `py_compile` |
| exercise.md, Starter data (top of `intake.py`) | OFFLINE | SKIPPED | Data fragment. Its `USER_TURNS` matches the reference `intake.py` exactly. Covered by the row below |
| exercise.md, Check kit part 1 (`fake_client.py`) | OFFLINE | PASS | Imported by `check_offline.py` and by `repro.py`, both ran |
| exercise.md, Check kit part 2 (`check_offline.py`) | OFFLINE | PASS | `python check_offline.py`: exit 0, 28 lines, all start with `PASS` |
| solution.md, A.1 reference `intake.py` | OFFLINE (checks) / LIVE (main) | PASS (checks) | The offline check kit ran against this file (28 PASS). The `__main__` path that calls the API was not run (LIVE) |
| solution.md, B.3 fixed code (`STOP_NOTES`, `ask`, `run_chat`) | OFFLINE | PASS | Spliced into `debug.md`'s `buggy_bot.py` in `fixed/`. Scenarios 1, 2, 3, 3b give the stated fixed output |
| debug.md, The code (`buggy_bot.py`) | OFFLINE | PASS | Run through `repro.py`. All four symptoms reproduced (see below). The live `__main__` path was not run (LIVE) |
| debug.md, Reproduce offline (`repro.py`) | OFFLINE | PASS | Scenarios 1, 2, 3, 3b on the buggy code match the stated symptoms. On the fixed code, all four match the stated expected output |

## Offline runs in detail

Commands run from the work folder, with a 60 second `alarm` timeout:

- `python check_offline.py`: exit 0, 28 lines, every line `PASS`.
- `python repro.py 1|2|3|3b` on the buggy `buggy_bot.py`:
  - Scenario 1: `3 of 3 questions answered in full`, `requests made: 3`, `messages sent per request: [1, 1, 1]`. Matches the symptom (history never grows). Exit 0.
  - Scenario 2: the cut-off text is printed as a normal answer, then `3 of 3 questions answered in full`. Matches symptom 2. Exit 0.
  - Scenario 3: `KeyError: 'refusal'`. Matches symptom 3. Exit 1, as expected for the broken code.
  - Scenario 3b: `KeyError: 'brand_new_reason'`. Exit 1, as expected.
- `python repro.py 1|2|3|3b` on the fixed `fixed/buggy_bot.py`:
  - Scenario 1: `3 of 3 questions answered in full`, `messages sent per request: [1, 3, 5]`. Exit 0.
  - Scenario 2: the incomplete-answer warning is printed, `1 of 3 questions answered in full`, `requests made: 2`. Exit 0.
  - Scenario 3: an empty reply line, `0 of 3 questions answered in full`, `requests made: 1`. Exit 0.
  - Scenario 3b: the "no note for this stop reason" warning, `0 of 3 questions answered in full`. Exit 0.

## Failures

None. Every OFFLINE sample that was run matched its stated output.

## Notes

- **Symptom 1 `in=` growth is not reproduced.** The fake client returns scripted token counts (60, 80, 100), so `in=` grows in the fake run whether or not history is sent. The mechanism itself is reproduced by `messages sent per request: [1, 1, 1]`. The `in=` growth claim can only be checked with the live API.
- **`intake.py` is the reference solution.** The check kit is meant for a learner's own `intake.py`. We used `solution.md` A.1 as that file, so the 28 PASS results show the reference passes the kit. They do not test a learner's version.
- **Fragments.** Several lab blocks are step-by-step edits to one `tutor.py`, not standalone scripts. Fragments that compile are marked SYNTAX OK (fragment). Indented argument and one-line fragments are SKIPPED. They are not counted as failures, because they are not meant to run alone.
- **Not checked:** `quiz.md`, `cheatsheet.md`, `resources.md`, `review.md`, `interview.md` and `rubric.md` were out of scope for this check.
- **LIVE samples not run:** lab steps 1 to 9, `lesson.md` Parts 1 and 2, the `__main__` path of the reference `intake.py`, the real-API `python buggy_bot.py` run, and the two real runs in the exercise (Check 3). Their syntax was checked and the `anthropic` names used exist (`anthropic.Anthropic` is present in anthropic 2.14.0). No behaviour from these was verified.
