# Code check: 5.4 MCP resources and prompts

- **Date:** 2026-11-27
- **Python:** 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
- **mcp package:** 2.3.0 (the import `from mcp.server import MCPServer` and the other 5.4 imports all resolve)
- **Work folder (copies, nothing in the lesson folder was edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_05-mcp_5.4-mcp-resources-and-prompts/`
- **Files read:** lab.md, solution.md, exercise.md, debug.md, lesson.md (the folder has no starter.md)

**LIVE samples were not executed.** This topic has no Python sample that calls the Claude API or any other paid service. The lab's step 12 uses Claude Code and is a shell command, not Python, so it was not run. The MCP Inspector (`uv run mcp dev`) was not run either, because it is an interactive UI. Its rows were checked by calling the same server methods directly (list, read, get_prompt, call tool) through the Python SDK, with no client and no network.

**Deviation from the brief:** the text's `uv run python ...` commands were run with the venv Python shown above. No packages were installed.

## Summary

| Item | Count |
|---|---|
| Python blocks found (exercise 2, lab 13, lesson 3, solution 3, debug 1) | 22 |
| OFFLINE samples run | 22 |
| LIVE samples | 0 |
| PASS | 22 |
| FAIL | 0 |
| SYNTAX OK | 0 |
| SKIPPED (Python) | 0 |
| Non-Python items not executed (Inspector UI, `claude mcp add`) | 2 groups |

## Samples

| # | Source file and section | Type | Result | What was observed |
|---|---|---|---|---|
| 1 | exercise.md, Starter data (`handbook_data.py`) | OFFLINE | PASS | Imports with no mcp. 3 services, 3 runbooks, 0 ACKS. |
| 2 | exercise.md, Check 1 (`check_data.py`) | OFFLINE | PASS | Run against the reference `handbook_data.py`. 23 of 23 lines start with PASS, exit 0. |
| 3 | exercise.md, Check 2 (`import server`) | OFFLINE | PASS | Imports cleanly against the reference `server.py`. No `print(` in the file. |
| 4 | lab.md, Step 1 (`server_rp.py`, full file) | OFFLINE | PASS | Imports. `queue_stats()` returns `{"open": 2, "total": 3}`. Resource list shows `stats://queue`, MIME `text/plain`. |
| 5 | lab.md, Step 2 (`mime_type="application/json"`) | OFFLINE | PASS | Listed MIME is `application/json`. Read via the server API matches. Inspector read not run. |
| 6 | lab.md, Step 3 (`READS` counter, 2 blocks) | OFFLINE | PASS | Three list calls leave the counter at 0. Reads then give `reads` 1 and 2. |
| 7 | lab.md, Step 4 (template, applied in `server_rp_final.py`) | OFFLINE | PASS | Template listed as `tickets://{ticket_id}/detail`. Read of T-1001 gives the text in the lab. |
| 8 | lab.md, Step 5 (broken parameter name) | OFFLINE | PASS | Import fails as the text says: `ValueError: Mismatch between URI parameters {'ticket_id'} and function parameters {'ticket'}`. Exit 1 is the expected result. |
| 9 | lab.md, Step 6 (`ResourceNotFoundError` import) | OFFLINE | PASS | Import OK. |
| 10 | lab.md, Step 6 (fixed body) | OFFLINE | PASS | T-9999 raises `ResourceNotFoundError: No ticket with ID T-9999`. T-1001 returns its text. |
| 11 | lab.md, Step 7 (`safe_join` import) | OFFLINE | PASS | Import OK. Template reads of `tickets://../detail` and `tickets://%2Fetc%2Fpasswd/detail` both raise `ResourceNotFoundError: Unknown resource`. No file content returned. |
| 12 | lab.md, Step 8 (prompt import line) | OFFLINE | PASS | Import OK. |
| 13 | lab.md, Step 8 (`triage_ticket`) | OFFLINE | PASS | Three messages, roles user, user, assistant. Default focus says `priority`. Focus `customer impact` is used when given. |
| 14 | lab.md, Step 9 (missing required argument) | OFFLINE | PASS | `get_prompt` with no `ticket_id` raises `ValueError: Missing required arguments: {'ticket_id'}`. The wire code `-32602` was not seen, because no client was used. |
| 15 | lab.md, Step 10 part 1 (`review_queue(max_tickets: int)`) | OFFLINE | PASS | Fault reproduced. Default works and gives `T-1001, T-1002`. A string `"1"` raises `TypeError: slice indices must be integers or None or have an __index__ method`. |
| 16 | lab.md, Step 10 part 2 (`review_queue(max_tickets: str)`) | OFFLINE | PASS | Default gives `T-1001, T-1002`. `"1"` gives `T-1001`. `"lots"` raises `ValueError`. Run in a wrapper with the lab's imports. |
| 17 | lab.md, cumulative `server_rp_final.py` (steps 1, 2, 4, 6, 8, 10 part 2 together) | OFFLINE | PASS | Imports. Listing, template, prompt and error behaviour all match the steps above. |
| 18 | lab.md, Step 12 (`claude mcp add`, `/mcp`) | Shell, not Python | NOT RUN | Needs Claude Code, which is LIVE. Not executed. |
| 19 | solution.md, A.2 (`handbook_data.py`) | OFFLINE | PASS | Used by check 1 above, which passes 23 of 23. |
| 20 | solution.md, A.3 (`server.py`) | OFFLINE | PASS | Import OK. Listing: resource `handbook://services` (`application/json`), template `handbook://{service}/runbooks/{slug}`, tool `acknowledge_incident`, prompts `start_incident` and `handover_note`. Exercise rows 3c, 3d, 3j, 3k, 3o, 3q, 3s match the expected text. Rows 3e, 3f, 3g raise `ResourceNotFoundError`. Rows 3l and 3m raise, and 3r raises `ToolError`. Exact wire codes not observed. |
| 21 | solution.md, B.2 (fixed `returns_server.py`) | OFFLINE | PASS | Import OK. `R-999` raises `ResourceNotFoundError`. `waiting` stays 2 after reads. Default prompt says `14 days`, and `10` gives `20 days`. `soon` raises `ValueError`. The `mark_return_reviewed` tool works and gives `waiting` 1. |
| 22 | debug.md, broken `returns_server.py` | OFFLINE | PASS (symptoms reproduced) | Import OK. Symptom 1: `R-999` returns `''`. Symptom 2: `waiting` goes 2 to 0 after reading R-501 and R-502. Symptom 3: default gives `77 days`, and `10` gives `1010 days`. |
| 23 | exercise.md, Check 3 (Inspector table, rows 3a to 3s) | Inspector UI, not Python | NOT RUN (UI) | Not run as the Inspector. The server-level equivalents are covered by rows 20 and 21. |
| 24 | lesson.md, Small working example run block (`if __name__ ...`) | OFFLINE | PASS | Checked inside the combined file in row 25. |
| 25 | lesson.md, Part 1 and Part 2 combined as one `server.py` | OFFLINE | PASS | Import OK. `queue_stats` gives `{"open": 2, "total": 3}`. T-1001 detail and both triage prompt variants match the text. `T-9999` raises `KeyError`, which is the known weakness the lesson describes. `review_queue` is not in this example, which is expected. |

The 22 Python blocks are the basis of the summary. They are: exercise (2 blocks, rows 1 to 2), lab (13 blocks, rows 4 to 16, where row 6 covers two blocks and row 14 is a check with no block of its own), lesson (3 blocks, rows 24 to 25), solution (3 blocks, rows 19 to 21) and debug (1 block, row 22). Rows 3, 17 and 20 also run server files that are not separate blocks. Row 18 is a shell item and row 23 is a UI item. Neither is a Python block, and neither was run.

## Failures

None. No sample failed. The only expected error seen was the lab Step 5 `ValueError`, which the text describes.

## Notes on what was not verified

- The exact JSON-RPC codes (`-32602`, `-32603`) were not observed on the wire. The server methods were called directly, so only the Python exception types and messages were seen.
- MIME types were read from the server's listing and read methods, not from the Inspector.
- Fragment blocks (lab steps 2 to 10) were not run alone. Each was applied to its cumulative file (rows 4 to 17), which is how the lab builds the file.

## Deepening run (2026-11-27)

- **Scope:** Python code blocks under headings marked "added 2026-11, deepening" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. The heading match was case-insensitive and also took "(added 2026-11, deepening; learning prototype)" (lesson Parts 3 to 5). A literal match would have skipped those 3 blocks. debug.md and cheatsheet.md have 0 Python blocks under these headings. code-check.md names no failure blocks (its Failures section says "None"), so none were added.
- **Python:** 3.12.13, mcp 2.3.0, venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`. No packages installed. No pytest files existed, so pytest was not used. 60 s limit per run, and no run timed out. No port was bound and no paid or live call was made.
- **Where things are:** block copies in `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.4/` (b01 to b16). Standalone runs in `.../coderun/deepen/runs/<block>/`. Context builds in `.../deepen/chain_exercise/`, `.../deepen/chain_server/`, `.../deepen/lab_chain_b05|b07|b11|b13/` and `.../deepen/lesson_checks/`.

| Item | Count |
|---|---|
| Python blocks found | 16 (lesson 4, lab 9, exercise 1, solution 2, debug 0, cheatsheet 0) |
| PASS, standalone | 8 |
| PASS, in the context the text describes (see below) | 8 |
| FAIL | 0 |
| SYNTAX OK only | 0 |
| NOT RUN (Python) | 0 |
| Non-Python items not run | 1 bash one-liner (solution.md, Fix 4 `uv run python -c` check), outside the Python-block scope |

## Samples

| # | Source file and section | Standalone | Result | What was observed |
|---|---|---|---|---|
| 1 | lesson.md, Part 3 blob resource | rc 0 | PASS | Import only. The function was not called. |
| 2 | lesson.md, Part 4 prompt with resource | rc 0 | PASS | With a stub `style-guide.md`, `review_code` gives 2 user messages. |
| 3 | lesson.md, Part 5 completions | rc 0 | PASS | `py` gives `['python']`. Prefix `p` with owner `pydantic` gives `['pydantic', 'pydantic-ai']`. No owner gives `None`. |
| 4 | lesson.md, Part 6 `ctx.notify_resource_updated` | SyntaxError (`await` outside function) | PASS in context | Snippet. Wrapped in an `async def` with a stub context, it runs and prints the notice. |
| 5 | lab.md, Step 13 blob resource | NameError `mcp` | PASS in context | `placeholder_screenshot()[:6]` gives `b'GIF89a'`, matching the text. |
| 6 | lab.md, Step 14 imports | rc 0 | PASS | Import only. |
| 7 | lab.md, Step 14 completion handler | NameError `mcp` | PASS in context | `['T-1001', 'T-1002', 'T-1003']`, `['T-1002']`, `[]`. Matches the text. |
| 8 | lab.md, Step 15 paging and cache stand-in | rc 0 | PASS | Output is 7 lines and matches the text block line for line (`[3, 3, 1]` ... `upstream calls: 2`). |
| 9 | lab.md, Step 16 part 1 subscription stand-in | rc 0 | PASS | Output matches the text: `0`, `{'uri': 'board://sprint'}`, `content in notice: False`, `0`, `sprint 1: 4 tasks`. |
| 10 | lab.md, Step 16 part 2 imports | rc 0 | PASS | Import only. |
| 11 | lab.md, Step 16 part 2 `close_ticket` tool | NameError `mcp` | PASS in context | Returns `Ticket T-1002 is now closed.`, sends the notice, and the detail ends `(status: closed)`. `T-9999` raises `ToolError`. |
| 12 | lab.md, Step 17b imports | rc 0 | PASS | Import only. |
| 13 | lab.md, Step 17b `triage_with_detail` prompt | NameError `mcp` | PASS in context | Two `user` messages for `T-1001`. `T-9999` raises `ResourceNotFoundError` before any message is built, as the text says. |
| 14 | exercise.md, Part C check (`check_part_c.py`) | ModuleNotFoundError `handbook_data` | PASS in context | Run against `handbook_data.py` built from solution A.2, with `import base64` added (as C.1 asks), plus the C.1 code. Result: 27 PASS, 0 FAIL, rc 0. The text says 27. |
| 15 | solution.md, C.1 data additions | NameError `base64` | PASS in context | Needs the `import base64` the text asks for, and the Part A data. Verified through row 14. |
| 16 | solution.md, C.2 server additions | NameError `mcp` | PASS in context | Built on the A.3 `server.py`. Import OK. The logo starts `GIF89a`. Completions: `p` gives `['payments']`, slug `re` gives `['restart-workers']`, restricted `login` gives `[]`. `set_service_status('search', 'down')` works and sends the notice. A bad service and a bad status each raise `ToolError`. |

## Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| None | None | None | No block failed in its documented context. |

## Standalone runs that needed their context

These 8 blocks are fragments. The text places them inside a larger file, so they failed when run alone. They passed once run in the context the text describes.

| Block | Standalone error | Context used |
|---|---|---|
| lesson Part 6 | SyntaxError, `await` outside a function | `async def` wrapper with a stub `ctx` |
| lab Step 13, Step 14 handler, Step 16 tool, Step 17b prompt | NameError `mcp` | Stand-in base rebuilt from lab text (Step 1 `TICKETS`, Step 4 template, Step 6 fixed body, Step 8 imports) |
| exercise Part C check | ModuleNotFoundError `handbook_data` | `handbook_data.py` from solution A.2 plus `import base64` and the C.1 block |
| solution C.1 | NameError `base64` | Same as the exercise row above |
| solution C.2 | NameError `mcp` | Solution A.3 `server.py` plus C.2, with `handbook_data.py` copied in |

## Notes on what was not verified

- The lab context is a stand-in. The lab's own full `server_rp.py` was not rebuilt step by step, only the parts that the deepening fragments use. The mcp package is real. No Inspector or MCP client was used, so the handlers were called directly with a stub `Context`.
- The solution Fix 4 bash one-liner (`suggest_return_ids`) needs `returns_server.py` from solution B.2. It was not run.
- Lab Step 12 and Step 18 use Claude Code, which costs money. They were not run.
- The chain builds were run without `-I`, because `-I` drops the script's own folder from `sys.path` and these files import each other. Only files written in this run were used.
