# Code check: 13.10 Eval gates in CI

- Date: 2026-11-27
- Python: 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
- pytest: 9.2.0 (already in the venv, nothing installed)
- Work folder (copies of the samples, nothing edited in this lesson folder): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_13-cicd-and-deployment_13.10-eval-gates-in-ci/`
- Files read: lesson.md, lab.md, exercise.md, debug.md, solution.md (no lab.md starter.md in this folder; rubric.md, quiz.md and the other notes were not code sources).

**LIVE samples were not executed.** They need the Claude API (paid) and a 9.3 `harness.py` that is not in this folder. Only their syntax was checked. No API key was set and no model call was made.

## Results

| # | Source (file and section) | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lesson.md, section 5, Sample 2: `gate.py` | OFFLINE | PASS | Identical to row 3. Ran through `main()` in row 3. |
| 2 | lesson.md, section 5, zero-cost route: `test_gate.py` | OFFLINE | PASS | `4 passed`. |
| 3 | lab.md, Step 1: `gate.py` | OFFLINE | PASS | Clean run prints the table and `Eval gate passed.`, exit 0. Planted run prints `EVAL GATE FAILED: passed trials fell by 3 (tolerance 1)`, exit 1. Both match the text. |
| 4 | lab.md, Step 2: `test_gate.py` | OFFLINE | PASS | `4 passed`. With `TOLERANCE = 0` (scratch copy) `test_one_flaky_trial_is_tolerated` fails, as the text says. |
| 5 | lab.md, Step 3: `make_stub.py` | OFFLINE | PASS | Clean and planted runs match the output in the text, exit codes 0 and 1. |
| 6 | solution.md, Part 1: `gate_v2.py` (reference for the exercise) | OFFLINE | PASS | Passes the exercise checker (row 7) 18 of 18. |
| 7 | exercise.md: `check_gate_v2.py` (run against row 6) | OFFLINE | PASS | `18 passed`. |
| 8 | exercise.md: `check_workflow.py` (run against the workflow text in solution.md lines 138 to 180) | OFFLINE | PASS | All 14 checks print PASS, exit 0. The workflow file itself was not run (it is YAML and needs GitHub). |
| 9 | debug.md: `gate.py` (broken, fault 3 present) | OFFLINE | FAIL (intended) | Symptom 3 reproduced: on a run with only the 3 `order-number` trials, all passed, it prints `Eval gate passed.` and exits 0. Broken as the text says. |
| 10 | debug.md: `test_gate.py` (broken, 5 tests) | OFFLINE | FAIL (intended) | `1 failed, 4 passed`. The failing test is `test_run_stopped_after_first_task_blocks`, as the text says. |
| 11 | debug.md fixed version: `gate.py` with the two fixes from solution.md, Part 2, fault 3 | OFFLINE | PASS | Fixes applied by exact string replacement (each replacement matched once). Same partial run now gives `incomplete run: 3 of 6 trials`, exit 1. |
| 12 | solution.md: mirror test `test_second_task_has_no_records_blocks` | OFFLINE | PASS on fixed code, FAIL on broken code (intended) | Fixed: `6 passed` with the 5 existing tests. Broken: fails with `assert []`. See the note in Failures about the wording in solution.md. |
| 13 | lesson.md, section 5, Sample 1: `harness.py` edit (snippet) | LIVE | SYNTAX OK | Insertion into the 9.3 `harness.py`, which is not in this folder. As written it is a fragment and fails with `IndentationError` (line 4). Checked as a function body wrapped in `def main(...)`: compiles. No imports from anthropic, mcp, claude_agent_sdk or pydantic in any sample, so no import names to check. |
| 14 | lab.md, Step 5: `harness.py` edit (snippet) | LIVE | SYNTAX OK | Same as row 13. Wrapped in `def main(...)`: compiles. |
| 15 | lab.md, Steps 5, 6, 8, 9: running `python harness.py` and `python gate.py` against the real model | LIVE | SKIPPED | Paid model calls, and `harness.py` is not in the folder. Not run. |
| 16 | solution.md lines 221 and 230 (indented fragments of the Part 2 fix) | fragment | SKIPPED | Two-line fragments, not runnable. Their fixed content is in row 11. |

Not counted as Python: the YAML workflows (lesson.md Sample 4, lab.md Step 10, debug.md, solution.md Part 1 workflow, exercise.md Part B), the JSON `baseline.json` blocks, and the text and mermaid blocks. The YAML workflows were not validated with a YAML parser, and the GitHub Actions behaviour was not run.

## Counts

- Python blocks found: 16 (rows 1 to 16)
- Ran offline: 12 (rows 1 to 12)
  - PASS: 9 (rows 1 to 8, 11)
  - FAIL, intended by the lesson's broken code: 3 (rows 9, 10, and the broken run of row 12)
- Syntax only (LIVE): 2 (rows 13, 14)
- Skipped: 2 fragments (row 16). LIVE runs (row 15) were not executed.
- Real errors in the samples: none. Every failure above is the intended bug in debug.md.

## Failures and intended failures

**Row 9: debug.md `gate.py` (broken)**
- Command: `cd .../debug && python gate.py` on a `results.json` that holds only the three `order-number` trials, all passed (run by copying that partial file to `results.json`).
- Actual output: `Eval gate passed.`, exit 0.
- Likely cause: fault 3 in debug.md. `expected` and the total drop are built from the records seen, so a run that stopped after the first task passes. This matches the symptom in debug.md, so the sample behaves as described.

**Row 10: debug.md `test_gate.py` (broken)**
- Command: `python -m pytest -v test_gate.py`
- Error text:
  ```
  ___________________ test_run_stopped_after_first_task_blocks ___________________
      def test_run_stopped_after_first_task_blocks():
          problems, _ = check(BASE, fake(3, 3)[:3])
  >       assert problems
  E       assert []
  test_gate.py:35: AssertionError
  FAILED test_gate.py::test_run_stopped_after_first_task_blocks - assert []
  1 failed, 4 deselected in 0.02s
  ```
- Likely cause: fault 3 again. This is the intended result: the test catches the bug.

**Row 12: mirror test on the broken code**
- Command: `python -m pytest -q test_gate_with_mirror.py -k second_task` (in the debug folder, with the broken `gate.py`)
- Error text:
  ```
  ____________________ test_second_task_has_no_records_blocks ____________________
      def test_second_task_has_no_records_blocks():
          rows = [("status", True)] * 3
          records = [{"task_id": t, "passed": p} for t, p in rows]
          problems, _ = check(BASE, records)
  >       assert problems
  E       assert []
  test_gate_with_mirror.py:45: AssertionError
  FAILED test_gate_with_mirror.py::test_second_task_has_no_records_blocks - ass...
  ```
- Likely cause: fault 3 (the total is built from the seen tasks). Intended.

**Wording note (not a code failure):** solution.md says that with the faulty code the mirror test "also passes" and then says it "fails before the fix and passes after". The run shows it fails on the faulty code (`assert []`), which matches the second statement. The first wording is a slip.

## Environment and scope

- Nothing was installed. Nothing was pushed. No docker, sudo, cloud CLI or network call was used. No `ANTHROPIC_API_KEY` was set.
- Symptoms 1 and 2 in debug.md (the `continue-on-error` and `needs` lines in the workflow) can only be checked by reading the workflow, not by running it. Only the reading was done. The `check_workflow.py` text check (row 8) covers the solution workflow.
- The lab's make_stub.py and the gate run used the lab's fake data, not real model output.

## Deepening run (2026-11-27)

- Scope: Python blocks under headings containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus the three debug and test blocks named as failures in the earlier run of this file (debug.md gate.py and test_gate.py, solution.md mirror test).
- Python: 3.12 venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`. pytest 9.2.0. scipy is NOT in the venv; nothing was installed.
- Work folders (copies, nothing edited here): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.10/` (one folder per block, B01 to B15 and F1 to F3). Extraction and runner scripts sit one level up.
- cheatsheet.md has no Python block under a deepening heading (section 6b is prose and a table). debug.md fault 4 is YAML and prose, no Python.
- Support files I made from the lesson's own text: `baseline.json` and `test_gate.py` from debug.md; `gate.py` for F1 is the debug.md broken version; `results.json` for F1 holds the 3 `order-number` trials from debug.md symptom 3; `gate_cost.py` for B08 is the lab.md Step 11 block (B07); `.github/workflows/eval-drift.yml` for B14 is the solution.md drift workflow, since the learner's own file is not in this folder. No live calls and no Docker.

### Counts

- Python blocks checked: 18 (15 under deepening headings, 3 failure blocks)
- PASS: 8 (B02, B03, B07, B08, B09, B10, B12, B14)
- PASS, intended failure: 3 (F1, F2, F3)
- Not run, syntax only (LIVE, paid Batch API): 1 (B04)
- Not run, scipy missing from the venv (py_compile only): 5 (B01, B05, B06, B13, B15)
- Fragment, skipped: 1 (B11)
- Real failures: 0

### Results

| # | Source | Kind | Result | Notes |
|---|---|---|---|---|
| B01 | lesson.md:544 (`per_task`, `check_strict`, `pass_rate_interval`) | scipy | NOT RUN | py_compile OK. Imports `scipy.stats.binomtest`; scipy not in venv. |
| B02 | lesson.md:591 (`check_cost`) | offline | PASS | Defines functions, exit 0, no output. |
| B03 | lesson.md:696 (cache helpers) | offline | PASS | Defines functions, exit 0, no output. |
| B04 | lesson.md:742 (Batch API polling) | LIVE | SYNTAX ONLY | Calls the paid Batch API. Not run. py_compile OK. |
| B05 | lab.md:416 (gate_stats) | scipy | NOT RUN | py_compile OK. scipy missing. |
| B06 | lab.md:450 (strict gate, interval) | scipy | NOT RUN | py_compile OK. Needs scipy and gate_stats. |
| B07 | lab.md:502 (`check_cost` with `no_result`) | offline | PASS | Defines functions, exit 0. |
| B08 | lab.md:525 (cost gate, stand-in query) | offline | PASS | Output matches the derived expectation: `([], 0)`, then the mean-cost and error-subtype problems with unknown 1, then the stand-in trial record with `error_max_turns`. First run flagged FAIL only because my hand-typed expected repr used double quotes for the first list item. The code was right. Expectation corrected, then PASS. |
| B09 | lab.md:588 (tolerance, synthetic runs) | offline | PASS | Drops `[0,0,0,0,0,0,0,1,1,2]`, false blocks 3, 1, 0 for tolerance 0, 1, 2. Matches the hand calculation. |
| B10 | lab.md:620 (cache) | offline | PASS | `1 {...} {... 'from_cache': True}` then `2`. Matches the hand calculation. Writes `.eval_cache` in the run folder. |
| B11 | lab.md:678 (two indented lines) | fragment | FRAGMENT SKIPPED | `IndentationError: unexpected indent` when compiled alone. It is a piece of a larger block, not a file. |
| B12 | lab.md:691 (batch match by `custom_id`) | offline | PASS | `graded` and `not graded` lists, `True`, `False`. Matches. |
| B13 | exercise.md:273 (pytest tests for `gate_extra`) | scipy | NOT RUN | py_compile OK. `gate_extra` imports scipy. Not run. |
| B14 | exercise.md:419 (drift workflow text checker) | offline | PASS | Checked against the solution.md drift YAML (not the learner's file). All 12 lines print PASS, exit 0. |
| B15 | solution.md:296 (`gate_extra.py`) | scipy | NOT RUN | py_compile OK. scipy missing. The statistics functions were not executed. |
| F1 | debug.md:13 (broken `gate.py`) | failure, intended | PASS (intended failure) | Partial run of 3 of 6 trials prints the table and `Eval gate passed.`, exit 0. The symptom reproduces as the text says. |
| F2 | debug.md:61 (broken `test_gate.py`) | failure, intended | PASS (intended failure) | `1 failed, 4 passed`. Failing test is `test_run_stopped_after_first_task_blocks`, with `assert []`. |
| F3 | solution.md:272 (mirror test on broken code) | failure, intended | PASS (intended failure) | Fails with `assert []`. Ran appended to a copy of the debug `test_gate.py` header. Did not re-run it against the fixed `gate.py` in this pass. |

### Failures table

No real failures. Every row below is a block that did not run, or a block that failed on purpose.

| Block | Reason it did not produce a PASS | What was done | Real failure? |
|---|---|---|---|
| B01, B05, B06, B13, B15 | scipy is not in the venv; installing was not allowed | py_compile only | No. Runtime behaviour of the statistics functions is NOT VERIFIED. |
| B04 | Paid Batch API call (LIVE) | py_compile only | No. Not run. |
| B11 | Fragment of a larger block | py_compile shows IndentationError in isolation | No. Expected for a fragment. |
| F1 | Broken debug code, intended to fail | Ran, and the symptom reproduced | No. Intended failure. |
| F2 | Broken debug test, intended to fail | 1 failed, 4 passed | No. Intended failure. |
| F3 | Mirror test on broken code, intended to fail | `assert []` | No. Intended failure. |

### Not verified

- The scipy-based functions (`binomtest` intervals, `pass_rate_interval`, `strict_problems` as a library, and the 18 pytest checks in exercise Part C) did not run. Their values in the text are not checked here.
- The Batch API, the live sample calls and the harness were not run.
- The YAML workflows were not run on GitHub. Only the text checker (B14) ran, on the solution's drift file.
- The F3 mirror test was not re-run against the fixed gate.
