# Cheat sheet: 5.5 Build an MCP client

**What it is:** a program (your 2.2 loop plus one `Client` object) that connects to an MCP server, lists its tools, converts them for Claude, and forwards Claude's tool calls to the server.

**Maturity:** pattern **Established**; details (Python SDK v2 `Client` API, spec 2026-07-28) **Emerging**. Do not mix v1 (`ClientSession`) with v2. All code in the lesson is "Not run by the content team" and is a learning prototype.

---

## 1. Key terms

| Term | Meaning |
|---|---|
| `Client` | The one SDK object for talking to a server: `list_tools()`, `call_tool()`, resource reads. |
| Transport | How messages travel. Chosen by what you pass to `Client`. |
| stdio | Client launches the server as a local subprocess; talks over its stdin/stdout. |
| Streamable HTTP | Client talks to a server at a URL string. |
| `StdioServerParameters` | Describes the child program: `command`, `args`, `env`. |
| Cursor / `next_cursor` | Pagination marker; loop until `next_cursor is None`. |
| `input_schema` | Python name of the tool's JSON Schema (`inputSchema` on the wire and in TypeScript). |
| `CallToolResult` | Result of `call_tool`: `content`, `structured_content`, `is_error`. |
| Tool execution error | Tool ran and failed. Normal result with `is_error=True`. Does not raise. |
| Protocol error | Request itself wrong. JSON-RPC error; `Client` method raises `MCPError`. |
| `tool_use` / `tool_result` | Claude's call block / your answer block (has `is_error` field). |
| name map | Dict from the name Claude sees to the real server tool name. |

## 2. How it works

```mermaid
sequenceDiagram
    participant L as Your loop
    participant A as Claude API
    participant C as MCP Client
    participant S as Server (subprocess)
    L->>C: async with Client(server)
    C->>S: launch process (stdio)
    L->>C: list_tools()
    C->>S: tools/list
    Note over L: convert to name / description / input_schema
    L->>A: messages + tools
    A-->>L: stop_reason = tool_use
    L->>C: call_tool(name, input)
    C->>S: tools/call
    S-->>C: content, structuredContent, isError
    Note over L: tool_result with is_error = result.is_error
    L->>A: longer messages + same tools
    A-->>L: end_turn, final text
```

1. Build `StdioServerParameters` (nothing starts).
2. Enter `async with Client(server)` (server process launches, connection opens).
3. `list_tools()`, following `next_cursor` to the end.
4. Convert each tool to `{name, description, input_schema}`.
5. Send messages + tools to Claude (tools on every request).
6. For each `tool_use` block: `await client.call_tool(block.name, block.input)`.
7. One `tool_result` per `tool_use`; copy `result.is_error`. Append assistant message as returned, then ONE user message with all results.
8. Repeat up to the turn cap; leave `async with` (connection closes, `Client` not reusable).

What changed from 2.2: `tools` comes from `list_tools()`; `run_tool` becomes `await client.call_tool(...)`; loop moves inside `async def` + `asyncio.run`.

## 3. Syntax and commands

Setup (official tutorial):
```bash
uv init mcp-client && cd mcp-client
uv venv && source .venv/bin/activate
uv add mcp anthropic python-dotenv
rm main.py && touch client.py
```
Run: `uv run client.py path/to/server.py "task"`. Key: export `ANTHROPIC_API_KEY`.

Connect and env (`env=` is how secrets reach the child):
```python
from mcp import Client, StdioServerParameters
server = StdioServerParameters(command="python", args=[sys.argv[1]])
# with env: env={"NAME": value}
async with Client(server) as client:
    ...
# HTTP: Client("http://localhost:8000/mcp")
```

List all pages:
```python
page = await client.list_tools(cursor=cursor)
tools.extend(page.tools)
if page.next_cursor is None:
    return tools
cursor = page.next_cursor
```

Convert and call:
```python
{"name": tool.name, "description": tool.description,
 "input_schema": tool.input_schema}
result = await client.call_tool(block.name, block.input)
{"type": "tool_result", "tool_use_id": block.id,
 "content": text, "is_error": result.is_error}
```

Other: `CLAUDE_NAME = re.compile(r"^[a-zA-Z0-9_-]{1,128}$")`; per-call timeout: `call_tool(name, args, read_timeout_seconds=30.0)` (also a `Client(...)` parameter, default `None`; exception on expiry not shown in docs) plus an outer `asyncio.timeout(...)` (topic 1.4); log stderr: `Client(stdio_client(server, errlog=log_file))` (import path NOT verified: the transports page says `stdio_client` comes from `mcp` but shows no import line; the tutorial imports it from `mcp.client.stdio`; neither was run, try one and fall back to the other); HTTP with headers/auth: `streamable_http_client(url, http_client=...)` from `mcp.client.streamable_http`, wrapped in `Client(transport)`.

Wire messages: `tools/list` (may hold `cursor`), `tools/call` (`name`, `arguments`).

### 3a. Added in the deepening pass (added 2026-11, deepening)

**Multi-server.** `from mcp import ClientSessionGroup`; `async with ClientSessionGroup(component_name_hook=fn) as group:`; `await group.connect_to_server(params)` (transport params, not a URL); `await group.call_tool(key, args)`. `fn(name, server_info: Implementation) -> str` runs on every name; only the key changes, the wire name stays. Duplicate: `mcp.shared.exceptions.MCPError: {'search'} already exist in group tools.` Docs example uses `.` (Claude rejects it) and `server_info.name` (spec says do not rely on it). Also `disconnect_from_server`, `connect_with_session`. Claude Code style: `mcp__<server>__<tool>`.

**Results to Claude.** `tool_result.content` = string or blocks `text`, `image`, `document`, `search_result` (no audio). Image: `{"type":"image","source":{"type":"base64","media_type":...,"data":...}}`. Rules: results immediately after the `tool_use` message, results FIRST, one per `tool_use`. Add a text fallback; cap size yourself (Claude Code: 25,000 tokens / 50,000 chars guards, not in bare `Client`). Results are untrusted input.

**structured_content.** Spec: server MUST conform, client SHOULD validate (2020-12 default). SDK validation not found, so validate with your own library against `tool.output_schema`. Servers SHOULD also send the JSON as text.

**MRTR / elicitation.** `resultType: "input_required"` with `inputRequests` and/or `requestState`; only on `tools/call`, `prompts/get`, `resources/read`. Client retries with `inputResponses` (same keys), echoes `requestState` untouched, new JSON-RPC id. `Client` (mode `"auto"`) does it via `elicitation_callback(context: ClientRequestContext, params: ElicitRequestParams) -> ElicitResult` (`accept` with `content` / `decline` / `cancel`). `input_required_max_rounds=10`. Errors: "Elicitation not supported", `-32603` (legacy mode), `-32602` "Invalid or expired requestState". URL mode: never pass secrets through the client.

**Resources and prompts.** `list_resources()` `.resources`; `list_resource_templates()` `.resource_templates`; `read_resource(uri)` `.contents`; `list_prompts()` `.prompts`; `get_prompt(name, {str: str})` `.messages`; `complete(ref=..., argument={...})`.

**Live lists and cache.** `async with client.listen(tools_list_changed=True) as sub: async for event in sub:` and re-list on `ToolsListChanged` (`from mcp.client.subscriptions`). Errors: `SubscriptionLost`, `ListenNotSupportedError`, `TimeoutError`, `MCPError`. On stdio, re-send listen after reconnect. `cache_mode` `"use"|"refresh"|"bypass"`; `CacheConfig(default_ttl_ms=0 default)`; `cache=None` disables; list_changed eviction is eventual; continuation pages never cached.

**Timeouts.** Call timeout (`read_timeout_seconds`) vs transport timeout (httpx2, SDK uses 30 s, read 300 s) vs Anthropic (10 min default, `APITimeoutError`, 2 retries). Stdio cancel needs `notifications/cancelled`; HTTP closes the SSE stream.

**Async model.** `from anthropic import AsyncAnthropic`; `await claude.messages.create(...)`. The sync client blocks the event loop.

**Approval and audit (your design).** One `guarded_call`: allowlist, human confirm for your own destructive list, JSON log line (ts, server, tool, redacted args, seconds, is_error). Denial = `tool_result` with `is_error: true` and an instructive message. On an unexpected exception send the model only the exception type; log the full text (content team advice, not a documented rule).

**Alternatives.** Messages API MCP connector (beta `mcp-client-2025-11-20`): tools only, public `https://` server, no stdio, not ZDR-eligible; `mcp_servers` + `{"type":"mcp_toolset","mcp_server_name":...}`; allowlist via `default_config.enabled: false` + per-tool `enabled: true`. Agent SDK: `ClaudeAgentOptions(mcp_servers=..., allowed_tools=["mcp__github__*"])`; a failed server does not raise, check `init` status. Pick: connector for remote tools-only, Agent SDK for Claude Code's loop, own client for stdio, resources, prompts, elicitation, custom approval.

**Still unverified.** Python attribute names on image/resource-link blocks, `httpx2.AsyncClient(headers=...)`, exception on timeout expiry and past the MRTR round cap, any SDK output validation.

## 4. Decision rules

- Use **stdio** when the server is a local script you launch; use **Streamable HTTP** (URL) when it runs elsewhere or serves many clients (needs timeouts, headers, auth: topic 5.6).
- **Rename** a dotted tool name when you must keep the tool and can map it back; **reject** when you would rather fail loudly. Never rename without a name map.
- Prefix names with **your own** server identifier when combining servers; do not rely on the server's `serverInfo.name`.
- Tool names are unique only within one server; a client SHOULD disambiguate (spec), for example with a server-identifier prefix.
- The stdio child gets only a minimal allow-list env; pass any other variable the server needs through `env=`.
- Read `result.is_error` for tool failures; keep `except` for what raises (protocol errors, dead connection).
- Open **one** connection per session, not one per query.
- Write your own client when you need your own loop (logging, approvals, eval harness, cost control). Not when an existing host (e.g. Claude Code) does the job, when plain 2.2 functions suffice for one program, or when you cannot trust the server or command.

## 5. Common mistakes

- Wrong server path/command (`FileNotFoundError`, `Connection closed`) → run the server command directly in a terminal first.
- Server works by hand, fails from client (missing key) → pass values through `env=`.
- Dotted tool name, Anthropic request fails → check final name against the regex; reject or rename plus map back.
- `try`/`except` thought to catch tool failures → forward `result.is_error`; a failed tool does not raise.
- Client used after `async with` ended → do all work inside; new `Client` for a new connection.
- New connection per query → one connection, all queries inside.
- Only first page of tools read → loop on `next_cursor`.
- Mixed v1/v2 code, `ImportError` → `from mcp import Client`; `mcp` 2.0.0+.
- `tool.inputSchema` `AttributeError` → Python is `tool.input_schema`.
- Image/resource result gives empty `tool_result` → the join keeps only `TextContent`; handle other blocks yourself.
- `Timeout error` → raise `read_timeout_seconds` on `Client(...)` or `call_tool(...)`; over HTTP also set `httpx2.Timeout(30.0, read=300.0)` on your own client (default 5 s).
- Same tool name on two servers → own prefix + routes dict `claude_name -> (server_key, original)`; group key is not the wire name.
- `streamable_http_client(headers=...)` `TypeError` → headers/timeout go on your own `httpx2.AsyncClient`, passed as `http_client=`.
- `tool_result` ordering error → results first, text after, one per `tool_use`.
- "Elicitation not supported" → register `elicitation_callback=`.
- Sync `Anthropic()` freezes other tasks → `AsyncAnthropic` + `await`.
- Anthropic error blamed on MCP → error is from `claude.messages.create`; read the exception body.

## 6. Numbers and limits

- Python SDK `mcp` 2.0.0 or higher (tutorial); `mcp` 2.3.0 on PyPI (via summary). Python 3.11+ (SDK docs; PyPI summary said 3.10+, take the higher). Source: resources.md.
- Spec version 2026-07-28. Tool name rule (Anthropic): `^[a-zA-Z0-9_-]{1,128}$` (confirmed 2026-11-26); MCP names also allow a dot.
- stdio child env allow-list on POSIX: `HOME`, `LOGNAME`, `PATH`, `SHELL`, `TERM`, `USER`.
- `MAX_TOKENS = 10000`; turn cap `MAX_TOOL_TURNS = 10` (tutorial) and the cap message `[Stopped after 10 tool-use turns]`.
- httpx2 default timeout is 5 seconds when no timeout is set (can cut off long tool calls).
- Model IDs confirmed: `claude-sonnet-5-5`, `claude-haiku-5-5` (cheaper for practice).
- Spec says client SHOULD: confirm sensitive operations, show inputs, validate results, time out calls, log for audit; human able to deny. Annotations are untrusted unless server is trusted.
- This client: reads tool list once per task, drops non-text results, ignores `structured_content`, no timeout/confirmation/audit log (unless you add them).

## 7. Interview one-liners

1. **What does "supports MCP" mean?** Connect, list tools, convert to the model's shape, forward calls and return results. The model never talks to the server; your client runs the loop.
2. **How do you handle a failing tool?** Tool errors return `is_error=True` and do not raise; protocol errors raise `MCPError`. Read `result.is_error` and forward it; keep `except` so every `tool_use` still gets a `tool_result`.
3. **Server needs an API token?** The stdio child gets only a minimal allow-list env. Pass the needed variable through `env=`.
4. **Three servers, tool names?** Names are unique per server only, and MCP allows dots Claude rejects. Prefix per server (your own prefix), validate the final name, keep a map back.
5. **Why write your own client?** You need your own loop (logging, approval, eval, cost control) and accept the spec's client safety duties: confirmation, timeouts, validation, audit.

## 8. Explain it back (from the lesson)

1. Your 2.2 loop changed in two places. Name both, then follow one tool call from `tool_use` to `tool_result`: which method, which wire message, which three fields come back, where each goes.
2. A tool fails (ticket ID does not exist) vs a malformed request: what does your Python code see in each case, which one should the model be told about, and how?
3. The server works by hand but fails when your client launches it: give two causes from the lesson, how to tell them apart, and the fix for each.

## 9. Links

- Build an MCP client (official tutorial, Essential, 45 min): https://modelcontextprotocol.io/docs/develop/build-client
- Python SDK docs: Clients (Essential, 20 min): https://py.sdk.modelcontextprotocol.io/client/
- MCP spec: Tools, 2026-07-28 (Essential, 25 min): https://modelcontextprotocol.io/specification/2026-07-28/server/tools
