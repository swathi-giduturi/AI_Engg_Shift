# Code check: lessons/05-mcp/module-lab

- Date: 2026-11-27
- Python: 3.12.13 (venv: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python)
- Packages used and present: mcp 2.3.0, httpx2 2.16.2, httpx 0.29.0, pydantic 2.14.4, pytest 9.2.0, anyio 4.16.0, anthropic 2.14.0. No package was missing, so nothing was skipped for that reason. No install was run.
- Files read: lab.md, starter.md, solution.md, README.md, rubric.md, review.md. Only starter.md and solution.md hold Python code blocks. lab.md, README.md and rubric.md have no runnable Python. exercise.md, debug.md and lesson.md do not exist in this folder, so there was nothing to check for them.
- Work folder (all code written and run here): /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_05-mcp_module-lab/
- This folder was not edited.

## Results

Counts: 11 samples. OFFLINE 10 (PASS 9, FAIL 1). LIVE 1 (SYNTAX OK 1). SKIPPED 0.

| # | Source file and section | Mode | Result | What was run |
|---|---|---|---|---|
| 1 | starter.md, Starter A: ticket_api.py | OFFLINE | PASS | No `__main__`. Imported by the Starter B server, the Starter D client run and the solution test suite. |
| 2 | starter.md, Starter B: server.py | OFFLINE | PASS | Run over stdio by the Starter D client. Tools listed, `search_tickets` returned 4 open tickets, `get_ticket T-9999` returned `is_error: True`. |
| 3 | starter.md, Starter C: resources and prompt | OFFLINE | PASS | Starter C is a fragment meant to be added to Starter B. I assembled B plus C into one file and checked it in memory: tools, resource, template and prompt all listed. `stats://queue` returned JSON with MIME type application/json. Missing ticket raised an MCPError. |
| 4 | starter.md, Starter D: client.py | OFFLINE | PASS | Run over stdio against the Starter B server. Exit 0. |
| 5 | starter.md, Starter E: e_loop.py (Claude loop) | LIVE | SYNTAX OK | py_compile OK. The names `anthropic.Anthropic`, `from anthropic import Anthropic` and `mcp.types.TextContent` import. The loop itself was not run (see the note below). |
| 6 | solution.md section 2, server.py | OFFLINE | PASS | Imported by the test suite. Run over stdio by the solution client. Run over HTTP on port 8765 (see the note on the port). |
| 7 | solution.md section 2, client.py | OFFLINE | PASS | stdio, default mode: exit 0, all calls and progress 1.0 to 6.0 printed. stdio with `--mode legacy`: exit 0, same results. HTTP `--http` against the server on 127.0.0.1:8765: exit 0, `whoami` printed `alice (scopes: tickets:read)`. Without `TICKETS_DEMO_TOKEN` it exits 1 with `KeyError: 'TICKETS_DEMO_TOKEN'`, which matches the comment in the code. |
| 8 | solution.md section 2, conftest.py | OFFLINE | PASS | Used by the pytest run. |
| 9 | solution.md section 2, test_api.py | OFFLINE | PASS | 3 of 3. |
| 10 | solution.md section 2, test_server.py | OFFLINE | PASS | 7 of 7, in memory, no HTTP. |
| 11 | solution.md section 2, test_http_auth.py | OFFLINE | FAIL (environment) | As written: 2 of 3 fail on port 8000. On a copy with port 8765: 3 of 3 PASS. See the failure section. |

Suite totals:
- As written, `python -m pytest -q` in the solution folder: 11 passed, 2 failed (both in test_http_auth.py).
- On the copy with port 8765: 13 passed.

Other observations, not failures:
- The sequence diagram and the `claude mcp add` shell line in solution.md are not Python and were not run.
- `test_missing_resource_is_refused` passes. A direct check showed the exception is `mcp.shared.exceptions.MCPError` with the text "No ticket 'T-9999'". The `-32602` code was not checked. The test uses `pytest.raises(Exception)`, so it would also pass on an unrelated error.
- Running pytest prints a pytest-asyncio deprecation warning about `asyncio_default_fixture_loop_scope`. It does not fail anything.
- The solution's `test_limit_out_of_range_is_rejected` passes, so `limit` 500 comes back as a tool error (`is_error` True), not a raised protocol error.

## Failures

### 1. solution/test_http_auth.py (test_no_token_is_refused, test_wrong_token_is_refused)

- Command: `cd .../work/lessons_05-mcp_module-lab/solution && TICKETS_DEMO_TOKEN=... /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python -m pytest -q`
- Real error (from the run):
  ```
  def test_no_token_is_refused(http_server):
      r = post()
  >   assert r.status_code == 401
  E   assert 404 == 401
  E    +  where 404 = <Response [404 Not Found]>.status_code
  test_http_auth.py:55: AssertionError
  ```
  The wrong-token test fails the same way (`assert 404 == 401`).
- Likely cause: another process was already listening on 127.0.0.1:8000 when the test ran. It is PID 19381, `/Users/coschool/Documents/Manual_2_AI_QA/.venv/bin/python3 .../qa-shift`, which belongs to a different project. `wait_for_port(8000)` returned at once because the port was already open, so the tests sent requests to that process, which answered 404. The lab does not tell the learner to check that the port is free first. This is an environment conflict, not a bug in the MCP server. I did not stop that process.
- Check: on a copy with port 8000 changed to 8765 in server.py, test_http_auth.py and client.py, the same tests pass (3 passed). The good-token test also needs the port change, because the audience check compares `RESOURCE`.
- Note: the good-token test (`!= 401`) also passes against any non-401 answer. On the busy port it passed for the wrong reason.

## LIVE samples

LIVE samples were not executed. Only py_compile and name imports were done. There were no API calls, and no ANTHROPIC_API_KEY was set or used.

One deviation to report: to check the names, I ran `import e_loop` once in the starter_e folder. That runs the module top level, which builds an `anthropic.Anthropic()` object. No key was set and no network request was made. It is recorded here because the rule was not to run LIVE code.

## Changes made to the code while checking

- Copies only. The lab code was not changed. The port-8765 copy lives in the work folder under solution_port/.
- Starter C was merged with Starter B by hand, as the text tells the learner to do. The merged file is in starter_c/server.py.
- The solution has no ticket_api.py. Starter A was used for it, copied into the solution folder.
