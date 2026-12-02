# 13.9 Production debugging: code check

**Date:** 2026-11-27
**Python:** 3.12.13 (scratchpad virtual environment). Installed for the LIVE import check: `anthropic` 2.14.0, `pydantic` 2.14.4, `mcp`, `claude_agent_sdk`.
**Sources checked:** `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md` in this folder.
**Work folder (copies of the samples, all runs happened here):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_13-cicd-and-deployment_13.9-production-debugging/`

**Summary:** 16 samples. 14 OFFLINE samples ran: 14 PASS, 0 FAIL. 2 LIVE samples: 2 SYNTAX OK, 0 SKIPPED, 0 FAIL. **LIVE samples were not executed.** No API call was made and no API key was set.

## Results

| # | Source file and section | Sample (work folder) | Type | Result | What was observed |
|---|---|---|---|---|---|
| 1 | lab.md, Step 1 | `lab/make_traces.py` | OFFLINE | PASS | `wrote 135 rows, 27 traces`; `wc -l` gives 135 |
| 2 | lab.md, Step 3 | `lab/save_evidence.py` | OFFLINE | PASS | `saved 12 failing traces`; `wc -l` gives 72 |
| 3 | lab.md, Step 4 | `lab/first_bad.py` | OFFLINE | PASS | Output matches the stated lines (t-n01, t-n02, t-f01 to t-f10 at seq 2 `search_kb` 5000 ms); the per-release counts 2.0.9 failed 2 / ok 12, 2.1.0 failed 10 / ok 3; first-bad counts 10 x `search_kb`, 2 x `llm_request` |
| 4 | lab.md, Step 5 | `lab/show.py` (run with `t-f01` and `t-a07`) | OFFLINE | PASS | Both traces match the stated output exactly, including the `<- first bad span` marker on seq 2 of t-f01 |
| 5 | lab.md, Step 7 | `lab/kb_by_version.py` | OFFLINE | PASS | `2.0.9 ok: 6`, `2.1.0 failed: 30` |
| 6 | lab.md, Step 11 | `lab/mock_agent.py` | OFFLINE | PASS | Imported and exercised by `run_eval.py` (row 7); no separate output |
| 7 | lab.md, Step 11 | `lab/run_eval.py` with `lab/prod-inc-001.json` (versions 2.1.0, 2.1.1, 2.0.9) | OFFLINE | PASS | `prod-inc-001 on 2.1.0: 0/3 passed`; `on 2.1.1: 3/3 passed`; `on 2.0.9: 3/3 passed`. All match. |
| 8 | lab.md, Step 12 | `lab/call_and_log.py` | LIVE | SYNTAX OK | `py_compile` passed. Not executed (needs a live API key and network). |
| 9 | exercise.md, Setup | `exercise/ex_kit.py` | OFFLINE | PASS | `wrote ex_traces.jsonl` |
| 10 | exercise.md, Setup | `exercise/check_exercise.py` (run after `ex_kit.py`, using the reference `diagnose.py` from solution.md section 1.1 and the `prod-inc-002.json` from solution.md section 1.5) | OFFLINE | PASS | All 16 checks printed PASS and the last line was `All checks passed.` This tests the reference solution, not a student's work. |
| 11 | solution.md, section 1.1 | `exercise/diagnose.py` (full file, plus `--from 13:00 --to 13:13`, plus a missing-file run) | OFFLINE | PASS | Full file: `3.1.4: 23 traces, 3 failed (13.0%)`, `3.2.0: 14 traces, 14 failed (100.0%)`, `14 x ... invalid_request_error`, `3 x ... rate_limit_error`, `failing: 120.0 ms, same span in passing traces: 1050.0 ms`. All match. Window run: 3.1.4 has 5 traces, 0 failed. Missing file: one line to stderr and exit code 2. |
| 12 | debug.md, The code and Reproduce | `debug/incident_tools.py` (as given) with `debug/repro_debug.py` | OFFLINE | PASS | "With the code as given" output matches exactly: symptom 1 `empty_answer` for d-1 and d-2; symptom 2 `2.2.0 100%`, `2.1.9 0%`, `2.3.0 0%`; symptom 3 run A True, run B False, run C False. The three symptoms reproduce. |
| 13 | debug.md, Part 2 fixes (solution.md) | `debug/fixed/incident_tools.py` (constructed: the three fixes from solution.md Part 2 applied to the buggy file) with `debug/fixed/repro_debug.py` | OFFLINE | PASS | Output matches "When all three are fixed": `d-1 claude_code.tool search_kb timeout`, `d-2` the same, `2.3.0 no data`, run A True, run B True, run C False. Note: debug.md gives no full fixed file, so this file was built from the solution snippets. |
| 14 | lesson.md, Part 1 (section 5) | `lesson/first_bad.py` (run as `lesson/first_bad.py lab/traces.jsonl`) | OFFLINE | PASS | Runs with exit code 0, and the output matches the lab's step 4 output. The lesson gives no expected output, so this is a run check only. |
| 15 | lesson.md, Part 2 (section 5) | `lesson/call_and_log.py` | LIVE | SYNTAX OK | `py_compile` passed. Not executed. |
| 16 | lesson.md, Part 3 (section 5) | `lesson/otel_env.py` (the `OTEL_ENV` dict) | OFFLINE | PASS | Runs with exit code 0 and defines 8 keys. The lesson gives no expected output, so this is a run check only. |

## Import check for LIVE samples

The LIVE samples (rows 8 and 15) import these names from `anthropic`. All of them exist in the installed SDK (2.14.0): `Anthropic`, `RateLimitError`, `BadRequestError`, `APIStatusError`, `APIConnectionError`, `APIError`. No import error.

The attributes `message._request_id` and `exc.status_code` were not checked at runtime, because that needs a real response or error. The lab itself says the attribute for a failed call's request ID is unverified.

## Failures

None. 0 FAIL, 0 SKIPPED.

## Not verified and notes

- **LIVE samples were not executed.** Rows 8 and 15 were only compiled and had their imports checked. No model or API call was made, and no API key was set.
- Rows 13 and 10 used files built from the solution text, not files the lesson provides as complete: the fixed `incident_tools.py` (row 13), and the reference `diagnose.py` and `prod-inc-002.json` (row 10). Row 10 therefore checks the reference solution, not a learner's own work.
- Rows 14 and 16 have no expected output in the text, so they count as PASS for running cleanly only.
- Nothing was installed, no network was used, and no files outside the work folder were changed. The only file written in the lesson folder is this report.

## Deepening run (2026-11-27)

**Scope.** Python code blocks under headings that contain "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`. The scan found 13 such blocks: lesson 3, lab 5, exercise 2, debug 1, solution 2. `cheatsheet.md` has none under these headings. This file names no failure blocks: its earlier Failures section reads "None", so no extra blocks were added.

**Setup.** Python 3.12.13 from the scratchpad venv (`coderun/.venv/bin/python`). Offline only, 60 second limit per command, nothing installed, no port bound. Each sample sits in its own folder under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.9/runs/`. Raw results are in `.../coderun/deepen/13.9/results_13_9.json`.

**Counts.** 12 samples covering 13 blocks (S09 runs two blocks together). 10 samples ran offline: 10 PASS, 0 FAIL. 2 samples were compile-only (live API or Agent SDK calls, not executed; 2 blocks not run).

| # | Source (section, line) | Sample folder | Type | Result | What was observed |
|---|---|---|---|---|---|
| S01 | lesson.md, Part 4 (line 641) | `S01_lesson_part4_errors` | COMPILE-ONLY | py_compile OK | Live Anthropic call. Not executed. |
| S02 | lesson.md, Part 5 (line 684) | `S02_lesson_part5_agent_loop` | COMPILE-ONLY | py_compile OK | Live Agent SDK `query()` call. Not executed. |
| S03 | lesson.md, Part 7 (line 776) | `S03_lesson_part7_first_bad` | RUN | PASS | Run on the lesson's JSON sample (line 770). Output `t-9 deepest first bad: claude_code.tool get_ticket`, as the lesson text says. |
| S04 | lab.md, Step 13 (line 643) | `S04_lab_step13_nested` | RUN | PASS | Matches the stated output: `wrote 9 rows`, `t-9 flat=subagent nested=get_ticket`, `t-11 flat=subagent nested=subagent`. |
| S05 | lab.md, Step 14 (line 736) | `S05_lab_step14_sampling` | RUN | PASS | Matches the stated output exactly. |
| S06 | lab.md, Step 15 (line 822) | `S06_lab_step15_subtypes` | RUN | PASS | Matches the stated output, including the `AttributeError` line and the `ALERT`. |
| S07 | lab.md, Step 16 (line 904) | `S07_lab_step16_catch_order` | RUN | PASS | Matches the wrong-order and right-order output. |
| S08 | lab.md, Step 17 (line 995) | `S08_lab_step17_labels` | RUN | PASS | Matches the label counts and triage lines 0 to 4. |
| S09 | exercise.md, Part D (lines 265 and 329) | `S09_exercise_partD_checker` | RUN | PASS | `ex_kit_d.py` wrote its files. `check_part_d.py`: 15 PASS, 0 FAIL, last line `All checks passed.` It imports `fleet.py` from solution.md line 271 (copied). |
| S10 | solution.md, 1.6 (line 271) | `S10_solution_1_6_fleet_cli` | RUN | PASS | `python fleet.py runs.jsonl events.jsonl --threshold 0.2 --budget 1.00` (command from exercise.md line 407) matches solution.md line 390 exactly. |
| S11 | debug.md, Part 2 (line 181) | `S11_debug_part2_retry_job` | RUN | PASS | Broken version, as given. Output `5, 5, 5, 1` attempts matches debug.md line 234. The broken behaviour is the expected result for a debug task. |
| S12 | solution.md, Fault 4 (line 492) | `S12_solution_fault4_fixed` | RUN | PASS | Fix applied to the debug.md file (constructed copy). Output `1, 5, 5, 1` attempts matches the Fault 4 check text. |

**Failures.**

| # | Sample | Where | Error | Likely cause |
|---|---|---|---|---|
| none | none | none | none | none |

**Not verified and notes.**
- S01 and S02 were compiled only. Their live calls were not made, no API key was set, and the SDK names they use were not checked at runtime.
- Three samples use constructed files, so they check reference code, not a learner's work. S03 uses the lesson's JSON sample as its input. S09 and S10 use `fleet.py` copied from solution.md 1.6. S12 applies the solution's `should_retry` to the debug file.
- S03 and S12 have expected output derived from the prose ("only get_ticket is printed"; "1 attempt, others 5, 5 and 1"), not from a printed block. S09 is checked by its own PASS and FAIL lines.
- Only Python blocks were run. The bash, text, json and yaml blocks in the same sections were used only to confirm run commands and expected output. The lab's Step 16 `python -c "import anthropic ..."` line is a bash block, so it was not run.
- No Python blocks sit under the bold-labelled "Added 2026-11, deepening" lines in `lesson.md` (around lines 1167 to 1228), or under the `cheatsheet.md` 8b heading, which uses different wording. Those were not counted.
- No sample bound a port. Nothing was installed. The only file written in the lesson folder is this report.
