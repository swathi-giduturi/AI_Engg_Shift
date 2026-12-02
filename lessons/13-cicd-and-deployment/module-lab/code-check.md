# Code check: Lab 13 module-lab

Date: 2026-11-27
Python: 3.12.13 (the scratch check venv; all runs were made from a scratch copy of the samples)
Packages used: pytest 9.2.0, mcp 2.3.0, claude-agent-sdk 0.2.189, prometheus-client 0.26.0, anthropic 2.14.0, pydantic 2.14.4, uvicorn (installed, version not read). PyYAML is not installed, so YAML files were not parsed.

Method: the Python blocks in `starter.md` and `solution.md` were copied byte-for-byte from their fences into a scratch folder. Nothing in this lab folder was edited except this file. No packages were installed. No API key was set. No Docker, git push or cloud command was run.

**LIVE samples were not executed.** `ticket_mcp/server.py` and `agent/agent.py` were only compiled and their imports checked. Nothing called the Claude API, served MCP over HTTP, or ran the agent.

## Results per sample

| # | Source (file, section) | Sample file | Class | Result | Evidence |
|---|---|---|---|---|---|
| 1 | starter.md, Part A | tests/conftest.py | OFFLINE | PASS | Used by pytest, 25 passed |
| 2 | starter.md, Part A | triage_service/spans.py | OFFLINE | PASS | Imported by service.py, span lines written to traces.jsonl |
| 3 | starter.md, Part A | fake_harness.py | OFFLINE | PASS | Plain run exit 0. PLANT_REGRESSION=1 gives gate exit 1 ("passed trials fell by 3"). FLAKE=1 gives gate exit 0 |
| 4 | starter.md, Part A | baseline.json (data) | OFFLINE | PASS | Valid JSON, loaded by gate.py |
| 5 | starter.md, Part A | incident/make_incident.py | OFFLINE | PASS | Exit 0, wrote 256 spans and the output files |
| 6 | starter.md, Part B | ticket_mcp/ticket_api.py | OFFLINE | PASS | tests/test_ticket_api.py, 4 passed |
| 7 | starter.md, Part B | tests/test_ticket_api.py | OFFLINE | PASS | 4 passed |
| 8 | starter.md, Part B | ticket_mcp/server.py | LIVE | SYNTAX OK | py_compile OK. Module imported (nothing served). mcp 2.3.0 names ToolError, TransportSecuritySettings, MCPServer and streamable_http_app resolve. Not served over HTTP |
| 9 | starter.md, Part C | agent/agent.py | LIVE | SYNTAX OK | py_compile OK. `from mcp import Client` and `from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, SystemMessage, query` resolve. Not run: list mode needs the MCP server, model mode needs the Anthropic API |
| 10 | starter.md, Part D | tests/test_gate.py | OFFLINE | PASS | 6 passed (within the 25) |
| 11 | starter.md, Part E | tests/test_logic.py | OFFLINE | PASS | 7 passed (within the 25) |
| 12 | solution.md, section 6 | gate.py | OFFLINE | PASS | Plain run exit 0. PLANT_REGRESSION exit 1. FLAKE exit 0. Model changed to claude-sonnet-5-5 gives exit 1 ("model changed") |
| 13 | solution.md, section 4 | tests/test_workflows.py | OFFLINE | PASS | 3 passed against the three workflow files as text |
| 14 | solution.md, section 7 | tests/test_policy.py | OFFLINE | PASS | 5 passed against the four policy JSON files |
| 15 | solution.md, section 8 | triage_service/logic.py | OFFLINE | PASS | 7 passed (test_logic.py) |
| 16 | solution.md, section 8 | triage_service/service.py | OFFLINE | PASS (with caveat) | See Failures, item A. /health with STANDIN=1 gave 200 "ok". With no settings it gave 503 "MCP_URL is not set". Stand-in traces were written. /metrics on port 8000 was NOT verified |
| 17 | solution.md, section 9 | incident/first_bad.py | OFFLINE | PASS | Ran on the generated traces.jsonl. Printed one line per failing trace, counts per release, and a span count |
| 18 | solution.md, section 9 | incident/grade_inc.py | OFFLINE | PASS | broken_answers.json: "0 of 5 passed", exit 1. fixed_answers.json: "5 of 5 passed", exit 0 |
| 19 | solution.md, section 9 | incident/prod-inc-001.json (data) | OFFLINE | PASS | Valid JSON |
| 20 | solution.md, section 9 | policy/*.json (4 files, data) | OFFLINE | PASS | Valid JSON, all loaded by tests/test_policy.py |
| 21 | solution.md, section 4 | .github/workflows/tests.yml | YAML | SKIPPED | Not parsed (PyYAML missing). Only the text lint in test_workflows.py ran |
| 22 | solution.md, section 5 | .github/workflows/review.yml | YAML | SKIPPED | Same as row 21 |
| 23 | solution.md, section 6 | .github/workflows/eval-gate.yml | YAML | SKIPPED | Same as row 21 |
| 24 | starter.md, Part B and E; solution.md sections 4 and 8 | Dockerfiles, compose.yaml, requirements.txt, .dockerignore, monitoring YAML | not Python | SKIPPED | Docker and Prometheus are LIVE. Pinned versions checked by hand: mcp==2.3.0, claude-agent-sdk==0.2.189 and prometheus-client==0.26.0 match the installed versions |
| 25 | starter.md, Part D; solution.md, sections 2, 5 and 6 | Shell and fragment blocks, the `server.py` tail, the paid eval-gate snippet, the `inside main()` snippet | fragment | SKIPPED | Illustrations only, not runnable scripts |

Totals: 17 Python samples. 15 OFFLINE, run: 15 passed (one with a caveat). 2 LIVE, SYNTAX OK. 0 FAIL. 0 skipped for a missing package. Pytest: 25 passed in total.

## Failures

No sample in the lab's Python code failed.

### A. Blocked run, environment issue (not a lab code fault)

- Command: `cd <work>; <venv python> triage_service/service.py` with `STANDIN=1`, run as a plain process.
- Real output: the process started, printed `starting version dev`, and then stopped there. Port 8080 never opened (`Connection refused`).
- Cause: `start_http_server(8000)` in `service.py` could not get port 8000. An unrelated process on this Mac already listens there (`/Users/coschool/Documents/Manual_2_AI_QA/.venv/bin/qa-shift`, PID 19381). That process was not touched.
- Workaround used for the check: a test wrapper in scratchpad replaced `prometheus_client.start_http_server` with a no-op, then ran the unmodified `service.py` as `__main__`. With that, `/health` returned 200 `ok` (STANDIN=1), returned 503 `MCP_URL is not set` (no settings), and the stand-in wrote trace lines.
- Still open: the metrics endpoint on port 8000 and the `agent_*` series were not checked. Run it again on a machine where port 8000 is free.

## Notes

- `ticket_mcp/server.py` and `agent/agent.py` must still be run in their containers (Compose, Milestone 2 and 7) before the lab is called working.
- `.github/workflows/*.yml` were not validated as YAML. Use a YAML parser or the GitHub workflow editor.
- `incident/out/private/` was not opened by this check, so the hidden answer stays hidden. The generator was run once without a seed.
- Scratch files are in the scratchpad coderun/work folder, not in this lab folder.
