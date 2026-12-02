# Code check: 5.8 Advanced MCP protocol

- **Date:** 2026-11-27
- **Python:** 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`)
- **Packages:** mcp 2.3.0, pydantic 2.14.4, pytest 9.2.0. No packages were installed.
- **Files checked:** `lab.md`, `lesson.md`, `exercise.md`, `debug.md`, `solution.md`
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_05-mcp_5.8-advanced-mcp-protocol/`

## Summary

- **Samples found:** 23 rows in the table below (some rows are fragments that are verified inside an assembled file). Sorted as OFFLINE 23, LIVE 0.
- **Ran:** 21 samples. **Results:** PASS 19, FAIL 2, SKIPPED 2.
- **SYNTAX OK:** 0 (no LIVE code blocks were found, so nothing needed a syntax-only check).
- **LIVE samples were not executed.** There are no LIVE code blocks in these five files. The exercise's optional stretch (a paid Claude call) is prose only, with no code block, so it is not counted.
- **Substitution:** every `uv run <file>` in the text was run as the venv Python instead (`.../coderun/.venv/bin/python <file>`). Client scripts that start their server with `StdioServerParameters(command="uv", ...)` were changed to use the venv Python path. The text's `uv run` would need `uv` to sync or install packages, which this check does not allow. Apart from that change, the code is unchanged.
- **Local servers:** the HTTP samples were run against servers on `127.0.0.1` ports 3001 and 3002 (loopback only). They were stopped afterwards.
- **Assembled files:** `lab.md` and `lesson.md` split `server.py` across steps. I assembled it from its steps. `debug_fixed.py` was assembled from the three fixes in `solution.md`, because that block is partial (it leaves out `TICKETS`, `fetch` and the imports).

## Sample table

| # | Source file and section | Sample | Type | Result | Notes |
|---|---|---|---|---|---|
| 1 | lab.md Step 1 | `ticket_api.py` | OFFLINE | PASS | Imported by `server.py` in every run |
| 2 | lab.md Steps 1, 3, 7, 10 | `server.py` (assembled) | OFFLINE | PASS | Served over stdio (through clients) and HTTP on 3001 and 3002 |
| 3 | lab.md Step 2 | `client_basic.py` | OFFLINE | PASS | Protocol `2026-07-28`, tools `['get_ticket', 'export_tickets', 'summarize_ticket']`, `is_error: False` |
| 4 | lab.md Steps 3 and 4 | `client_progress.py` | OFFLINE | PASS | Updates `(1.0, 3.0)`, `(2.0, 3.0)`, `(3.0, 3.0)`; prints `PASS progress is strictly increasing` |
| 5 | lab.md Step 4 (mutation) | `client_progress.py` against a copy with the report line reversed | OFFLINE | PASS | Expected failure reproduced: `AssertionError: progress not rising: [3.0, 2.0, 1.0]` |
| 6 | lab.md Step 5 | `bad_client.py` (callback moved to `Client(...)`) | OFFLINE | PASS | Outcome is one of the two the text allows: `TypeError: Client.__init__() got an unexpected keyword argument 'progress_callback'` |
| 7 | lab.md Step 6 | `report()` helper that uses `ctx` without receiving it | OFFLINE | SKIPPED | Not run as a separate file. The same bug is reproduced by row 17 |
| 8 | lab.md Step 7 | `client_sampling.py` (legacy, canned callback) | OFFLINE | PASS | Returns `[canned summary]`. Prints the deprecation warning the text predicts |
| 9 | lab.md Step 8 | `matrix.py` (4 cells) | OFFLINE | PASS | See the matrix below. Script runs to the end |
| 10 | lab.md Step 9 | `client_human.py` (piped stdin `y`, then `n`) | OFFLINE | PASS | `y`: returns the canned result. `n`: the denial reaches the caller as an uncaught `MCPError: Sampling request denied by the user` (exit non-zero). The text asks for this to be recorded |
| 11 | lab.md Step 10 | `two_copies.py` (ports 3001 and 3002) | OFFLINE | PASS | Legacy: the second copy returns `404 "Session not found"`. Modern: all four requests return `200` with no session id |
| 12 | lab.md Step 11 | `run(..., stateless_http=...)` | OFFLINE | SKIPPED | Not run. This is an edit to the run block only. `MCPServer.run` takes `**kwargs`, so the name was not confirmed |
| 13 | lesson.md Part 1 | `export_tickets` fragment | OFFLINE | PASS | Fragment. Verified inside the assembled `server.py` (row 4) |
| 14 | lesson.md Part 2 | `summarize_ticket` fragment | OFFLINE | PASS | Fragment. Verified inside `server.py` (row 8) |
| 15 | lesson.md Part 3 | run-block fragment | OFFLINE | PASS | Fragment. Verified by the HTTP servers in rows 9 and 11 |
| 16 | lesson.md Part 4 | `client_lesson.py` (legacy, stdio) | OFFLINE | PASS | Progress printed; sampling returns `[canned summary]` |
| 17 | debug.md | `debug_server.py` as written, with `repro.py` stdio and http | OFFLINE | FAIL | Symptoms 2 and 3 are confirmed. Symptom 1 is not as described (see the failure section) |
| 18 | debug.md and solution.md | `debug_fixed.py` (the three fixes applied), stdio and http | OFFLINE | PASS | Both print `is_error: False`, three ticket lines, updates `(1.0,3.0)`, `(2.0,3.0)`, `(3.0,3.0)` and `PASS` |
| 19 | debug.md, symptom 3 | `debug_step_ctx_only.py` (only the `ctx` fix applied) | OFFLINE | PASS | Symptom reproduced: updates come out as `3.0, 2.0, 1.0` and the script prints `FAIL`. This is the expected broken state |
| 20 | exercise.md | `bulk_api.py` (starter) | OFFLINE | PASS | Module imports; 8 open and 4 closed tickets; `TicketNotFound` raised for `B-999` |
| 21 | solution.md Part 1 | `triage_server.py` (solution code) | OFFLINE | FAIL | 18 of 19 kit checks pass on stdio and on HTTP. The one failure is the `no print(` rule (see below) |
| 22 | exercise.md | `check_exercise.py` (stdio and http) | OFFLINE | PASS | The kit runs to the end and reports `1 failure(s)`, which is the true result for row 21 |
| 23 | exercise.md R15 | `two_copies.py` against the triage server (3001 and 3002) | OFFLINE | PASS | Same pattern as row 11 |

### Matrix from row 9 (`matrix.py`)

| Transport | mode | protocol_version | Progress | Sampling result |
|---|---|---|---|---|
| stdio | auto | 2026-07-28 | 3 updates | raised `MCPError`: "Cannot send 'sampling/createMessage': this transport context has no back-channel for server-initiated requests." |
| stdio | legacy | 2025-11-25 | 3 updates | works: `[canned summary]` |
| HTTP | auto | 2026-07-28 | 3 updates | raised `MCPError` with the same text |
| HTTP | legacy | 2025-11-25 | 3 updates | works: `[canned summary]` |

The lab expects `NoBackChannelError`. The real class is `MCPError`, and the message text is the one above. Record the real text in your notes.

## Failures

### Failure 1: row 17, `debug_server.py` as written (stdio)

- **Command:** `perl -e 'alarm 60; exec @ARGV' /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python repro.py stdio`
- **Error text (first lines of the real output):**
  ```
  pydantic_core._pydantic_core.ValidationError: 1 validation error for union[JSONRPCRequest,JSONRPCNotification,JSONRPCResponse,JSONRPCError]
    Invalid JSON: expected ident at line 1 column 2 [type=json_invalid, input_value='tickets-export server ready', input_type=str]
  is_error: True
  content: ['Error executing tool export_tickets']
  updates: []
  FAIL - three updates, strictly rising, ending at 3.0
  ```
  The server log also shows `NameError: name 'ctx' is not defined`.
- **Likely cause:** the module-level `print("tickets-export server ready")` writes to stdout, which is the JSON-RPC channel over stdio. The client logs it as an invalid message. Symptom 1 in `debug.md` says the connection fails while connecting. That did **not** happen with mcp 2.3.0: the connection stayed up and the tool was called. The `NameError` (fault 2) is what made the call fail. Please correct the wording of symptom 1 in `debug.md`.

### Failure 2: row 17, `debug_server.py` as written (HTTP)

- **Command:** `perl -e 'alarm 60; exec @ARGV' <venv python> debug_server.py --http` (in a second terminal), then `... repro.py http`
- **Error text (server log):**
  ```
  ERROR    Tool 'export_tickets' raised an unexpected exception
  ...
  NameError: name 'ctx' is not defined
  ```
  The client shows `is_error: True` and `content: ['Error executing tool export_tickets']`.
- **Likely cause:** `report(i, total)` uses `ctx`, which exists only in `export_tickets`. This is fault 2 in `debug.md`, and it matches the symptom.

### Failure 3: row 21, `triage_server.py` (solution code), check `no print(`

- **Command:** `<venv python> check_exercise.py` (stdio), and `<venv python> check_exercise.py http` with the server running on 3001
- **Error text:**
  ```
  FAIL  no print( in triage_server.py
  1 failure(s)
  ```
- **Likely cause:** line 15 of the solution is the comment `# stderr only. print() would break stdio.` The kit does a plain text search for `print(`, so the comment triggers it. The exercise rule R3 says "no `print(` anywhere", so the solution fails its own rule as written. The code does not call `print`. Fix: reword the comment (for example, "writing to stdout would break stdio"). Do not weaken the kit check.

## Other observations (not failures)

- Deprecation warnings are printed by `create_message`, as the lesson predicts (`MCPDeprecationWarning`). Expected.
- `from mcp.types import ErrorData`, `ClientRequestContext`, `SamplingMessage` and `StdioServerParameters` all import without error under mcp 2.3.0.
- Fixing only the `ctx` bug reproduces symptom 3 (row 19). The fix-only-the-`print`-line case was not run.
- The exercise's optional stretch (a paid Claude call) was not run and has no code block.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md` (11 blocks), plus the two blocks named as failures in the earlier run of this file (`debug_server.py` in `debug.md`, and `triage_server.py` in `solution.md` Part 1).
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.8/` (one folder per block, with the helper files each block needs). Results are in `.../deepen/5.8/results.json`.
- **Python:** 3.12.13 venv in the scratchpad. No packages were installed. Offline only, 60 s limit per run.
- **Substitutions:** `uv run X` became the venv Python running `X`. Port 8000 was busy, so the MRTR client and server copy use port 3101. The `debug_server.py --http` copy uses port 3101 (not 3001). Helper files were assembled from the text. `triage_server.py` for Part B is the Part 1 code plus the B1 imports and tool, inserted above the `if __name__ == "__main__":` guard, because a tool added after `mcp.run()` would never register.

### Counts

- **Samples:** 13 (11 deepening blocks and 2 named failure blocks). Rows in the table below.
- **Ran:** 11. **Results:** PASS 11, FAIL 0.
- **Syntax only (py_compile, not run standalone):** 2. Both are fragments of longer files. Their standalone NameError is the expected result for a fragment.
- **Not run:** 0 blocks. The check kit's HTTP mode (`check_exercise.py http`, which needs a server on 3001) was not run. The stdio mode was run.
- **LIVE samples:** 0. Nothing called a paid or live API.

### Sample table

| # | Source and section | Sample | Type | Result | Notes |
|---|---|---|---|---|---|
| 1 | lesson.md L636, Part 6 (deepening) | `mrtr_server.py` as written | OFFLINE | PASS | stdio default; exit 0 with stdin closed. The text gives no printed output |
| 2 | lesson.md L683, Part 7 (deepening) | `client.py` against a copy of the server on port 3101 (HTTP) | OFFLINE | PASS | Prints `protocol: 2026-07-28`, the elicitation line, then `deployed to staging`. The text gives no expected output. As written, the server block is stdio by default but the client targets HTTP on 8000, so the pair does not connect without a `streamable-http` run option |
| 3 | lesson.md L800, Part 9 (deepening) | `cache_hints` fragment | OFFLINE | SYNTAX OK | Fragment. py_compile passes. Standalone `NameError: CacheHint` |
| 4 | cheatsheet.md L149, 6b (deepening) | `deploy` fragment | OFFLINE | SYNTAX OK | Fragment. py_compile passes. Standalone `NameError: Context` |
| 5 | debug.md L143 and L184, Part B broken | `debug_state.py` (broken) with `repro_state.py` | OFFLINE | PASS | Output matches symptoms 4 to 6: `forged state: ACCEPTED, role = admin`, `bob adds to alice's basket: ACCEPTED (1 items)`, `handle length: 8` |
| 6 | solution.md L394 and debug.md L184 | `debug_state.py` (fixed) with `repro_state.py` | OFFLINE | PASS | Exact match with the four expected lines in debug.md: `honest state role: viewer`, `forged state: REJECTED (malformed state)`, `handle length: 26`, `bob adds to alice's basket: REJECTED (unknown handle)` |
| 7 | solution.md L281, B2 | `guard.py` | OFFLINE | PASS | Imports and runs with no output |
| 8 | solution.md L220, B1 | imports fragment | OFFLINE | PASS | Names resolve in mcp 2.3.0 |
| 9 | solution.md L234, B1 | `close_open_tickets` fragment | OFFLINE | SYNTAX OK | Fragment. Run as part of row 10 (assembled into `triage_server.py`). Standalone `NameError` as expected |
| 10 | exercise.md L249, Part B | `check_part_b.py` against the assembled `triage_server.py` (stdio), plus `guard.py` and `bulk_api.py` | OFFLINE | PASS | 30 checks PASS, `0 failure(s)` |
| 11 | debug.md L23 (named failure), with `repro.py` at debug.md L72 | `debug_server.py` as written, stdio | OFFLINE | PASS | Fails as the text describes. Symptom 1: `Invalid JSON ... 'tickets-export server ready'`. Symptom 2: `is_error: True`, server log `NameError: name 'ctx' is not defined`. Symptom 3: ends with `FAIL`. Expected broken state |
| 12 | debug.md L23 (named failure), HTTP copy on port 3101 | `debug_server.py --http` with `repro.py http` | OFFLINE | PASS | Symptom 2 confirmed on HTTP: `is_error: True`, server log has the `NameError`. Ends with `FAIL` |
| 13 | solution.md L13, Part 1 (named failure), with `bulk_api.py` and `check_exercise.py` (exercise.md L111) | `triage_server.py` Part 1, stdio | OFFLINE | PASS | 19 checks PASS, `0 failure(s)`. The earlier `no print(` failure no longer reproduces: the comment now reads "Writing to stdout would break stdio.", with no `print(` text |

### Failures

| # | Source and section | Sample | Error | Likely cause | Status |
|---|---|---|---|---|---|
| — | none in this run | — | — | — | 0 failures |

### Earlier failures and how they stand now

- Earlier failure 1 (`debug_server.py`, symptom 1 did not match): the text now describes the `Invalid JSON` validation error and the `mcp` 2.3.0 caveat. The broken version fails as described, so it is no longer a mismatch.
- Earlier failure 2 (`debug_server.py` over HTTP, `NameError`): still reproduces as described (row 12). It is the intended bug, so it is not a failure.
- Earlier failure 3 (`triage_server.py`, `no print(` check): resolved. The solution comment was reworded (row 13 passes).
