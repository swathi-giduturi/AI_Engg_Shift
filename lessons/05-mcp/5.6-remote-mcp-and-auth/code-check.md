# Code check: 5.6 Remote MCP servers and authentication

## Deepening run (2026-11-27)

Scope: Python blocks under headings containing "(added 2026-11, deepening)" in `lesson.md` (4), `lab.md` (9), `exercise.md` (1), `debug.md` (1), `solution.md` (2). `cheatsheet.md` has no deepening headings, so it contributed no blocks. This file had no earlier failure list, so no extra blocks were added from it.

Environment: offline, venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv` (Python 3.12.13, mcp 2.3.0, pyjwt 2.15.1, pytest 9.2.0). No packages installed. Port 8000 was busy and was not used. The lab server ran on 127.0.0.1:8030, which was free. Each run had a 60 second limit, and none hit it. Copies of each block are under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.6/`, with `results.json` in the same folder.

### Counts

| Measure | Count |
|---|---|
| Python blocks extracted | 17 |
| Ran as written | 12 (11 PASS, 1 FAIL) |
| Ran after joining with a companion block (exercise Part C + solution gate) | 1 (PASS) |
| Not run (needs live AS, fragment, or excerpt): py_compile only | 4 |
| Supplementary checks: debug fix applied to the outage bug | 1 (PASS) |

Not run, with reasons: block 2 (`lesson.md:817`) calls a live AS at class creation, and py_compile passed. Block 3 (`lesson.md:855`) is a fragment that uses `mcp` from earlier parts, and py_compile passed. Block 4 (`lesson.md:878`) is an excerpt with top-level `async with`, and py_compile fails with `SyntaxError`, as the lesson text itself notes. Block 17 (`solution.md:697`) is a 4-line fragment, and py_compile fails with `IndentationError`.

### Failures

| # | File:line | Block | Expected (from the text) | Observed | Likely cause |
|---|---|---|---|---|---|
| 7 | `lab.md:935` | Step 18 probe, `scope_probe.py`, run against `scope_server.py` on 8030 | Read-token body "reports a tool error that mentions `notes:write`"; write-token body contains `deleted n1`; both HTTP 200 | Both HTTP 200. Write body contains `deleted n1`. Read body is a tool error (`isError: true`) with the text "Error executing tool delete_note". It does not mention `notes:write`. The `ValueError` text appears only in the server log. | The lab's wording is hedged ("depends on how the SDK wraps a tool error"), but the specific claim does not match mcp 2.3.0. Status and refusal match. Message text does not. Record the real body in `observations.md`. |

### Notes on the PASS results

- Block 5 (`lab.md:755`, step 17): output matches the 10 expected lines exactly.
- Block 6 (`lab.md:870`, step 18 server): run without tokens, it stops at startup with `RuntimeError: Missing environment variables: NOTES_READ_TOKEN, NOTES_WRITE_TOKEN`, as designed. Run with the made-up tokens, it served requests, which block 7 checked.
- Blocks 8 to 13 (`lab.md`, steps 18B to 23): each output matches the lab's "You should see" block line for line.
- Block 14 (`exercise.md:375`): data only. Combined with the reference gate (block 16), it prints `14 of 14 passed` and exits 0.
- Block 15 (`debug.md:283`, planted fault): prints `key endpoint down   401`, the symptom the bonus describes. Because the bug reproduces, the check counts as PASS.
- Supplementary (not a counted block): block 15 with the `except` order swapped, as in `solution.md` F.3, prints `good token 200 / wrong audience 401 / key endpoint down 5xx`, matching the stated post-fix output.
- Block 16 as written (`solution.md:567`) is a placeholder. It stops with `NameError: name 'SCENARIOS' is not defined` until the starter data from `exercise.md` Part C is pasted in, as E.1 says. Combined with block 14, it passes.
