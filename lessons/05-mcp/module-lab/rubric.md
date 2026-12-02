# Lab 5 rubric: grade yourself

Mark each item Yes, Partly or No. Be honest. A "Yes" needs proof you can show: a command output, a test run or a line in `NOTES.md`. Facts behind the items come from the `lesson.md` and `resources.md` files of topics 5.1 to 5.8 in `lessons/05-mcp/`.

## Must-have

All of these must be Yes to pass the lab.

| # | Item | Proof |
|---|---|---|
| 1 | The server has at least two tools, one resource template, one direct resource and one prompt. | Inspector tabs or `NOTES.md` list |
| 2 | Each tool, resource and prompt has a one-line reason for its building block. | `NOTES.md` |
| 3 | `search_tickets` rejects a `limit` of 500 and a bad `status`. | Check from milestone 1 |
| 4 | A missing ticket gives a tool error (tools) or the required resource error (resources), never a silent success. | Observed text in `NOTES.md` |
| 5 | The server never writes to stdout in stdio mode. | You saw a `print()` break it, then removed it |
| 6 | A slow tool reports progress that rises on every message. | Your client printed the updates |
| 7 | The server runs over stdio and over Streamable HTTP from one file. | Both runs worked |
| 8 | Over HTTP, no token gives 401 and a wrong token gives 401. | `refusal_check.py` or `curl` output |
| 9 | The token comes only from the environment. A missing variable stops the server with a clear message that has no token value. | Step 7 of milestone 5 |
| 10 | Your own client lists tools, calls tools, shows `is_error` without raising, reads a resource and gets a prompt. | Client output |
| 11 | Tests cover the three layers. `uv run pytest -q` passes. | Test run |
| 12 | You saw the leak test fail first, then pass. | `NOTES.md` |
| 13 | `NOTES.md` has the observation table, the no-session-state explanation, the sequence diagram and a risk table with at least eight rows. | `NOTES.md` |
| 14 | No real secret is in any file, test or log. | `grep` result |

## Quality items

Each is worth aiming for. Count how many you meet.

1. The mock API has no `mcp` import, so layer 1 tests need no SDK.
2. Tool descriptions say when to use the tool and what to do if the ID is unknown. They read as instructions to a model.
3. `ToolError` messages say what was wrong and what to do next. They are short.
4. `get_ticket` checks the ID shape in code before it calls the API (two layers of checking).
5. The audience check is set explicitly, not left to the default.
6. The token is compared with `hmac.compare_digest`.
7. The client has one connection per run and a timeout on every call.
8. The client log has the tool name, argument keys and duration, and no values or tokens.
9. The HTTP client has a read timeout long enough for the slow tool.
10. Each security test was seen to fail on the unfixed code before the fix.
11. The tests clean up: the HTTP subprocess is always stopped.
12. Your observations in `NOTES.md` are the real text you saw, not guesses. Where the lessons said "record what you see", you recorded it.
13. The risk table says which of the five named attacks apply to this server and which do not, with a reason.
14. The test for progress would fail if a value repeated or went down.
15. You can say in your own words why in-memory tests cannot prove authentication.

## Gaps to look for

Read your own code with these questions. A "yes" to a question means a gap. Fix it or write it down as a known gap.

### Architecture

- Does one tool do both "fetch" and "format" work that should be separate and testable?
- Is there any state kept in server memory per client? That breaks behind a load balancer on the legacy path (`5.8`, section 3.7).
- Are resources doing work that has side effects? Resources are read-only.
- Is anything a tool that should be a resource or a prompt, or the other way round? Does your `NOTES.md` reasoning match the decision rule (`5.4`, section 3.8)?
- Does the server depend on a host that shows resources and prompts? Many hosts show tools better. Do you know which of your features the model can reach on its own?
- Is the transport choice explained? stdio for local, one user. Streamable HTTP for shared use (`5.1`, section 7).
- Do you rely on a feature that the 2026-07-28 spec deprecated (sampling, roots, protocol logging)? This lab should not.
- Did you build a proxy or consent registry you do not need?

### Code

- Does any tool return an error as a string instead of raising `ToolError`?
- Can any unexpected exception escape a tool, so the model sees only "Error executing tool ..."?
- Does the ID check use `match` with `$`, which lets a trailing newline through?
- Does a helper function expect `ctx` to be injected? It is injected only into the registered function.
- Does the client read only the first page of tools?
- Is `progress_callback` passed to the right place (`call_tool`, not `Client(...)`)?
- Does the client use the client after its `async with` block ends, or open a new connection per query?
- Do tests depend on each other or on a running dev server?
- Did you use `print()` anywhere in the server?
- Are the hand-written HTTP headers consistent: `Mcp-Method` equals the body `method`, and `Accept` lists both types (`5.6`, section 3.2)?

### Security

- Does any error text, log line or `whoami` result contain the token, the `Authorization` header or the API key?
- Is an error message built from raw exception text or from long user input?
- Is the token in a file you might commit (code, `.mcp.json`, a test)? It should be `${TICKETS_DEMO_TOKEN}` or an environment read.
- Does the server bind to `127.0.0.1`? If you changed it to `0.0.0.0`, did you also set the Host and Origin allow-lists (`5.6`, section 6)?
- Is `validate_token_resource` left unset?
- Is there a rate limit? The spec says servers MUST rate limit tool invocations. If not, is it listed as a known gap (`5.7`, section 3.7)?
- Are tool outputs sanitized? The spec says MUST. Is that written down?
- Did any test or script use a real key or a real token?
- Do you treat tool results as untrusted text in milestone 8 (prompt injection through results, `5.5` section 6)?
- Is the static token described honestly as a learning shortcut: it never expires, is shared, and identifies no one (`5.6`, section 7)?
- If you ran the Inspector against the server, did you avoid `DANGEROUSLY_OMIT_AUTH` and `HOST=0.0.0.0` (`5.3`, section 7)?

### Performance

- Does a slow tool block others? Each tool is `async`. A plain `def` tool runs in a thread (`5.3`, section 3.7).
- Does every API call have a timeout, so a hung API cannot hang a request?
- Does `export_tickets` read tickets one at a time when they could be read together? Together is faster, but progress then needs care: values must still rise.
- Is progress sent too often? Both sides SHOULD rate limit (`5.8`, section 3.2). With six tickets it is fine. With thousands it is not.
- Is any result large? Claude Code warns above 10,000 tokens of output and caps at 25,000 by default (`5.3`, section 6). Does `search_tickets` have an upper limit? It does: 50.
- Does the HTTP client's default 5-second timeout cut off the slow tool?
- Does the client open one connection per query, which starts one server process each time?
- Behind a proxy, would progress be held back? The spec says servers SHOULD send `X-Accel-Buffering: no` (`5.8`, section 6). Did you note it?
- If you did milestone 8, does every request send all tool definitions? Each listed tool costs input tokens (`5.5`, section 7).

## Scoring

- All 14 must-haves Yes: pass.
- 12 or more quality items: strong.
- Any security gap you cannot explain: go back to `5.7` before you start Lab 6. Lab 6 reuses this server.
- Anything marked Partly: write one sentence in `NOTES.md` saying what you would do next.
