# 6.6 Multi-agent orchestration: code check

- **Date:** 2026-11-27
- **Python:** 3.12.13 (scratch venv)
- **claude-agent-sdk:** 0.2.189 (installed in the scratch venv)
- **Work folder (scratch copies, nothing run from this folder):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_06-agent-sdk_6.6-multi-agent-orchestration/
- **No API key was set. No model or network calls were made.**

**LIVE samples were not executed.** They need the Claude API and Claude Code, so only syntax was checked (py_compile) and the SDK names they import were confirmed to exist.

## Summary

| Samples found | OFFLINE ran | PASS | FAIL | SKIPPED | SYNTAX OK (LIVE, not run) |
|---|---|---|---|---|---|
| 12 | 8 | 8 | 0 | 0 | 4 |

## Sample table

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 1 (`make_data.py`) | OFFLINE | PASS | Printed `wrote 6 files`. Created `tickets/` (3 files) and `policies/` (3 files). |
| 2 | lab.md, Step 4 check and Step 10 test snippet (`lab/lab_offline_check.py`, importing `lab/lab_lead.py`) | OFFLINE | PASS | Step 4 check with a canned all-ok reply gave `ok: True`. The Step 10 snippet gave `failed_workers: ['ticket-reader']`, as the lab says. |
| 3 | lab.md, Step 8 (snake_case `max_turns` in `AgentDefinition`) | OFFLINE | PASS | `TypeError: AgentDefinition.__init__() got an unexpected keyword argument 'max_turns'`, as the lab says. No model call. |
| 4 | debug.md, `buggy_lead.py` as given plus `repro.py` scenarios 2 and 3 | OFFLINE | PASS | Both scenarios die at import with the `TypeError` from symptom 1, as stated. Symptoms 2 and 3 only show after fault 1 is fixed (see row 5). |
| 5 | debug.md, fault 1 fixed only (derived variant: `max_turns` changed to `maxTurns`; nothing else changed) | OFFLINE | PASS | Scenario 2 gave `['Read', 'Grep', 'Glob']`. Scenario 3 gave `ok: True`. Both match the table in debug.md. The variant is my own edit of the code; the text does not contain it. |
| 6 | debug.md fixed version (solution.md Part B faults 1 to 3 applied; `buggy_lead.py` edited, nothing else) | OFFLINE | PASS | Scenario 2 gave `['Read', 'Grep', 'Glob', 'Agent']`. Scenario 3 gave `ok: False`, `failed_workers: ['policy-finder']`. Both match the expected table. |
| 7 | exercise.md starter data (`make_release_data.py`) | OFFLINE | PASS | Printed `wrote 2 files`. |
| 8 | exercise.md, Check 1 (`check_offline.py`) run against the solution.md Part A `release_lead.py` | OFFLINE | PASS | 35 lines start with PASS, 0 with FAIL. This checks the check script against the solution, not against a learner's own file. |
| 9 | lab.md, Steps 2, 3, 4 and 10 assembled into one file (`lab/lab_lead.py`); the main-block variants of Steps 5 to 7 and 9 are one-line edits and were not compiled separately | LIVE | SYNTAX OK | py_compile passed. The `__main__` block was not run. |
| 10 | lab.md, Step 11 (code orchestration, `lab/lab_step11_code_lead.py`) | LIVE | SYNTAX OK | py_compile passed. Not run. |
| 11 | lesson.md, section 5, Parts 1 to 3 combined in order (`lesson_example.py`) | LIVE | SYNTAX OK | py_compile passed. Not run. Parts 1 and 2 are not standalone; they were compiled together as the lesson describes. |
| 12 | solution.md, Part A (`release_lead.py`) | LIVE | SYNTAX OK | py_compile passed. Its functions were exercised offline through sample 8. Its `__main__` block (a live run) was not run. |

Live commands listed in the text were **not run**: lab.md Steps 2, 3, 5, 6, 7, 9 and 11 real runs; exercise.md Check 2 (`python release_lead.py`, and the `mv` of the test summary file); debug.md optional `python buggy_lead.py`.

Setup note: the Setup step 5 one-liner (`print('key set' ...)`) is a shell check, not a sample, and was not run. The samples import only `claude_agent_sdk`. No `anthropic`, `mcp` or `pydantic` names are imported by these samples, so no names from those packages were checked.

## Failures

None. Every OFFLINE sample ran and matched the output the text promises, and every LIVE sample compiled and imported the SDK names it uses.

## Other observations (not failures)

- The lab's Step 4 and Step 10 outputs were checked with a canned report, not a live run. The live output wording will differ, but the checked shape and the failed-worker result do not depend on wording.
- The debug.md "fixed version" is not in the text. The fixes come from solution.md Part B, applied to `buggy_lead.py` in the scratch folder.
- `timeout` is not installed on this Mac, so every command was run with a `perl -e 'alarm 60; exec @ARGV'` wrapper (60 seconds each). No command reached the limit.

## Deepening run (2026-11-27)

- **Scope:** Python blocks in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md that sit under a heading containing "(added 2026-11, deepening)". Failure-named blocks in this file: none (this file has no code blocks).
- **Python:** 3.12.13, claude-agent-sdk 0.2.189 (scratch venv). No API key, no model or network calls, no packages installed, no Docker, no port bound.
- **Scratch folder (nothing run from the lessons folder):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.6/
- **Limit:** 60 seconds per run (`perl alarm`, because `timeout` is not installed). No run reached it.

| Blocks in scope | OFFLINE ran | PASS | FAIL | LIVE (syntax only, not run) |
|---|---|---|---|---|
| 14 | 11 | 11 | 0 | 3 |

Notes on the counts:

- The 11 offline blocks ran with exit 0 and their printed output matched the "You should see" text in lab.md (Steps 12 to 19). lesson.md Part 4 and solution.md Part C print nothing and give no expected output of their own. They were checked through lab.md Step 12 and the exercise check below.
- The exercise check (exercise.md, "How to check it works", Part B) ran against the reference `fanin.py` from solution.md Part C, not a learner's file: 28 PASS, 0 FAIL.
- The 3 LIVE blocks (lesson.md Part 5 and Part 7, lab.md Step 16 cost split) call `query()` or the lab's `run` helpers. They compiled with py_compile, and they were not run.
- Not run because they need a live model or a collector: lab.md Step 16 cost split, lesson.md Part 5 (OTLP collector), lesson.md Part 7 (whole-tree cost), and the optional live part of Step 12.

| # | Source (section) | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lesson.md line 612 (Part 4, `agent_calls_per_message`) | OFFLINE | PASS | Imports the SDK and defines the function. Prints nothing. Behaviour is exercised by lab Step 12 (row 2). |
| 2 | lab.md line 424 (Step 12) | OFFLINE | PASS | Printed `[2]`, `[1, 1]`, `[]`, as the lab says. |
| 3 | lab.md line 483 (Step 13) | OFFLINE | PASS | Printed `['policy-finder', 'ticket-reader']` and `{'writer': 'B'}`. |
| 4 | lab.md line 527 (Step 14) | OFFLINE | PASS | Printed the position map, `majority: refund in 5 days`, `report-both needed: True`. |
| 5 | lab.md line 567 (Step 15) | OFFLINE | PASS | Printed `['role-line', 'tag-imitation']` and `[]`. |
| 6 | lab.md line 608 (Step 16, part A) | OFFLINE | PASS | Printed `3 2`. |
| 7 | lab.md line 622 (Step 16, cost split) | LIVE | SYNTAX OK | py_compile passed. Calls `run_one` and `run`, which need a model. Not run. |
| 8 | lab.md line 644 (Step 17) | OFFLINE | PASS | Printed `created`, `exists`, `conflict`. |
| 9 | lab.md line 681 (Step 18) | OFFLINE | PASS | Printed `['a.ts: ok', None, 'c.ts: ok']`, `['a.ts: ok', 'c.ts: ok']`, `['b.ts']`. |
| 10 | lab.md line 725 (Step 19) | OFFLINE | PASS | Printed `[]` and the two expected problem messages. |
| 11 | lesson.md line 642 (Part 5, OTLP collector) | LIVE | SYNTAX OK | py_compile passed. Calls `query()` and needs a collector. Not run. |
| 12 | lesson.md line 706 (Part 7, whole-tree cost) | LIVE | SYNTAX OK | py_compile passed. Calls `query()`. Not run. |
| 13 | solution.md line 291 (Part C, `fanin.py`) | OFFLINE | PASS | Module imports and runs with exit 0. Prints nothing. Its functions are exercised by row 14. |
| 14 | exercise.md line 337 (Part B check, `check_part_b.py`) | OFFLINE | PASS | Run against the solution.md Part C `fanin.py`: 28 PASS, 0 FAIL. This checks the check script against the reference solution, not a learner's file. |

## Failures

None. Every offline block ran with exit 0 and matched its expected output, and every LIVE block compiled.

| Block | Failure | Output | Likely cause |
|---|---|---|---|
| (none) | (none) | (none) | (none) |

## Not verified

- The debug.md tracing settings (the `OTEL_ENV` comment marked "added 2026-11, deepening", at debug.md line 65) are inside the unmarked "## The code" block (debug.md line 23). They are outside the heading scope, so they were not run.
- The live parts above need a model or a collector, so their behaviour is not confirmed.
