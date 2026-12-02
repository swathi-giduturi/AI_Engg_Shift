Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 5: milestones

Read `README.md` first for setup, cost and time. You build each milestone yourself. Hints point to a lesson section. They do not give the answer. If your earlier work is not usable, `starter.md` has a fallback for each part.

Keep a file called `NOTES.md` in your project. Several checks ask you to record what you observe. Write the real text you see. Do not predict it.

Word rules:
- "Record" means write it in `NOTES.md`.
- "Check" tells you how to know the milestone works.

---

## Milestone 1: the mock API and the tools (topic 5.3)

**Build:** `ticket_api.py` and `server.py`. The API is plain Python with no `mcp` import. The server has three tools:

- `get_ticket(ticket_id)`
- `search_tickets(status, limit)`
- `whoami()`

**Requirements**

1. The mock API holds at least six synthetic tickets in memory. Calls are `async` and have a short delay. (Fallback data is in `starter.md`.)
2. The server is `MCPServer("tickets")`. Run it with `mcp.run()` for stdio when started with no flag.
3. `search_tickets` limits `status` to `open` or `closed` and `limit` to 1 to 50, with a default of 10. The limit comes from type hints.
4. `get_ticket` checks the ID shape inside your code (Layer 2), then asks the API. Put a 5 second timeout on the API call.
5. Every failure the model could fix raises `ToolError` with a short, helpful message. No `return "Error..."`.
6. The server never writes to stdout. It logs to stderr.
7. `whoami` reports who is calling. For now it may return `"local"`. Milestone 5 makes it real.

**Hints**

- Lesson 5.3, sections 3.2 to 3.6 and the Part 2 and Part 3 examples.
- Which exceptions did your code expect, and which ones should become `ToolError`? Lesson 5.3, section 3.5.
- What does the model see if an unexpected exception escapes? Lesson 5.3, mistake 3.
- What should a `ToolError` message contain and not contain? Lesson 5.3, mistake 4. Lesson 5.7, section 5, Part 1.

**Check it works**

1. `uv run mcp dev server.py` opens the Inspector (`lessons/05-mcp/5.3-build-mcp-server/lesson.md`, section 5). Or use the CLI: `npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list`.
2. The Tools tab shows an enum for `status` and a minimum and maximum for `limit`.
3. Call `search_tickets` with `limit` 500. Record whether you get a tool error or a protocol error. Record the exit code in CLI mode.
4. Call `get_ticket` with an ID that does not exist. You get a short error. Record the text. Check the Inspector Console tab shows your log line (the lesson says the default log level may hide it; record what you see).
5. Add one `print("x")`. Reconnect. Record what breaks. Remove it.

---

## Milestone 2: resources and a prompt (topic 5.4)

**Build:** add to `server.py`:

- a resource template for one ticket
- a direct resource for queue counts
- one prompt that starts triage of one ticket

**Requirements**

1. Template URI `tickets://{ticket_id}/detail`. Direct URI `stats://queue`, labelled as JSON.
2. Neither resource has a side effect.
3. A missing ticket in the template returns the error the spec requires, not an empty result and not a generic internal error.
4. The prompt takes `ticket_id` (required) and `focus` (optional). It returns a list of messages.
5. In `NOTES.md`, write one line per item: tool, resource or prompt. Say who decides when it is used, and why you chose that block. Use the decision rule from lesson 5.4, section 3.8.

**Hints**

- Lesson 5.4, section 5, Parts 1 and 2. The placeholder name must match the function parameter.
- Which exception gives `-32602` for a missing resource? Lesson 5.4, section 6, "Errors".
- What happens to the MIME type if you do not set it? Lesson 5.4, mistake 2.
- Why would "close a ticket" never be a resource? Lesson 5.4, section 3.8.

**Check it works**

1. The Inspector Resources tab lists `stats://queue`. The template appears in the template list.
2. Read `stats://queue`. It shows JSON counts with the right MIME type.
3. Read one real ticket through the template. Then read a missing one. Record the exact error text and code.
4. The Prompts tab shows `triage_ticket` with `ticket_id` required and `focus` optional. Get it with a real ID.
5. Get it with no `ticket_id`. Record what you see. The lesson says expect a `-32602` failure before your function runs (`lessons/05-mcp/5.4-mcp-resources-and-prompts/lesson.md`, section 5).
6. CLI alternative: `--method resources/read --uri ...` and `--method prompts/get --prompt-name ...` (`lessons/05-mcp/5.3-build-mcp-server/resources.md`, fact 41).

---

## Milestone 3: progress notifications (topic 5.8)

**Build:** a slow tool, `export_tickets`, that reads every ticket one at a time and reports progress.

**Requirements**

1. The tool takes the `Context` parameter. It must not appear in the tool's input schema.
2. After each ticket it reports `progress`, `total` and a short message.
3. `progress` rises on every message.
4. The tool works the same when the client passes no progress callback.

**Hints**

- Lesson 5.8, section 3.3 and Part 1.
- Lesson 5.8, mistake 1: what must be true of each `progress` value?
- Where does the callback go on the client side? Lesson 5.8, mistake 2.

**Check it works**

1. In the Inspector Tools tab, check the schema of `export_tickets` has no `ctx` field.
2. Call it with no callback. It returns the text. No error.
3. You check the updates with your own client in milestone 4.

---

## Milestone 4: your own client (topic 5.5)

**Build:** `client.py`. It connects to your server over stdio first.

**Requirements**

1. Use `Client`. Do all work inside one `async with` block.
2. List all tools. Follow `next_cursor` until it is `None`.
3. Call `search_tickets`, a missing-ticket `get_ticket`, and `export_tickets` with a progress callback. Print the progress updates.
4. Print `is_error` for each call. Show the failed call does not raise.
5. Read `stats://queue` and get the `triage_ticket` prompt. Look up the client method names on the SDK client page: https://py.sdk.modelcontextprotocol.io/client/ . Our notes confirm resource reads are `Client` methods but do not give names (`lessons/05-mcp/5.5-build-mcp-client/resources.md`, fact 3).
6. Time and log every `call_tool`: tool name, argument keys, duration. No secrets in the log.
7. Add a per-call timeout.

**Hints**

- Lesson 5.5, section 5, Parts 1 and 2.
- The server child process does not inherit your environment. Your server needs the demo token to start (milestone 5). How does the client hand it over? Lesson 5.5, section 3.3.
- For the stdio command, `sys.executable` points at the Python of your virtual environment.
- Python fields are snake_case: `input_schema`, `is_error`, `structured_content`.
- Lesson 5.8, mistake 4: when might the update list look short?

**Check it works**

1. The tool list prints all tools with schemas.
2. The missing-ticket call prints `is_error True` and your message. No traceback.
3. Progress prints values like `1.0/6.0` up to the total.
4. The log shows one line per call with a duration.
5. Break it on purpose: wrong script path. Record the error you see. Compare with lesson 5.5, mistake 1.

---

## Milestone 5: remote and authenticated (topics 5.6, 5.8, 5.1)

**Build:** make the server run over Streamable HTTP and require a bearer token. Then call it over HTTP from your client.

**Requirements**

1. A flag such as `--http` runs `streamable-http`. No flag still runs stdio.
2. The server reads the token from `TICKETS_DEMO_TOKEN`. If it is missing, the server stops with a clear error that names the variable and never prints its value.
3. A `TokenVerifier` compares tokens safely. A good token gives an `AccessToken` with a client ID and the `tickets:read` scope. Anything else gives `None`.
4. The audience check is on and set explicitly.
5. Bind to `127.0.0.1`. Do not use `0.0.0.0`.
6. `whoami` now reports the caller's client ID from the token. It never returns the token.
7. Log the tool name and client ID for each call. Never log the token or the `Authorization` header.
8. `client.py` gets an `--http` mode. It puts the token in the header on the HTTP client, with a timeout long enough for `export_tickets`.
9. Fill in this table in `NOTES.md` with what you observe. Do not predict.

| Transport | `mode` | Progress arrived? | Notes |
|---|---|---|---|
| stdio | auto | | |
| stdio | legacy | | |
| HTTP | auto | | |
| HTTP | legacy | | |

10. In `NOTES.md`, write five or six sentences: what does it mean that the 2026-07-28 server holds no session state, and what breaks on the legacy path behind a load balancer?

**Hints**

- Lesson 5.6, section 5, Parts 1 to 3. `token_verifier=` and `auth=` go together.
- Lesson 5.6, section 3.7: what is the audience check for?
- Lesson 5.6, section 3.2: the headers a hand-written request needs.
- Transport options go on `run()`, not on `MCPServer(...)` (lesson 5.8, mistake 8).
- Headers go on the `httpx2.AsyncClient`, not on `streamable_http_client` (lesson 5.6, Part 3).
- The default HTTP timeout is 5 seconds. Your slow tool needs more (lesson 5.8, mistake 9).
- `mode` is a `Client(...)` argument (lesson 5.8, Part 4).
- Lesson 5.8, sections 3.7 and 5, "Seeing no session state".

**Check it works**

1. Start the server in terminal A: `uv run server.py --http`.
2. Without a token: `curl -i -X POST http://127.0.0.1:8000/mcp`. Expect `401` and a `WWW-Authenticate` header (`lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md`, section 6). Use the port your server prints at start-up.
3. Fetch the metadata: `curl http://127.0.0.1:8000/.well-known/oauth-protected-resource/mcp`. Record what you see.
4. Write `refusal_check.py` using `httpx` with the three calls: no token, wrong token, good token. Expect 401, 401, and not 401. The good-token reply may be 200 or 400 depending on your hand-written body (lesson 5.6, "What you should see").
5. Run `client.py --http`. It lists the tools, runs `whoami` (shows the client ID) and prints progress from `export_tickets`.
6. Optional: `npx @modelcontextprotocol/inspector --server-url http://127.0.0.1:8000/mcp --transport http`. Without credentials it shows the 401. The Inspector may start an OAuth flow your local server cannot complete. Record what happens.
7. Stop the server. Start it with the variable unset. Record the error. Check it does not show a token value.
8. Draw one sequence diagram in `NOTES.md` (Mermaid or ASCII). It shows one `tools/call` of `export_tickets` over HTTP: user or script, client, the server with its verifier, the tool, and the mock API. Mark the 401 path, the bearer header, the progress notifications and the final result. Follow lesson 5.1, section 4.2 and lesson 5.6, section 4.

---

## Milestone 6: tests in three layers (topic 5.7)

**Build:** `conftest.py`, `test_api.py`, `test_server.py`, `test_http_auth.py`.

**Requirements**

1. `conftest.py` sets a fake demo token and a fake API key in the environment before the server is imported. The fakes are obvious made-up strings.
2. Layer 1: plain tests of the mock API with no MCP.
3. Layer 2: in-memory `Client(mcp, raise_exceptions=True)` tests:
   - tools are listed
   - a good call works
   - a missing ticket is a tool error
   - a bad ID shape is a tool error
   - `limit` 500 is rejected
   - progress values only rise and end at the total
   - a missing resource is refused
   - the error text never contains the fake API key
4. Layer 3: one test starts the real server over HTTP in a subprocess and asserts no token gives 401 and a wrong token gives 401. It always stops the subprocess.
5. All tests are offline and need no model and no real secret.

**Hints**

- Lesson 5.7, sections 3.2, 3.3, 4 (diagram 1) and 5, Part 2. Needs `anyio_backend` and `@pytest.mark.anyio`.
- In-memory tests have no HTTP, so no auth. Why? Lesson 5.6, mistake 2.
- Pass the fake token to the subprocess through its environment.
- A subprocess needs a moment to start. Poll until the port accepts a connection, with a deadline.
- The progress callback may run after `call_tool` returns (lesson 5.8, mistake 4).
- A test you have never seen fail proves nothing. Lesson 5.7, "The security workflow that sits on top".

**Check it works**

1. `uv run pytest -q` passes.
2. Prove the leak test works. Temporarily make the tool put the API's raw error text in the `ToolError`. The leak test must fail. Undo it.
3. Prove the progress test works. Temporarily make progress repeat a value. The test must fail. Undo it.
4. Stop the server code from checking the token (comment out `auth=` and `token_verifier=` together). The Layer 3 test must fail. Undo it.

---

## Milestone 7: security review and one fix (topic 5.7)

**Build:** a short risk table in `NOTES.md`, then fix one risk with a test written first.

**Requirements**

1. List at least eight risks for your server. Use lesson 5.7, section 6. For each: the risk, your mitigation, and whether you have a test.
2. Mark honestly what you did not cover. The spec says servers MUST rate limit and sanitize outputs (`lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md`, section 3.7).
3. Pick one risk that is still weak in your code. Write the failing test, watch it fail, fix, watch it pass.
4. Say which of the five named attacks (confused deputy, token passthrough, SSRF, mix-up, local compromise) can apply to your server and which cannot. Say why.

**Hints**

- Look at the mock API's error text and at what your tools echo back. Could a long or odd ID travel into an error message?
- Look at your logs. Does any line carry a header or a token?
- Look at the run block. Which host does it bind to?
- Lesson 5.7, section 3.8 and the attack-to-fix map in section 6.

**Check it works**

1. Your risk table has at least eight rows.
2. The new test failed before your fix and passes after it. Record both runs in `NOTES.md`.
3. `grep -rn "TICKETS_DEMO_TOKEN" .` shows the name only in `os.getenv`, `os.environ`, comments and docs. It never shows a value.

---

## Milestone 8 (optional, costs a little): Claude through your client (topics 5.5, 5.2)

Skip this milestone if you want a zero-cost lab. See `README.md`, Cost.

**Build:** a small agent loop that uses your tools from your own client.

**Requirements**

1. Set `ANTHROPIC_API_KEY` in your environment. Never write it in a file.
2. Convert each MCP tool to `name`, `description`, `input_schema`. Reject any tool name that does not match `^[a-zA-Z0-9_-]{1,128}$`.
3. Forward `result.is_error` into each `tool_result`.
4. Use the 10-turn cap. Use `claude-haiku-5-5` for practice.
5. Run two tasks, for example "Which tickets are open?" and "Summarise ticket T-9999." Watch how the model reacts to your error message.
6. Optional: connect Claude Code over HTTP (lesson 5.6, "Connecting from Claude Code"). Use a header that reads the token from your environment or a project `.mcp.json` with `${TICKETS_DEMO_TOKEN}`. Check `/mcp` for the server status.

**Hints**

- Lesson 5.5, section 5, Parts 2 and 3. Use the 2.2 loop if yours still works. If not, use fallback D in `starter.md`.
- Tool results are untrusted text. Lesson 5.5, section 6, "Trust".

**Check it works**

1. The first task makes the model call `search_tickets`.
2. The second task shows the model reading your error text and replying without a traceback.
3. A turn cap stop message appears if you set the cap to 1 and ask for something that needs two calls.

---

## Done when

- The server runs over stdio and over HTTP.
- No token gives 401 over HTTP.
- Your client lists tools, calls them, reads a resource and a prompt, and shows progress.
- `uv run pytest -q` passes, and you saw each key test fail first.
- `NOTES.md` has your observations, the table, the explanation of no session state, the diagram and the risk table.

Then open `rubric.md` and grade yourself. Read `solution.md` after that.
