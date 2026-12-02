# Code check: 5.1 MCP architecture

- Date: 2026-11-27
- Python: 3.12.13 (CPython, from the scratch virtual environment `.venv`, pyvenv version 3.12)
- Work folder used: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_05-mcp_5.1-mcp-architecture/`
- Files read: `lab.md`, `exercise.md`, `solution.md`, `debug.md`. `lesson.md` has no Python blocks.
- No packages were installed. No API key was set or used. No network calls were made.

**LIVE samples were not executed.** This lesson has no LIVE samples. Every runnable block uses only the standard library, a scripted "model" function, and a mock server, so each one is OFFLINE. The only LIVE-type step, lab Step 11 (`pip install "mcp[cli]"`), is optional and was not run because installs are outside this check.

## Sample results

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 1 `kinds.py` | OFFLINE | PASS | Printed `request`, `response`, `notification` in order. |
| 2 | lab.md, Step 2 `mock_server.py` | OFFLINE | PASS | Module, imported by steps 2, 3, 5, host and step 7. |
| 3 | lab.md, Step 2 `step2.py` | OFFLINE | PASS | Response `id` 1, one tool definition, `_meta` with serverInfo. |
| 4 | lab.md, Step 3 `mcp_client.py` | OFFLINE | PASS | Module, imported by step3, step5 and host. |
| 5 | lab.md, Step 3 `step3.py` | OFFLINE | PASS | Two request/response pairs (ids 1 and 2); `tool names: ['weather_current']`; text matches. |
| 6 | lab.md, Step 5 `step5.py` | OFFLINE | PASS | `code: -32022`, `data` as stated, retry works, `after retry: ['weather_current']`. |
| 7 | lab.md, Step 6 `host.py` | OFFLINE | PASS | Ten steps in the stated order; final line `The server says: Current weather in San Francisco: 68 F, partly cloudy`. |
| 8 | lab.md, Step 7 `server_stdio.py` | OFFLINE | PASS | Run through `step7.py`. The `server log:` lines appear at the top because stderr is unbuffered and stdout is piped, which the lab allows. |
| 9 | lab.md, Step 7 `stdio_transport.py` | OFFLINE | PASS | Module, used by `step7.py`. |
| 10 | lab.md, Step 7 `step7.py` | OFFLINE | PASS | Same trace as step 6 over stdio. Exit 0. |
| 11 | lab.md, Step 9 `http_view.py` | OFFLINE | PASS | Request line plus six headers, blank line, JSON body, then the one-line stdio form. |
| 12 | exercise.md, Check kit part 1 `check_exercise.py` | OFFLINE | PASS | 29 of 29 lines start with PASS, 0 FAIL. Run against the reference `mcp_check.py` from solution.md, Part A.1. |
| 13 | exercise.md, Check kit part 2 `captured_log.json` (data), run with `mcp_check.py` | OFFLINE | PASS | Output: `era: modern` and `UNKNOWN_TOOL_NAME at entry 2`. This matches the expected output in exercise.md. |
| 14 | solution.md, Part A.1 `mcp_check.py` (reference) | OFFLINE | PASS | Module used by row 12, and its command-line mode was run with row 13. The student's own `mcp_check.py` was not available, so the reference was tested. |
| 15 | debug.md, `buggy_server.py` | OFFLINE | PASS (symptoms reproduced) | Runs with the host. Its `print` to stdout produces symptom 3 once the first two faults are fixed. |
| 16 | debug.md, `buggy_host.py` | OFFLINE | PASS (symptoms reproduced) | Symptom 1 reproduced: the run hangs. The 60 second limit ended it (exit 142). The server log shows `received method=tools/list id=None` and then no reply. Symptom 2 reproduced in variant A (below). |
| 17 | solution.md, Part C.1 fixed version (three fixes applied to rows 15 and 16) | OFFLINE | PASS | Exit 0. Output contains the six expected lines from debug.md, plus one extra line `server log: looking up ticket T-1`, which solution.md predicts. |

Totals for the 15 Python script blocks (rows 1 to 11, 12, 14, 15, 16): found 15, ran 15, passed 15, failed 0, syntax-only 0, skipped 0. Rows 13 and 17 are the JSON data file and the derived fixed version, and they are counted separately above.

## Debug task: reproduction of the stated symptoms

Commands were run from the work folder with `perl -e 'alarm 60; exec @ARGV'` as the 60 second limit.

1. `buggy_host.py` as written: `server log: received method=tools/list id=None`, then no reply. The run did not finish, and the 60 second limit killed it (exit 142). This matches symptom 1.
2. Variant A (fix 1 only, the `id` counter, applied to the host): the run prints `host: discovered ['Ticket lookup']` and then `RuntimeError: server error -1: Mock: no tool named 'Ticket lookup'`. This matches symptom 2.
3. Variant B (fixes 1 and 2, the `name` from `tool["name"]`, applied to the host): the run stops with `json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)`. The server log shows `received method=tools/call id=2` and `stdin closed, exiting`, so the server did not crash. This matches symptom 3.
4. Variant C (all three fixes, including `log(...)` in place of `print(...)` in `buggy_server.py`): exit 0, output as expected.

The fixes were applied by a script that replaces the exact strings in solution.md, Part C.1, with assertions that each string occurs once. The fixed files were not made by hand.

## Failures

None. No sample failed. The debug symptoms were reproduced exactly as debug.md describes.

## Skipped or not run

- Lab Step 4 (change title to name), Step 8a (add a `print` to stdout) and Step 8b (`indent=2`): these are edits described in prose, with only a one-line fragment shown. They were treated as fragments and not run. The effect of 8a is confirmed through the debug variant B above.
- Lab Step 11 (`pip install "mcp[cli]"`): optional, needs an install, not run.
- Imports from `anthropic`, `mcp`, `claude_agent_sdk` or `pydantic`: none of the samples import these packages, so no import check was needed.

## Housekeeping

- Helper scripts written only in the scratch work area: `extract_5_1.py` (in the coderun folder), `make_debug_variants.py` and the variant folders `debug_fix1_only`, `debug_fix12`, `debug_fix123`, and `captured_log.json`, all inside the work folder. No file in the lesson folder was changed except this `code-check.md`.
- A first extraction attempt wrote a helper named `extract.py` in the coderun folder. That name may have held an earlier file, and it was replaced. The later runs used `extract_5_1.py`.
