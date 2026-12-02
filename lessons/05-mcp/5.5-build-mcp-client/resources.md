# Resource brief: 5.5 Build an MCP client

Outcome: write a client that connects to your 5.3 server, lists what it offers and feeds its tools into your 2.2 loop. Prerequisites: 5.3, 2.2. JD: R2. Brief built 2026-11-25.

Reading note: pages were read through WebFetch (processed text). The build-client tutorial was 104,125 characters; I read all of it across two calls. Docs for the Python SDK are v2 ("the current stable release line"). Many older blog posts use the v1 API (`ClientSession`); do not mix them.

## 1. Key facts

1. The official Python client tutorial installs with `uv add mcp anthropic python-dotenv` and needs "Python MCP SDK 2.0.0 or higher". https://modelcontextprotocol.io/docs/develop/build-client
2. The only environment variable is `ANTHROPIC_API_KEY`, stored in `.env`; the tutorial adds `.env` to `.gitignore`. The `.env` file is optional: without it, the key is read from the environment. https://modelcontextprotocol.io/docs/develop/build-client
3. `Client` (imported `from mcp import Client`) is the single object for talking to a server. `list_tools()`, `call_tool()` and resource reads are methods on it. `async with` opens the connection and closes it on exit. https://modelcontextprotocol.io/docs/develop/build-client and https://py.sdk.modelcontextprotocol.io/client/
4. A `Client` cannot be reused after its `async with` block ends. Constructing it only selects the transport; entering `async with` opens the connection (for stdio, it launches the server process). https://py.sdk.modelcontextprotocol.io/client/ and https://py.sdk.modelcontextprotocol.io/client/transports/
5. Transports: a URL string such as `Client("http://localhost:8000/mcp")` selects Streamable HTTP. A `StdioServerParameters` object launches the server as a local subprocess over stdin/stdout. Both are `from mcp import Client, StdioServerParameters`. https://py.sdk.modelcontextprotocol.io/client/transports/
6. The stdio child process does not inherit your environment. It gets a minimal allow-list (on POSIX: HOME, LOGNAME, PATH, SHELL, TERM, USER). Pass anything else, such as API keys for the server, through `env=` on `StdioServerParameters`. https://py.sdk.modelcontextprotocol.io/client/transports/
7. `StdioServerParameters(command=..., args=[...], env={...})`. The tutorial picks `command="python"` for a `.py` script and `"node"` for `.js`, else raises `ValueError`. https://modelcontextprotocol.io/docs/develop/build-client
8. `await client.list_tools()` returns an object with `.tools`. Each tool has `name`, `title` (may be `None`), `description` and `input_schema` (Python snake_case; the TypeScript client uses `inputSchema`). https://py.sdk.modelcontextprotocol.io/client/ and https://modelcontextprotocol.io/docs/develop/build-client
9. Pagination: every `list_*` method accepts `cursor=` and the result has `next_cursor`; loop until `next_cursor is None`. The wire field is `nextCursor`. https://py.sdk.modelcontextprotocol.io/client/ and https://modelcontextprotocol.io/specification/2026-07-28/server/tools
10. Converting an MCP tool to an Anthropic tool takes three keys: `{"name": tool.name, "description": tool.description, "input_schema": tool.input_schema}`. The MCP schema is passed through unchanged. https://modelcontextprotocol.io/docs/develop/build-client
11. `await client.call_tool(name, arguments)` returns a `CallToolResult` with `content` (list of blocks: `TextContent`, `ImageContent`, `AudioContent`, `ResourceLink`, `EmbeddedResource`, for the model), `structured_content` (JSON matching the tool's `output_schema`, for application code; `None` on error) and `is_error` (`True` if the tool failed). https://py.sdk.modelcontextprotocol.io/client/
12. A tool that fails does NOT raise on the client. The call returns with `is_error=True` and the message in `content`. An unknown tool name behaves the same way. The tutorial forwards that flag as `"is_error": result.is_error` in the Anthropic `tool_result`, so Claude can recover. https://py.sdk.modelcontextprotocol.io/client/ and https://modelcontextprotocol.io/docs/develop/build-client
13. `MCPError` is raised by a `Client` method only when the server returns a JSON-RPC error instead of a result (for example, a malformed request). The import path was not shown on the page. https://py.sdk.modelcontextprotocol.io/client/
14. The spec separates two error kinds. Protocol errors (unknown tool, malformed request, server errors) come back as JSON-RPC `error` objects, for example `"code": -32602, "message": "Unknown tool: invalid_tool_name"`. Tool execution errors (API failures, input validation, business logic) come back as a normal result with `isError: true`. Clients SHOULD give tool execution errors to the model to self-correct; MAY give protocol errors. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
15. Wire messages: `tools/list` (params may hold `cursor`) and `tools/call` (params `name`, `arguments`). Results carry `resultType: "complete"`, `content`, optional `structuredContent` and `isError`. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
16. Tool fields in the spec: `name`, `title` (optional), `description` (optional), `icons`, `inputSchema` (MUST be a valid JSON Schema object, not `null`; default dialect 2020-12), `outputSchema` (optional), `annotations` (optional). Clients MUST treat annotations as untrusted unless the server is trusted. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
17. Tool names: SHOULD be 1 to 128 characters, case-sensitive, using only A-Z, a-z, 0-9, underscore, hyphen and dot. Anthropic's own `name` rule is "Must match the regex `^[a-zA-Z0-9_-]{1,128}$`" (no dot), so a name with a dot needs renaming before it goes to Claude. https://modelcontextprotocol.io/specification/2026-07-28/server/tools and https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools (Anthropic rule CONFIRMED by opening define-tools on 2026-11-26)
18. Name collisions: uniqueness is per server. A client that aggregates several servers MAY hit collisions (two `search` tools) and SHOULD disambiguate, for example by prefixing a server identifier. The server `name` from `serverInfo` should not be relied on for this. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
19. Output schemas: if a tool has an `outputSchema`, servers MUST return conforming structured results and clients SHOULD validate them. https://modelcontextprotocol.io/specification/2026-07-28/server/tools. The Python tutorial client (section 3A) does NOT validate output schemas. Only the Rust section of the build-client page validates them and prints `Tool ... declares an output schema but returned no structured content` or `Structured content from tool ... does not match its output schema` (Rust section of https://modelcontextprotocol.io/docs/develop/build-client).
20. Tutorial loop rules: keep all `tool_use` blocks of one turn and answer them in ONE user message; replay the assistant message exactly as returned (thinking blocks and signatures included); pass the tool list on every request; cap tool turns with `MAX_TOOL_TURNS = 10`; when the cap is hit, the output includes `[Stopped after 10 tool-use turns]`. https://modelcontextprotocol.io/docs/develop/build-client
21. The tutorial's tool_result content keeps only `TextContent` blocks, joined with newlines. Images and other block types are dropped by that code. https://modelcontextprotocol.io/docs/develop/build-client
22. Client security duties in the spec (SHOULD): prompt for confirmation on sensitive operations, show tool inputs to the user before calling, validate tool results before passing them to the LLM, implement timeouts for tool calls, log tool usage for audit. The spec also says there SHOULD be a human in the loop able to deny invocations. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
23. Python tutorial best practices (Python section): check `result.is_error` rather than expecting a failing tool to raise; keep the tool loop capped; let the `async with` block own the connection and keep it open as long as you need the server; handle server disconnections; store API keys in `.env`; validate server responses; be cautious with tool permissions; tool names can be validated against the spec's tool-name format. https://modelcontextprotocol.io/docs/develop/build-client. Rust section of the same page only (not Python): report individual query errors without ending the session; "Always cancel the MCP session during cleanup"; avoid starting a second server while a session is active; connect only to trusted servers and executable commands; validate structured results against output schemas.
24. Python tutorial "Common Error Messages" (exactly four entries): `FileNotFoundError` (ensure the command (`python`, `node`) is available), `Connection closed` (check your server path, and run the server command directly to see whether it starts), `Tool execution failed` (verify the tool's required environment variables are set), `Timeout error` (consider raising `read_timeout_seconds` on the `Client`). https://modelcontextprotocol.io/docs/develop/build-client. These messages are from the Rust section of the same page, NOT the Python section: `Unable to list tools from server` (verify the server starts and communicates over stdio), `Anthropic request failed with ...` (body names the cause, such as invalid key or insufficient credits), `[... failed: ...]`, and `[Stopped after 10 tool-use turns]` is shown in the Rust troubleshooting list too (the Python code in 3A also emits that string).
25. Streamable HTTP with headers or auth: pass your own `httpx2.AsyncClient` to `streamable_http_client(url, http_client=...)` (from `mcp.client.streamable_http`) and wrap it in `Client(transport)`. `streamable_http_client` does not accept `headers=` or `timeout=`; a client built without a timeout uses httpx2's 5-second default, which can cut off long tool calls. https://py.sdk.modelcontextprotocol.io/client/transports/
26. For stdio, to send the server's stderr to a file: `Client(stdio_client(server, errlog=log_file))`. A stdio server must not write protocol-breaking text to stdout; stderr is the place for logs (my reading of this note is in section 7, not stated on the page). https://py.sdk.modelcontextprotocol.io/client/transports/
27. Tool lists can change: servers that declare `tools.listChanged` send `notifications/tools/list_changed` to clients that opened a `subscriptions/listen` stream with `toolsListChanged: true`; the client then calls `tools/list` again. Servers SHOULD return tools in a deterministic order, which helps client caching and LLM prompt-cache hits. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
28. The spec version in these docs is 2026-07-28. Every request MUST include `_meta` fields (`io.modelcontextprotocol/protocolVersion`, `clientInfo`, `clientCapabilities`); the SDK `Client` does this. https://modelcontextprotocol.io/specification/2026-07-28/server/tools. The line `Connected over protocol 2026-07-28 with tools: ["get_alerts", "get_forecast"]` is printed by the Rust section of the build-client page only; the Python section prints "Connected to server with tools:". https://modelcontextprotocol.io/docs/develop/build-client

### 1a. Multi-server routing (added 2026-11, deepening)

29. `ClientSessionGroup` (`from mcp import ClientSessionGroup`) holds connections to many servers and merges their `tools`, `resources` and `prompts` into dicts. Use `async with ClientSessionGroup() as group:`, then `await group.connect_to_server(params)` once per server. `connect_to_server` takes transport parameters (`StdioServerParameters`, or `StreamableHttpParameters` / `SseServerParameters` from `mcp.client.session_group`), not a URL string, and returns the `ClientSession` it opened. https://py.sdk.modelcontextprotocol.io/client/session-groups/
30. `await group.call_tool(name, arguments)` finds the owning session itself; you do not name the server. It returns a result with `.structured_content`. https://py.sdk.modelcontextprotocol.io/client/session-groups/
31. Names must be unique across the whole group. A second server exposing `search` raises `mcp.shared.exceptions.MCPError: {'search'} already exist in group tools.` and the error is raised before that server's components are registered. https://py.sdk.modelcontextprotocol.io/client/session-groups/
32. Fix collisions with `ClientSessionGroup(component_name_hook=fn)`, where `fn(name: str, server_info: Implementation) -> str` (`Implementation` from `mcp.types`). The group calls it on every name from every server and the returned string becomes the dict key. Only the key changes: `group.tools["Web.search"].name` is still `"search"`, which is the name sent on the wire. The hook also applies to resources and prompts. There is no prefix-only-on-collision mode. https://py.sdk.modelcontextprotocol.io/client/session-groups/
33. The prefix in the docs example comes from `server_info.name`, the name given to `MCPServer(...)`. The spec says the `serverInfo` name is not guaranteed unique across servers and SHOULD NOT be relied upon for disambiguation. Both statements are on their pages; the tension between them is discussed in section 7. https://py.sdk.modelcontextprotocol.io/client/session-groups/ and https://modelcontextprotocol.io/specification/2026-07-28/server/tools
34. Other group methods: `disconnect_from_server(session)` removes that server's tools, resources and prompts; `connect_with_session(server_info, session)` adds an already-connected `ClientSession` (the group does not close sessions it did not open; if `client.server_info` is `None`, pass your own `Implementation(name=..., version=...)`). `connect_to_server` runs the classic `initialize` handshake, not the `server/discover` probe. https://py.sdk.modelcontextprotocol.io/client/session-groups/
35. Claude Code and the Agent SDK name MCP tools `mcp__<server-name>__<tool-name>`; characters in the server name such as `.` and spaces are replaced by `_` (key `my.server` gives `mcp__my_server__list_issues`). This is a second prefix convention to compare with your own. https://code.claude.com/docs/en/agent-sdk/mcp

### 1b. Mapping tool results into Claude `tool_result` blocks (added 2026-11, deepening)

36. MCP result content items (spec): `text` (`text`), `image` (`data` base64, `mimeType`), `audio` (`data`, `mimeType`), `resource_link` (`uri`, `name`, optional `description`, `mimeType`), and embedded `resource` (`resource` object with `uri`, `mimeType`, and `text` or blob, plus optional `annotations`). All support optional `annotations` (`audience`, `priority`, `lastModified`). Resource links from tools are not guaranteed to show in `resources/list`. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
37. Claude `tool_result` `content` is "a string or a list of content blocks", and those blocks "can use the `text`, `image`, `document`, or `search_result` types". `audio` is not in that list. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
38. The image block shape Claude accepts inside a `tool_result`: `{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": "..."}}`. A text-document block shape: `{"type": "document", "source": {"type": "text", "media_type": "text/plain", "data": "..."}}`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
39. Formatting rules for the user message that carries results: the `tool_result` blocks must immediately follow the assistant `tool_use` message, must come FIRST in the content array, any text goes AFTER them, and there must be one `tool_result` per `tool_use` even when the tool failed. Violations produce errors such as "tool_use ids were found without tool_result blocks immediately after". https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
40. Tool results are untrusted input: the Anthropic page warns that tool results can carry indirect prompt injection and says to keep untrusted content inside `tool_result` blocks rather than `system` prompts or plain user text. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
41. A tool that returns `structuredContent` SHOULD also return the serialized JSON in a `TextContent` block (backwards compatibility), so a text-only converter like the tutorial's still sees the data. The spec adds that `structuredContent` "is unrelated to LLM 'structured outputs'". https://modelcontextprotocol.io/specification/2026-07-28/server/tools
42. Server-side size limits exist in Claude Code and the Agent SDK, not in the bare `Client`: a successful MCP result with no image content larger than 25,000 tokens is saved to a file and replaced by an error naming the path (change with `MAX_MCP_OUTPUT_TOKENS`); a text result over 50,000 characters is saved to a file unless the tool declares `anthropic/maxResultSizeChars`. Your own client has no such guard unless you write one. https://code.claude.com/docs/en/agent-sdk/mcp

### 1c. Validating structured_content on the client (added 2026-11, deepening)

43. Spec: if a tool has an `outputSchema`, servers MUST return conforming `structuredContent` and clients SHOULD validate it. The schema defaults to JSON Schema 2020-12 when there is no `$schema`; clients SHOULD follow the spec's `$ref` resolution rules when validating inputs and outputs. `structuredContent` can be any JSON value (object, array, string, number, boolean, null). https://modelcontextprotocol.io/specification/2026-07-28/server/tools
44. The Python SDK Clients page says `structured_content` "matches" the tool's declared `output_schema` but does not describe client-side validation behaviour. No SDK validation call was found in the pages opened. So validation is code you write (for example with the `jsonschema` package, which is team advice, section 7). https://py.sdk.modelcontextprotocol.io/client/

### 1d. Multi-round-trip requests (MRTR) and elicitation (added 2026-11, deepening)

45. In spec 2026-07-28, servers MUST send server-to-client requests (`roots/list`, `sampling/createMessage`, `elicitation/create`) using MRTR; "the previous pattern of server-initiated requests is no longer supported. This is a breaking change." https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
46. MRTR can only be used on three client requests: `prompts/get`, `resources/read`, `tools/call`. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
47. Wire shape. Server answers a `tools/call` with `result` holding `"resultType": "input_required"`, optional `inputRequests` (map: server-chosen key to a request object, which MUST be an `ElicitRequest`, `CreateMessageRequest` or `ListRootsRequest`) and optional `requestState` (opaque string). Every `InputRequiredResult` MUST have at least one of `inputRequests` or `requestState`. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
48. Client duties: if `inputRequests` is present, build every input before retrying; retry the same request with `inputResponses` (map, same keys as `inputRequests`) in `params`; if the result carried `requestState`, echo the exact value and never inspect, parse or modify it; if it did not, MUST NOT send one; the JSON-RPC `id` of the retry MUST differ from the first request; these fields apply only to that retry, not to parallel requests. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
49. If the client does not send everything asked for, the server SHOULD respond with a new `InputRequiredResult` rather than an error. Servers MUST NOT send `inputRequests` for capabilities the client has not declared (no `elicitation` capability means no `elicitation/create`). Servers MUST treat `requestState` as attacker-controlled and protect its integrity (HMAC or AEAD) when it affects authorization or logic. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
50. Python SDK `Client` (default `mode="auto"`) does MRTR for you: on an `InputRequiredResult` from `tools/call` it routes each `input_requests` entry to `elicitation_callback`, `sampling_callback` or `list_roots_callback`, retries with `input_responses` and the echoed `request_state`, and `call_tool` returns only the final `CallToolResult`. `get_prompt` and `read_resource` use the same loop. https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/
51. Round cap: `Client(..., input_required_max_rounds=10)` (default 10). Past the cap, `call_tool` raises (the API reference names `InputRequiredRoundsExceededError`; its definition and import path were not read). If a round has `request_state` but no `input_requests`, the client waits before retrying (50 ms, doubling, capped at 250 ms). https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/ and https://py.sdk.modelcontextprotocol.io/api/mcp/
52. Manual loop: `client.session.call_tool(..., allow_input_required=True)` returns `CallToolResult | InputRequiredResult`; loop while the result is an `InputRequiredResult`, pass `input_responses` keyed like `input_requests`, pass `request_state` through, and use the same tool name and arguments every round. Import: `from mcp.types import InputRequiredResult` (shown in the page's low-level server example, re-opened 2026-11-27; the page also uses `isinstance(answer, ElicitResult)` there, so `isinstance(result, InputRequiredResult)` is the matching test). Learners should still confirm the import in their installed `mcp` version. https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/
53. MRTR failure modes (SDK page): no matching callback means the stand-in callback rejects and `call_tool` raises `MCPError` "Elicitation not supported"; an `InputRequiredResult` on a `mode="legacy"` connection gives `-32603` "Handler returned an invalid result"; a failed `requestState` check gives `-32602` "Invalid or expired requestState" and the client must restart the flow. https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/ and https://py.sdk.modelcontextprotocol.io/troubleshooting/
54. Elicitation callback signature: `async (context: ClientRequestContext, params: ElicitRequestParams) -> ElicitResult`, passed as `Client(..., elicitation_callback=...)`. Imports: `from mcp.client import ClientRequestContext`; `from mcp.types import ElicitRequestParams, ElicitResult`. `params.mode` is `"form"` or `"url"`; form uses `params.message` and `params.requested_schema`; URL uses `params.url`. Return `ElicitResult(action="accept", content=...)`, `"decline"` or `"cancel"`. Returning `ErrorData(...)` refuses and fails the whole call. Registering the callback is what declares the capability. https://py.sdk.modelcontextprotocol.io/client/callbacks/ and https://py.sdk.modelcontextprotocol.io/troubleshooting/
55. Elicitation actions: `accept` (user approved and submitted; form mode has `content` matching the schema, URL mode omits it), `decline` (explicit no), `cancel` (dismissed without choosing). For URL mode, `accept` means consent to open the URL, not that the out-of-band step is finished; the server learns that on the retry. Modes: form (data passes through the client) and URL (sensitive data must not pass through the client). https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
56. Form-mode `requestedSchema` is a restricted flat JSON Schema: properties may be string (formats `email`, `uri`, `date`, `date-time`), number/integer, boolean, enum (single or multi-select); no nested objects, and the only arrays are multi-select enums. An empty `elicitation: {}` capability means form mode only. https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
57. Client MUSTs for elicitation: show which server is asking; give clear decline and cancel options; for form mode let the user review and modify before sending; for URL mode show the full URL and get consent before opening it, never pre-fetch it, and open it where neither client nor LLM can read the page. Clients SHOULD validate responses against the schema. Servers MUST NOT ask for passwords or API keys in form mode. https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
58. Other callbacks on `Client(...)`: `sampling_callback`, `sampling_capabilities`, `list_roots_callback`, `logging_callback` (receives `LoggingMessageNotificationParams` with `level`, `logger`, `data`), `message_handler` (annotate with `IncomingMessage`, from `mcp.client`), `log_level`, `mode`. Use `mode="legacy"` when the client must answer server-to-client requests from a pre-2026 server. https://py.sdk.modelcontextprotocol.io/client/callbacks/

### 1e. Resources and prompts from the client (added 2026-11, deepening)

59. `await client.read_resource(uri)` returns `.contents`, a list of `TextResourceContents` or `BlobResourceContents`. `await client.list_resources()` returns `.resources` (concrete resources only). `await client.list_resource_templates()` returns `.resource_templates`, each with `uri_template`. https://py.sdk.modelcontextprotocol.io/client/
60. `await client.list_prompts()` returns `.prompts` (each has `name`, `title`, `arguments` of type `PromptArgument`). `await client.get_prompt(name, arguments)` takes string argument values and returns `.messages`, a list of `PromptMessage`. `client.complete(ref=..., argument={...})` returns `result.completion.values`. Imports on the page: `from mcp.types import TextContent, TextResourceContents, PromptReference, Tool`. https://py.sdk.modelcontextprotocol.io/client/
61. Listing methods accept `cursor=`. `Client` also has response caching: `cache_mode` keyword on `list_tools`, `list_prompts`, `list_resources`, `list_resource_templates`, `read_resource` with values `"use"` (default), `"refresh"`, `"bypass"`. https://py.sdk.modelcontextprotocol.io/client/caching/

### 1f. Reacting to tool-list changes (added 2026-11, deepening)

62. Wire: the client opens a `subscriptions/listen` request with `params.notifications` such as `toolsListChanged`, `promptsListChanged`, `resourcesListChanged` (booleans) and `resourceSubscriptions` (list of URIs). The server MUST NOT send types not requested. The server's first message is `notifications/subscriptions/acknowledged`, whose `notifications` field lists the subset it honours; the client SHOULD compare it with what it asked for. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
63. Every notification on the stream carries `_meta["io.modelcontextprotocol/subscriptionId"]`, equal to the JSON-RPC `id` of the `subscriptions/listen` request; on stdio clients MUST use it to correlate. Ending: client cancels (close the SSE stream on HTTP, send `notifications/cancelled` on stdio); server ends gracefully with a `resultType: "complete"` response to the listen request; an abrupt transport close carries no response and the client MAY reconnect. On stdio after reconnecting, the client MUST re-send `subscriptions/listen` (the server keeps no state). https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
64. Python: `async with client.listen(tools_list_changed=True) as sub:` then `async for event in sub:`. Entering waits for the acknowledgment. Event classes from `mcp.client.subscriptions`: `ToolsListChanged`, `PromptsListChanged`, `ResourcesListChanged`, `ResourceUpdated(uri=...)`. Filter kwargs: `tools_list_changed`, `prompts_list_changed`, `resource_subscriptions=[uri, ...]`. The handle exposes `sub.honored` and `sub.subscription_id`. On `ToolsListChanged` call `await client.list_tools()` again; events say what changed, never how. https://py.sdk.modelcontextprotocol.io/client/subscriptions/
65. Errors from `listen`: `SubscriptionLost` (abrupt stream drop, or the client's 1024-event backlog overflowed); graceful server close just ends the `async for`; `MCPError` (connection failed or server does not serve the method); `TimeoutError` (no acknowledgment); `ListenNotSupportedError` (connection predates 2026). https://py.sdk.modelcontextprotocol.io/client/subscriptions/
66. A `list_changed` notification evicts the matching cached listing in the SDK cache (it overrides TTL). Eviction is eventual. Servers SHOULD return tools in deterministic order, which helps client caching and model prompt-cache hits. In `tools/list` results the fields `ttlMs` and `cacheScope` appear (example: `"ttlMs": 300000`, `"cacheScope": "public"`). https://py.sdk.modelcontextprotocol.io/client/caching/ and https://modelcontextprotocol.io/specification/2026-07-28/server/tools
67. `CacheConfig` (from `mcp.client`): `store`, `partition`, `target_id`, `default_ttl_ms` (default 0, so results without a hint are not cached), `share_public` (off by default), `clock`. `Client(..., cache=None)` disables caching; the default is a fresh in-memory `CacheConfig`. TTLs are capped at 24 hours; pre-2026 sessions ignore the server hints; continuation pages (calls with a cursor) are never cached; `partition` should come from a verified credential. https://py.sdk.modelcontextprotocol.io/client/caching/

### 1g. Timeouts and cancellation (added 2026-11, deepening)

68. `Client` constructor has `read_timeout_seconds: float | None = None`, and `call_tool(name, arguments=None, read_timeout_seconds=None, progress_callback=None, *, input_responses=None, request_state=None, meta=None)` also takes a per-call `read_timeout_seconds`. Default is `None`. The unit is named by the parameter (seconds); the page does not state what happens on expiry beyond the SDK cancellation page saying giving up means "cancelling the task that awaits `call_tool`, or letting its `read_timeout_seconds` run out". Constructor also takes `raise_exceptions=False`, `mode="auto"`, `client_info`, `extensions`, `prior_discover`. The last 3,366 characters of this API page were not read. https://py.sdk.modelcontextprotocol.io/api/mcp/client/client/ and https://py.sdk.modelcontextprotocol.io/handlers/cancellation/
69. Spec on timeouts: implementations SHOULD set timeouts for all sent requests; on expiry the sender SHOULD cancel and stop waiting. Cancel by transport: Streamable HTTP, close the SSE response stream (no `notifications/cancelled` needed); stdio, the client MUST send `notifications/cancelled` with `requestId` (and optional `reason`). SDKs SHOULD allow per-request timeouts. A progress notification MAY reset the clock, but implementations SHOULD enforce a maximum timeout regardless. The client SHOULD ignore any response that arrives after cancellation. Servers MAY ignore a cancel if the request is unknown, finished, or cannot be cancelled. https://modelcontextprotocol.io/specification/2026-07-28/basic/utilities/cancellation
70. Transport timeouts differ from call timeouts. The SDK's own HTTP client uses 30 s for connect/write/pool and 300 s read. A custom `httpx2.AsyncClient` should keep `timeout=httpx2.Timeout(30.0, read=300.0)` or similar, or it gets httpx2's 5 s default and long tool calls fail with a read timeout. `max_sse_event_size` defaults to 1 MiB (set `None` to remove the cap). You own and must exit any `httpx2.AsyncClient` you pass in; the SDK never closes it. `streamable_http_client(headers=...)` raises `TypeError: streamable_http_client() got an unexpected keyword argument 'headers'`. For OAuth: `httpx2.AsyncClient(auth=OAuthClientProvider(...))`. https://py.sdk.modelcontextprotocol.io/client/transports/
71. SDK cancellation page: cancellation "works the same over stdio and Streamable HTTP", but `json_response=True` on a 2026-07-28 connection, or `stateless_http=True` on a legacy one, stops the server handler learning of the cancel, so it runs to the end. https://py.sdk.modelcontextprotocol.io/handlers/cancellation/
72. Client-side error messages worth teaching (SDK troubleshooting): `RuntimeError: Client must be used within an async context manager`; `ExceptionGroup: unhandled errors in a TaskGroup (1 sub-exception)` (anyio wrapper, read the last traceback line); `MCPError: Session not found` (server restarted or session expired, reconnect); `MCPError: Method not found` (protocol-version mismatch, see `e.error.data`); `MCPError: Server returned an error response` (server rejected the HTTP request, often a bad `Host` header); error codes `-32020` and `-32022` cannot come from a conforming client, so suspect a proxy. https://py.sdk.modelcontextprotocol.io/troubleshooting/
73. Anthropic SDK timeouts: default 10 minutes, `timeout=` accepts a float or `httpx2.Timeout`, raises `APITimeoutError`; retries default to 2 (`max_retries`); `APIConnectionError` and `APIStatusError` are the other error classes named. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### 1h. Async model client (added 2026-11, deepening)

74. `from anthropic import AsyncAnthropic`; `client = AsyncAnthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))`; `message = await client.messages.create(max_tokens=..., messages=[...], model=...)`. "The async client uses the exact same interface." Streaming: `async with client.messages.stream(...) as stream: async for text in stream.text_stream`, then `await stream.get_final_message()`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
75. Optional faster backend: `pip install "anthropic[aiohttp]"` and `AsyncAnthropic(http_client=DefaultAioHttpClient())` used as `async with`. The SDK sends requests with `httpx2`; custom clients must be `httpx2` clients (a plain `httpx` client raises `TypeError`). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
76. The tutorial's `Anthropic()` is the sync client, and its `anthropic.messages.create(...)` calls inside `async def process_query` block the event loop while the model call runs (this is visible from the code in section 3A plus fact 74; the consequence is stated in section 7).

### 1i. Alternatives to writing your own client (added 2026-11, deepening)

77. Messages API MCP connector (beta): "connect to remote MCP servers directly from the Messages API without a separate MCP client". Beta headers named on the page: `mcp-client-2025-11-20` (current examples) and `mcp-client-2026-09-15` (adds pinning); `mcp-client-2025-04-04` is deprecated. Python: `client.beta.messages.create(..., mcp_servers=[...], tools=[{"type": "mcp_toolset", "mcp_server_name": "example-mcp"}], betas=["mcp-client-2025-11-20"])`. https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
78. Connector limits: only MCP tool calls are supported (not resources or prompts); the server must be publicly reachable over HTTP (Streamable HTTP and SSE), "Local STDIO servers cannot be connected directly"; URL must start with `https://`; `type` must be `url`; only a bearer-style `authorization_token` field is offered. ZDR eligibility: not eligible. https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
79. Connector config: `mcp_servers[]` has `type`, `url`, `name`, optional `authorization_token`. The toolset has `type: "mcp_toolset"`, `mcp_server_name`, optional `default_config`, `configs` (per-tool), `cache_control`. Per-tool options: `enabled` (default `true`) and `defer_loading` (default `false`). Precedence: tool-specific `configs`, then `default_config`, then system defaults. Allowlist = `default_config.enabled: false` plus per-tool `enabled: true`; denylist = per-tool `enabled: false`. https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
80. Connector validation: every `mcp_servers` entry must be referenced by exactly one `mcp_toolset`, and each server by only one toolset; an unknown tool name in `configs` logs a backend warning but returns no error. Responses contain `mcp_tool_use` blocks (`id`, `name`, `server_name`, `input`) and `mcp_tool_result` blocks (`tool_use_id`, `is_error`, `content`). With `mcp-client-2026-09-15` the response may start with an `mcp_tool_listing` block; send the assistant message back unchanged and keep the header on every later request; copy a block's `tools` into the toolset's `tools` field to pin the list. https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
81. Agent SDK MCP support: `ClaudeAgentOptions(mcp_servers={...}, allowed_tools=[...])`. Server config shapes: stdio `{"command", "args", "env"}`; remote `{"type": "http" | "sse", "url", "headers"}` (`"streamable-http"` is an alias only in JSON config files; use `"http"` in code). Tool names `mcp__<server>__<tool>`; `allowed_tools=["mcp__github__*"]` allows a whole server. MCP tools need explicit permission; `acceptEdits` does not auto-approve them, `bypassPermissions` does but disables most other prompts. Tool search is on by default. https://code.claude.com/docs/en/agent-sdk/mcp
82. Agent SDK failure handling: the `system` `init` message lists each server with `status` of `"pending"`, `"connected"`, `"failed"`, `"needs-auth"` or `"disabled"`. A server that fails to connect does NOT raise; check the status. `"pending"` is not a failure by itself. The SDK does not run an interactive OAuth flow; pass a token in `headers`. `get_mcp_status()` and `reconnect_mcp_server()` exist on `ClaudeSDKClient`. Connection timeout is 30 s by default (`MCP_TIMEOUT`, ms); tool-call limit is `MCP_TOOL_TIMEOUT`. https://code.claude.com/docs/en/agent-sdk/mcp

### 1j. Human approval and audit (added 2026-11, deepening)

83. Spec (SHOULD): "always be a human in the loop with the ability to deny tool invocations"; show which tools are exposed; visual indicators when tools are invoked; confirmation prompts for operations. Clients SHOULD show tool inputs to the user before calling the server "to avoid malicious or accidental data exfiltration", validate results before passing to the LLM, implement timeouts, and log tool usage for audit. Clients MUST treat tool annotations as untrusted unless the server is trusted. The spec gives no log format or approval API; that design is yours. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
84. Anthropic recommends writing instructive error text in `tool_result` (what went wrong and what to try next) and limiting how many retries the loop allows when Claude re-calls a failing tool. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls

## 2. Setup facts

- Create project: `uv init mcp-client`, `cd mcp-client`, `uv venv`, `source .venv/bin/activate`, `uv add mcp anthropic python-dotenv`, then `rm main.py` and `touch client.py`. https://modelcontextprotocol.io/docs/develop/build-client
- Plain pip alternative: `pip install mcp` (the `mcp[cli]` extra adds the `mcp` command with `mcp dev`, `mcp run`, `mcp install`). https://pypi.org/project/mcp/ and https://github.com/modelcontextprotocol/python-sdk
- Anthropic SDK: `pip install anthropic`. https://pypi.org/project/anthropic/
- Python: the SDK docs and README say Python 3.11+; the PyPI summary page for `mcp` said 3.10 or later. These disagree; use 3.11 or later. https://py.sdk.modelcontextprotocol.io/ and https://pypi.org/project/mcp/
- Env var: `ANTHROPIC_API_KEY` (create at https://console.anthropic.com/settings/keys, per the tutorial). Set with `echo "ANTHROPIC_API_KEY=your-api-key-goes-here" > .env` and `echo ".env" >> .gitignore`. https://modelcontextprotocol.io/docs/develop/build-client
- Cost and account: calling Claude needs an Anthropic Console account and key, and credits (a missing-credit error is named in the troubleshooting list). Connecting to your own server over stdio costs nothing; listing tools makes no model call. https://modelcontextprotocol.io/docs/develop/build-client
- Model IDs: the tutorial uses `claude-haiku-5-5`. The 2.2 brief uses `claude-sonnet-5-5`. Both `claude-sonnet-5-5` and `claude-haiku-5-5` are CONFIRMED in the supported-models list on https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools (opened 2026-11-26). Either works as a string; keep the 2.2 loop's ID for consistency, or use the cheaper Haiku for practice. https://modelcontextprotocol.io/docs/develop/build-client
- Run the tutorial client: `uv run client.py path/to/server.py` (Python server) or `uv run client.py path/to/build/index.js` (Node). Type `quit` or close stdin to exit. https://modelcontextprotocol.io/docs/develop/build-client
- Server under test: the learner's 5.3 server. Fallback if it is not usable: the weather server from the quickstart resources, named in the tutorial as `.../quickstart-resources/weather-server-python/weather.py` (path not opened). https://modelcontextprotocol.io/docs/develop/build-client

### 2a. Added setup facts (added 2026-11, deepening)

- Async Anthropic client needs no extra package: `from anthropic import AsyncAnthropic` (same `pip install anthropic`). Optional `pip install "anthropic[aiohttp]"`. Python 3.10 or later for the Anthropic SDK. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Messages API connector: needs the beta header (`betas=["mcp-client-2025-11-20"]` through `client.beta.messages.create`), a publicly reachable `https://` server and the same `ANTHROPIC_API_KEY`; so your local stdio 5.3 server cannot be used with it. Supported model list on the page includes `claude-sonnet-5-5` and `claude-haiku-5-5`. https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
- Agent SDK package and import: `from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage` (package name `claude-agent-sdk` was not shown on the MCP page; install command not verified here). https://code.claude.com/docs/en/agent-sdk/mcp
- Multi-server lab needs two servers with a colliding tool name. The SDK docs example uses `uv run mcp run library_server.py` style commands (`StdioServerParameters(command="uv", args=["run", "mcp", "run", "library_server.py"])`); that requires the `mcp[cli]` extra. https://py.sdk.modelcontextprotocol.io/client/session-groups/
- JSON Schema validation of `structured_content` needs a validator library of your choice; none is named by the SDK pages (see section 7).

## 3. Reference code

### A. Official Python client tutorial, the tool loop (the core to adapt into the 2.2 loop)

Source: https://modelcontextprotocol.io/docs/develop/build-client (the page assembles `client.py`; excerpt below is the `process_query` part plus imports and server params).

```python
import asyncio
import sys

from mcp import Client, StdioServerParameters
from mcp.client.stdio import stdio_client
from mcp_types import TextContent

from anthropic import Anthropic
from dotenv import load_dotenv

load_dotenv()  # load environment variables from .env

MODEL = "claude-haiku-5-5"
# The model thinks adaptively unless told otherwise, and max_tokens caps thinking
# plus the reply, so leave room for both.
MAX_TOKENS = 10000
MAX_TOOL_TURNS = 10
anthropic = Anthropic()


def server_params(server_script_path: str) -> StdioServerParameters:
    """Describe the subprocess that runs an MCP server

    Args:
        server_script_path: Path to the server script (.py or .js)
    """
    if server_script_path.endswith(".py"):
        command = "python"
    elif server_script_path.endswith(".js"):
        command = "node"
    else:
        raise ValueError("Server script must be a .py or .js file")

    return StdioServerParameters(command=command, args=[server_script_path])


async def process_query(client: Client, query: str) -> str:
    """Process a query using Claude and available tools"""
    messages = [
        {
            "role": "user",
            "content": query
        }
    ]

    tool_list = await client.list_tools()
    available_tools = [{
        "name": tool.name,
        "description": tool.description,
        "input_schema": tool.input_schema
    } for tool in tool_list.tools]

    final_text = []

    # Initial Claude API call
    response = anthropic.messages.create(
        model=MODEL,
        max_tokens=MAX_TOKENS,
        messages=messages,
        tools=available_tools
    )

    for _ in range(MAX_TOOL_TURNS):
        # Process response and collect tool calls
        tool_uses = []
        for content in response.content:
            if content.type == 'text':
                final_text.append(content.text)
            elif content.type == 'tool_use':
                tool_uses.append(content)

        if not tool_uses:
            return "\n".join(final_text)

        tool_results = []
        for tool_use in tool_uses:
            # Execute tool call
            result = await client.call_tool(tool_use.name, tool_use.input)
            final_text.append(f"[Calling tool {tool_use.name} with args {tool_use.input}]")

            tool_results.append({
                "type": "tool_result",
                "tool_use_id": tool_use.id,
                "content": "\n".join(
                    block.text
                    for block in result.content
                    if isinstance(block, TextContent)
                ),
                "is_error": result.is_error
            })

        # Replay the assistant turn as returned, then answer all of its
        # tool calls in a single user message
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

        # Get next response from Claude
        response = anthropic.messages.create(
            model=MODEL,
            max_tokens=MAX_TOKENS,
            messages=messages,
            tools=available_tools
        )

    # The turn cap was hit. Keep the last response's text. If it asked for
    # more tools, say they were not run.
    final_text.extend(content.text for content in response.content if content.type == 'text')
    if any(content.type == 'tool_use' for content in response.content):
        final_text.append(f"[Stopped after {MAX_TOOL_TURNS} tool-use turns]")
    return "\n".join(final_text)
```

Changed from the original: only excerpted (the `chat_loop` and `main` functions are left out here). Otherwise unchanged. Caution: this page imports `TextContent` from `mcp_types`, while the SDK Clients page (https://py.sdk.modelcontextprotocol.io/client/) shows `from mcp.types import TextContent`. Not run in this job; the lesson writer should check which import resolves in the installed `mcp` version.

### B. Official: stdio and Streamable HTTP clients

Source: https://py.sdk.modelcontextprotocol.io/client/transports/

```python
from mcp import Client, StdioServerParameters

server = StdioServerParameters(
    command="uv",
    args=["run", "server.py"],
    env={"BOOKSHOP_API_KEY": "secret"},
)

async def main() -> None:
    async with Client(server) as client:
        result = await client.list_tools()
        print([tool.name for tool in result.tools])
```

Unchanged. (The HTTP form is `async with Client("http://localhost:8000/mcp") as client:`, same page.)

### C. Official: pagination loop

Source: https://py.sdk.modelcontextprotocol.io/client/ (a fragment; the page shows it inside a helper, the enclosing function was not shown).

```python
page = await client.list_tools(cursor=cursor)
tools.extend(page.tools)
if page.next_cursor is None:
    return tools
cursor = page.next_cursor
```

Unchanged (fragment only; the surrounding `while` loop and initial `cursor = None` are not shown on the page).

### D. Multiple servers with a name hook (added 2026-11, deepening)

Source: https://py.sdk.modelcontextprotocol.io/client/session-groups/

```python
import asyncio

from mcp import ClientSessionGroup, StdioServerParameters
from mcp.types import Implementation


def by_server(name: str, server_info: Implementation) -> str:
    return f"{server_info.name}.{name}"


async def main() -> None:
    library = StdioServerParameters(command="uv", args=["run", "mcp", "run", "library_server.py"])
    web = StdioServerParameters(command="uv", args=["run", "mcp", "run", "web_server.py"])

    async with ClientSessionGroup(component_name_hook=by_server) as group:
        await group.connect_to_server(library)
        await group.connect_to_server(web)

        print(sorted(group.tools))
        result = await group.call_tool("Web.search", {"query": "model context protocol"})
        print(result.structured_content)


if __name__ == "__main__":
    asyncio.run(main())
```

Unchanged. Page shows output `['Library.search', 'Web.search']`. Caution: a dot in the key violates Anthropic's `^[a-zA-Z0-9_-]{1,128}$` rule (fact 17), so the Claude-facing name needs another separator such as `__` or `_`; that is a change the lesson must make (see section 7).

### E. Listening for tool-list changes (added 2026-11, deepening)

Source: https://py.sdk.modelcontextprotocol.io/client/subscriptions/ (fragments; the page's full `match` statement was summarised, not copied whole).

```python
async with client.listen(tools_list_changed=True, resource_subscriptions=[BOARD]) as sub:
    async for event in sub:
        match event:
            case ToolsListChanged():
                tools = await client.list_tools()
                print("tools:", [tool.name for tool in tools.tools])
```

Changed from the original: the two fragments shown on the page were joined into one block, `BOARD` is a URI constant defined elsewhere on the page. Needs `from mcp.client.subscriptions import ToolsListChanged`. Not run.

### F. Messages API MCP connector (added 2026-11, deepening)

Source: https://platform.claude.com/docs/en/agents-and-tools/mcp-connector

```python
client = anthropic.Anthropic()

response = client.beta.messages.create(
    model="claude-opus-5-5",
    max_tokens=1000,
    messages=[{"role": "user", "content": "What tools do you have available?"}],
    mcp_servers=[
        {
            "type": "url",
            "url": "https://example-server.modelcontextprotocol.io/sse",
            "name": "example-mcp",
            "authorization_token": "YOUR_TOKEN",
        }
    ],
    tools=[{"type": "mcp_toolset", "mcp_server_name": "example-mcp"}],
    betas=["mcp-client-2025-11-20"],
)

print(response)
```

Unchanged. (Allowlist form from the same page: `{"type": "mcp_toolset", "mcp_server_name": "google-calendar-mcp", "default_config": {"enabled": false}, "configs": {"search_events": {"enabled": true}}}`.)

### G. Manual MRTR-related and cache calls (added 2026-11, deepening)

Source: https://py.sdk.modelcontextprotocol.io/client/caching/ (condensed by the fetch tool, not verbatim)

```python
from mcp import Client
from mcp.client import CacheConfig

async with Client(
    "https://api.example.com/mcp",
    cache=CacheConfig(default_ttl_ms=5_000, partition="user-123"),
) as client:
    await client.list_tools()                      # fetched; stored if hinted
    await client.list_tools()                      # served from cache while fresh
    await client.list_tools(cache_mode="refresh")  # fetch and replace entry
    await client.list_tools(cache_mode="bypass")   # round trip, cache untouched
```

Unchanged from the fetched summary; the page's own wording may differ slightly. The elicitation callback has no full code sample in this brief: only its signature is verified (fact 54).

## 4. Versions (checked 2026-11-25)

- `mcp` (Python MCP SDK) on PyPI: 2.3.0, released October 2, 2026. https://pypi.org/project/mcp/ (read via summary)
- Python SDK docs: "v2, the current stable release line". https://py.sdk.modelcontextprotocol.io/
- Tutorial requirement: Python MCP SDK 2.0.0 or higher. https://modelcontextprotocol.io/docs/develop/build-client
- MCP specification version used in the docs: 2026-07-28. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- `anthropic` on PyPI: 2.14.0, released November 24, 2026; Python 3.10 or later. https://pypi.org/project/anthropic/ (read via summary)
- Model IDs: `claude-haiku-5-5` (tutorial), `claude-sonnet-5-5` (2.2 brief).
- Added 2026-11-27 (deepening): Anthropic API version header shown in the connector docs is `anthropic-version: 2026-10-21`; the Python SDK page says "Version 2.0.0 is the first to use `2026-10-21`". Connector beta headers: `mcp-client-2025-11-20`, `mcp-client-2026-09-15` (`mcp-client-2025-04-04` deprecated). Anthropic SDK requires Python 3.10+ and sends requests with `httpx2`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python and https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
- Added 2026-11-27: Agent SDK MCP page mentions Claude Code v2.1.274 (`CLAUDE_CODE_MCP_STARTUP_WAIT_MS`) and v2.1.307 behaviour notes; these are Claude Code versions, not SDK package versions. https://code.claude.com/docs/en/agent-sdk/mcp

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Build an MCP client (official tutorial) | https://modelcontextprotocol.io/docs/develop/build-client | Full Python client with Claude: setup, tool conversion, loop, troubleshooting | 5.3, 2.2 | 45 min | Essential |
| Python SDK docs: Clients | https://py.sdk.modelcontextprotocol.io/client/ | `Client`, `list_tools`, `call_tool`, `CallToolResult`, errors, pagination | 5.3 | 20 min | Essential |
| Python SDK docs: Transports | https://py.sdk.modelcontextprotocol.io/client/transports/ | stdio and Streamable HTTP, env allow-list, timeouts, headers | 5.3 | 15 min | Essential |
| MCP spec: Tools (2026-07-28) | https://modelcontextprotocol.io/specification/2026-07-28/server/tools | `tools/list`, `tools/call`, tool fields, error kinds, client security duties | 5.1 | 25 min | Essential |
| Python SDK docs: Server tools | https://py.sdk.modelcontextprotocol.io/servers/tools/ | `@mcp.tool()` and its `name=` / `description=` options; no statement on dotted names | 5.3 | 10 min | Optional |
| Python SDK README | https://github.com/modelcontextprotocol/python-sdk | Install, `Client` quickstart, link to v2 docs | 1.1 | 10 min | Optional |
| Python SDK docs: Multiple servers (opened 2026-11-27) | https://py.sdk.modelcontextprotocol.io/client/session-groups/ | `ClientSessionGroup`, `component_name_hook`, duplicate-name error | 5.5 | 10 min | Essential (added 2026-11, deepening) |
| Python SDK docs: Callbacks | https://py.sdk.modelcontextprotocol.io/client/callbacks/ | elicitation, sampling, roots, logging, `message_handler` | 5.5 | 15 min | Essential (added 2026-11, deepening) |
| Python SDK docs: Multi-round-trip requests | https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/ | Client auto-retry, round cap, manual loop, errors | 5.5 | 15 min | Essential (added 2026-11, deepening) |
| MCP spec: Multi Round-Trip Requests | https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr | `InputRequiredResult`, `inputResponses`, `requestState` rules | 5.1 | 15 min | Essential (added 2026-11, deepening) |
| MCP spec: Elicitation | https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation | form and URL modes, actions, client MUSTs | 5.1 | 20 min | Essential (added 2026-11, deepening) |
| Python SDK docs: Subscriptions, Caching (clients) | https://py.sdk.modelcontextprotocol.io/client/subscriptions/ and https://py.sdk.modelcontextprotocol.io/client/caching/ | `client.listen`, events, `CacheConfig`, `cache_mode` | 5.5 | 20 min | Optional (added 2026-11, deepening) |
| MCP spec: Subscriptions, Cancellation | https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions and https://modelcontextprotocol.io/specification/2026-07-28/basic/utilities/cancellation | wire format of listen stream; timeouts and cancel per transport | 5.1 | 20 min | Optional (added 2026-11, deepening) |
| Anthropic: MCP connector | https://platform.claude.com/docs/en/agents-and-tools/mcp-connector | server-side alternative to your own client, limits | 2.2 | 20 min | Essential (added 2026-11, deepening) |
| Agent SDK: MCP | https://code.claude.com/docs/en/agent-sdk/mcp | `mcp_servers`, `allowed_tools`, init status, failure handling | 6.1 not required | 20 min | Optional (added 2026-11, deepening) |
| Anthropic: Handle tool calls | https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls | `tool_result` content block types, ordering rules | 2.2 | 10 min | Essential (added 2026-11, deepening) |
| Anthropic Python SDK page (async) | https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python | `AsyncAnthropic`, timeouts, retries | 1.4 | 10 min | Optional (added 2026-11, deepening) |

## 6. Maturity

Established for the pattern (a client lists tools, converts them, forwards calls, returns results). Emerging for the details: the Python SDK moved to v2 with a new `Client` API and the spec version is dated 2026-07-28, so names and imports differ from older tutorials and can shift again (the `mcp_types` versus `mcp.types` mismatch above is an example).

## 7. Team advice, not from the docs

- Teach the client as three small pieces: connect, list-and-convert, call-and-return. The 2.2 loop changes in only two places: `tools` comes from `list_tools()` and `run_tool` becomes `await client.call_tool(...)`. This is my framing, not a doc claim.
- The 2.2 loop is synchronous; `Client` is async. The lesson must show wrapping the loop in `async def` and `asyncio.run`, which links to topic 1.4.
- Keep one connection open for the whole session, not one per query; each stdio connection launches a process.
- Convert tool names deliberately: reject or rename any name Claude would not accept, and prefix with the server name if combining servers.
- Log every `call_tool` with name, arguments (redact secrets) and duration; add a per-call timeout (for example `asyncio.wait_for`) since the spec says clients SHOULD time out.
- Treat `result.content` from a server as untrusted input to the model (prompt injection through tool results).
- Fallback starter: if the learner's 2.2 loop or 5.3 server is broken, give them the tutorial `client.py` plus any small stdio server (the weather quickstart), and have them replace the model call with their own loop.
- For the debug task, plant: a wrong script path, a missing `env=` value for the server, and a tool name with a dot.

### 7a. Added 2026-11-27 (deepening), team advice, NOT from the docs

- Routing design: keep your own dict `claude_name -> (server_key, original_name)`. Build `claude_name` as `f"{server_key}__{tool}"`, sanitise to `^[a-zA-Z0-9_-]{1,128}$`, check for collisions after sanitising, and look up the original name before `call_tool`. Use a key you choose yourself (config key) rather than `serverInfo.name`, because the spec says not to rely on `serverInfo.name` for uniqueness. If you use `ClientSessionGroup`, its hook produces the group key; you still need a Claude-safe name on top (the doc example uses a dot).
- Non-text mapping (my conclusion from facts 36 to 38): text to `{"type":"text"}`; image to `{"type":"image","source":{"type":"base64","media_type":mimeType,"data":data}}`; embedded text resource to a text block or a `document` block; `resource_link` to a text line with the URI (optionally follow with `read_resource`); audio has no Claude block, so describe it in text or drop it and say so. Always put an explicit text fallback so the model never gets an empty result. Cap size yourself.
- Validation: validate `structured_content` against `tool.output_schema` with a library such as `jsonschema` (Draft 2020-12 validator); on mismatch, set `is_error` true in the `tool_result` or log and pass the text content, and decide which in advance. Tell the model something short, not the raw invalid payload.
- Approval gate: wrap `call_tool` in one function `guarded_call(name, args)` that (1) checks an allowlist, (2) asks the human for tools marked destructive (the `destructiveHint` annotation is untrusted, so use your own list for servers you do not own), (3) logs a JSON line with timestamp, server, tool, redacted args, duration, `is_error`. Return a denial as a `tool_result` with `is_error: true` and an instructive message.
- Timeouts: use `read_timeout_seconds` on the call and also `asyncio.timeout()` around the whole tool turn as a second cap; test both with a server tool that sleeps.
- Async: swap `Anthropic` for `AsyncAnthropic` and `await` the model call; otherwise one slow model call stalls any concurrent listener task (for example a `client.listen` loop). Demonstrate by running a ticker task alongside the sync call.
- List changes: simplest robust design is a background task that, on `ToolsListChanged`, rebuilds the tool list under a lock; the loop reads a snapshot once per model turn so a turn never sees half an update. If you pass tools to the Messages API with `cache_control`, a changed list invalidates that cache.
- Decision guide (my framing): connector for remote HTTPS servers and tools-only needs; Agent SDK when you want Claude Code's loop, permissions and tool search; your own client when you need stdio, resources, prompts, elicitation, custom approval or multi-provider routing.
- Unknown-exception text (review item 1, team advice, not from the docs): in an approval wrapper's `except Exception` branch, send the model only the exception type (for example `Tool call failed (TimeoutError). Check the arguments.`) and write the full text to the audit log. Exception text can hold secrets. Anthropic's handle-tool-calls page recommends instructive error text (fact 84), but it does not say to include raw exception text. The lesson.md `guarded_call` code needs this change; that file is outside the researcher's scope.
- Elicitation lab: a tiny server tool that returns `input_required` is not yet verified (server MRTR in 5.8 area); use a fake `elicitation_callback` that returns `ElicitResult(action="decline")` first, then `accept`, to show both paths.

## 8. Could not verify

- Whether `from mcp_types import TextContent` (tutorial) or `from mcp.types import TextContent` (SDK docs) is correct for the installed `mcp` 2.x; neither was run.
- The Python version floor: SDK docs and README say 3.11+; the PyPI summary said 3.10+.
- RESOLVED 2026-11-27: `read_timeout_seconds` is a `Client(...)` constructor parameter and a `call_tool(...)` parameter (API reference, https://py.sdk.modelcontextprotocol.io/api/mcp/client/client/). Its expiry behaviour and exception type were not shown.
- RESOLVED 2026-11-27: `MCPError` import path is `mcp.shared.exceptions.MCPError` (session-groups page).
- PyPI versions came from summaries, not raw pages.
- Dotted server tool names: the SDK server tools page (https://py.sdk.modelcontextprotocol.io/servers/tools/, opened 2026-11-26) says only that "`name=` and `description=` are also accepted by `@mcp.tool()`" and that the default name is the function name. It says nothing about allowed characters or dots, so `@mcp.tool(name="stock.check")` is NOT confirmed by the SDK docs. The spec's tool-name rule does allow dots (fact 17). Fallback if `MCPServer` rejects or rewrites a dotted name: write a tiny hand-written fake stdio server, or stub the `list_tools()` result in the lab with a tool whose name contains a dot, and test the rename step against that. Lab must run a one-line check (`print([t.name for t in (await client.list_tools()).tools])`) before relying on the dot.
- Resolved on 2026-11-26: Anthropic name regex and both model IDs (`claude-sonnet-5-5`, `claude-haiku-5-5`) were re-opened on define-tools and confirmed.
- The last 4,125 characters of build-client were read through a second call at offset 100000; they are the end of the Rust section.
- RESOLVED 2026-11-27: the SDK session-groups, callbacks and caching client pages were opened during deepening (facts 29-34, 54, 58, 61, 66, 67).
- No code in this brief was executed.
- Added 2026-11-27 (deepening): the SDK Multi-round-trip page (https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/) does not name the exception raised past `input_required_max_rounds`; the API reference mentions `InputRequiredRoundsExceededError` but its import path and definition were not read. The last 3,366 characters of the `Client` API reference page were not read.
- Whether the Python SDK validates `structured_content` against `output_schema` automatically: not stated on any page opened. Treat as not done.
- Callback pages gave no separate `list_changed` callback for tools; the documented route is `client.listen(...)`. `message_handler` may also surface notifications but that was not shown for tools.
- URLs https://py.sdk.modelcontextprotocol.io/mrtr/ and /server/mrtr/ returned 404; the correct page is /handlers/multi-round-trip/.
- Spec URL for cancellation: the `utilities/cancellation` page opened fine, but the subscriptions page links to `basic/patterns/cancellation.md`; the two paths were not compared.
- Extensions mechanism (`capabilities.extensions`, `Client(extensions=...)`) and Tasks are 5.8 scope; not researched here.
- Agent SDK install command (`claude-agent-sdk` package) was not shown on the pages opened.
- A working end-to-end elicitation example (server tool + client callback) was not found in the pages opened.
