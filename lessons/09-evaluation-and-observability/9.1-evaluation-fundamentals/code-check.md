# Code check: 9.1 Evaluation fundamentals

- **Date:** 2026-11-27
- **Python:** 3.12.13 (virtual environment in the code runner's scratchpad; pydantic 2.14.4, anthropic 2.14.0 installed; no API key set)
- **Scope:** `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md` in this folder. The folder was not edited. All runs happened in a scratch work folder.

**LIVE samples were not executed.** The three LIVE samples below only passed a syntax check (`py_compile`) and a check that the names they import exist. They were never run, so no API call was made.

## Sample table

| # | Source file and section | OFFLINE / LIVE | Result | Notes |
|---|---|---|---|---|
| 1 | exercise.md, Check kit part 1 (`mock_agent.py`) | OFFLINE | PASS | Compiles. Imported and run by samples 3 and 4. |
| 2 | solution.md, Part 1 (`eval_refund.py`) | OFFLINE | PASS | Output matches the worked numbers exactly: 27 of 30; S1 5/5, S2 5/5, R1 4/5, R2 3/5, R3 5/5, R4 5/5; reliability 4 of 6; latency middle 2.8s, worst 12.0s; cost $0.1666 total, $0.0056 per trial; projection $0.30. The reference asserts and the wrong-reply assert both pass. `scores.csv` has 30 data rows. |
| 3 | debug.md, The code (`buggy_eval.py`) | OFFLINE | PASS (symptoms confirmed) | The broken script runs and shows the stated symptoms. Symptom 1: prints "Accuracy: 6 of 6", `scores.csv` has 6 data rows, worst latency 4.0s. The 12.0s reply exists in `raw_replies.txt` (R1 trial 4), so it was overwritten. Symptom 2: R1 trial 3 has `claimed_refund=True` and `refunded=[]`, and the buggy grader passes it. Symptom 3: reliability reads 6 of 6 while the per-task lines show 1 of 1 each, since only trial 5 is kept. |
| 4 | debug.md, Part 2 fixes applied to a copy (`buggy_eval_fixed.py`) | OFFLINE | PASS | The three fixes from solution.md Part 2 were applied to a copy with a text substitution. The fixed copy prints exactly the target in debug.md: accuracy 27 of 30, S1 5/5, S2 5/5, R1 4/5, R2 3/5, R3 5/5, R4 5/5, reliability 4 of 6, latency middle 2.8s worst 12.0s, cost $0.1666 total and $0.0056 per trial. `scores.csv` has 30 rows. R1 trial 3 is marked `no`. solution.md gives the fixes as line snippets, not a full file, so this copy is the code runner's own assembly. |
| 5 | lab.md, Step 2 (`tasks.py`) | OFFLINE (with stub) | PASS | Prints "T1 reference solution passes." The learner's real `agent.py` is not in the folder, so a stub `agent.py` defining only `StandupResult` was used. This checks the grader, not the agent. The Step 3 additions (T5, T6, T8 and the T7 decision) and the Step 4 reference checks were not run because the text leaves them to the learner. |
| 6 | lab.md, Step 8, and lesson.md section 5.4 (`check_scores.py`) | OFFLINE | PASS | Run on the `scores.csv` produced by sample 2, since the learner's sheet is not in the folder. Output is consistent with sample 2. |
| 7 | lab.md, Step 9 (`print(0.75 * 0.75 * 0.75)`) | OFFLINE | PASS | Prints `0.421875`, matching "about 0.421875". |
| 8 | lesson.md, section 5.2 (`tasks.py` code with the module-level reference) | OFFLINE | SKIPPED | Not separately run. It refers to `StandupResult` from the learner's 2.3 script, which is not present. Its `grade` and task list are the same as sample 5, which passed. |
| 9 | lab.md, Step 1 (`run_agent_traced`) | LIVE | SYNTAX OK | Compiles. `messages.create` accepts `tools` and `output_config` in the installed SDK. `ValidationError` imports from pydantic. The `usage` field names `input_tokens` and `output_tokens` are not checked; this needs a real call. Not executed. |
| 10 | lab.md, Step 1 (`try_one.py`) | LIVE | SYNTAX OK | Compiles. Imports `agent`, which the learner supplies and which calls the Claude API. Not executed. |
| 11 | lab.md, Step 6 (`collect.py`) | LIVE | SYNTAX OK | Compiles. Imports `agent` and `tasks`. The full run is 40 paid trials. Not executed. |
| 12 | lab.md, Step 3 task entries | OFFLINE | SKIPPED | Dict fragments that only extend the `TASKS` list. Not runnable on their own. |

## Failures

None. No sample failed a run or a syntax check.

## Not checked

- Sample 2's self-check claims in exercise.md were not run: the "claim-only grader gives 28 of 30" and the "trial 1 only gives 6 of 6" checks, and the broken-reference test. Those numbers follow by reading the code, not by running it.
- Sample 4's "accuracy goes from 28 to 27" statement in solution.md was not run as a separate check.
- Nothing in the LIVE samples was executed, and the Anthropic response fields were not checked against a real response.

## Counts

- OFFLINE samples run and passed: 7 (samples 1 to 7; sample 1 was run through samples 3 and 4, and sample 3 is a symptom confirmation)
- OFFLINE samples skipped: 2 (samples 8 and 12)
- LIVE samples: 3, all SYNTAX OK, none executed
- Failures: 0

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`. Found 16 blocks. `exercise.md` Part B and the deepening parts of `cheatsheet.md` have no Python blocks. No block in this scope is named as a failure in the earlier part of this file, so none was added.
- **Method:** each block was copied into its own folder under the code runner's scratch area and run with the scratch virtual environment's Python (3.12.13, numpy 2.5.5, anthropic installed). Each run had a 60 second limit. Output was compared line by line with the expected output in the text. `statsmodels` is not installed in that environment and was not installed. Nothing was run against a live API.
- **Scratch folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.1/`. Raw results: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/run_results_9_1.json`.
- **Fragments:** two blocks are fragments that are not runnable alone. Each was run in context, as the text instructs, and is counted as PASS in context. Their standalone errors are listed below and are not counted as failures.

## Deepening sample table

| # | Source file and section | Mode | Result | Notes |
|---|---|---|---|---|
| 1 | lesson.md, 5.5 Error bars and a paired comparison | OFFLINE | NOTRUN | Needs `statsmodels`, which is not installed. Syntax check OK. |
| 2 | lesson.md, 5.6 pass@k and pass^k from counts | OFFLINE | PASS | Output matches the five expected lines. |
| 3 | lesson.md, 5.7 Timing the first token | LIVE | NOTRUN | Calls the Anthropic API. Syntax check OK only. |
| 4 | lesson.md, 5.8 A cost estimate with caching and batch | OFFLINE | PASS | `plain $0.5000`, `cached $0.3148`, `batch $0.2500`. |
| 5 | lab.md, Step 12 Error bars on a small pass rate | OFFLINE | NOTRUN | Needs `statsmodels`, which is not installed. Syntax check OK. |
| 6 | lab.md, Step 13 The headline interval | OFFLINE | PASS | Both lines match. |
| 7 | lab.md, Step 14 Compare two versions (as written) | OFFLINE | PASS | `mean diff 0.20, SE 0.082, ratio 2.4`. |
| 7b | lab.md, Step 14 second run with `new` changed to `[1.0, 1.0, 0.6, 0.8]` | OFFLINE | PASS | `mean diff 0.15, SE 0.096, ratio 1.6`. Extra variant run, as the text asks. |
| 8 | lab.md, Step 15 pass@k and pass^k | OFFLINE | MISMATCH | Six lines printed. Five match. The last line prints `naive pooled p^3 = 0.6141249999999999`. The text says `0.614125`. See the failures table. |
| 9 | lab.md, Step 16 Part 1 (timing) | OFFLINE | PASS | `median 2.4s, slowest of 8: 9.8s, mean 3.3s` and `TTFT 0.3s, total 0.5s`. The TTFT and total values come from `sleep` calls, so they can vary a little between machines. |
| 10 | lab.md, Step 17 (fragment) | OFFLINE | PASS in context | Standalone run: `NameError: name 'plain' is not defined`. The text says to put it after the lesson 5.8 code. Run in that order, all five lines match. |
| 11 | lab.md, Step 18 Label your tasks | OFFLINE | PASS | All 14 lines match. |
| 12 | lab.md, Step 19 Separate infrastructure failures | OFFLINE | PASS | Both lines match. |
| 13 | debug.md, Part 2 (`buggy_stats.py`, broken on purpose) | OFFLINE | PASS | The broken output matches the five lines in the text, including `pass^3 = 0.22`, `0.51` and `0.682`. |
| 14 | solution.md, Part 3 (`uncertainty.py`) | OFFLINE | NOTRUN | Needs `statsmodels`, which is not installed. Also needs `scores.csv` from Part 1. Syntax check OK. The expected output in the text was not checked. |
| 15 | solution.md, Part 4, Fault 4 (fragment) | OFFLINE | NOTRUN | Needs `statsmodels`. Names `c` and `N` come from the debug script. Syntax check OK. |
| 16 | solution.md, Part 4, Fault 5 (fragment) | OFFLINE | PASS in context | Standalone run: `IndentationError`, since the fragment is indented. Applied to a copy of `buggy_stats.py` with the import change from the text, the T3 and T4 values read `0.10` and `0.40`, and the average reads `0.625`. |

## Failures

| # | Block | Expected (from text) | Actual | Cause |
|---|---|---|---|---|
| 8 | lab.md, Step 15, last line | `naive pooled p^3 = 0.614125` | `naive pooled p^3 = 0.6141249999999999` | The value is right to six decimal places. The mismatch is float display from `0.85 ** 3`. The text should show the rounded value or use an f-string with a format. This is a display mismatch, not a logic fault. |

## Not run

- **Needs `statsmodels` (not installed; not installed per the rules):** lesson.md 5.5, lab.md Step 12, solution.md Part 3 and solution.md Part 4 Fault 4. Each block was checked with `compile()` only, and each run stopped at the import. Their expected outputs were not checked. Part 3 also needs `scores.csv` from solution.md Part 1.
- **Live API:** lesson.md 5.7, which is also Step 16 Part 2 in the lab. It calls the Anthropic API. Only `compile()` was run.
- **Hand-worked numbers not verified:** the Wilson and Clopper-Pearson values in lesson 5.5, lab Step 12 and solution Part 3, and the Fault 4 "how to prove it" intervals. These need `statsmodels`. The solution's Part 3 expected output was not compared with a run.
- **Not run as separate checks:** lab Step 15's "set k = 5" instruction (the expected values for k = 5 were not checked). Lab Step 14's second run was run as variant 7b above. Lab Step 16 TTFT values depend on timing and were checked only for format and the order of the numbers.

## Counts

- Blocks in scope: 16
- PASS: 10 (of which 2 are fragments that passed in context: rows 10 and 16)
- MISMATCH: 1 (row 8)
- NOTRUN: 5 (rows 1, 3, 5, 14, 15; rows 1, 5, 14 and 15 need `statsmodels`, row 3 is live)
- Extra variant run: 1 (row 7b, PASS)
- Failures: 1 (display mismatch in row 8; logic is correct)
