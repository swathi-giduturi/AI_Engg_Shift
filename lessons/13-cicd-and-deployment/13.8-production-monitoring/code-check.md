# Code check: 13.8 Production monitoring

- **Date:** 2026-11-27
- **Python:** 3.12.13 (project venv in the code-runner scratchpad; `prometheus_client` 0.26.0)
- **Scope:** lab.md, solution.md, exercise.md, debug.md, lesson.md in this folder. Python blocks only. YAML blocks (Prometheus config and alert rules) were not run, because no `promtool` or Prometheus binary is installed.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_13-cicd-and-deployment_13.8-production-monitoring/`
- **LIVE samples were not executed.** This folder has no LIVE samples: no file imports `anthropic`, `mcp`, `claude_agent_sdk` or `pydantic`, and no file calls a model. So no import-name check was needed.
- **PromQL was not run.** No Prometheus binary is installed. Rule expressions were checked only by reading the series names that `/metrics` exposed.

## Results

| # | Source (file, section) | Sample | Class | Result |
|---|---|---|---|---|
| 1 | lab.md, Section 1, step 3 | `agent_service.py` (port 8000, as written) | OFFLINE | FAIL (environment): port 8000 is held by another local process (PID 19381, 127.0.0.1:8000, returns 404 for `/metrics`). See failure 1. |
| 1b | lab.md, Section 1 (port changed to 8010 in a copy only) | `agent_service_port8010.py` | OFFLINE | PASS: `/metrics` served; `agent_requests_total` rose 2, 3, 5 over about 6 seconds. |
| 2 | lesson.md, Part 1 | `lesson_agent_service.py` | OFFLINE | SKIPPED as a separate run: the file is byte-identical to the lab sample (`diff` empty), so it has the same port 8000 conflict. |
| 3 | lab.md, Section 8 (pricing snippet) | `lab_section8_pricing.py` | OFFLINE | PASS: Haiku 1200 in / 300 out = 0.00027 USD; Sonnet = 0.0054 USD. Both match the hand calculation from the listed prices. |
| 4 | lesson.md, usage snippet (about line 452) | fragment that reads an undefined `response` | n/a | SKIPPED: a one-line illustration, not a script. |
| 5 | exercise.md, `mock_model.py` | `mock_model.py` | OFFLINE | PASS: `call_model` returns `(1500, 400)` in the default mode. The `overloaded`, `bad_request`, `slow` and `costly` modes were exercised only indirectly, through `check_metrics.py`. |
| 6 | exercise.md, Check A | `check_metrics.py` run against solution.md's `summariser.py` | OFFLINE | PASS on re-run: ALL PASS, 19 checks. The first run had 2 FAILs. See failure 2. |
| 7 | solution.md, Part 1 | `summariser.py` | OFFLINE | PASS: `ValueError` for an unknown model; `handle_request` returns True; `/metrics` checks in row 6 all pass. |
| 8 | debug.md, buggy code | `buggy_service.py` | OFFLINE | PASS as a program. All 3 symptoms reproduced from `/metrics` (details below). PromQL not run. |
| 9 | debug.md, fix (solution.md fault 2 bucket line) | `buggy_service_fixed.py` (bucket fix only) | OFFLINE | PASS: p95 estimate from the buckets is 56.84 s, not 10. Faults 1 and 3 are YAML rule fixes and were not run. |

Totals: 9 Python blocks found. 7 run (`agent_service.py`, `lab_section8_pricing.py`, `mock_model.py`, `check_metrics.py`, `summariser.py`, `buggy_service.py`, `buggy_service_fixed.py`). 6 passed, 1 failed. 2 skipped (the identical lesson copy and the fragment). 0 LIVE. 0 SYNTAX OK only.

## Debug task symptoms (buggy_service.py, measured from `/metrics`)

- **Symptom 1 (raw error count):** traffic 20, error 2%, 40 s. Result: 700 requests, 17 errors (ratio 0.024). About 0.43 errors per second, so about 50 in 2 minutes, which is above the rule's threshold of 10. Confirmed.
- **Symptom 2 (default buckets):** all 700 observations are in `le="+Inf"`. `le="10.0"` has 0. Confirmed: the p95 cannot go above 10.
- **Symptom 3 (series name):** `bugsvc_cost_usd_total` exists. `bugsvc_cost_usd` does not. The rule's `bugsvc_cost_usd[10m]` selects nothing. Confirmed by `/metrics`; the PromQL "Empty query result" was not run.

## Failures

1. **`agent_service.py` as written (lab Section 1, step 3)**
   - Command: `cd <work folder> && perl -e 'alarm 8; exec @ARGV' <venv>/bin/python agent_service.py`
   - Error (first run, traceback ends in `start_http_server(8000)`, prometheus_client exposition.py line 260, `make_server` then `socketserver` `server_bind`): the bind failed because port 8000 was already in use. The last line of the traceback was cut off in my capture.
   - Likely cause: a different local process (PID 19381, `python3.1`) is listening on 127.0.0.1:8000 on this machine. This is an environment conflict, not a bug in the lab code. On a free port the same code serves metrics (see row 1b). The second attempt bound a socket on `*:8000` but `curl` to 127.0.0.1 reached PID 19381 (404), so the lab's own port could not be verified here.
   - Learner note: the lab's expected output ("nothing printed") is correct on a free port 8000.

2. **`check_metrics.py` first run (intermittent race, not a code bug in the solution)**
   - Command: `perl ... <venv>/bin/python check_metrics.py` started 3 seconds after `summariser.py`.
   - Output: `FAIL series exists: summariser_cost_usd_total`, `FAIL cost has label model`, then `2 check(s) failed`.
   - Likely cause: the first scrape happened before the first successful request. A labelled counter is exposed only after its first `.labels(...).inc()`, and that inc runs after the mock call. The service was still starting. A probe showed no cost series at about 1 second and the series present by about 2 seconds.
   - Re-run with an 8-second warm-up: ALL PASS, 19 checks. Learners should wait a few seconds after starting the service before running the check.

## Notes

- `agent_service.py` and `lesson_agent_service.py` are identical. Only one was run.
- Scratch files are in the work folder only. Nothing else in this folder was changed.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under "(added 2026-11, deepening)" sections of lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus any failure block in this file (none: this file has no code blocks).
- **Run folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.8/` (one subfolder per block, `main.py` as extracted). Python 3.12.13 from the code-runner venv. 60 second limit per run. Offline only.
- **Interpretation:** a block counts when its nearest heading carries the marker, or when it sits in a subsection of a marked section (lab.md 9.1 to 9.5 under "## 9", exercise.md B1 under "Part B", solution.md `slo_calc.py` under "Part 3"). No deepening python block exists under cheatsheet.md 7b, debug.md symptom 4 (text only), or the lesson.md 3.12 to 3.18 headings (YAML, mermaid or text only).

## Counts

| Measure | Count |
|---|---|
| Deepening Python blocks found | 9 |
| Ran and matched expected output or passed | 9 |
| Failed | 0 |
| Not run (LIVE, Docker, cloud, paid API, install) | 0 |
| py_compile only | 0 |

## Results

| # | Source (file, section) | Folder | Result |
|---|---|---|---|
| 1 | lab.md, 9.1 burn-rate arithmetic | `lab_9_1_burn_rate` | PASS: 8 lines, same as the expected text (lab.md, text block after 9.1). |
| 2 | lab.md, 9.2 quantiles across instances | `lab_9_2_quantiles` | PASS: 5 lines, same as expected. |
| 3 | lab.md, 9.3 agent-specific signals | `lab_9_3_agent_signals` | PASS: 7 lines, same as expected. |
| 4 | lab.md, 9.4 dead-man alerts | `lab_9_4_dead_man` | PASS: 3 lines, same as expected. |
| 5 | lab.md, 9.5 routing and inhibition | `lab_9_5_routing` | PASS: 5 lines, same as expected. |
| 6 | exercise.md, Part B1 `slo_calc.py` check | `exercise_B1_slo_calc` | PASS: 27 checks, ALL PASS. Run against a copy of solution.md's `slo_calc.py`, not against a learner's own file. |
| 7 | solution.md, Part 3 `slo_calc.py` | `solution_partB_slo_calc` | PASS: module only, no output, exit 0. Used as the import for row 6. |
| 8 | lesson.md, Part 6 Alertmanager webhook | `lesson_part6_alertmanager_webhook` | PASS on a copy bound to port 5055 (the block binds 5001; not run there). A POST with a test alert returned HTTP 200 and the body was printed. Server stopped by the harness after the test. |
| 9 | lesson.md, Part 7 agent-specific signals | `lesson_part7_agent_signals` | PASS: exit 0, no output. The block defines metrics and functions and calls none, and the text gives no expected output. Import-level check only. |

## Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| None | None | None | None |

## Notes

- No deepening block failed. Rows 8 and 9 are weaker checks: row 8 needed a copy on port 5055 and an injected POST, and row 9 has no expected output to compare with.
- Earlier sections of this file (the first run above) are unchanged.
