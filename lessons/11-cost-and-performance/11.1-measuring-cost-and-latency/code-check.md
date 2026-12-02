# Code check: 11.1 Measuring cost and latency

- **Date:** 2026-11-27
- **Python:** 3.12.13 (the prepared venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
- **Packages found:** anthropic 2.14.0, claude_agent_sdk 0.2.189, pydantic 2.14.4, mcp (version not reported), pytest 9.2.0. Nothing was skipped for a missing package.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_11-cost-and-performance_11.1-measuring-cost-and-latency/`
- **Live samples were not executed.** No `ANTHROPIC_API_KEY` was set, and no API call was made. LIVE samples only had their syntax checked and their imported names verified.

## Summary

| Result | Count |
|---|---|
| OFFLINE, PASS | 6 |
| OFFLINE, FAIL | 1 (the fixed debug run, which is derived from the debug task) |
| LIVE, SYNTAX OK | 10 |
| Fragment, SYNTAX OK | 3 |
| SKIPPED | 0 |

19 Python code blocks were found across the five files. The 20th row is the fixed debug run, which I built by applying the solution's fixes to the debug code.

## Samples

| # | Source file and section | Class | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 1 (`peek.py`) | LIVE | SYNTAX OK | Not run. `anthropic.Anthropic` and `Messages.create` exist. |
| 2 | lab.md, Step 2 (`cost_report.py`) | OFFLINE | PASS | Output: `cost_of tests passed`, exit 0. |
| 3 | lab.md, Step 4 (instrumented loop) | LIVE | SYNTAX OK | Not run. Imports `calendar_tools`, which is a learner's 2.2 file and is not in the folder. |
| 4 | lab.md, Step 5 (roll-up and save) | LIVE | SYNTAX OK | Not run. Calls `run_task` at module level, so it needs a real client. |
| 5 | lab.md, Step 8 (`ttft.py`) | LIVE | SYNTAX OK | Not run. The `cost_report` import works against the assembled file. The `calendar_tools` import was not verified against a real file. |
| 6 | lab.md, Step 9 (`offline.py`) | OFFLINE (stub) | PASS | Run against `cost_report.py` assembled from Steps 2, 4 and 5, with a stub `calendar_tools.py` (see Notes). Output matches the text: the trial adds to $0.006860, the trial counts show `2 trials, 1 finished`. |
| 7 | lab.md, Step 10 (`sdk_measure.py`) | LIVE | SYNTAX OK | Not run. Agent SDK names and the fields it reads were verified (see below). |
| 8 | lab.md, Step 10 (two-line snippet) | LIVE (fragment) | SYNTAX OK | Not run. Adds `PRICES_LOCAL`. |
| 9 | solution.md, Part 1 (reference `task_report.py`) | OFFLINE | PASS | Used as the module for check 12 (39 of 39 checks PASS). |
| 10 | solution.md, Fault 2 (fixed `cost_of`) | Fragment | SYNTAX OK | Applied in row 14. |
| 11 | solution.md, "The fixed `run_trial`" | Fragment | SYNTAX OK | Applied in row 14. |
| 12 | exercise.md, "How to check it works" (`check_offline.py`) | OFFLINE | PASS | 39 PASS, 0 FAIL, exit 0. Run against the reference `task_report.py` from row 9, because the learner's file is not in the folder. |
| 13 | debug.md, "The situation" (broken `debug_report.py`) | OFFLINE | PASS | Runs, and shows the stated symptoms: trials 0 and 1 have 2 rows, `0 finished`, costs too low, "tool s" 0.00 on every row, and the step 1 cost is $0.001200 against a true $0.003450. |
| 14 | Row 13 with the solution's fixes applied (derived run) | OFFLINE | FAIL | Runs clean, but the summary line does not match the expected output. See Failure 1. |
| 15 | lesson.md, Part 1 (`cost_of`) | OFFLINE | PASS | Same code as Step 2 without the print line. Exit 0. |
| 16 | lesson.md, Part 2 (`run_tools`, `step_row`) | Fragment | SYNTAX OK | Needs `run_tool` and `MODEL` from earlier parts. |
| 17 | lesson.md, Part 3 (instrumented loop) | LIVE (fragment) | SYNTAX OK | Not run. Needs `client`, `tools` and `MAX_TURNS`. |
| 18 | lesson.md, Part 4 (roll-up and save) | LIVE | SYNTAX OK | Not run. Calls `run_task` at module level. |
| 19 | lesson.md, Part 5 (TTFT) | LIVE | SYNTAX OK | Not run. |
| 20 | lesson.md, Part 6 (Agent SDK) | LIVE | SYNTAX OK | Not run. |

## Import-name checks (no API call)

- `anthropic`: `Anthropic`, and `Messages.create` and `Messages.stream` exist.
- `claude_agent_sdk`: `query`, `AssistantMessage`, `ResultMessage` and `ClaudeAgentOptions` import. The fields the samples read exist: `AssistantMessage.message_id` and `usage`; `ResultMessage.subtype`, `num_turns`, `duration_ms`, `duration_api_ms`, `total_cost_usd` and `model_usage`; `ClaudeAgentOptions.max_turns` and `max_budget_usd`.

## Failures

### Failure 1: row 14, the fixed debug run

- **Command:** `cd <work folder> && env -u ANTHROPIC_API_KEY .../.venv/bin/python debug_fixed.py`
- **Exit code:** 0. The run is clean.
- **Actual summary line:** `standup: 3 trials, 2 finished, cost median $0.005630 p95 $0.006740, latency median 5.70s p95 6.40s`
- **Expected (debug.md and solution.md):** `standup: 3 trials, 2 finished, cost median $0.005530 p95 $0.006740, latency median 5.70s p95 6.40s`
- **Actual step rows, trial 1:** `0.003450`, `0.000890`, `0.001290`. The third row is the one that differs.
- **Likely cause:** the expected figures do not match the recorded data. `RECORDED` in debug.md gives trial 1, step 3 as `u(150, 0, 900, 90)`, which is 150 x $2 + 900 x $0.10 + 90 x $10 per million = $0.001290. The documents list $0.001190, which is the value for an output of 80 tokens. The true trial 1 total is therefore $0.005630, and the median of the three trial totals ($0.00543, $0.00563, $0.00674) is also $0.005630. The code's arithmetic checks out by hand. The mismatch is in the expected text or in the recorded data, and the content team needs to decide which. The other expected values match: trial 0 at $0.005430, trial 2 at $0.006740, latency 5.70 s and 6.40 s, and `2 finished`.

## Notes and deviations

- **Stub for `calendar_tools` (row 6).** The lab imports `calendar_tools`, which is a learner's 2.2 file and is not in the folder. In the work folder I wrote a stub with `client = None`, so the run needed no key. This stub is only for the offline check of the report code.
- **Reference `task_report.py` (rows 9 and 12).** The learner's `task_report.py` does not exist in the folder, so I used the reference answer from solution.md. Check 12 therefore verifies the checker against the reference solution, not against a learner's file.
- **Derived debug run (row 14).** I built `debug_fixed.py` in the work folder by applying the solution.md fixes (`cost_of` and `run_trial`) to the debug.md code. The lesson folder was not changed.
- **Location of a helper script.** The patch script for row 14 (`patch_debug.py`) is in the scratchpad `coderun/work/` folder, one level above the lesson work folder. I did not delete it, because deletions outside the work folder are not allowed. Every other file was written inside the lesson work folder.
- **Only file written in the lesson folder:** this `code-check.md`.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings that contain `(added 2026-11, deepening)` in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus the named failure block in debug.md (the broken `debug_report.py`, the source of the earlier "fixed debug" failure row).
- **Python:** 3.12.13 (`/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`). The API key variable was unset for every run. Each run had a 60 second limit.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/11.1/`

### Counts

| Result | Count |
|---|---|
| Blocks in scope | 13 |
| OFFLINE, PASS | 11 |
| Fragment, ran clean (definitions only) | 1 |
| LIVE, SYNTAX OK, not run | 1 |
| FAIL | 0 |
| Derived runs (not blocks, built from solution.md fixes) | 2, both PASS |
| Checks inside the exercise checker | 31 PASS, 0 FAIL |

### Results

| # | Source and section | Class | Result | Notes |
|---|---|---|---|---|
| 1 | lesson.md, Part 7 (pre-flight, extra columns, unit economics) | OFFLINE | PASS | Definitions only. The text gives no printed output. Exit 0. |
| 2 | lesson.md, Part 8 (Analytics API reconciliation) | LIVE | SYNTAX OK, not run | Calls `anthropic.Anthropic()` and the Admin analytics endpoint at module level. Not executed. |
| 3 | lab.md, Step 12 (price by speed) | OFFLINE | PASS | Four lines match the "You should see" block. |
| 4 | lab.md, Step 13 (pre-flight gate, fake counter) | OFFLINE | PASS | Three lines match. |
| 5 | lab.md, Step 14 (unit economics) | OFFLINE | PASS | Six lines match. |
| 6 | lab.md, Step 15 (token reconciliation, typed numbers) | OFFLINE | PASS | Two lines match. |
| 7 | lab.md, Step 16 (load, toy limiter) | OFFLINE | PASS | Three lines match. |
| 8 | lab.md, Step 17 (p95 and TTFT) | OFFLINE | PASS | Six lines match. |
| 9 | solution.md, Part 3 (reference `deep_report.py`) | OFFLINE | PASS | Module only, no printed output. Exit 0. Used as the module for check 10. |
| 10 | exercise.md, Part B (`check_deep.py`) | OFFLINE | PASS | 31 PASS, 0 FAIL, exit 0. Run against the reference `deep_report.py` from check 9, because the learner's file is not in the folder. |
| 11 | debug.md, Part 2 (broken `debug_thinking.py`) | OFFLINE | PASS | The broken version fails as its text describes. Step 1 prints $0.018400 (hand value $0.011400), and the total prints $0.028000 (hand value $0.021000). |
| 12 | solution.md, Part 4 (`step_cost` fix, 3-line fragment) | Fragment | Ran clean | Definitions only. Its effect was checked in derived run A below. |
| 13 | debug.md, Part 1 (named failure: broken `debug_report.py`) | OFFLINE | PASS | Fails as its text describes. Trials 0 and 1 have 2 rows, the summary says `0 finished`, step 1 costs $0.001200 (true $0.003450), and "tool s" is 0.00 on every row. |

### Derived runs

- **A. Debug Part 2 with the solution fix** (`step_cost` from solution.md Part 4, applied to check 11). Step 1 prints $0.011400, and the task total prints $0.021000. Steps 2 and 3 match. The expected lines in solution.md match. PASS.
- **B. Debug Part 1 with the solution fixes** (`cost_of` and `run_trial` from solution.md Part 2, applied to check 13). Summary: `standup: 3 trials, 2 finished, cost median $0.005630 p95 $0.006740, latency median 5.70s p95 6.40s`. This matches the expected line in solution.md and the true table in debug.md. PASS.

### Failures

None. No block failed in this run.

| File | Block | Expected | Actual | Likely cause |
|---|---|---|---|---|
| (none) | | | | |

### Notes and deviations

- **Earlier failure row now passes.** The earlier "fixed debug run" failure (run B above) expected `$0.005530`. The current debug.md and solution.md say `$0.005630`, and the run prints `$0.005630`. The text has changed since the earlier run at 02:48, so that failure no longer applies.
- **Not run: lesson.md Part 8 (check 2).** It needs the Admin analytics API, a Console organization and a live key. Syntax was checked with `py_compile` only, and it is counted under not run.
- **Not in scope: cheatsheet.md line 114.** Its heading is `### Added 2026-11, deepening: extra syntax`. It does not contain the literal string `(added 2026-11, deepening)`, so it was not run. It has one 8-line Python block at line 116. Say if you want it included.
- **Reference `deep_report.py` (check 10).** The learner's `deep_report.py` does not exist in the folder, so check 10 tests the checker against the reference answer from solution.md, not a learner's file.
- **Harness error, fixed.** My first run of `check_deep.py` used the `-I` flag, which removes the script folder from the import path, so `deep_report` could not be found. That was my mistake, not a fault in the block. The rerun without `-I` passed 31 of 31.
- **Lesson files.** No file under the lessons folder was edited, apart from this `code-check.md`.
