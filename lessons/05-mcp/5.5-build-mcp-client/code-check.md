# Code check: 5.5 Build an MCP client

- **Date:** 2026-11-27
- **Python:** 3.12.13 (project check venv in the scratchpad, `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`)
- **Packages:** mcp 2.3.0, anthropic 2.14.0, pydantic 2.14.4, pytest 9.2.0
- **Work folder (scratch copies, nothing in the lesson folder was edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_05-mcp_5.5-build-mcp-client/`
- **Method:** every Python code block in `lab.md`, `exercise.md`, `solution.md`, `debug.md` and `lesson.md` was extracted and dedented. Blocks that depend on each other were assembled as the text says (for example the step 6 and step 7 edits to `client.py`, and the three B.3 fixes applied to `buggy_client.py`). `python` on PATH was set to the check venv so that stdio servers start with the same packages. Each command ran under a 60 second alarm. No API key was set and no API call was made.

**LIVE samples were not executed.** They were only compiled with `py_compile` and had their imported names checked. Exercise check 6, the lab's `uv run` commands, and the optional real run of `buggy_client.py` were not run.

## Results

| # | Source (file and section) | Sample | Type | Result | Notes |
|---|---|---|---|---|---|
| 1 | lab.md, Step 0 | `fallback_server.py` | OFFLINE | PASS | Runs as a stdio server; exercised by steps 1, 3, 4, 6, 7. |
| 2 | lab.md, Step 1 | `client.py` (list tools) | OFFLINE | PASS | Lists `get_ticket` and `search_tickets` with description and schema, then exits. |
| 3 | lab.md, Step 3 | `lifecycle.py` | OFFLINE | PASS | Lines 1 to 4 in order. Line 5 is `RuntimeError: Client must be used within an async context manager`. |
| 4 | lab.md, Step 4 | `call_direct.py` | OFFLINE | PASS | T-1001: is_error False. T-9999: is_error True, no raise. limit 500: is_error True, no raise. `no_such_tool`: is_error True, no raise. Both `mcp_types` and `mcp.types` imports work. |
| 5 | lab.md, Step 5 | `probe_server.py` | OFFLINE | PASS | Used by `probe_client.py` and by exercise check 5 (listing shows `probe__show_env_names`, `probe__echo`). |
| 6 | lab.md, Step 5 | `probe_client.py` | OFFLINE | PASS | Without `env=`: `LAB_SETTING` False, `ANTHROPIC_API_KEY` False. With `env=`: `LAB_SETTING` True. |
| 7 | lab.md, Step 6 | `client.py` after step 6 edit (assembled) | OFFLINE | PASS | Output is exactly the expected three lines (two tools with three keys, then the `probe.echo` ValueError). |
| 8 | lab.md, Step 7 | `client.py` after step 7 edit, `mcp.types` import | OFFLINE | PASS | Two `tool_result` dicts, with `is_error` False and True and the right `tool_use_id`. |
| 9 | lab.md, Step 7 | same, `mcp_types` import | OFFLINE | PASS | Same output as row 8. |
| 10 | lab.md, Step 8 | 2.2 loop fed by the server (`run_agent`, `main`) | LIVE | SYNTAX OK | Not run. Imported names (`anthropic.Anthropic`, `mcp.Client`, `StdioServerParameters`) exist. |
| 11 | lab.md, Step 10 | `main` with several tasks | LIVE | SYNTAX OK | Not run. |
| 12 | lesson.md, Part 1 | connect and list | OFFLINE | PASS | Lists both tools against `fallback_server.py`. |
| 13 | lesson.md, Part 2 | convert and call (functions only) | OFFLINE | PASS | Imports and defines functions. No output by design. |
| 14 | lesson.md, Part 3 | 2.2 loop fed by the server | LIVE | SYNTAX OK | Not run. `anthropic.Anthropic` exists. |
| 15 | exercise.md, R4 | `call_mcp_tool` shape | SKIPPED | SKIPPED | A two-line shape illustration with placeholders (`<a string>`), not a script. |
| 16 | exercise.md, Check kit part 1 | `fakes.py` | OFFLINE | PASS | Imported by `check_offline.py`; the check run succeeded. |
| 17 | exercise.md, Check kit part 2 | `check_offline.py` (run against the reference `bridge.py`) | OFFLINE | PASS | 29 lines starting with `PASS`, 0 `FAIL`, exit 0. The count matches solution A.2. |
| 18 | solution.md, A.1 | reference `bridge.py` | OFFLINE | PASS | Check 5 listings: `tk__get_ticket -> get_ticket`, `tk__search_tickets -> search_tickets`, and the two probe lines. Check 6 not run (LIVE). |
| 19 | debug.md, server | `inventory_server.py` | OFFLINE | PASS | Runs as a stdio server; exercised by the repro runs below. |
| 20 | debug.md, code under test | `buggy_client.py` | OFFLINE | PASS | Fails as designed, and the symptoms are reproduced (see Failures). |
| 21 | debug.md, repro | `repro.py` (with `fakes.py`) | OFFLINE | PASS | Reproduces each stated stage. |
| 22 | solution.md, B.3 | fixed client (three B.3 blocks applied to `buggy_client.py`) | OFFLINE | PASS | `repro list`: is_error False, SKU-1, SKU-2, SKU-3. `repro stock`: is_error False, `SKU-1: 12 in stock`. Matches B.4. With the token unset it stops with the clear message. No token value in the file. |

**Totals:** 22 samples. 18 OFFLINE (18 PASS). 3 LIVE (3 SYNTAX OK, none executed). 1 SKIPPED.

## Debug task: symptoms reproduced

- **As given (no `servers/` folder):** `repro.py list` and `repro.py stock` both exit 1 with `MCPError: Connection closed` during start-up. This is symptom 1, as stated.
- **With `servers/inventory_server.py` copied in:** both scenarios end with `RuntimeError: Simulated 400: tool name 'stock.check' does not match ^[a-zA-Z0-9_-]{1,128}$`. This is symptom 2, as stated.
- **Faults 1 and 2 fixed, fault 3 not (a check variant I built; the token is exported in the parent shell):** `list` gives is_error False with `SKU-1`. `stock` gives is_error True with "Stock lookups are not configured ... no INVENTORY_API_TOKEN". This is symptom 3, as stated.
- **All three fixes:** both scenarios run clean (see row 22).

## Failures

None. Every sample that was run matched what its text promises.

Two points of note:
- **`buggy_client.py` (row 20)** is meant to fail. It was classed PASS because the symptoms it should show were reproduced. Running it as written gives a traceback, and that is the expected result.
- **Lesson and lab fragments:** a few blocks in the lab are indented by three spaces because they sit inside a numbered list. They run once dedented, so the text is correct. This is an artefact of the Markdown layout, not a code fault.

## Notes

- Lab step 2 (`client.py no_such_server.py`) and `python no_such_server.py` were run as commands, not as code blocks. The client gives `MCPError: Connection closed`, and the direct run gives `can't open file`, as the text describes.
- The lab's `python -c` import checks were run: `from mcp_types import TextContent` and `from mcp.types import TextContent` both work with mcp 2.3.0.
- To check the LIVE blocks' imported names, I constructed `anthropic.Anthropic()` without a key. That makes no request.

## Deepening run (2026-11-27)

- **Scope:** every Python block under a heading that contains "added 2026-11, deepening". Found 26: `lesson.md` 9, `lab.md` 15, `exercise.md` 1 (the Part B `check_plus.py`), `solution.md` 1 (the Part C reference `bridge_plus.py`). `cheatsheet.md`, `debug.md` and `exercise.md` R4 have no Python block under a deepening heading. The `solution.md` B.3 blocks sit under an untagged heading, so they are out of scope.
- **Failure-named blocks:** none. The Failures section above says "None", so no extra block was added.
- **Python:** the check venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python` (3.12.13). `uv run` in the text was replaced by that interpreter. `uv add jsonschema` was not run, because jsonschema 4.26.0 is already in the venv.
- **Method:** each block went into its own folder under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.5/` (`bNN_*` holds the copy, `run_NN_*` holds the run with its support files). Support files (`helpers.py`, `server_a.py`, `server_b.py`, `slow_server.py`, `fallback_server.py` from lab Step 0, `fakes.py` from the check kit, `bridge_plus.py` from solution C.1) were taken from the lesson text and placed next to the blocks that import them. Each run had a 60 second limit and stdin closed. `PATH` put the venv first, so `command="python"` in the stdio examples starts the venv interpreter. `ANTHROPIC_API_KEY` was unset and `ANTHROPIC_BASE_URL` was pointed at a closed local port, so an accidental API call would fail locally. No API call was made.
- **Ports:** port 8000 was not used. The two blocks that name `localhost:8000` (lesson Part 10 and lab s20) were run with `127.0.0.1:8765`. Neither opened a connection, so no server was needed.

## Deepening run counts

| Measure | Count |
|---|---|
| Deepening Python blocks found | 26 |
| Failure-named blocks from code-check.md | 0 |
| Run with the venv interpreter | 24 |
| Ran clean, output compared with the text | 13 (0 mismatches) |
| Ran clean, no expected output in the text (definitions or server files) | 11 |
| Compiled only, not run (needs a live API) | 1 |
| FAIL | 1 |
| Blocks in the deepening set matching their expected output | 13 of 13 compared |

## Deepening run results

| # | Source (file and line) | Block | Type | Result | Notes |
|---|---|---|---|---|---|
| 1 | lesson.md:681 (Part 4 routing) | `part4_routing.py` | OFFLINE | PASS | Definitions only, rc 0, no output expected. Behaviour not exercised here. |
| 2 | lesson.md:730 (Part 5 mapping) | `part5_mapping.py` | OFFLINE | PASS | Definitions only, rc 0. |
| 3 | lesson.md:756 (Part 6 gate and validation) | `part6_gate.py` | OFFLINE | PASS | Definitions only, rc 0. `jsonschema` import works. |
| 4 | lesson.md:804 (Part 7 ask) | `part7_ask.py` | OFFLINE | PASS | Definitions only, rc 0. The `input()` call is inside a function and was not run. |
| 5 | lesson.md:850 (Part 7 client) | `part7_client.py` | OFFLINE | PASS | Definitions only, rc 0. |
| 6 | lesson.md:888 (Part 8 async model call) | `part8_async.py` | LIVE | COMPILE OK, NOT RUN | Calls `AsyncAnthropic().messages.create`. Not run, because it needs a live API. Counted under notRun. |
| 7 | lesson.md:935 (Part 9 explore function) | `part9_explore_def.py` | OFFLINE | PASS | Definitions only, rc 0. |
| 8 | lesson.md:947 (Part 9 snippet) | `part9_explore_snippet.py` | OFFLINE | FAIL | Standalone file: `SyntaxError: 'await' outside function`. The snippet is meant to sit inside `explore(client)` from row 7. Placed in that function it compiles. See the failures table. |
| 9 | lesson.md:961 (Part 10 HTTP) | `part10_http.py` | OFFLINE | PASS | Definitions only, rc 0. Port 8000 was rewritten to 8765. No connection was opened. `httpx2` 2.16.2 imports. |
| 10 | lab.md:675 (Step 11 helper) | `helpers.py` | OFFLINE | PASS | Imports and defines `list_all_tools`. rc 0. |
| 11 | lab.md:688 (Step 11 server A) | `server_a.py` | OFFLINE | PASS | Stdio server, run with stdin closed, rc 0, no output. |
| 12 | lab.md:709 (Step 11 routing) | `s11_routing.py` | OFFLINE | PASS | Output matches the text line for line (6 lines). |
| 13 | lab.md:794 (Step 11 SDK group) | `s11_group.py` | OFFLINE | PASS | Output matches the text (4 lines, including the `MCPError` line). |
| 14 | lab.md:856 (Step 12 content) | `s12_content.py` | OFFLINE | PASS | Output matches the text (8 lines). |
| 15 | lab.md:956 (Step 13 validate) | `s13_validate.py` | OFFLINE | PASS | Output matches the text (6 lines). |
| 16 | lab.md:1028 (Step 14 input required) | `s14_input_required.py` | OFFLINE | PASS | Output matches the text (23 lines, including the 3-round `RuntimeError`). |
| 17 | lab.md:1175 (Step 15 slow server) | `slow_server.py` | OFFLINE | PASS | Stdio server, run with stdin closed, rc 0, no output. |
| 18 | lab.md:1197 (Step 15 timeouts) | `s15_timeouts.py` | OFFLINE | PASS | Lines A and C match. Line B shows the real message `MCPError: Request 'tools/call' timed out`, where the text has the placeholder `<ExceptionType>: <message>`. |
| 19 | lab.md:1263 (Step 16 guard) | `s16_guard.py` | OFFLINE | PASS | The three AUDIT lines and results match in shape and value. `ts` and `seconds` differ from the illustrative numbers in the text, and that is expected. The final dict matches. |
| 20 | lab.md:1355 (Step 17 blocking) | `s17_blocking.py` | OFFLINE | PASS | Output matches the text: 2.1 s sync gap, 0.5 s async gap. |
| 21 | lab.md:1413 (Step 18 part A, stand-in) | `s18_live_list.py` | OFFLINE | PASS | Output matches the text (4 lines). |
| 22 | lab.md:1480 (Step 18 part B, SDK) | `s18_sdk.py` | OFFLINE | PASS | The first three lines match. The fourth line `listening; honored: ...` is the outcome the text says to write down. |
| 23 | lab.md:1526 (Step 19 explore) | `s19_explore.py` | OFFLINE | PASS | Output matches the text. The fallback server has no resources or prompts, so those lists are empty. |
| 24 | lab.md:1587 (Step 20 HTTP trap) | `s20_http.py` | OFFLINE | PASS | Output matches the text: the `TypeError` line and `built a transport: True`. |
| 25 | exercise.md:632 (Part B check) | `check_plus.py` (with `bridge_plus.py` from solution C.1 and `fakes.py`) | OFFLINE | PASS | 51 lines, all starting with `PASS`, no stderr. This matches the pass mark in the text. The reference solution was used, so this checks the check script, not a learner's answer. |
| 26 | solution.md:390 (C.1 reference) | `bridge_plus.py` | OFFLINE | PASS | Imports cleanly, prints nothing, as C.2 says. |

## Failures

| Source (file and line) | Block | Where | Error | Likely cause |
|---|---|---|---|---|
| lesson.md:947 (Part 9 snippet) | `part9_explore_snippet.py` | Run as a standalone file | `SyntaxError: 'await' outside function` | The snippet has top-level `await` and placeholder URIs. It is meant to go inside `async def explore(client):` (lesson.md:935). Combined that way, it compiles (checked in `check_07_combined`). Consider stating in the text that it is a fragment, or showing the function. |

## Notes

- Lesson blocks in Parts 4 to 10 are marked in the text as "Not run by the content team". They ran as definitions only, so their behaviour (routing, validation, approval, caching, HTTP headers) is not exercised by this run. The lab's Steps 11 to 20 are the runnable path, and those were run.
- The only block that calls a live API (`part8_async.py`) was compiled, not run. The lab's Step 17 (`s17_blocking.py`) uses a sleep as a stand-in and needs no API.
- Nothing was installed. Nothing in the lesson folder was edited, apart from appending this section to `code-check.md`.
- Raw per-run output: `out.txt`, `err.txt` and `rc.txt` in each `run_NN_*` folder under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.5/`. Summary JSON: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen_results2.json`.
