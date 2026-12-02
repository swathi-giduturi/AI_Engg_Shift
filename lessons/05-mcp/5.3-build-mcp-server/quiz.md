# 5.3 Quiz — build an MCP server that offers tools

18 questions, from easy to hard (questions 11 to 13 were added 2026-11 for the Inspector, questions 14 to 18 on 2026-11-27 for the deepening). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 14 out of 18, with questions 6 to 18 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** An MCP server can offer three kinds of thing. Name them, and say which one this lesson is about.

**2. (easy)** You put `@mcp.tool()` above a Python function. Which three parts of the function does the SDK read, and what does each become in the tool definition?

**3. (easy)** Look at this signature.

```python
@mcp.tool()
async def search_tickets(
    status: Literal["open", "closed"],
    limit: Annotated[int, Field(ge=1, le=50)] = 10,
) -> str:
```

Which parameters are in the schema's `required` list, and why?

**4. (easy)** True or false: "On a stdio server, `print()` is fine for a quick debug line, as long as you remove it before release." Explain.

**5. (medium)** For the signature in question 3, say what `Literal["open", "closed"]`, `ge=1` and `le=50` each become in the JSON schema. Then say what happens, step by step, when a model calls the tool with `limit` set to 500.

**6. (medium)** What is wrong with this branch, and what does the caller see because of it? Write the corrected line.

```python
    except TicketNotFound:
        return f"Error: ticket {ticket_id} not found"
```

**7. (medium)** In the Python SDK a tool can fail in three ways, depending on what your code does. For each of the three, say what the caller gets and what the server logs.

**8. (medium)** This command is rejected. Find the two things wrong with it and write a corrected command.

```bash
claude mcp add --env TICKETS_MODE=demo tickets uv run server.py
```

**9. (hard)** A tool has the parameters `status: Literal["open", "closed"]`, `limit: Annotated[int, Field(ge=1, le=50)] = 10` and, in a second tool, `ticket_id: str`. For each input below, say whether Layer 1 (the schema) or Layer 2 (your code) must catch it, and why.

- a) `limit` = 0
- b) `status` = "pending"
- c) `ticket_id` = "T-9999", which does not exist
- d) no `status` at all

Then explain what the model receives if case c is not handled in your code.

**10. (hard)** A colleague adds this tool to a shared server and registers the server in the project's `.mcp.json`.

```python
@mcp.tool(annotations=ToolAnnotations(read_only_hint=True))
async def dump_tickets() -> str:
    """Tickets."""
    tickets = await api.all()          # about 5,000 tickets with full text
    return "\n".join(str(t) for t in tickets)
```

They say: "It is marked read-only, so it is safe, and the model can filter the result itself." Give four separate problems with the tool or the claim. For each, name the fact from the lesson that supports you.

---

## Questions 11 to 13 — debugging with the MCP Inspector (added 2026-11)

**11. (medium)** You run `npx @modelcontextprotocol/inspector uv run server.py` and the page cannot connect. A friend says "just open `localhost:6274`". What is wrong with that advice? Name two other safety defaults of the Inspector and the reason behind them.

**12. (medium)** In CLI mode, `tools/call` for `get_ticket` with `ticket_id=T-9999` exits with code `5`. A second server, with the `except TicketNotFound` branch removed, also exits `5` for the same call. How do you tell the two apart in a script? Where do you read the reason for a non-zero exit?

**13. (hard)** Your server lists its tools fine in the Inspector, but Claude Code shows it as failed. Give the three most likely causes from the debugging guide, and say how you would test each one. Why might the Inspector hide these causes? Also say which of these three commands is written wrong, and why: (a) `npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list`, (b) `npx @modelcontextprotocol/inspector uv run server.py --cli --method tools/list`, (c) `npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/call --tool-name get_ticket --tool-arg ticket_id=T-1234`.

---

## Questions 14 to 18 — the deepening (added 2026-11-27, deepening)

**14. (medium)** For each return annotation, say what `structured_content` holds on the Python SDK: (a) `-> int` returning 17, (b) `-> TicketData` where `TicketData` is a Pydantic model, (c) `-> dict[str, int]`, (d) `-> list[str]`. Then say what the caller sees if a tool returns a value that breaks its output schema, and where you would look for the reason.

**15. (medium)** A tool `create_ticket(request_id, title)` is marked `idempotent_hint=True`. After a timeout the model retried and two tickets exist. Give two separate reasons this can happen even though the annotation is present, and say what the fix is.

**16. (medium)** A colleague says: "Invalid arguments are a JSON-RPC protocol error, the spec says so." What do the 2025-11-25 and 2026-07-28 spec pages and the Python SDK say? Why did an older page seem to disagree? Which kinds of failure are still protocol errors?

**17. (hard)** A tool needs a database pool, and you want a per-request id in the log. Say where you create the pool and how the tool reaches it, how the SDK finds the `ctx` parameter, whether `ctx` is part of the input schema, and why a helper function called by the tool cannot simply declare its own `ctx` parameter. What does a bare `Context` (no `[AppContext]`) type the lifespan object as?

**18. (hard)** Your server will have 60 tools, all registered by one team. Give four separate design problems from the lesson. Include one about names, one about the tool list itself, and one about how tools are chosen. For the limiter you plan to add, explain the difference between a rate limit and a concurrency cap, and say which one `asyncio.Semaphore` is.

---
---

## Answers

**1.** Resources (file-like data a client can read), tools (functions the model can call, with user approval) and prompts (pre-written templates). This lesson is about tools. — Lesson 3.1.

**2.** The function name becomes the tool name. The docstring becomes the description the model reads. The type hints on the parameters become the input schema, a JSON Schema. — Lesson 3.2.

**3.** Only `status`. A parameter with no default goes in `required`. `limit` has the default `10`, so it is optional. — Lesson 3.3.

**4.** False. A stdio server sends its protocol messages on standard output. `print()` writes to standard output too, so the line lands in the middle of the JSON-RPC messages. The docs say this "will corrupt the JSON-RPC messages and break your server". It breaks the server while you are debugging, not only after release. Use `logging.getLogger(__name__)` and `logger.info(...)`, which write to standard error. — Lesson 3.6, mistake 1.

**5.** `Literal["open", "closed"]` becomes an enum with the two values. `ge=1` becomes `minimum: 1`. `le=50` becomes `maximum: 50`. With `limit` 500: the client sends `tools/call`; the SDK checks the arguments against the type hints; the check fails; the caller gets a tool error such as "Input should be less than or equal to 50"; your function does not run; the model can read the message and try again with a valid value. — Lesson 3.3, section 4 steps 5 and 6.

**6.** It returns an error message as a normal result. A returned string is a success, so the result arrives with no error flag and the caller cannot tell it from real ticket data. The docs advise never to `return` an error message from a tool. Corrected:

```python
    except TicketNotFound:
        raise ToolError(f"No ticket with ID {ticket_id!r}. IDs look like T-1001. "
                        "Call search_tickets to find valid IDs.")
```

A full answer also improves the message: it says what a valid ID looks like and what to do next. — Lesson 3.5, mistakes 2 and 4.

**7.**
- `raise ToolError("...")`: the caller gets a result with `is_error=True`, and your message, prefixed with the tool name, is in `content`. The server logs it at INFO level with no traceback.
- `raise MCPError(...)`: the whole `tools/call` fails with a JSON-RPC error, and the model sees no result. The `code`, `message` and `data` are forwarded unchanged.
- Any other exception escapes: the caller gets a result with `is_error=True` and only the text "Error executing tool <name>". The full traceback is logged at ERROR level, and the details stay hidden from the client.

— Lesson 3.5.

**8.** First, the server name comes directly after `--env`, so the CLI reads `tickets` as another `KEY=value` pair and rejects it. Put another option between them. Second, the `--` that separates Claude's options from the server command is missing. Corrected:

```bash
claude mcp add --env TICKETS_MODE=demo --transport stdio tickets -- uv run server.py
```

— Lesson section 8, mistakes 8 and 9 (and the `--env` and `--` notes in section 5 and section 6).

**9.**
- a) Layer 1. `ge=1` is a `minimum` in the schema, and the SDK refuses 0 before the function runs.
- b) Layer 1. "pending" is not in the enum.
- c) Layer 2. "T-9999" is a well-formed string. The schema checks shape, not truth, and only your code and the API know which tickets exist.
- d) Layer 1. `status` has no default, so it is required.

If case c is not handled, the API's exception (or a `KeyError`) escapes from your function. The SDK treats it as a crash, so the model receives only "Error executing tool <name>" and has nothing to act on. The traceback is in the server log. — Lesson 3.4, 3.5, mistakes 3 and 6.

**10.** Any four of these.

- **Annotations are hints, not security.** `read_only_hint` enforces nothing. The spec says clients MUST treat annotations as untrusted unless they come from trusted servers. "Marked read-only" does not make a tool safe. — Section 8, mistake 13.
- **The output is far too large.** Claude Code warns at 10,000 tokens, has a default maximum of 25,000 tokens, and saves a successful text result over 50,000 characters to a file, giving the model a file path message. So the model will not get the tickets to filter. — Section 8, mistake 12 (output limits are in section 6).
- **There is no `limit` and no filter argument.** Production tools return short, filtered results and take a `limit` with an upper bound. — Section 8, mistake 12.
- **The docstring is one word.** The docstring is the description the model reads. "Tickets." does not say what the tool does or when to use it, so the model may pick it wrongly or never. — Section 8, mistake 7.
- **`str(t)` returns every field of every ticket.** The spec says servers MUST sanitize tool outputs. Return only the fields the model needs. — Section 1, section 6.
- **It is shared through the project scope with no access control.** `.mcp.json` gives the server to everyone on the project, and the spec says a server MUST implement access controls and rate limit tool invocations. A server that exposes an internal system with no access control should not be shared. — Sections 6 and 7.
- **No timeout on `api.all()`.** A slow backend holds the call open. — Section 5, part 2.

**11.** The web command prints a URL that carries a per-launch API token. The advice skips the token, so the page cannot authenticate. Open the exact printed URL. The reason for the token: the Inspector's backend can start processes on your machine. Two other defaults: it binds `127.0.0.1` and accepts only loopback origins, and `HOST=0.0.0.0` is refused unless `DANGEROUSLY_BIND_ALL_INTERFACES=true`. `DANGEROUSLY_OMIT_AUTH=true` turns the token check off and should be used only where nothing else can reach the port. — Lesson 3.7, section 7, mistake 14.

**12.** Both exit `5`, because an escaped exception also comes back with `isError` true. The `tools/call` payload is still printed on exit `5`, so read it: the server with the missing branch prints "Error executing tool get_ticket", and the correct one prints your own message. Check the text in the script (for example, assert it does not contain `Error executing tool`). The error code on stderr (`tool_is_error`) does not separate them either. To read the reason for any non-zero exit, take the JSON line the CLI writes to stderr, for example `2>&1 | tail -1 | jq .error`, which holds `code` and `message`. — Lesson 3.7, mistakes 3 and 16.

**13.** From the debugging guide: (1) a relative path or an undefined working directory, because a client may start the server from somewhere like `/`; test by running the CLI from another folder, then with the absolute project path given to `uv`, in the form the official quickstart shows for its host config. (2) Missing environment variables, because a stdio server inherits only a limited subset; test by passing what the server needs through an `env` key and checking the registered command with `claude mcp get`. (3) A stale client: server code changes need a client restart; restart Claude Code and check `/mcp`. A fourth answer that is also fine: a `print()` that the test run did not hit. The Inspector starts your server from your own shell, with your folder and your environment, so it can hide all three. Command (b) is written wrong: `--cli` is not at the front, so it is passed to your server or ignored, and the Inspector may start in web mode. Mode flags are only recognised at the front. (a) and (c) are correct. — Lesson 3.7, section 6, mistakes 15 and 17.

**14.** (a) `{"result": 17}`: a scalar is wrapped. (b) The object itself, not wrapped, for example `{"id": "T-1001", "title": "...", "status": "open"}`. (c) The dict as an object, not wrapped (keys must be `str`; a `dict[int, float]` would fall back to the wrapper). (d) `{"result": [...]}`: lists are wrapped. A value that breaks the output schema is caught by the SDK before it leaves the server: the call returns `is_error=True` and the client sees only "Error executing tool <name>". The detail is in the server log at ERROR level. The check looks at the value, not the Python class. Better: validate in your own code first and raise a `ToolError` with a useful message. — Lesson 3.8, mistake 19.

**15.** (1) The annotation is a hint. Nothing in the SDK checks it, so it can sit on code that creates a new ticket every call. (2) The code may accept `request_id` and never use it (store it, or look it up), so a repeat is not recognised. A third answer that is also good: the description does not tell the model to reuse the same key, so the retry used a new one. The fix: look the key up and return the first result, keep the lookup and the write together, say so in the description, and write a test that calls the tool twice. Keep the hint only if it is true. — Lesson Part 6, mistakes 13 and 22.

**16.** The older 2025-06-18 page listed "invalid arguments" among protocol errors, which conflicted with the SDKs. The 2025-11-25 and 2026-07-28 pages list "Input validation errors (e.g., date in wrong format, value out of range)" under tool execution errors (`isError: true`), so the model can see them and self-correct. The Python SDK and the TypeScript SDK v2 already behaved that way. Still protocol errors: malformed requests (requests that fail the `CallToolRequest` schema), unknown tools and server errors. Example: `-32602` with "Unknown tool: invalid_tool_name". — Lesson 3.5.

**17.** Create the pool in a lifespan: an async context manager that yields one object (for example `AppContext`), passed as `MCPServer("name", lifespan=app_lifespan)`. Code before `yield` is startup, a `finally` after it is shutdown, and it runs once for the server's lifetime. The tool reads it with `ctx.request_context.lifespan_context`. The SDK finds `ctx` by its type annotation `Context`, so the name is free. `ctx` is not part of the input schema. A helper is not a registered function, so the SDK does not inject into it: pass `ctx` (or the pool) as an ordinary argument. A bare `Context` types the lifespan object as `dict[str, Any]`; `Context[AppContext]` gives the real type. The per-request id is `ctx.request_id`. — Lesson section 4, "Inside the SDK".

**18.** Any four. (1) Too many tools: selection accuracy degrades past about 30 to 50 loaded tools, and 50 tools can take 10 to 20K tokens. (2) Overlapping tools with vague names distract the model; group by service prefix and merge related steps. (3) Names must use only `A-Z a-z 0-9 _ - .`, be unique, and stay short: Claude Code adds `mcp__<server>__`, and a full name over 128 characters is a cause of missing tools in cloud sessions. (4) `MCPServer` returns the whole list in one page with no cursor, so 60 tools go out at once; paging needs the low-level `Server`. (5) The list should have a deterministic order and not vary per connection, so caches and prompt caching work; snapshot `tools/list` in a test. (6) Tool search matches names and descriptions, so write descriptions that name the data and the filters. (7) The spec requires access control and rate limiting of the server, which 60 tools multiply. A rate limit counts how many calls arrive in a time window and refuses the extra ones. A concurrency cap limits how many run at the same time and makes the others wait. `asyncio.Semaphore` is a concurrency cap. — Lesson 3.10, 3.12, "Listing, ordering and caching tools".
