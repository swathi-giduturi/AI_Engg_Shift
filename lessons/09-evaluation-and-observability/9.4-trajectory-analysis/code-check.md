# Code check: 9.4 Trajectory analysis

**Date:** 2026-11-27
**Python:** 3.12.13 (virtual environment in the scratchpad `coderun/.venv`)
**claude-agent-sdk:** 0.2.189 (installed in that venv; import names checked)
**Packages not installed:** `deepeval`, `arize-phoenix-evals` (`phoenix`). Nothing was installed.
**Work folder (copies of the samples and generated data):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_09-evaluation-and-observability_9.4-trajectory-analysis/`

**LIVE samples were not executed.** The Claude API, the Agent SDK `query()` and DeepEval judge calls were never run. LIVE samples were only checked for syntax (`py_compile`) and for the names they import from `claude_agent_sdk`. No API key was set or used.

## Results

| # | Source file and section | Category | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 1, `record.py` | LIVE | SYNTAX OK | Import names from `claude_agent_sdk` checked. `ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50)` built. Not run. |
| 2 | lab.md, Step 3, `analyse.py` | OFFLINE | PASS | Run on the generated `lab_before/r7.jsonl`. Printed `step 3` and `step 4: identical retry after an error`, as the lab says. |
| 3 | lab.md, Step 4, `make_lab_fixtures.py` | OFFLINE | PASS | Printed `wrote lab_before/ (the baseline)`. |
| 4 | lab.md, Step 5, `batch.py` | OFFLINE | PASS | Output matched the eight lines in the lab exactly. |
| 5 | lab.md, Step 8, heredoc `build(... fixed=True)` and `compare.py` | OFFLINE | PASS | `compare.py` printed `before  pass 6/8  mean steps 5.00  runs with findings 6/8` and `after   pass 7/8  mean steps 3.12  runs with findings 1/8`, as the lab says. |
| 6 | lab.md, Step 10, `scan.py` | OFFLINE | PASS | One hit: `lab_before/r3.jsonl:8`, the Read result line, as the lab says. |
| 7 | lab.md, Step 12, `evals.py` | OFFLINE | PASS | Imported without error by the try_* scripts below. |
| 8 | lab.md, Step 12, `try_calls.py` | OFFLINE | PASS | Output exact: `['missing required call: Read', 'step 2: retries=5 above 3', '3 calls, budget is 2']`. |
| 9 | lab.md, Step 13, `try_router.py` | OFFLINE | PASS | Output exact: `{'selection': '4/6', 'arguments': '2/3'}`. |
| 10 | lab.md, Step 14, `try_session.py` | OFFLINE | PASS | Output exact as in the lab. |
| 11 | lab.md, Step 15, `try_reliability.py` | OFFLINE | PASS | Output exact: three lines as in the lab. |
| 12 | lab.md, Step 16, `try_deepeval.py` | LIVE | SKIPPED | `deepeval` is not installed: `ModuleNotFoundError: No module named 'deepeval'`. The script was run once, to see this error, before the category was settled. It failed at the import, so no metric code and no API call ran. |
| 13 | exercise.md, Setup, `make_fixtures.py` | OFFLINE | PASS | Wrote `before/` and `after/`. |
| 14 | exercise.md, Part 4 setup, `make_eval_fixtures.py` | OFFLINE | PASS | Wrote `router/` and `sessions/`. |
| 15 | solution.md, Part A, `trajectory_report.py` | OFFLINE | PASS | Every expected value matched: runs 20 and 20, passed 12 and 15, mean steps 5.80 and 3.20, cost 0.0221 and 0.0163 (2 left out each), tokens 6305 and 1632 (1 left out each), runs over budget 4 and 0, repeat pairs 60 and 0, retry pairs 8 and 8, categories before and after, leftover `t2-4.jsonl`. |
| 16 | solution.md, Part B, fixed `buggy_report.py` (assembled) | OFFLINE | PASS | The three fixes from solution.md were applied to a copy by hand. Output had `passed 4/5`, `mean cost 0.0250 (over 4 runs, 1 unknown left out)` and `a3.jsonl: first wrong step 2`. The third line appeared twice because of an extra print the checker added to the copy. Not a fault in the lesson's code. |
| 17 | solution.md, Part C, `eval_checks.py tools before after` | OFFLINE | PASS | Before: required 8, limit 0, argument 4, any 8, disagreements 0. After: required 4, limit 0, argument 5, any 5, disagreements 0. Matches the solution. |
| 18 | solution.md, Part C, `eval_checks.py router router` | OFFLINE | PASS | `selection 8 of 12 (positive 6 of 9, negative 2 of 3)`, `arguments 4 of 6`, misses q05, q08, q10, q11. Matches the solution. |
| 19 | solution.md, Part C, `eval_checks.py sessions sessions` | OFFLINE | PASS | Outcome 5 of 6, no problems 2 of 6, clean pass 2 of 6, mean calls 3.83, problems by turn `{3: 2, 2: 1, 'session': 1}`, all trials clean: no. Matches the solution. |
| 20 | solution.md, Part D, fixed `buggy_router.py` (assembled) | OFFLINE | PASS | Output `selection 4/6  arguments 2/3`, as the solution says. |
| 21 | debug.md, Step 1, `make_debug_data.py` | OFFLINE | PASS | Wrote `data/` and `grades.json`. |
| 22 | debug.md, Step 2, `buggy_report.py` | OFFLINE | PASS | Symptoms reproduced exactly: `passed 3/5`, `mean cost 0.0200 (over 5 runs)`, `a2.jsonl: first wrong step None` (listed as failed), `a3.jsonl: first wrong step 4`. |
| 23 | debug.md, Part C, `buggy_router.py` | OFFLINE | PASS | Symptom reproduced: `selection 4/6  arguments 5/6`. |
| 24 | lesson.md, Part 1, recorder | LIVE | SYNTAX OK | No separate copy was written. The check used `lab/record.py`, which has the same imports and body. The lesson copy differs in its last line (a top-level `asyncio.run` with a live prompt), which was not run. Imports checked. |
| 25 | lesson.md, Part 2, `analyse.py` | OFFLINE | PASS | Same output as sample 2 on `r7.jsonl`. |
| 26 | lesson.md, Part 3, `check_calls` and `router_eval` | OFFLINE | PASS | Both import and run. Checked through a file that also has a small `__main__` smoke block the checker added. The lesson's functions are unchanged. Output `{'selection': '1/1', 'arguments': '1/1'}`. |
| 27 | lesson.md, Part 4, `score_session` | OFFLINE | PASS | Same as 26. Output `{'outcome': True, 'n_turns': 1, 'within_limit': True, 'total_calls': 1, 'problems': []}`. |
| 28 | lesson.md, Optional DeepEval, `ToolCorrectnessMetric` | LIVE | SKIPPED | `deepeval` is not installed. Not run. |
| 29 | lesson.md, DeepEval `ConversationCompletenessMetric` | LIVE | SKIPPED | `deepeval` is not installed. Not run. |

Extra robustness checks from solution.md (Part A, checks 1 to 3). These are described in the text, not given as code blocks, so they are not counted in the totals above:

| Check | Result | Notes |
|---|---|---|
| 1. Blank lines and one call with no result, marked passed | PASS | No crash. Category `no summary`. Budget 2. Cost and tokens shown as unknown. |
| 2. Summary with `usage: null` | PASS | No crash. Tokens shown as unknown (1 left out). |
| 3. Missing grade for one file | PASS | Exit 1 with `error: grades.json in tiny3 has no entry for t1-1.jsonl`. No traceback. |

## Totals

- Code samples: 29
- OFFLINE: 24 ran. 24 PASS, 0 FAIL.
- LIVE: 5. 2 SYNTAX OK (imports checked for `claude_agent_sdk`). 3 SKIPPED because `deepeval` is not installed. None executed.
- FAIL: 0.
- Not counted as samples: 1 fragment (the `redact()` function in lab.md Step 10, meant to be pasted into `record.py`) and the Part 3 "runner" that exercise.md describes in words without code.

## Failures

None. No sample failed. The three SKIPPED samples are a missing package (`deepeval`), not a code error.

## Limits of this check

- The "assembled" fixes (rows 16 and 20) are the fixes in solution.md written into copies. The lesson's own text has them only as fragments.
- Rows 26 and 27 were checked through a file with a small smoke block added by the checker. The lesson's code itself is unchanged.
- LIVE behaviour is unverified: the recorder's behaviour with real messages, `max_turns` and budget stops, and the real `ResultMessage` fields have not been checked by running.

## Deepening run (2026-11-27)

**Scope:** every Python block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. cheatsheet.md has no such heading. No block is named as a failure in this file.
**Python:** 3.12.13 (scratchpad `coderun/.venv`). claude-agent-sdk was used only for import checks. No package was installed.
**Limits:** offline runs only. `ANTHROPIC*` environment variables were removed from the run environment. No API key was used. Each run had a 60 second limit; the longest took 0.61 s.
**Work folders:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.4/src/` (one folder per block). Runner: `.../deepen/9.4/runner.py`. Raw results: `.../deepen/9.4/results_2026_11_27.json`.

**Support files (not tagged blocks, copied in):** lab Step 18 imports `score_session` from `evals.py`, so the Step 12 block from lab.md was copied beside it. Solution Part E reads the fixtures written by the Exercise Part 5 setup block, so those outputs were copied into its folder.

## Counts

| Measure | Count |
|---|---|
| Tagged Python blocks found | 14 (lesson 5, lab 5, exercise 1, debug 1, solution 2) |
| Runs | 17 (solution Part E was run in four modes) |
| PASS | 17 |
| FAIL | 0 |
| Syntax-only (py_compile, not run) | 0 |
| Not run | 1 item: lab Step 22 (two live checks through the Agent SDK, which cost money). The step has no Python block. |

Lesson Parts 5, 6 and 9 need the live SDK, but their files only define functions and import names. The runs imported them and made no API call. Their live behaviour is not verified.

## Results

| # | Source file and section | Block | Mode | Result | Notes |
|---|---|---|---|---|---|
| 1 | lesson.md, Part 5 (line 757) | `record_tree`, `per_agent` | import and define | PASS | No top-level call. Live behaviour not run. |
| 2 | lesson.md, Part 6 (line 813) | `drive`, `ClaudeSDKClient` | import and define | PASS | No top-level call. Live behaviour not run. |
| 3 | lesson.md, Part 7 (line 881) | `calibrate` | OFFLINE | PASS | Output `{'TPR': 0.5, 'TNR': 0.5, 'unknown': 1, 'n': 4}`, as the hand arithmetic in the lesson says. |
| 4 | lesson.md, Part 8 (line 925) | `paired_ci` | OFFLINE | PASS | Output `mean change +0.16, 95% CI [+0.08, +0.24]` and `shown`. |
| 5 | lesson.md, Part 9 (line 964) | `timed` | import and define | PASS | No top-level call. Live behaviour not run. |
| 6 | lab.md, Step 17 (line 670) | `tree_lab.py` | OFFLINE | PASS | Six expected lines matched exactly. |
| 7 | lab.md, Step 18 (line 753) | `convo_lab.py` | OFFLINE | PASS | Scripted, simulated and never-stops outputs matched exactly. Uses evals.py from Step 12. |
| 8 | lab.md, Step 19 (line 873) | `judge_lab.py` | OFFLINE | PASS | All five output lines matched exactly. |
| 9 | lab.md, Step 20 (line 937) | error bar | OFFLINE | PASS | Both `report` outputs matched. |
| 10 | lab.md, Step 21 (line 983) | `ttft_from_events` | OFFLINE | PASS | Both dicts matched, including `68.18`. |
| 11 | exercise.md, Part 5 setup (line 371) | fixture generator | OFFLINE | PASS | Printed `wrote tree/, judge.json, trials.json and failures.json`. |
| 12 | debug.md, Part D (line 199) | `buggy_tree.py` (broken) | OFFLINE | PASS | Broken output matched the text: `{'main': 2, 'unknown': 2}`, the interval, and `improved`. Per the rule, the broken version failing as described is a pass. |
| 13 | solution.md, Part E (line 545), `tree` | `deep_checks.py tree tree` | OFFLINE | PASS | Matched the expected block after whitespace normalisation. The spacing is allowed to differ. |
| 14 | solution.md, Part E, `judge` | `deep_checks.py judge judge.json` | OFFLINE | PASS | Exact match. |
| 15 | solution.md, Part E, `compare` | `deep_checks.py compare trials.json` | OFFLINE | PASS | Exact match. |
| 16 | solution.md, Part E, `firstfail` | `deep_checks.py firstfail failures.json` | OFFLINE | PASS | Exact match. |
| 17 | solution.md, Part F (line 816) | `verdict` fragment | import and define | PASS | Two-line fragment, import only. It does not produce the Part F final output by itself. |

Lab Step 22 has no Python block, so there was nothing to run. Its live checks were not run.

## Failures

None. All 17 runs passed. No block was skipped for a missing package.

## Limits of this run

- The lesson Parts 5, 6 and 9 and the Part 5 and 6 live paths were not exercised against the real SDK. The imports were checked only.
- The solution Part F fragment was not combined with the debug Part D file, so the "Final output" in solution Part F was not re-checked here.
- The expected outputs come from the lesson text. Where a block has no printed output in the text (Parts 5, 6, 9), the check is exit code 0 with no output.
