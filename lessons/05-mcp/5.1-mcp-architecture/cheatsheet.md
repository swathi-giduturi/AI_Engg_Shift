# 5.1 Cheat sheet: MCP architecture (host, client, server, transports, tools/resources/prompts)

**What it is:** MCP is a protocol that lets an AI application (host) reach tools, data and prompt templates that live in separate server programs, using JSON-RPC 2.0 messages over stdio or Streamable HTTP.

**Maturity:** core = **Established** (host/client/server, JSON-RPC, tools/resources/prompts, stdio, Streamable HTTP). Revision `2026-07-28` details (stateless, no `initialize`, no sessions) = **Emerging**; SDKs adopt revisions on their own schedule.
**Code in this lesson:** not run by the content team. You verify it in the lab.

---

## 1. Key terms

| Term | Meaning |
|---|---|
| MCP host | The AI application (Claude Code, Claude Desktop). Coordinates one or many clients. |
| MCP client | Component inside the host. One dedicated connection to one server. |
| MCP server | Program that provides context (tools, resources, prompts). Local or remote. |
| Data layer | Inner layer: JSON-RPC messages and their meaning. |
| Transport layer | Outer layer: channel, framing, connection setup, authorization. |
| Request | Has `id` and `method`. Needs a response. |
| Response | Same `id`, plus `result` or `error` (never both). |
| Notification | No `id`. No response expected. |
| Tool | Executable function. The **model** decides to call it. |
| Resource | Data with a URI. The **application** decides how to fetch and use it. |
| Prompt | Reusable template. The **user** invokes it (e.g. slash command). |
| Capability | Feature a side declares it supports, e.g. `"tools": {"listChanged": true}`. |
| Stateless | Server need not remember earlier requests; each request carries version + capabilities in `_meta`. |
| Revision | Dated protocol version. Modern = `2026-07-28`+. Legacy = `2025-11-25` and earlier. |
| SSE stream | Reply that stays open for several messages (`text/event-stream`). |

## 2. How it works (one tool call, current revision)

```text
User -> Host(agent loop + model) -> MCP client -> MCP server -> Backing API
The model talks only to the host. It never talks to the server.
```

1. Host creates one client per server.
2. Each client sends `tools/list`; server returns definitions (`name`, `description`, `inputSchema`).
3. Host gathers tools from all clients and gives them to the model.
4. User asks; model returns a `tool_use` block (content team's framing).
5. Host routes the call to the client whose server owns that tool.
6. Client sends `tools/call` (`id`, `params.name`, `params.arguments`, `params._meta`).
7. Transport carries it: one line on stdin (stdio) or HTTP POST body (Streamable HTTP).
8. Server runs the tool, replies with the same `id`, `result.resultType: "complete"`, `result.content[]`.
9. Client matches by `id`; host builds a `tool_result` block and calls the model again. If the model asks again, the flow repeats from the routing step (step 5 here; step 6 in the lesson's longer list).

## 3. Syntax and commands

Methods:
```text
tools/list  tools/call
resources/list  resources/templates/list  resources/read
prompts/list  prompts/get
server/discover   subscriptions/listen   elicitation/create
notifications/tools/list_changed   notifications/progress
```

`tools/call` request (from the lesson, abridged):
```json
{"jsonrpc": "2.0", "id": 3, "method": "tools/call",
 "params": {"name": "weather_current",
  "arguments": {"location": "San Francisco", "units": "imperial"},
  "_meta": {"io.modelcontextprotocol/protocolVersion": "2026-07-28",
            "io.modelcontextprotocol/clientInfo": {"name": "example-client", "version": "1.0.0"},
            "io.modelcontextprotocol/clientCapabilities": {"elicitation": {}}}}}
```

Response shape:
```json
{"jsonrpc": "2.0", "id": 3,
 "result": {"resultType": "complete",
  "content": [{"type": "text", "text": "..."}],
  "_meta": {"io.modelcontextprotocol/serverInfo": {"name": "example-server", "version": "1.0.0"}}}}
```
`content` item types: `text`, `image`, `audio`, `resource_link`, `resource`. Optional `structuredContent` matches `outputSchema`.

Streamable HTTP request headers:
```http
POST /mcp HTTP/1.1
Content-Type: application/json
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: get_weather
```

Tool definition fields: `name` (unique per server, used in `tools/call`), `title` (display only), `description`, `inputSchema`, `outputSchema` (optional). Note `inputSchema`, not `input_schema`.

Legacy handshake (`2025-11-25` and earlier):
```text
client -> initialize (protocolVersion, capabilities, clientInfo)
server -> response (protocolVersion, capabilities, serverInfo)
client -> notifications/initialized
```

Python SDK (used from 5.3): `pip install "mcp[cli]"` or `uv add "mcp[cli]"`.

## 4. Decision rules

- Use a **tool** when the model should decide to act (API call, DB query).
- Use a **resource** when the application decides how to fetch data with a URI (file, record). Direct = fixed URI; template = `weather://forecast/{city}/{date}`.
- Use a **prompt** when the user should trigger a reusable template explicitly. Prompt args are all strings.
- Use **stdio** for a local server for one application (client launches subprocess, typically one client). Not when many clients must share it.
- Use **Streamable HTTP** for a remote server shared by many clients, or tools that must run elsewhere. It adds required headers, `Origin` validation and authentication.
- Use **MCP** when several hosts should share tools or tools must run elsewhere. Not for one script with two private functions (content team's judgement).
- See `initialize` in a log: it is a legacy-era peer, not a bug. Check which revision each side speaks first.

## 5. Common mistakes

- Model drawn talking to the server → host sits between; it routes to the client.
- Host and client treated as the same → one client per server, all inside one host.
- `print()` to stdout in a stdio server → log to stderr; stdout is MCP messages only.
- Treating stderr output as failure → servers may log there; clients should not treat it as errors.
- `tools/call` name differs from `tools/list` → send the exact `name`, not `title`.
- Waiting for a reply to a notification → no `id` means no response.
- HTTP header disagrees with body → match `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name` to the body (else 400 / `-32020`).
- `Accept: application/json` only → list both `application/json` and `text/event-stream`.
- Giving up on `-32022` → read `data.supported`, retry with one of them.
- Local HTTP server bound to `0.0.0.0` → bind `127.0.0.1` and validate `Origin`.
- Everything exposed as a tool → ask who decides: model / app / user.

## 6. Numbers and limits (as stated in the lesson)

- Error `-32020` `HeaderMismatch`: HTTP 400 on header/body mismatch (streamable-http spec).
- Error `-32022` "Unsupported protocol version": `data.supported`, `data.requested`; HTTP 400 on Streamable HTTP (versioning spec).
- Invalid `Origin` present: HTTP 403 Forbidden. Accepted notification POST: `202 Accepted`, no body (streamable-http spec).
- stdio messages: newline-delimited, no embedded newlines (stdio spec).
- Revisions: modern `2026-07-28`; legacy `2025-11-25` and earlier. `2026-07-28` removed sessions (`Mcp-Session-Id`) and the GET stream; HTTP+SSE from `2024-11-05` is deprecated.
- Deprecated as of `2026-07-28`: roots, sampling, protocol logging.
- SDK tiers: Tier 1 TypeScript, Python, C#, Go, Rust, Ruby; Tier 2 Java; Tier 3 Swift, PHP, Kotlin (sdk page). Python package `mcp` needs Python 3.10+.
- Not stated in the lesson: any speed or latency numbers, or a status code for a bad `Accept` header. Do not invent them.

## 7. Interview one-liners

1. **Draw one tool call.** User, host (model inside), client, server, backing API. `tools/list` first; model returns `tool_use`; host routes; client sends `tools/call`; server returns `result.content`; host makes `tool_result`. Model never talks to the server.
2. **Host vs client vs server?** Host = the AI app. Client = per-server connection inside it. Server = program providing context. One client per server, so the host must route calls.
3. **Tool, resource or prompt?** Ask who is in control: model = tool, application = resource, user = prompt.
4. **stdio or Streamable HTTP?** Same JSON-RPC messages, different envelope. stdio: local subprocess, stdout for MCP only, logs to stderr. HTTP: POST to one endpoint, required headers, validate `Origin`, use auth, many clients.
5. **Log shows `initialize`. Broken?** No, legacy revision (`2025-11-25` or earlier). Current `2026-07-28` is stateless: version and capabilities ride in `_meta` on every request. Both eras are in use.

## 8. Explain-it-back checks (lesson section 9)

1. Draw the five-lane sequence (user, host, MCP client, MCP server, backing API): name each message and its fields, mark `tool_use` / `tool_result`, say why the model has no arrow to the server.
2. Tools, resources, prompts: what each is, who decides, which methods, one example each.
3. stdio vs Streamable HTTP for the same `tools/call`: what is identical, what differs (framing, headers, one rule per transport); what a log showing `initialize` tells you.

## 9. Links

- Architecture overview (Essential, 40 min): https://modelcontextprotocol.io/docs/learn/architecture
- Understanding MCP servers (Essential, 30 min): https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md
- Streamable HTTP transport (Essential, 30 min): https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md
