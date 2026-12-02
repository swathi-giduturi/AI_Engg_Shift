# 5.3 Build an MCP server: code check

**Date:** 2026-11-27
**Python:** 3.12.13 (checker venv)
**Packages checked:** mcp 2.3.0, pydantic 2.14.4, pytest 9.2.0 (installed, not changed)
**Scope:** every Python code block in lab.md, lesson.md, exercise.md, debug.md and solution.md of this folder. The folder was not edited.

**LIVE samples were not executed.** This topic has no Python sample that needs the Claude API, a paid API, a cloud account or Docker, so no LIVE sample existed to run. Claude Code steps, the MCP Inspector (`npx`) steps and `check_errors.sh` (bash, not Python) were not run.

Working files: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_05-mcp_5.3-build-mcp-server/`

Method: files written from the code blocks into `lab/`, `solution/` and `debug/`. Scripts were run with the checker venv. Servers were also run through the MCP Python SDK stdio client (`harness.py`), so tool results are real protocol results, not guesses.

## Results per sample

| # | Source (file:line) | Section | Class | Result | Note |
|---|---|---|---|---|---|
| 1 | lab.md:83 `ticket_api.py` | Lab step 1 | OFFLINE | PASS | Imports nothing from mcp |
| 2 | lab.md:115 `try_api.py` | Lab step 1 | OFFLINE | PASS | Output: T-1001 dict, two open tickets, `not found: T-9999` as the text says |
| 3 | lab.md:150 `server.py` (step 2) | Lab step 2 | OFFLINE | PASS | Run as the full `server.py`. Started over stdio with no ImportError. Stdin was closed, so it exited 0 on EOF. It did not stay running |
| 4 | lab.md:259 `search_tickets` | Lab step 5 | OFFLINE | PASS | In the full `server.py`. Schema and results checked through the protocol harness |
| 5 | lab.md:322 return-instead-of-raise | Lab step 7 | OFFLINE | SKIPPED | Fragment: a deliberate one-line break, not a file |
| 6 | lab.md:414 `print("tickets server starting")` | Lab step 12 | OFFLINE | SKIPPED | Fragment. The print effect was run as row 20 |
| 7 | lesson.md:125 `MCPError` raise | Lesson 3.5 | OFFLINE | SKIPPED | Fragment (uses an undefined `title`). Imports checked: `from mcp import MCPError` and `from mcp.types import INVALID_PARAMS` both import OK |
| 8 | lesson.md:325 `ticket_api.py` | Lesson 5 part 1 | OFFLINE | PASS | Same text as lab.md:83 |
| 9 | lesson.md:368 `server.py` part 2 | Lesson 5 part 2 | OFFLINE | PASS | Run as part of the combined `lab/server.py` |
| 10 | lesson.md:428 `search_tickets` and run block | Lesson 5 part 3 | OFFLINE | PASS | Run as part of the combined `lab/server.py` |
| 11 | exercise.md:49 starter data | Exercise, starter | OFFLINE | SKIPPED | Fragment (top of `build_api.py`). Same lines run inside row 13 |
| 12 | exercise.md:146 `check_api.py` | Exercise check 1 | OFFLINE | FAIL | 19 of 20 lines PASS. Check 2b fails. See failure 1 |
| 13 | solution.md:30 `build_api.py` | Solution A.1 | OFFLINE | PASS | All 12 API checks in row 12 pass |
| 14 | solution.md:104 `server.py` | Solution A.2 | OFFLINE | PASS | Protocol harness: 13 calls gave the expected result, see below |
| 15 | solution.md:383 fix 1 (`logger.info` in `__main__`) | Solution B.2 | OFFLINE | SKIPPED | Fragment. Applied in row 18 |
| 16 | solution.md:401 fix 2 (`raise ToolError` in `get_order`) | Solution B.3 | OFFLINE | SKIPPED | Fragment. Applied in row 18 |
| 17 | solution.md:417 fix 3 (try/except in `delivery_estimate`) | Solution B.4 | OFFLINE | SKIPPED | Fragment. Applied in row 18 |
| 18 | solution.md B.2 to B.4 combined (`debug/fixed_server.py`) | Solution B (fixed version) | OFFLINE | PASS | Runs. The three symptom checks give the expected results, see below |
| 19 | debug.md:35 `order_api.py` | Debug task | OFFLINE | PASS | Imports OK |
| 20 | debug.md:66 `buggy_server.py` | Debug task | OFFLINE | PASS | Runs. All three symptoms reproduced, see below |

Counts: 20 samples. Ran: 13 (12 PASS, 1 FAIL). Syntax only: 0. LIVE: 0. Skipped: 7 (fragments).

## Symptom and behaviour checks (real output)

**Row 14, solution server.py over the protocol.** `get_build B-2042` OK. `get_build B-9999` is_error True, own message. `get_build B-2040` is_error True after about 2 seconds, timeout message. `list_builds failed` gives B-2043, B-2042. `list_builds passed limit 1` gives B-2045. `list_builds cancelled` gives "No cancelled builds." with is_error False. `limit 21` and `status broken` are refused by the schema with is_error True. `retry B-2042` gives B-2046 running. A second retry, and retry of B-2041, are is_error True with the "Do not call retry_build again" text. `retry B-9999` is is_error True. `list_builds running` gives B-2046, B-2044. All as the exercise table says.

**Row 9 and 10, lab server.py.** `get_ticket T-9999` gives is_error True with "Error executing tool get_ticket: No ticket with ID 'T-9999'...". `search_tickets limit 500` gives is_error True: "Input should be less than or equal to 50". `status pending` gives is_error True: "Input should be 'open' or 'closed'".

**Row 20, buggy server (symptoms 1, 2, 3).**
- Symptom 1: `buggy_server.py 2>/dev/null` prints `orders server ready` on stdout. Confirmed. Note: the SDK 2.3 stdio client logged "Failed to parse JSONRPC message from server" to stderr but still connected and listed tools. So this checker did not reproduce a client-side failure. Claude Code's behaviour was not tested.
- Symptom 2: `get_order O-9999` is_error False, text "Error: no order with ID 'O-9999'...". Confirmed.
- Symptom 3: `delivery_estimate O-9999` is_error True, text "Error executing tool delivery_estimate". Confirmed. The server log holds an ERROR traceback.

**Row 18, fixed server.** `get_order O-9999` is_error True with the helpful message. `delivery_estimate O-9999` is_error True with the helpful message, with no bare "Error executing tool" text. `O-5001` calls unchanged. No stdout line before the protocol starts.

## Failures

### Failure 1: exercise.md:146 check_api.py, check 2b

- **Command:** `cd .../work/lessons_05-mcp_5.3-build-mcp-server/solution && perl -e 'alarm 60; exec @ARGV' /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python check_api.py`
- **Real output (the failing line):** `FAIL  2b server.py has no print(`
- **Exit code:** 0 (the script prints FAIL lines and does not exit non-zero)
- **Likely cause:** a false positive in the text check. The reference `server.py` line 12 has the comment `# logging writes to stderr, never use print()`. The check looks for the substring `print(`, so it matches the comment. The server has no `print()` call. The text checks are rough, as the exercise says. Fix the check, for example by matching `print(` only at the start of a statement, or by excluding comments.

## Notes

- The `harness.py` helper was edited once (a field name, `isError` to `is_error`) after the first run. Only the attribute name changed. Later runs used the corrected helper.
- Rows 15 to 17 are one-line or short edits. They are covered by row 18, not run alone.
- `lab/` and `solution/` both contain a `server.py`. They were kept in separate folders so they do not overwrite each other.

## Deepening run (2026-11-27)

**Scope:** every Python code block under a heading containing "(added 2026-11" and "deepening" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus the block named as failure 1 above (exercise.md:146, `check_api.py`). The lesson folder was not edited except this file.
**Python:** 3.12.13 (checker venv). **Packages:** mcp 2.3.0, pytest (installed, not changed). Nothing was installed. Every run had a 60 second limit and closed stdin. No port was bound, and no paid, live or cloud call was made.
**Blocks found:** 14 deepening blocks plus the 1 failure block = 15 samples. Lab steps 20 to 26 and exercise Part C have no Python fences (text and `text` blocks only), so they add nothing here. Lesson Part 10 is TypeScript and was not run.
**Working files:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.3/` (one folder per check; `results.json` holds the raw results).

**Counts:** 15 samples. Passed: 5 (run as written). Failed: 2 (one root cause, see failure 2). Assembled and passed: 3 (run inside the Part C check). Compile-only fragments: 5. Not run as a whole: the 5 fragments (they need the surrounding file, which the text does not give in full).

| Sample | Source | Method | Result |
|---|---|---|---|
| Part 4 `get_ticket_data` | lesson.md:718 | Compile only (fragment) | COMPILE-OK |
| Part 5 `ticket_chart`, `ticket_report` | lesson.md:750 | Compile only (fragment) | COMPILE-OK. Imports `Image`, `EmbeddedResource`, `TextResourceContents` load |
| Part 6 `TicketAPI.create` method | lesson.md:785 | Compile only, wrapped in a class | COMPILE-OK |
| Part 6 `create_ticket` tool | lesson.md:798 | Compile only (fragment). `ToolAnnotations` import loads | COMPILE-OK |
| Part 7 `app_lifespan` | lesson.md:832 | Compile only (fragment). Imports load | COMPILE-OK |
| Part 8 `RateLimiter` | lesson.md:874 | Import, then used through the Part C check | FAIL (failure 1) |
| Part 9 in-process test | lesson.md:911 | Assembled: Part 1 `ticket_api.py`, Parts 2 and 3 `server.py`, test as `test_part9.py` | PASS: 1 passed |
| Part 2 refunds server | debug.md:251 | Run over stdio, stdin closed | PASS: exit 0 |
| Part 2 refunds test client, broken | debug.md:295 | Run beside the server | PASS: the output matches the text. The duplicate refund (R-0002) reproduces, as a debug task should |
| A.6 `start` method | solution.md:375 | Compile only, wrapped in a class; also assembled into `build_api.py` below | COMPILE-OK; used in the assembled run |
| A.6 imports | solution.md:396 | Assembled into `server_plus.py` | PASS in the assembled run |
| A.6 `BuildData` and tools | solution.md:405 | Assembled into `server_plus.py` | PASS in the assembled run (5 of 6 tests, see failure 2) |
| A.6 Part C tests | solution.md:470 | Run with pytest, as written | FAIL: 1 failed, 5 passed (failure 2) |
| Part C tests, with the lab's `ToolError` import added to `limiter.py` | solution.md:470 | Same files, one import line added in a scratch copy | PASS: 6 passed |
| Part 2 fix (`create_refund` body) | solution.md:676 | Spliced into the refunds server copy, then run with the test client | PASS: prints `R-0001` twice and `list_refunds` shows one line. Matches the Proof output |
| Exercise check 1 (`check_api.py`) | exercise.md:146 | Run with A.1 `build_api.py` and A.2 `server.py` | PASS: 19 PASS lines, no FAIL. The earlier failure (check 2b) no longer occurs, because the current check matches only `print(` at the start of a line. Not a code fix, so the text check is unchanged |

**Import checks (mcp 2.3.0):** every import named in the fragments loads with no traceback: `ToolAnnotations` (from `mcp.types`, the path the lesson asks you to verify), `Image`, `Context` and `MCPServer`, `EmbeddedResource`, `TextResourceContents`, `ToolError` from `mcp.server.mcpserver.exceptions`, `MCPError`, `INVALID_PARAMS`.

## Failures

### Failure 1: lesson.md:874 (Part 8 `RateLimiter`), missing import

- **Command:** the class as written, used by the Part C test (solution.md:470). `pytest -q test_server_plus.py` with `limiter.py` copied from lesson.md:874.
- **Real output:** `NameError: name 'ToolError' is not defined` at `limiter.py:18`, raised on the third call instead of the expected `ToolError`. The test expects `ToolError`, so the test fails.
- **Cause:** the lesson block raises `ToolError` but does not import it. The lab's version (lab.md around line 1096) imports it: `from mcp.server.mcpserver.exceptions import ToolError`.
- **Suggested fix (not applied; the lesson was not edited):** add that import line to the lesson.md:874 block. With it added in a scratch copy, the Part C test gives `6 passed`.

### Failure 2: solution.md:470 (A.6 Part C test), same cause

- **Command:** `pytest -q test_server_plus.py` in the assembled Part C folder, with `limiter.py` = lesson.md:874 as written.
- **Real output:** `1 failed, 5 passed`. The failing test is `test_rate_limiter_refuses_the_third_call`, with the `NameError` from failure 1.
- **Cause:** the same missing import. Solution A.6 says `limiter.py` is "the class from lab step 24, unchanged", but the lesson copy is not the same as the lab copy.
- **Suggested fix:** either use the lab step 24 version of `limiter.py` in the solution, or add the import to the lesson block (failure 1). Both were checked in the scratch folder: `6 passed`.

| # | File:line | Sample | Symptom | Cause | Suggested fix |
|---|---|---|---|---|---|
| 1 | lesson.md:874 | Part 8 `RateLimiter` | `NameError: ToolError` on the third call; the rate-limit path never raises the intended error | Import of `ToolError` missing from the block | Add `from mcp.server.mcpserver.exceptions import ToolError` |
| 2 | solution.md:470 | A.6 Part C tests | `1 failed, 5 passed` when `limiter.py` is copied from the lesson | Same as 1. The solution's "unchanged from lab step 24" note does not match the lesson copy | Import line in the lesson block, or point the solution at the lab copy |

## Notes

- Warnings only: pytest reports `PytestDeprecationWarning` about the asyncio fixture loop scope (the installed pytest plugin). The tests pass. This is a version note, not a code failure.
- The fragments in Parts 4, 5, 6 and 7 need the lesson's full server file (`api`, `mcp`, `TicketNotFound`, and so on). They were not assembled, so they are "compile only", not "run". Only Parts 9 and the A.6 tests were run as complete files.
- Part 10 (TypeScript) was not run. It is not Python.
- Claude Code steps, the MCP Inspector (`npx`) and `check_errors.sh` were not run.
