# 5.3 Interview questions — building an MCP server that offers tools

Eleven questions (questions 6 and 7 were added 2026-11, questions 8 to 11 on 2026-11-27 at senior level) an interviewer may ask for an agent engineering role. They map to JD lines R2 (build MCP servers that connect agents to internal systems, APIs and data sources) and P1 (experience building or deploying MCP servers).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my build-system server I ..." is stronger than a general statement.

---

## Question 1 — You need to give an agent access to an internal API. Walk me through building the MCP server.

*The interviewer may ask you to sketch the pieces.*

**A strong answer contains**

- The shape: a client class for the internal API with no MCP in it, and a thin server file whose tools call that class. The class can be tested alone.
- The server object: one `MCPServer`, and each tool is a function with `@mcp.tool()`.
- What the SDK builds from the function: the name becomes the tool name, the docstring becomes the description the model reads, the type hints become the input schema.
- Tightening the schema: `Literal` for a small set of values, `Field(ge=..., le=...)` for number ranges, `Field(description=...)` per argument. A parameter with a default is optional.
- The transport: `mcp.run(transport="stdio")` for a local server that the client starts as a command.
- How you tried it: the Inspector with `mcp dev` first, to read the real schema and call tools with good and bad input. Then `claude mcp add ... -- <command>` and a vague request to see whether the model picks the right tool.
- One honest limit of what you built: no access control or rate limit yet, which the spec requires of a server.

**A common weak answer**

"You use the SDK, decorate some functions, and it just works." This names no design decision. It does not say where the schema comes from, how the server was tested, or how it was connected. An interviewer hears someone who followed a quickstart once.

---

## Question 2 — How do you handle errors in an MCP tool?

**A strong answer contains**

- The spec has two mechanisms: a tool execution error inside a normal result with `isError` true, which the model sees, and a protocol error at the JSON-RPC level.
- In the Python SDK, what you raise decides. `ToolError` gives a result with the error flag and your message. `MCPError` fails the whole call and the model sees no result. Any other exception is treated as a crash: the client gets only "Error executing tool <name>" and the traceback is logged on the server.
- The question to choose with: could a smarter model have avoided the failure? If yes, `ToolError`.
- Never `return` an error message. A returned string is a success, and the caller cannot tell it from data.
- Catch the failures you expect (not found, timeout, a business rule) and translate each one. Do not catch everything: a real bug should stay a crash, with details hidden from the client and logged on the server.
- What a good message has: what was wrong, with the value given, and what to do next. Short, because the client cuts long error text. No stack trace, file path or secret.
- An example from your own code, such as a not-retryable message that tells the model not to try again.

**A common weak answer**

"I wrap the tool in try/except and return the error string so the model can see it." This is the exact mistake the docs warn about. A second weak answer is "the SDK catches exceptions for you", said without knowing that the model then receives only "Error executing tool" and cannot recover.

---

## Question 3 — The SDK validates tool input against the schema. So is input validation done?

**A strong answer contains**

- No. There are two layers. The schema checks shape before the function runs: required arguments, ranges, allowed values. Your code must check facts: this ID exists, this build may be retried.
- An example of a value that passes the schema and is still wrong, such as a well-formed ID that does not exist.
- What happens if Layer 2 is missing: an ordinary exception escapes and the model gets a useless generic error.
- Why to put what you can in the schema anyway: the model sees the rule in advance, the SDK refuses bad calls with a message the model can read and retry on, and you write less code.
- The wider duty: the spec says a server MUST validate all tool inputs, implement access controls, rate limit tool invocations and sanitize tool outputs. Validation is one of four.
- Annotations such as a read-only hint are hints, not security. Clients must treat them as untrusted unless the server is trusted. A rule must be enforced in code.
- Where business rules live: in the internal API's client class, so that every caller gets them, with the tool translating the outcome.

**A common weak answer**

"Yes, the type hints are the contract, so bad input never reaches my code." This quotes the docs correctly and draws the wrong conclusion. It treats a shape check as a safety check and says nothing about access control, rate limits or output.

---

## Question 4 — Your server runs fine when you start it by hand, but Claude Code cannot use it. How do you find the cause?

**A strong answer contains**

- A method, not a guess: look at the status first (`claude mcp list`, `claude mcp get <name>`, `/mcp` inside a session), then run the exact registered command by hand, then test the server alone in the Inspector.
- **stdout.** On a stdio server, standard output carries the protocol messages. One `print()` corrupts them. A healthy server started by hand prints nothing on stdout and waits. Use `logging`, which writes to standard error.
- **Paths.** A relative path in the server command works in the project folder and fails elsewhere. Use the absolute project path, and the full path to `uv` if needed.
- **The command line.** A missing `--` means the server's arguments are read as Claude options. A server name directly after `--env` is read as another `KEY=value` pair.
- **Scope.** A server added in the local scope exists only in that project. Starting Claude Code in another folder will not show it.
- **Versions.** Code copied from an older tutorial imports `FastMCP`. The current docs use `MCPServer` with SDK 2.0.0 or higher.
- **Slow start.** `MCP_TIMEOUT` sets how long Claude Code waits for a server to start.
- Where the evidence is when a tool call fails instead: the traceback in the server's log, at ERROR level.

**A common weak answer**

"I'd restart Claude Code and re-add the server." This changes things without looking at any evidence. A second weak answer is "I'd add print statements to see where it stops", which on a stdio server creates the very fault being hunted.

---

## Question 5 — When would you build an MCP server, and when would you not? What has to be true before you share one with a team?

**A strong answer contains**

- Build one when several clients or agents need the same tool for a system that no existing server covers. The tool is written once and any MCP client can use it.
- Do not build one when only one program needs the tool: a function in your own agent loop is simpler, with no extra process and no protocol. Do not build one when a maintained server for that system already exists. And tools are for actions: data to read or a ready-made prompt fits resources and prompts better.
- Before sharing: the spec's duties. Input validation, access control, rate limits and sanitized output. A server that exposes an internal system with no access control should not be shared.
- How sharing works in Claude Code: the project scope stores the server in `.mcp.json` in the project root, shared through version control. Values support `${VAR}` and `${VAR:-default}`, so no secret or machine-specific path is written in the file. Each person is asked to approve a project-scope server.
- Design for the client's limits: small, filtered results with a bounded `limit`, because Claude Code warns at 10,000 tokens and caps output; short error messages.
- A maturity note: local stdio tool servers are established. The SDK's names are still moving (version 2.x renamed the server class), so pin and check the version.
- The limit of stdio: it is local to one machine. A server for other machines needs a remote transport and authentication.

**A common weak answer**

"MCP is the standard now, so I'd always wrap everything in a server." This gives a preference with no trade-off. It ignores the cost of a second process, and it skips the question of what must be in place before an internal system is exposed to every agent on a team.

---

## Question 6 — How do you debug and test an MCP server before you connect it to a client? (added 2026-11)

**A strong answer contains**

- The MCP Inspector as the first stop: `npx @modelcontextprotocol/inspector <server command>`, no install. It needs a recent Node.js even for a Python server.
- Three clients behind one package: web (default), CLI (`--cli`), TUI (`--tui`). Mode flag first, at most one.
- What you read in the web client: the Tools tab (the schema the SDK built, call with good and bad input), the Protocol tab (raw JSON-RPC, to tell a tool error from a protocol error), the Console tab (a stdio server's stderr, where `logging` output goes). Network is for HTTP servers.
- The CLI for automation: one request per run, `--method tools/call`, `--tool-arg` or `--tool-args-json`, `--format json` with `jq`. Exit codes: `0` success, `5` tool error, `4` unreachable, `3` auth, `6` strict schema problem. On a non-zero exit, read the JSON line on stderr.
- A caveat: exit `5` does not separate your own `ToolError` from a crash, so also check the payload text.
- The order: Inspector first, then the real client. Server code changes need a client restart.
- Safety: the Inspector can start processes. Use the printed URL with the token, keep the loopback binding, and do not turn off auth on a shared network.
- An example from your own work, such as a shell script that asserts exit `5` for a bad ID.

**A common weak answer**

"I add print statements and watch the output." On a stdio server this breaks the connection. A second weak answer is "I just try it in Claude Code and see if it works", which puts a model, a cost and a different environment between you and the fault.

---

## Question 7 — A tool works in the Inspector but fails when the client launches it. What do you check? (added 2026-11)

**A strong answer contains**

- Why the Inspector can mislead: it launches the server from your own shell, with your working directory and environment (the debugging guide says that when you start a server directly from the command line, the working directory is where you run the command). A client may use an undefined working directory (for example `/` on macOS) and pass only a limited subset of environment variables.
- Check, in order: absolute paths in the registered command and in any `.env` file; variables the server needs passed through an `env` key; the exact command from `claude mcp get`, run by hand from another folder; a restart of the client after code changes.
- A way to reproduce it fast: run the Inspector CLI from a different folder and see it fail, then fix it by giving `uv` the absolute project path, in the form the official quickstart shows for its host config.
- The other known faults: `print()` on stdout, a missing `--` in `claude mcp add`, a name placed directly after `--env`, scope (local vs project vs user), startup timeout (`MCP_TIMEOUT`).
- Logs: server stderr, and the client's logs; and the point that the Inspector is the first stop but not the last.

**A common weak answer**

"It works on my machine in the Inspector, so the problem is in the client." This blames the tool that is least understood, and skips the working directory and environment differences, which are the usual cause.

---

## Question 8 — Your tool returns data that another program consumes, not only the model. How do you design the result? (added 2026-11-27, senior)

**A strong answer contains**

- Use structured output. The return type becomes the output schema, published in `tools/list`. In the Python SDK a Pydantic model, `TypedDict` or dataclass is sent as the object; `dict[str, ...]` is an object; scalars, lists and unions are wrapped as `{"result": ...}`. The text `content` still goes to the model.
- The spec side: if an `outputSchema` is declared, the server MUST return conforming `structuredContent` and the client SHOULD validate it. A tool that returns structured content SHOULD also return the JSON as a text block, for older clients. In the 2026-07-28 spec `structuredContent` can be any JSON value; in 2025-11-25 it was an object. It is not LLM "structured outputs".
- The failure mode: the SDK checks the returned value against the schema, and a mismatch gives `is_error` with only "Error executing tool <name>" to the client. So validate in your own code first, build the model from named fields (never from a whole record, so no log or secret field leaks), and turn a failure you can predict into a `ToolError` that says what is wrong and whether to retry.
- Honesty about unknowns: how Claude Code uses `structuredContent` was not found in the docs, so make the text useful alone and test in your client. Keep text short, because the model reads it.
- Non-text results as a design option: `image`, `audio`, `resource_link`, embedded `resource` blocks; with `data=` always pass `format=`, because the default label is WAV or PNG and nothing raises when it is wrong.
- A choice, not a rule: structured output when a program reads the result or you want the server to guarantee a shape; text-only (`structured_output=False`) when only the model reads it.

**A common weak answer**

"Return JSON as a string and tell the model to parse it." It gives no schema, no validation and no guaranteed shape, and the model burns tokens on formatting. A second weak answer treats `outputSchema` as free: it ignores that a bad return value hides its detail from the client.

---

## Question 9 — Design a tool that changes data, such as creating a ticket or starting a build. What can go wrong and what do you put in place? (added 2026-11-27, senior)

**A strong answer contains**

- Retries: a model that sees a timeout will retry, and a retry can duplicate the write. Take a caller-supplied key (`request_id`), store the result by it, and return the first result for a repeated key. Keep the lookup and the write together so two simultaneous retries cannot both pass; with a real backend use a lock or the backend's own idempotency support. Say plainly that no MCP page gives guidance on idempotency keys; this is engineering judgement.
- A decision for a reused key with different arguments: raise a clear `ToolError` rather than silently returning the first result.
- Annotations: `readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`, with the spec defaults (not read-only, destructive, not idempotent, open-world), so a read-only lookup should say so. The last two matter only when not read-only. They are hints; the spec says clients should not base decisions on annotations from untrusted servers; the SDK enforces nothing. So a lying annotation is worse than none, and the rule must be true in code and covered by a test that calls the tool twice.
- Confirmation: the spec says a human SHOULD be able to deny calls and clients SHOULD confirm sensitive operations. Server-side `ctx.elicit` exists, but it only works on legacy connections, fails on 2026-07-28 ones, and with no client capability it fails with a protocol error, not a decline. So it cannot be the only check.
- Partial failure: for a batch, return per-item results (which worked, which failed and why) and say whether the batch is all-or-nothing; use plain `isError` only when nothing changed.
- State across calls: MCP has no protocol session. Return an explicit handle, keep it opaque, check authorization on every call, state retention in the description, and return a tool error for an expired handle.
- The limits you admit: rate limit and access control still needed, and the tool is only as safe as its tests.

**A common weak answer**

"I mark it `destructive_hint=True` and the client will ask the user." That treats a hint as a control. It ignores retries, it ignores clients that do not prompt, and it says nothing about what the server does when the same call arrives twice.

---

## Question 10 — The spec says a server MUST rate limit tool calls and implement access control. How would you do that in the Python SDK, and what do you not know? (added 2026-11-27, senior)

**A strong answer contains**

- Separate the two controls. A rate limit counts arrivals per time window and refuses extras; a concurrency cap (for example `asyncio.Semaphore`) limits simultaneous calls and makes the others wait. A slow backend needs the second; a noisy caller needs the first.
- What the sources give: only the MUST. The spec gives no algorithm. The official Python docs show no built-in limiter. Middleware exists (one async function `(ctx, call_next)`, `MCPServer(name, middleware=[...])`), but it is marked provisional and may change in a 2.x minor release. Its page shows timing and a concurrency cap, not a rate limiter or authentication, and it sees every message, so a limiter must count only `tools/call`.
- A sketch of your own: a sliding-window or token-bucket check as the first line of a tool (or in middleware), refusing with a `ToolError` that says how long to wait, because the model can fix it by waiting. Test it as a class, and through a loop of calls in one process with `Client(mcp)`, or one call after another in one web-Inspector session. Do not loop the Inspector CLI against an in-memory limiter: each CLI run is one request and starts a new server process, so the count restarts and the limiter never trips (the new-process consequence is the content team's reasoning from the CLI's "one request per run" rule).
- The honest limits: in memory, per process, reset on restart, global unless you know the caller. A per-caller limit needs an identity from your authorization layer; `ctx.headers` is client-supplied and `None` on stdio, so it is not identity.
- Access control: the tool list MAY vary by the authorization presented but MUST NOT vary per connection; `cacheScope` is a caching hint and must not be the only access control; authorization on every call, including handles. In the Python SDK, identity comes from `get_access_token()` (import `from mcp.server.auth.middleware.auth_context import get_access_token`), which returns the `AccessToken` (`client_id`, `scopes`, `subject`, `expires_at`, `claims`) built by your `TokenVerifier`. It returns `None` over stdio and in the in-memory `Client(mcp)`, so a stdio server has no caller identity and a `None` token must be denied, not trusted. Per-caller access control needs HTTP (topic 5.6). `AuthSettings(required_scopes=[...])` rejects a missing or bad token with HTTP 401 before any tool runs. The page does not document the insufficient-scope response, so check `token.scopes` inside the tool. Passing `token_verifier=` without `auth=` (or the reverse) raises `ValueError`.
- Audit: a log line per call, with caller identity, to stderr.

**A common weak answer**

"The SDK handles rate limiting." It does not, as far as the docs show. A second weak answer is to limit only on the client side, or to say "stdio is local so it does not matter", which ignores that the agent is the caller and can loop.

---

## Question 11 — You own a server that will grow to dozens of tools. How do you keep the model choosing the right one, and keep the server maintainable? (added 2026-11-27, senior)

**A strong answer contains**

- Fewer, better-aimed tools: merge related steps (a `schedule_event` instead of a list tool and a create tool); overlapping tools distract the agent. Past about 30 to 50 loaded tools the sources report degraded selection, and 50 tools can take 10 to 20K tokens; with under about 10, loading everything is typically faster.
- Naming: group by service prefix, test prefix against suffix because results vary by model, name arguments without ambiguity (`user_id`, not `user`). Spec rule: `A-Z a-z 0-9 _ - .`, 1 to 128 characters, unique per server. Claude Code adds `mcp__<server>__`, and a full name over 128 characters is a listed cause of missing tools.
- Descriptions are the interface: when to use and when not to, argument formats with an example, side effects; written to a new hire. Claude Code's tool search matches names and descriptions, so `search_slack_messages` surfaces more often than `query_slack`. Verify with an evaluation: five vague prompts, before and after.
- Output design: concise versus detailed format, pagination, filtering, bounded `limit`, sensible truncation; actionable error text with a correct input example; Claude Code's 25,000-token default and 50,000-character spill to a file.
- The list as a contract: deterministic order, no per-connection variation, a test that snapshots `tools/list`; `MCPServer` returns one page and has no paging (needs the low-level `Server`); `ttlMs` and `cacheScope` on the 2026-07-28 list.
- Be honest about unknowns: a 2,048-character description cut is user-reported only and not in the docs; how a client treats `$ref` in schemas, or annotations in prompts, is not documented in what you read. Test in the target client.
- Possibly: the TypeScript SDK v2 equivalent (`registerTool` with Zod, a `createServer()` factory returning a fresh instance, `serveStdio`), and that the same ideas apply.

**A common weak answer**

"I expose every endpoint of the API as a tool so the model has full coverage." That floods the context, creates overlapping tools, and makes selection worse. A second weak answer gives a number such as "descriptions are cut at 2,048 characters" as fact, with no source.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
