# Code check: 11.3 Token and latency optimisation

**Date:** 2026-11-27
**Python:** 3.12.13 (the prepared venv at scratchpad/coderun/.venv)
**anthropic package in venv:** 2.14.0 (only used for import-name checks and for `time_tools.py`, which imports `agent.py`; no request was sent)
**Work folder (all files written and run here):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_11-cost-and-performance_11.3-token-and-latency-optimisation/

**LIVE samples were not executed.** They need the Claude API, a real `ANTHROPIC_API_KEY` and paid batch calls. They were only checked with `py_compile` and by confirming that the names they import from `anthropic` exist. No API key was set, and no network call was made.

Sources read: `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md`. (`starter.md` does not exist in this folder.)

## Results

| # | Source file and section | Sample file (work folder) | Type | Result | Evidence |
|---|---|---|---|---|---|
| 1 | lab.md Step 1 | make_policy.py | OFFLINE | PASS | Prints `wrote 60 rules, 11082 characters` (lab expects about 11,000) |
| 2 | lab.md Step 2 | common.py | OFFLINE | PASS | Imports cleanly; `cost_of` defined |
| 3 | lab.md Step 2 | agent.py | LIVE | SYNTAX OK | `py_compile` passed; `ast.parse` passed. Not run (it calls the API). Imports and `anthropic.Anthropic` checked |
| 4 | lab.md Step 5 | compare.py | OFFLINE | PASS | Run on two **synthetic** report files written by this check (not real API output). Prints one line per task, cost and latency percentages, and both evidence lines. Real reports still need the live runs in Steps 3 and 4 |
| 5 | lab.md Step 6 | time_tools.py | OFFLINE | PASS | Output: `PARALLEL=False` 3 calls 3.03s, 4 calls 4.04s; `PARALLEL=True` 3 read-only 1.01s, with create 4.04s. Ids in call order. Matches the lab's expected timings |
| 6 | lab.md Step 9 | (appended to time_tools.py) | OFFLINE | PASS | `one user message, results: 3 ['tool_result', 'tool_result', 'tool_result']` |
| 7 | lab.md Step 10 | lab_step10.py | OFFLINE | PASS | Prints `0.0019`, as the lab expects |
| 8 | lab.md Step 11 | batch_demo.py | LIVE | SYNTAX OK | `py_compile` passed. Not run (creates a paid batch). Imports `MessageCreateParamsNonStreaming` and `batch_create_params.Request` exist. `messages.batches` has `create`, `retrieve`, `results` |
| 9 | debug.md, buggy code | buggy_optimiser.py | OFFLINE | PASS (symptoms confirmed) | Runs. Prints `prefix identical across requests: False`, `messages added: 3 ['user', 'user', 'user']`, `reported cost: $0.007400`. All three symptoms reproduce as described |
| 10 | solution.md, three fixes (lines 183, 201, 223) | fixed_optimiser.py | OFFLINE | PASS | Built by replacing the three functions in the buggy file with the solution's code. Prints `True`, `messages added: 1 ['user']`, `reported cost: $0.001700` (matches the hand calculation in solution.md) |
| 11 | solution.md, optimise_kit.py (lines 14-143) | optimise_kit.py | OFFLINE | PASS | Imports cleanly |
| 12 | exercise.md, check script | check_offline.py (run against optimise_kit.py) | OFFLINE | PASS | 41 checks, all `PASS`, 0 `FAIL` (groups 1 to 9) |
| 13 | lesson.md Part 5 (batch create) | blocks/lesson_L445.py | LIVE | SYNTAX OK | `py_compile` passed. Not run. Import names checked as in row 8 |
| 14 | lesson.md Part 6 (batch poll and results) | blocks/lesson_L491.py | LIVE | SYNTAX OK | `py_compile` passed. Not run. Uses placeholder `MESSAGE_BATCH_ID = "msgbatch_..."` and needs `PRICES` and `cost_of` from 11.1, so it only compiles here |
| 15 | lesson.md Part 1 (cache prefix edit to cost_report.py) | - | fragment | SKIPPED | Edit to 11.1's cost_report.py, which is not in this folder. Not runnable on its own |
| 16 | lesson.md Part 2 (cache_check) | - | fragment | SKIPPED | Needs `runs` from 11.1's `run_task` |
| 17 | lesson.md Part 3 (parallel run_tools) | - | fragment | SKIPPED | Needs `run_tool`, `step_row` and `run_task` from 11.1 |
| 18 | lesson.md Part 4 (compare) | - | fragment | SKIPPED | Same code as lab.md Step 5 (row 4), which was run. Part 4 itself needs 11.1 report files |
| 19 | exercise.md Part C (ticket_agent.py) | - | spec only | SKIPPED | No code block; it is a build spec and calls the API |
| 20 | exercise.md Part D, lab.md Step 0 and other shell blocks | - | not Python | not counted | Shell commands only (pip install, venv setup, ast check). Not run |

**Totals**
- OFFLINE samples run: 10 (table rows 1, 2, 4, 5, 6, 7, 9, 10, 11 and 12). Result: 10 PASS, 0 FAIL.
- LIVE samples: 4 (rows 3, 8, 13, 14). All SYNTAX OK. 0 import errors. 0 executed.
- SKIPPED: 5 (rows 15 to 19; fragments or spec only). Packages missing: none.
- Failures: 0.

## Failures

None. Every runnable offline sample ran and matched the text.

## Notes for the lesson team

- `agent.py` is imported by `time_tools.py`. Importing it creates `anthropic.Anthropic()` without a key, and that did not raise. The code only fails when a request is sent. This is why the offline timing check works without a key.
- `compare.py` was checked with synthetic reports, so it proves the code runs. It does not prove the lab's numbers.
- The lesson's Part 4 and Part 6 code, and lab Step 11, depend on API response attribute names (`outcome.message.usage`, `outcome.error.error.type`). These are not checked, because no live result was available. The lab already says to print one outcome first.
- Lab Step 10 and the debug symptoms match the text exactly, including `0.0019`, `0.007400` and `0.001700`.

## Deepening run (2026-11-27)

**Scope:** every Python block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. cheatsheet.md has no deepening heading, so it contributes 0 blocks. The Failures section above lists no failure blocks, so no extra blocks were added from it. Total extracted: **18** (lesson 4, lab 8, exercise 1, debug 1, solution 4).

**Environment:** Python 3.12.13 from the prepared venv (scratchpad/coderun/.venv). Offline only. 60 second limit per run, and no run hit it. No packages installed, no Docker or cloud CLI, no port bound. Each block was copied into its own folder under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/11.3/runs (one folder per block, with any prerequisite files copied in).

**Counts**
- Blocks extracted: 18
- LIVE blocks, py_compile only, **not run**: 4 (blocks 1 to 4). Compile OK.
- Offline blocks run: 14 (blocks 5 to 18). Exit 0 for all 14. PASS 14, FAIL 0.
- Extra check: 1 assembled file (the debug fixes spliced into the buggy file). PASS.
- Blocks whose expected output is stated in the text and was compared: 9 (blocks 6 to 14, plus the extra check). All matched.
- Module or fragment blocks with no printed output expected: 5 (blocks 5, 15, 16, 17, 18). Exit 0.
- Exercise check (block 13): 42 of 42 lines PASS, 0 FAIL.

**Failures**

| # | Source and section | Block file | Type | Result | Evidence |
|---|---|---|---|---|---|
| none | - | - | - | 0 failures | All offline blocks exited 0 and matched the stated output |

**Block results**

| # | Source and section | Block file (under runs/) | Type | Result | Evidence |
|---|---|---|---|---|---|
| 1 | lesson.md, Part 7 (line 775) | b01_lesson_auto_cache/auto_cache_part7.py | LIVE | not run, compile OK | Calls the API; needs a key and calendar_policy.txt |
| 2 | lesson.md, Part 8 (line 820) | b02_lesson_cached_fanout_sem/fanout_sem_part8.py | LIVE | not run, compile OK | Calls the API via AsyncAnthropic |
| 3 | lesson.md, Part 9 (line 866) | b03_lesson_compaction/compaction_part9.py | LIVE | not run, compile OK | Calls the API (beta compaction) |
| 4 | lesson.md, Part 10 (line 906) | b04_lesson_batch_retry/batch_retry_part10.py | LIVE | not run, compile OK | Would create a paid batch; placeholder batch id |
| 5 | lab.md, Step 13 (line 629) | b05_lab13_mock_api/mock_api.py | OFFLINE | PASS | Module, exit 0, no output expected |
| 6 | lab.md, Step 13 (line 669) | b06_lab13_fan_out_demo/fan_out_demo.py | OFFLINE | PASS | 3 lines match. Cost and token columns exact. Times 0.2s, 0.8s, 0.8s |
| 7 | lab.md, Step 14 (line 737) | b07_lab14_fail_demo/fail_demo.py | OFFLINE | PASS | Exact match |
| 8 | lab.md, Step 14 (line 756) | b08_lab14_taskgroup_demo/taskgroup_demo.py | OFFLINE | PASS | Exact match. Needs Python 3.11 or later (3.12 used) |
| 9 | lab.md, Step 15 (line 790) | b09_lab15_diagnose_demo/diagnose_demo.py | OFFLINE | PASS | 6 lines exact |
| 10 | lab.md, Step 16 (line 854) | b10_lab16_compaction_demo/compaction_demo.py | OFFLINE | PASS | 4 lines exact |
| 11 | lab.md, Step 17 (line 910) | b11_lab17_tools_check/tools_check.py | OFFLINE | PASS | 4 lines exact |
| 12 | lab.md, Step 18 (line 957) | b12_lab18_sizing_check/sizing_check.py | OFFLINE | PASS | 3 lines exact. Last line prints 10000000.000000002, which is the float noise the lab allows |
| 13 | exercise.md, Part E (line 224) | b13_exercise_partE_check/check_scale.py | OFFLINE | PASS | 42 of 42 PASS, 0 FAIL. Uses optimise_kit.py and scale_kit.py |
| 14 | debug.md, Part 2 (line 120) | b14_debug_buggy_fanout/buggy_fanout.py | OFFLINE | PASS (symptoms reproduce) | Prints written 18000 read 0; messages after swap 5; billed tokens 0. Matches the broken behaviour the text describes |
| 15 | solution.md, Part E (line 246) | b15_solution_scale_kit/scale_kit.py | OFFLINE | PASS | Module, exit 0 |
| 16 | solution.md, Part 2 answers (line 397) | b16_solution_fix_fan_out/fix_fan_out.py | OFFLINE (fragment) | PASS | Defines the function, exit 0. Checked in the assembled run |
| 17 | solution.md, Part 2 answers (line 423) | b17_solution_fix_swap/fix_swap.py | OFFLINE (fragment) | PASS | Defines the function, exit 0. Checked in the assembled run |
| 18 | solution.md, Part 2 answers (line 439) | b18_solution_fix_billed/fix_billed.py | OFFLINE (fragment) | PASS | Defines the function, exit 0. Checked in the assembled run |
| extra | blocks 14, 16, 17, 18 assembled | x_assembled_fixed_fanout/fixed_fanout.py | OFFLINE | PASS | Prints written 3000 read 15000; messages after swap 1 ['assistant']; billed tokens 41200. Matches the proofs in solution.md |

**Notes**
- Prerequisites that are not deepening blocks were copied in so imports resolve: `common.py` (verbatim from lab.md Step 2) and `optimise_kit.py` (verbatim from solution.md, lines 14 to 143). In the assembled run, the call `swap_in_summary(history, response)` was changed to `swap_in_summary(history, response, 4)`, the call the solution text gives.
- The four LIVE blocks were compiled only. They were not run because they need a key and make paid calls. Their import names were not checked against a live response.
- Offline outputs come from the lab's stand-in mocks and synthetic numbers. They show that the code runs and matches the text. They say nothing about real API behaviour.
- Lab Step 19 is optional and live. It has no Python block, so there was nothing to run.
- The earlier section of this file, from the previous run, is unchanged.
