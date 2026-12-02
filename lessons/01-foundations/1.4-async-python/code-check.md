# 1.4 Async Python: code check

- **Date:** 2026-11-27
- **Python:** 3.12.13 (the prepared virtual environment in the scratchpad; the lesson requires 3.11 or newer)
- **Packages used:** pytest 9.2.0, pytest-asyncio 1.5.0 (already installed; nothing was installed)
- **Work folder (copies, not edited in the lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_01-foundations_1.4-async-python/`
- **Sources read:** `lesson.md`, `lab.md`, `solution.md`, `exercise.md`, `debug.md`
- **LIVE samples:** none exist in this folder. A search for `anthropic`, `claude_agent_sdk`, `mcp`, `pydantic`, `openai` and `ANTHROPIC` found no hits, so no LIVE sample was run and no import or syntax check was needed. LIVE samples were not executed (there were none to execute).

## Summary

| Category | Count |
|---|---|
| OFFLINE sample runs | 33 |
| PASS (output matches what the text promises) | 32 |
| Observed only (text gives no expected result) | 1 |
| FAIL | 0 |
| SYNTAX OK (LIVE only) | 0 |
| SKIPPED (missing package) | 0 |
| LIVE | 0 |

Five of the 32 PASS rows are runs that the text says must end in an error. These are marked "expected error" below. Nothing crashed unexpectedly, and no run hit the 60 second timeout.

## Sample table

| # | Source (file and section) | Work file | OFFLINE / LIVE | Result | Observed output (first lines) |
|---|---|---|---|---|---|
| 1 | lesson.md, Sample A | lesson/sampleA.py | OFFLINE | PASS | `a done b done c done` / `Elapsed: 1.0s` |
| 2 | lesson.md, Sample B (broken form) | lesson/sampleB_broken.py | OFFLINE | PASS (expected error) | `SyntaxError: cannot have both 'except' and 'except*' on the same 'try'` |
| 3 | lesson.md, Sample B (corrected main) | lesson/sampleB_fixed.py | OFFLINE | PASS | `At least one call failed: ExceptionGroup('unhandled errors in a TaskGroup', [ValueError('b failed')])` / `This statement will run regardless.` (the sample prints no Elapsed line) |
| 4 | lesson.md, Sample C | lesson/sampleC.py | OFFLINE | PASS | Three records: a ok, b error `b failed`, c error `timed out after 2s` |
| 5 | lesson.md, section 6 semaphore snippet | not run | fragment | SKIPPED (fragment, no imports or asyncio.run) | n/a |
| 6 | lab.md, Step 1 broken | lab/step1.py | OFFLINE | PASS | `RuntimeWarning: coroutine 'slow_call' was never awaited`, `<coroutine object slow_call at 0x...>`, no wait |
| 7 | lab.md, Step 1 fixed (`await`) | lab/step1_fixed.py | OFFLINE | PASS | `a done` |
| 8 | lab.md, Step 2 | lab/step2.py | OFFLINE | PASS | `a done b done c done` / `Elapsed: 3.0s` |
| 9 | lab.md, Step 3 | lab/step3.py | OFFLINE | PASS | `a done b done c done` / `Elapsed: 1.0s` |
| 10 | lab.md, Step 4 broken | lab/step4.py | OFFLINE | PASS (expected error) | `SyntaxError: cannot have both 'except' and 'except*' on the same 'try'` (exact wording not in the text) |
| 11 | lab.md, Step 4 fixed (nested try) | lab/step4_fixed.py | OFFLINE | PASS | `At least one call failed: ExceptionGroup(...)` / `This statement will run regardless.` / `Elapsed: 0.5s` |
| 12 | lab.md, Step 5 (`except` without star) | lab/variants/step5_except_no_star.py | OFFLINE | PASS (expected error) | `ExceptionGroup: unhandled errors in a TaskGroup (1 sub-exception)` then `ValueError: b failed`; no print lines |
| 13 | lab.md, Step 6 (timeout 0.2, b does not fail) | lab/variants/step6_timeout_0.2.py | OFFLINE | PASS | `The calls timed out, but we've handled it.` / `This statement will run regardless.` / `Elapsed: 0.2s` |
| 14 | lab.md, Step 7 broken | lab/step7.py | OFFLINE | PASS (expected error) | Uncaught `TimeoutError` after about 0.2 s; neither handler line printed |
| 15 | lab.md, Step 7 fixed | lab/step7_fixed.py | OFFLINE | PASS | `Timed out, handled outside.` / `After the block.` |
| 16 | lab.md, Step 8 (Sample C) | lab/step8.py | OFFLINE | PASS | `{'name': 'a', 'ok': True, 'value': 'a done'}`, b failed, timed out after 2s, `Elapsed: 2.0s` (the 1.5 s re-run was not run) |
| 17 | lab.md, Step 9 | lab/step9.py | OFFLINE | PASS | `Caught: b failed` / `a finished anyway` / `main ends` |
| 18 | lab.md, Step 10 (`time.sleep` in calls.py) | lab/variants/step10_blocking/step3.py | OFFLINE | PASS | `Elapsed: 3.0s` |
| 19 | lab.md, Step 10 (same, with `PYTHONASYNCIODEBUG=1`) | lab/variants/step10_blocking/step3.py | OFFLINE | PASS | Three lines `Executing <Task ...> ... took 1.00x seconds`, then the output and `Elapsed: 3.0s` |
| 20 | lab.md, Step 10 (`asyncio.to_thread`) | lab/variants/step10_to_thread/step3.py | OFFLINE | PASS | `Elapsed: 1.0s` |
| 21 | lab.md, Step 11 (semaphore of 2) | lab/step11.py | OFFLINE | PASS | Starts at 0.0, 0.0, 1.0, 1.0, 2.0, 2.0 s; `Elapsed: 3.0s` |
| 22 | lab.md, Step 12 broken | lab/step12.py | OFFLINE | PASS | `Task exception was never retrieved`, `ValueError: x failed`, `main carried on as if nothing happened` |
| 23 | lab.md, Step 12 fixed (TaskGroup) | lab/step12_fixed.py | OFFLINE | PASS (expected error) | `ExceptionGroup: unhandled errors in a TaskGroup (1 sub-exception)`, `ValueError: x failed`; final print not reached |
| 24 | lab.md, Step 13 tests (marker present) | lab/test_calls.py | OFFLINE | PASS | `2 passed` (strict mode); `2 passed` with `--asyncio-mode=auto` |
| 25 | lab.md, Step 13 (marker removed, strict mode) | lab/variants/strict_unmarked (copy, removed afterwards) | OFFLINE | Observed only (text says only "read the output") | `1 failed, 1 passed`: `FAILED test_safe_call_success`, message starts `Failed: async def functions ar...`. The text expected "not run", so pytest reports a failure, not a skip |
| 26 | solution.md A.1 `board.py` (reference), run as `python board.py` | exercise/board.py | OFFLINE | PASS | Matches A.3 line for line, including `Board built in 1.3s` and `Release gate: {'ok': True, ...}` |
| 27 | solution.md A.2 `test_board.py` | exercise/test_board.py | OFFLINE | PASS | `3 passed` |
| 28 | exercise.md check kit `check_board.py`, run against the reference `board.py` | exercise/check_board.py | OFFLINE | PASS | 21 of 21 lines start with `PASS` |
| 29 | debug.md `buggy_report.py`, repro scenario 1 | debug_buggy/repro.py 1 | OFFLINE | PASS (symptom reproduced) | `RuntimeWarning: coroutine 'write_audit' was never awaited`, `audit: []`, `ok: True`, `elapsed: 0.4s` |
| 30 | debug.md, repro scenario 2 | debug_buggy/repro.py 2 | OFFLINE | PASS (symptom reproduced) | `ExceptionGroup` traceback ending `ValueError: returns source is down`; no `report:` line |
| 31 | debug.md, repro scenario 3 | debug_buggy/repro.py 3 | OFFLINE | PASS (symptom reproduced) | Traceback ending `TimeoutError`; `Loading timed out` line not printed |
| 32 | debug.md fixed version, scenario 1 | debug_fixed/repro.py 1 | OFFLINE | PASS | `ok: True`, three sections, `note: complete`, `audit: ['ok=True note=complete']`, `elapsed: 0.5s` |
| 33 | debug.md fixed version, scenario 2 | debug_fixed/repro.py 2 | OFFLINE | PASS | `ok: False`, `note: a source failed: ExceptionGroup(...returns source is down...)`, one audit line, `elapsed: 0.3s` |
| 34 | debug.md fixed version, scenario 3 | debug_fixed/repro.py 3 | OFFLINE | PASS | `Loading timed out, returning no sections.`, `ok: False`, `note: timed out`, one audit line, `elapsed: 1.1s` |

Row 29 to 31 and rows 2, 10, 12, 14 and 23 (the expected-error runs) have their `PASS` result because the text predicts exactly that output.

Support files (not samples): `lab/calls.py` (lab Step 1 block plus the Step 8 `safe_call` block appended), `exercise/mock_services.py` (the exercise starter, copied unchanged), `debug_buggy/buggy_report.py` (debug.md code, unchanged), `debug_fixed/buggy_report.py` (see assembly notes).

## Failures

No sample failed against the text's expectations.

The only errors that appeared are the two intentional ones that the text describes as a deliberate fault. The exact command and first lines for each:

1. Lesson Sample B, broken form
   - Command: `cd .../lesson && /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python sampleB_broken.py`
   - Error: `File ".../lesson/sampleB_broken.py", line 24` / `except* ValueError as group:` / `SyntaxError: cannot have both 'except' and 'except*' on the same 'try'`
   - Likely cause: one `try` mixes `except` and `except*`. This is the intended fault. The corrected version is row 3.
2. Lab Step 4, broken form
   - Command: `cd .../lab && .../.venv/bin/python step4.py`
   - Error: same `SyntaxError` as above, at line 23 of `step4.py`.
   - Likely cause: same intended fault. The corrected version is row 11.

Other error output (expected by the text, not a fault): `RuntimeWarning: coroutine 'slow_call' was never awaited` (row 6), `Task exception was never retrieved` (row 22), `ExceptionGroup` tracebacks (rows 12, 23, 30), and the `TimeoutError` traceback (row 14). Each matches the text.

## Observation not covered by the text

Row 25: with the `@pytest.mark.asyncio` line removed, pytest-asyncio in strict mode reports `FAILED` for the unmarked `async def` test. It does not skip it. The lab asks the reader to write down what appears, so this is recorded as observed.

## Assembly notes (what was run is not byte-identical to the blocks)

- The text's code blocks were extracted and saved under the scratchpad work folder with the file names the text gives.
- Fixes given as replacement blocks were applied by replacing the `main` function (lab Steps 4, 7, 12) or by replacing `load_all` and `build_report` with the blocks in `solution.md` B.4 and B.5 (debug). The solution's B.5 block includes the `await` fix (fault 1) and the `except*` fix (fault 2).
- The lesson's Sample B "fixed" file is the header from Sample A, the `fetch_all` from Sample B, and the corrected `main`.
- Lab Step 5 and Step 6 edits were applied to a copy of the corrected `step4` file, in `lab/variants/`. These runs need `PYTHONPATH` set to `lab/`, because the file sits in a subfolder.
- Lab Step 10 edits were applied to copies of `calls.py` in `lab/variants/step10_blocking/` and `lab/variants/step10_to_thread/`.
- The lab's unmarked-test check (row 25) was run in a temporary copy that has been removed.
- The exercise check kit was run against the reference `board.py` from `solution.md`, not against any learner's file. Its 21 passes show the reference meets the checks, not that a learner's file would.

## Not run

- Lab Step 8 re-run with `safe_call("a", 1.5, ...)`.
- Lab Step 10 "restore" re-run and the Step 13 "delete the marker" edits beyond the single copy in row 25.
- No LIVE samples (none exist in this folder).

## Deepening run (2026-11-27)

- **Scope:** Python code blocks under headings or bold lead-ins containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md` and `solution.md` (41 blocks), plus the two broken-form blocks named as failures above (lesson Sample B, lab Step 4). `cheatsheet.md` had no Python block under a deepening heading. Total: 43 entries.
- **Python:** 3.12.13 from the prepared scratchpad venv. No packages installed. Offline only. No port was bound by any block, so no port changes were needed. Every run finished within 60 seconds (longest about 2 seconds).
- **Work copies (not in the lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/run/<id>/main.py`, with the index in `.../coderun/deepen/index.json`, and the failure blocks as `F1` and `F2`. The copies sit in `deepen/run/`, not `deepen/1.4/` as the task asked, because the folder layout was set up before that path was read.
- **Support files added to some copies (disclosed):** blocks 16 and 17 import `calls.py` (the lab Step 1 helper). Blocks 36, 38, 39 and 40 import `board.py`, `mock_services.py`, `buggy_pool.py` or `pipeline.py`. `buggy_pool.py` is block 37. `pipeline.py` is the solution A2 reference block 39, which imports `board` and `mock_services`. Block 40 was run with pytest as `test_pipeline.py`. Block 36 is the exercise check kit (`check_pipeline.py`). Block 38 was run as `repro.py 1`.

### Counts

| Result | Count | Blocks |
|---|---|---|
| PASS (output matches the stated output) | 18 | 04, 10, 11, 12, 14, 15, 17, 18, 19, 20, 21, 25, 26, 28, 29, 30, 31, 33 |
| PASS (the text says the run must end in an error, and it does) | 6 | 03, 22, 23, 27, F1, F2 |
| PASS (check kit or pytest suite) | 2 | 36 (15 of 15 PASS lines), 40 (3 passed) |
| Observed only (no stated output to compare, or definitions only) | 10 | 01, 05, 06, 07, 08, 35, 37, 38, 39, 41 |
| FAIL | 2 | 13, 16 |
| NOT RUN | 5 | 02, 09, 24, 32, 34 |
| **Total** | **43** | |

Notes on the PASS rows: 22 and 23 exit with status 1 because a `TypeError` or `KeyError` is re-raised at the end. The stdout matches the text exactly, and the re-raise is what the code is written to do. 22 and 23 are counted as PASS on that basis. 22 and 23 were not checked against a separate "expected error" line.

### Failures

| Block | Source | Expected (per text) | Actual | Likely cause |
|---|---|---|---|---|
| 13 | lab.md, Step 14c (`step14c.py`, lab line 719) | `b: cleanup`, `a: cleanup`, `c: cleanup`, then `group: (ValueError('b failed'),)` | 2 of 3 runs printed `b`, `c`, `a`. 1 run printed `b`, `a`, `c` | The order in which the TaskGroup cancels the sibling tasks is not fixed. The lab text presents one order as "should see". The line order should be stated as "either order" or the check should not depend on it |
| 16 | lab.md, Step 16 (`as_completed`, lab line 853) | `0.1s b done`, `0.2s c done`, `0.3s a done` | `0.0s b done`, `0.1s c done`, `0.2s a done` | The code evaluates `time.perf_counter()` in the `print` argument before `await next_done` runs, so each timestamp is the time before the wait, not the completion time. The code, not the timing, is the defect |

Both failures are real differences from the text and are not caused by the environment. Neither is a crash.

### Not run

| Block | Reason | Check done |
|---|---|---|
| 02 (lesson.md, line 195) | Fragment. `async for` at top level, so it needs a surrounding `async def` | `py_compile` fails with `SyntaxError: 'async for' outside async function` |
| 24 (lab.md, line 1266) | Fragment. Starts with an indented `except*` | `py_compile` fails with `IndentationError` |
| 32 (lab.md, line 1513) | Fragment. Starts with an indented `global counter` | `py_compile` fails with `IndentationError` |
| 09 (lesson.md, line 821) | Needs `aiolimiter`. The package is not installed, and this run may not install packages | `py_compile` passes |
| 34 (lab.md, line 1562) | Needs `aiolimiter`. Same reason as 09 | `py_compile` passes |

Blocks 09 and 34 must be run in a learner environment where `pip install aiolimiter` is allowed. Blocks 02, 24 and 32 need their surrounding code before they can run. Neither change was made to the lesson files.

### Observed only

- Blocks 05, 06, 07, 08 and 38 ran without error and printed output, but the text next to them states no output to compare against.
- Blocks 01, 35, 37, 39 and 41 are definitions or modules. They ran without error and printed nothing. Block 39 is the solution A2 reference pipeline. Block 41 is a fragment of the debug fix, and its stated output (`result: [10, 20, 40, 50, 60, 'skipped: item 3 is corrupt']`) needs the full fixed program, which was not run here.
