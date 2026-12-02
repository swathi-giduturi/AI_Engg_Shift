# Code check: 09-evaluation-and-observability / module-lab

Date: 2026-11-27
Python: 3.12.13 (project venv in the scratchpad, `coderun/.venv`)
Packages present: anthropic 2.14.0, claude-agent-sdk 0.2.189, mcp 2.3.0, pydantic 2.14.4, opentelemetry-sdk 1.45.2
Packages missing: scikit-learn; opentelemetry-exporter-otlp-proto-http (the `opentelemetry.exporter` package)
ANTHROPIC_API_KEY: unset during every run. No API calls were made.
Working copies: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_09-evaluation-and-observability_module-lab/`
Source files read: `lab.md`, `starter.md`, `solution.md`. `README.md`, `rubric.md` and `review.md` have no Python blocks. No `debug.md`, `exercise.md` or `lesson.md` exists in this folder.

Code blocks were copied out of the `.md` files by script, unchanged. Where a file combines two blocks, the blocks were joined in order and noted below. Each 60-second run was limited with `perl -e 'alarm 60; exec @ARGV'`, because `timeout` is not installed on this Mac.

**LIVE samples were not executed.** Three LIVE samples were only compiled with `py_compile` and checked for import names. Nothing in them ran against Claude, Claude Code, Docker, or a collector.

## Results

| # | Source (file and section) | Type | Result | What was run |
|---|---|---|---|---|
| 1 | starter.md S3, mock_agent.py | OFFLINE | PASS | `LAB9_MOCK=1 python harness.py mocktest`, which imports it. 24 trials written. |
| 2 | starter.md S4, tasks_fallback.py | OFFLINE | PASS | Imported. 8 tasks T1 to T8. `LOOKUP` is `mcp__support__lookup_order`. |
| 3 | starter.md S5, items.py | OFFLINE | PASS | Imported. 20 items. |
| 4 | starter.md S6, graders.py helpers (`parse_reply`, `grade_category`) | OFFLINE | PASS | Imported and called. `parse_reply` and `grade_category` return the expected values. |
| 5 | solution.md §4, graders.py additions (`code_grader_reason`, `judge_reason`) | OFFLINE (mock path and code grader only) | PASS (partial) | Code grader run on all 20 items. `judge_reason` run only with `LAB9_MOCK=1`, which returns "skipped". The live judge branch was NOT executed. |
| 6 | starter.md S7, trajectories.py helpers (`load`, `check_calls`, `router_eval`) | OFFLINE | PASS | Imported and called on a sample record. |
| 7 | solution.md §5, trajectories.py additions (`analyse`, `step_budget`) | OFFLINE | PASS | Used by analyse_runs.py on 24 recorded runs. |
| 8 | starter.md S8, otel_env.py | OFFLINE | PASS | Imported. Dict has 8 keys. No `OTEL_LOG_*` or `console` key. |
| 9 | solution.md §5, harness.py | OFFLINE (mock run only) | PASS (plumbing) | `LAB9_MOCK=1 python harness.py mocktest`. Exit 0. 24 records and 24 result lines. Accuracy printed as 0/24. See finding A. |
| 10 | solution.md §6, analyse_runs.py | OFFLINE | PASS | `python analyse_runs.py mocktest`. Exit 0. 24 run files read. |
| 11 | solution.md §6, compare.py | OFFLINE | PASS (with a display issue) | `LAB9_MOCK=1 python compare.py mocktest after_mock`. Exit 0. See finding B. |
| 12 | solution.md §4, labels.py (HUMAN list) | OFFLINE | PASS | Imported. 20 labels, same length as ITEMS. |
| 13 | starter.md S2, agent_under_test.py | LIVE | SYNTAX OK | `py_compile` passed. All 9 names from claude_agent_sdk import. `AssistantMessage` has `message_id`. `ResultMessage` has `usage`, `total_cost_usd`, `num_turns`, `duration_ms`, `subtype`, `result`. Not executed. |
| 14 | starter.md S8, traced_run.py | LIVE | SYNTAX OK (exporter import SKIPPED) | `py_compile` passed. `trace`, `TracerProvider`, `BatchSpanProcessor`, `Status`, `StatusCode` import OK. `OTLPSpanExporter` NOT checked: package not installed. Not executed. |
| 15 | solution.md §4, calibrate.py | LIVE | SYNTAX OK (sklearn import SKIPPED) | `py_compile` passed. `sklearn` not installed, so `cohen_kappa_score` was not checked. Not executed. |

Totals: 15 Python samples. Ran offline: 12 (12 PASS, 0 FAIL). LIVE, syntax only: 3 (all compiled; 1 with its SDK names fully checked; 2 with a package missing for the name check). No sample failed.

## Checks against the text's claims

- Solution §4 code grader: raw agreement with the reference labels is 13/20. Disagreeing items are 2, 4, 6, 7, 10, 15 and 17. Kappa is 0.30. Output matched the text exactly. Kappa was computed by hand from the formula, because scikit-learn is not installed.
- Solution §4 labels: 20 labels, same order as the 20 items.
- Solution §5 harness: 24 records (8 tasks x 3 trials), as the lab requires.

## Failures

None. No command failed and no import failed in the OFFLINE or syntax checks.

## Findings (not failures, but worth a look)

A. Mock harness reports 0/24 accuracy by construction. In mock mode `judge_reason` returns "skipped". The harness sets `passed = code_pass and verdict == "pass"`, so no mock trial can pass. The run completes, but the "Accuracy 0/24" line does not measure the agent. The lab's "fix the plumbing for free" step is still valid. Output: `Accuracy (both graders): 0/24 trials passed`, `category by code: 18/24`, `reason by judge: 0/24`, `Judge verdicts: {'skipped': 24}`.

B. compare.py truncates values with `{x!s:>12.12}`. Small floats print in scientific notation, and the 12-character cut hides the exponent. Output shows `latency median s 6.3145998865` for a median of about 6.3e-06 s. The table is misleading for latency values under 1 s.

C. Mock latencies are microseconds, so the p95 and median figures are not meaningful for mock runs. This is expected and not a bug in the lab.

D. analyse_runs.py printed `step budget for mocktest: None`. This is correct, because the mock run had no passing trials, and `step_budget` returns None when the passing list is empty.

## Not checked

- Every LIVE sample: starter S2 (agent_under_test.py), starter S8 (traced_run.py), solution §4 (calibrate.py). None was run. Their results are syntax and import-name checks only.
- The judge's live branch in graders.py and the live path of harness.py (`LAB9_MOCK` unset).
- Attribute-level checks on OpenTelemetry (`OTLPSpanExporter`) and on `calibrate.py` (`sklearn`), because those packages are not installed.
- The starter S8 collector YAML and Docker command. These are not Python, and Docker was not run.
- `debug.md` (no such file in this folder).
