# Resources: 5.3 Build an MCP server that offers tools

Date researched: 2026-11-25. Outcome: build a server that wraps a mock internal API, with input validation and clear errors, and use it from Claude Code. Prerequisites: 5.2, 1.2, 1.3, 1.4.

Source short names used below:
- BUILD = https://modelcontextprotocol.io/docs/develop/build-server
- PYTOOLS = https://py.sdk.modelcontextprotocol.io/servers/tools/
- PYERR = https://py.sdk.modelcontextprotocol.io/servers/handling-errors/ (read via a summarising fetch tool, not verbatim; wording below is paraphrase unless in quotes)
- PYSTRUCT = https://py.sdk.modelcontextprotocol.io/servers/structured-output/ (summarised fetch, same caveat)
- SPEC = https://modelcontextprotocol.io/specification/2025-06-18/server/tools
- CCMCP = https://code.claude.com/docs/en/mcp
- PYPI = https://pypi.org/project/mcp/

## 1. Key facts

1. An MCP server can offer three capability types: Resources (file-like data a client can read), Tools (functions the LLM can call, with user approval), Prompts (pre-written templates). This topic is about tools. https://modelcontextprotocol.io/docs/develop/build-server
2. The official Python quickstart says: Python 3.10 or higher, and "You must use the Python MCP SDK 2.0.0 or higher." Install with `uv add "mcp[cli]"`. https://modelcontextprotocol.io/docs/develop/build-server
3. Server object: `from mcp.server import MCPServer` then `mcp = MCPServer("weather")`. The class "uses Python type hints and docstrings to automatically generate tool definitions". (Older tutorials use `FastMCP`; the current docs use `MCPServer`.) https://modelcontextprotocol.io/docs/develop/build-server
4. A tool is a function decorated with `@mcp.tool()`. Tool name = function name; the docstring is the description the model reads. https://py.sdk.modelcontextprotocol.io/servers/tools/
5. Input schema comes from type hints, sent in `tools/list`. Parameters without defaults go in `required`; a default makes the argument optional. https://py.sdk.modelcontextprotocol.io/servers/tools/
6. Docs quote: "Type hints aren't documentation here. They are the contract." Invalid input is rejected before your function runs. https://py.sdk.modelcontextprotocol.io/servers/tools/
7. Constraints: wrap the type in `Annotated[...]` with a Pydantic `Field`. `Field(description=...)` adds a per-argument description; `ge`/`le` become `minimum`/`maximum`; `Literal[...]` becomes an enum; a Pydantic model parameter becomes a nested JSON object and your function receives a validated instance. https://py.sdk.modelcontextprotocol.io/servers/tools/
8. Out-of-range input returns a tool error such as "Input should be less than or equal to 50" without running your function, so the model can read it and retry. https://py.sdk.modelcontextprotocol.io/servers/tools/
9. Use `async def` for I/O and `await` inside; a plain `def` tool also works (the SDK runs it in a thread so it does not block). https://py.sdk.modelcontextprotocol.io/servers/tools/
10. `@mcp.tool()` also takes `name=`, `description=`, `title` and `annotations` (a `ToolAnnotations` with `read_only_hint`, `open_world_hint`, `destructive_hint`, `idempotent_hint`; the last two apply only to tools that write). Docs: "They are hints, not security." https://py.sdk.modelcontextprotocol.io/servers/tools/
11. Raise `ToolError` for failures the model could fix or work around. Import: `from mcp.server.mcpserver.exceptions import ToolError`. The call returns with `is_error=True`, your message is in `content` in the form `Error executing tool <name>: <your message>` (page example: "Error executing tool get_author: No book titled 'Nothing' in the catalog."), the server logs at INFO without a traceback. The prefix is the same as the bare crash text in fact 13, so the two are told apart by whether a message follows the colon. A returned error string gets `is_error=False`, so it looks like success. Docs advise never to `return` an error message from a tool. https://py.sdk.modelcontextprotocol.io/servers/handling-errors/ and https://modelcontextprotocol.io/docs/develop/build-server
12. `MCPError` is not caught by the tool wrapper: the whole `tools/call` fails with a JSON-RPC error and the model sees no result; `code`, `message`, `data` are forwarded unchanged (example `INVALID_PARAMS` = `-32602`). Use it when a smarter model could not have avoided the failure. Imports seen on re-check (2026-11-26): `from mcp import MCPError`, `from mcp.server import MCPServer`, `from mcp.types import INVALID_PARAMS`; sample raise: `raise MCPError(code=INVALID_PARAMS, message=f"No book titled {title!r} in the catalog.")`. https://py.sdk.modelcontextprotocol.io/servers/handling-errors/
13. Any other uncaught exception is treated as a crash: client gets `is_error=True` with only "Error executing tool <name>"; the full traceback is logged at ERROR and details stay hidden from the client. https://py.sdk.modelcontextprotocol.io/servers/handling-errors/
14. Rule of thumb from the docs: ask "could a smarter model have avoided the failure?" If yes, `ToolError`; if no, `MCPError`. https://py.sdk.modelcontextprotocol.io/servers/handling-errors/
15. Spec: tools use two error mechanisms. Protocol errors (JSON-RPC, e.g. unknown tool, invalid arguments, example code `-32602`, message "Unknown tool: invalid_tool_name") and tool execution errors reported inside the result with `isError: true` (API failures, invalid input data, business logic errors). https://modelcontextprotocol.io/specification/2025-06-18/server/tools (Update 2026-11-27: this is the 2025-06-18 wording; the 2025-11-25 and 2026-07-28 pages classify input validation errors as tool execution errors, see fact 77.)
16. Spec tool definition fields: `name`, `title` (optional), `description`, `inputSchema` (JSON Schema), `outputSchema` (optional), `annotations` (optional; clients MUST treat as untrusted unless from trusted servers). https://modelcontextprotocol.io/specification/2025-06-18/server/tools
17. Spec messages: `tools/list` (supports pagination with `cursor`) and `tools/call` with `params.name` and `params.arguments`; result has `content` (e.g. `{"type":"text","text":...}`) and `isError`. https://modelcontextprotocol.io/specification/2025-06-18/server/tools
18. Spec security: servers MUST validate all tool inputs, implement access controls, rate limit tool invocations, and sanitize tool outputs. Clients SHOULD keep a human able to deny calls. https://modelcontextprotocol.io/specification/2025-06-18/server/tools
19. Return type = output schema. Scalars (`str`, `int`, ...) are wrapped as `{"result": ...}` in `structured_content`; a Pydantic `BaseModel` or `dict[str, ...]` is used as the object directly; return values are validated against the output schema and a mismatch returns `is_error=True`. `structured_output=False` makes a tool text-only. https://py.sdk.modelcontextprotocol.io/servers/structured-output/
20. Logging on stdio: never write to stdout, it "will corrupt the JSON-RPC messages and break your server". `print()` writes to stdout, so keep it out. Use the standard `logging` module (writes to stderr) with `logger = logging.getLogger(__name__)`. HTTP-based servers may log to stdout. https://modelcontextprotocol.io/docs/develop/build-server
21. Run over stdio: `mcp.run(transport="stdio")` inside `if __name__ == "__main__":`; start with `uv run weather.py`. https://modelcontextprotocol.io/docs/develop/build-server
22. Inspector: `uv run mcp dev server.py` starts the server and opens the MCP Inspector, an interactive UI that builds an input form from type hints. It needs `npx` on PATH. https://py.sdk.modelcontextprotocol.io/
23. Claude Code adds a stdio server with `claude mcp add [options] <name> -- <command> [args...]`. The `--` separates Claude's options (`--transport`, `--env`, `--scope`) from the server command, which is passed untouched. https://code.claude.com/docs/en/mcp
24. `--env KEY=value` takes multiple pairs; if the server name comes directly after `--env`, the CLI reads it as another pair and rejects it, so put another option such as `--transport stdio` between `--env` and the name. https://code.claude.com/docs/en/mcp
25. Manage servers: `claude mcp list`, `claude mcp get <name>`, `claude mcp remove <name>`; inside a session `/mcp` shows server status. https://code.claude.com/docs/en/mcp
26. Scopes: local (default, `~/.claude.json`, only you, current project), project (`.mcp.json` in project root, shared via version control), user (`~/.claude.json`, all your projects). `.mcp.json` stdio entries use `command`, `args`, `env`; values support `${VAR}` and `${VAR:-default}`. Project-scope servers prompt for approval in interactive sessions; reset with `claude mcp reset-project-choices`. https://code.claude.com/docs/en/mcp
27. For a server name taken from another client's `mcpServers` JSON block, the page says to pick a name that uses only letters, numbers, hyphens and underscores. (The page does not state this as a hard limit for `claude mcp add`.) Also: `claude mcp add` rejects a reserved name; adding the same name again at the same scope fails with `MCP server sentry already exists in local config` (sentry is the page's example name); to remove a same-named entry from one scope the page shows `claude mcp remove <name> --scope <scope>`. https://code.claude.com/docs/en/mcp
28. Claude Code output limits: default max MCP output 25,000 tokens (`MAX_MCP_OUTPUT_TOKENS` to change); warning at 10,000 tokens; successful text results over 50,000 characters are saved to a file and replaced with a file path message; a tool can raise its own limit via `_meta["anthropic/maxResultSizeChars"]` (ceiling 500,000). https://code.claude.com/docs/en/mcp
29. When a tool returns `isError: true`, Claude receives the result text as the error message; error text longer than about 11,000 characters keeps the first 5,000 and last 5,000 characters. So error messages should be short and specific. https://code.claude.com/docs/en/mcp
30. Startup timeout for a server: `MCP_TIMEOUT` env var (e.g. `MCP_TIMEOUT=10000 claude` = 10 s). Per-server `"timeout"` in `.mcp.json` is a hard wall-clock limit for tool calls. https://code.claude.com/docs/en/mcp

### 1b. Key facts: debugging with MCP Inspector (added 2026-11)

Added from the MCP docs tree dated 2026-07-28, opened 2026-11-26. Short names: INSP = https://modelcontextprotocol.io/docs/tools/inspector, INSPWEB = https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md, INSPCLI = https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md, DEBUG = https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md. All four were read through a summarising fetch tool; wording in quotes is as returned, other wording is close paraphrase.

31. The MCP Inspector is "the reference developer tool for testing and debugging MCP servers". One package, `@modelcontextprotocol/inspector`, gives three clients behind one binary: Web (default), CLI (`--cli`), TUI (`--tui`). https://modelcontextprotocol.io/docs/tools/inspector
32. Run with no install: `npx @modelcontextprotocol/inspector <server command>`. Everything after the mode flag is the command that launches the server (docs example for a PyPI server: `npx @modelcontextprotocol/inspector uvx mcp-server-git --repository ~/code/mcp/servers.git`). With no target, add servers in the UI. https://modelcontextprotocol.io/docs/tools/inspector
33. Requires Node.js 22.23.4+, 24.22.1+, or 26.12.1+. https://modelcontextprotocol.io/docs/tools/inspector
34. The web command prints a URL carrying a per-launch API token; open that printed URL, not `localhost:6274` typed from memory. Set `MCP_AUTO_OPEN_ENABLED=false` to stop the browser opening. `MCP_INSPECTOR_API_TOKEN` pins a known token. `DANGEROUSLY_OMIT_AUTH=true` disables the check (only where nothing else can reach the port). Reason: the backend can spawn processes on your machine. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md
35. By default the Inspector binds `127.0.0.1` and accepts only loopback origins; binding `HOST=0.0.0.0` is refused unless `DANGEROUSLY_BIND_ALL_INTERFACES=true`. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md
36. Web tab bar (a tab shows only if the server reports the capability): Servers (add, edit, connect), Tools (`tools` capability: browse schemas, fill arguments, call, inspect results), Prompts, Resources, Logs (`logging` capability: server `notifications/message` output), Protocol (always: JSON-RPC transcript of requests, responses, notifications), Network (HTTP/SSE servers: status, headers, bodies), Console (stdio servers: the server process's `stderr`). Network and Console never appear together. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md
37. Tools tab: select a tool to see its description, its input schema rendered as a form, and its annotations; fill the form and call it; the result renders below. This is how to see the schema the SDK generated from type hints and to try bad input. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md
38. Console tab = the stdio server's `stderr`, "where most stdio servers put their own diagnostics". So `logging` output from the server (fact 20) appears there. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md
39. Pin the "monitor group" (Tasks, Logs, Protocol, Network, Console) to a right-hand sidebar (320 to 720 px wide) to watch traffic while using the Tools tab. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md
40. Active sessions (header button): when a tab closes the backend keeps the session 60 seconds, then closes it and ends the stdio server process. Session status: This tab, Attached, Detached (no tab attached), Closed (transport died, e.g. server process exited or crashed). Terminate ends a session and its stdio process. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md
41. CLI mode: each run connects, sends one request named by `--method`, prints the result and exits. Example: `npx @modelcontextprotocol/inspector --cli node build/index.js --method tools/list`. Methods include `initialize` (connect-only probe returning `{serverInfo, protocolVersion, capabilities, instructions}`), `tools/list`, `tools/call` (needs `--tool-name`; optional `--tool-arg` / `--tool-args-json`), `resources/list`, `resources/read` (`--uri`), `prompts/list`, `prompts/get` (`--prompt-name`). https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md
42. `--tool-arg key=value` JSON-parses each value when it can (`count=1` sends a number) and otherwise sends a string, then converts to the type the tool's input schema declares. `--tool-args-json '{"zip":"10001"}'` passes the whole object. The two flags are mutually exclusive. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md
43. `--format text` (default) is for humans; `--format json` prints one JSON object on stdout with no banners, so it pipes to `jq`, e.g. `--method tools/list --format json | jq '.result.tools[].name'`. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md
44. CLI exit codes: `0` success; `1` usage or unexpected error; `3` server requires authentication; `4` server unreachable (DNS, connection refused, timeout); `5` tool error (`tools/call` returned `isError: true`, or tool not found); `6` `--strict` found a schema portability problem. A `tools/call` with `isError: true` still prints its payload but exits `5`. Note: this is a subset relevant to this topic; the CLI page lists more codes (2 no MCP App found on the tool, 7-9 `--verify` skill checks, 10 `--load` threshold breached, 11 server answered HTTP 429 rate limited, 130 `--load` interrupted). https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md
45. On any non-zero exit the CLI writes one JSON line to stderr, `{"error": {"code": ..., "message": ...}}`; `code` values include `tool_not_found`, `tool_is_error`, `unreachable`, `auth_required`, `error`. Parse with `2>&1 | tail -1 | jq .error`. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md
46. `tools/list --strict` reports tool-schema portability problems on stderr and exits `6` on an error-severity one. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md
47. Mode flags: `--web` (default), `--cli`, `--tui`; at most one, otherwise error `Specify at most one of --web, --cli, or --tui.` Mode flags are only recognised at the front of the command line. https://modelcontextprotocol.io/docs/tools/inspector
48. Debugging guide: the Inspector "should be your first stop"; server logs go to stderr on stdio; "Local MCP servers should not log messages to stdout". For connection failures: check client logs, verify the server process is running, test standalone with the Inspector. https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md
49. Debugging guide: a client may launch a stdio server with an undefined working directory (like `/` on macOS), so use absolute paths in config and `.env` files; stdio servers inherit only a limited subset of environment variables, so pass your own via an `env` key. https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md
50. Debugging guide, 2026-07-28 protocol: a request missing `io.modelcontextprotocol/protocolVersion` or `io.modelcontextprotocol/clientCapabilities` in `_meta` is rejected with `-32602`; `UnsupportedProtocolVersionError` is `-32022`; `MissingRequiredClientCapabilityError` is `-32021`. Protocol-level logging (`notifications/message`) is described as deprecated as of `2026-07-28`. https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md
51. Debugging guide dev cycle: use the Inspector for basic testing first, then test in the target client and monitor logs; server code changes need a client restart. https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md
52. Secrets (OAuth tokens, stdio `env:` values) go to the OS keychain when available; with no keychain they are saved to `~/.mcp-inspector/secrets.json` unencrypted unless a key is supplied. Default server catalog for web: `~/.mcp-inspector/mcp.json`. https://modelcontextprotocol.io/docs/tools/inspector
53. Quickstart host config for the Python server (re-opened 2026-11-26): `"command": "uv"` with `"args": ["--directory", "/ABSOLUTE/PATH/TO/PARENT/FOLDER/weather", "run", "weather.py"]`. The page says this makes the host launch `uv --directory /ABSOLUTE/PATH/TO/PARENT/FOLDER/weather run weather.py`, and adds: "Make sure you pass in the absolute path to your server" (`pwd` on macOS/Linux) and that you may need the full path to `uv` in `command` (`which uv`). https://modelcontextprotocol.io/docs/develop/build-server

### 1c. Key facts: deepening (added 2026-11, deepening)

Researched 2026-11-27. Short names: TOOLSLATEST = https://modelcontextprotocol.io/specification/latest/server/tools (the page text links into the `2026-07-28` tree, so it is the 2026-07-28 revision); TOOLS1125 = https://modelcontextprotocol.io/specification/2025-11-25/server/tools; BASE = https://modelcontextprotocol.io/specification/2026-07-28/basic/index; SCHEMA = https://modelcontextprotocol.io/specification/2026-07-28/schema; PAGE = https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination; CACHE = https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching. Python SDK pages under https://py.sdk.modelcontextprotocol.io/. All pages were read through a summarising fetch tool except where the text below is a direct quote of what the tool returned as a quote; treat wording as close paraphrase unless in quotes.

**A. Structured output and outputSchema as a design choice**

54. Spec (2026-07-28): `structuredContent` "can be any JSON value (object, array, string, number, boolean, or null) that conforms to the tool's `outputSchema` if one is defined". The earlier 2025-11-25 page says "a JSON object". If an `outputSchema` is provided, servers MUST return conforming structured results and clients SHOULD validate them. For backward compatibility a tool that returns structured content SHOULD also return the serialized JSON in a `TextContent` block. The page notes `structuredContent` is unrelated to LLM "structured outputs" (schema-constrained generation). TOOLSLATEST and TOOLS1125
55. `outputSchema` is optional and defaults to JSON Schema 2020-12; the spec examples include an object schema (`get_weather_data`) and an array schema (`list_users`) whose result carries `structuredContent` as an array. TOOLSLATEST
56. Python SDK mapping: the return annotation is the output schema, published in `tools/list` as `output_schema`. `BaseModel`, `TypedDict` and dataclasses are objects and not wrapped; `dict[str, ...]` (and bare `dict`) become an object with `additionalProperties` and are not wrapped (keys must be `str`; `dict[int, float]` falls back to the wrapper); scalars (`str`, `int`, `float`, `bool`, `bytes`, `None`), `list[...]`, `tuple[...]`, unions and `Optional[...]` are wrapped as `{"result": ...}`. For `-> int`, `structured_content` is `{"result": 17}`. https://py.sdk.modelcontextprotocol.io/servers/structured-output/
57. Python SDK: every result has `content` (text for the model, one `TextContent` per list item; models serialised to JSON text) and `structured_content` (data for the application). `@mcp.tool(structured_output=False)` gives text only (no `output_schema`, `structured_content` is `None`); `structured_output=True` makes schema generation mandatory and raises at import time if the type cannot produce one. Content-block classes (`TextContent`, `Image`, `Audio`, `EmbeddedResource`), bare `list` and bare `tuple` opt out by default. A class with no type-hinted body opts out silently and the model gets the object's `repr`. https://py.sdk.modelcontextprotocol.io/servers/structured-output/
58. Python SDK failure mode: return values are validated against the schema before leaving the server; on mismatch the call returns `is_error=True` and the client sees only "Error executing tool get_weather" (detail goes to the server log at ERROR). Validation checks the value, not the Python class (a plain dict that matches passes). The page does not show returning a `CallToolResult` from a high-level tool; it points to the low-level `Server` for that. https://py.sdk.modelcontextprotocol.io/servers/structured-output/
59. Claude Code reads the text `content` (the MCP page's size rules in fact 28/29 are about text results); this brief did not find a statement on how Claude Code uses `structuredContent`. See section 8.

**B. Non-text tool results**

60. Spec content block types in a tool result `content` array: `text`; `image` (`data` base64, `mimeType`); `audio` (`data` base64, `mimeType`); `resource_link` (`uri`, `name`, `description`, `mimeType`); embedded resource `{"type": "resource", "resource": {"uri", "mimeType", "text"}}`. All support optional `annotations` (`audience`, `priority`, `lastModified`). Resource links "are not guaranteed to appear in the results of a `resources/list` request". Servers using embedded resources SHOULD implement the `resources` capability. TOOLSLATEST
61. Python SDK helpers: `from mcp.server.mcpserver import Image, Audio` (`Image(path=...)` or `Image(data=..., format="png")`; pass exactly one of `path` or `data`). With `path=` the MIME type comes from the suffix (images `.png .jpg .jpeg .gif .webp`; audio `.wav .mp3 .ogg .flac .aac .m4a`; unknown suffix falls back to `application/octet-stream`). With `data=` pass `format=`; defaults are `image/png` and `audio/wav`, so MP3 bytes without `format` would be labelled WAV. `Image` becomes `ImageContent` (base64 `data` plus `mime_type`); `Audio` becomes `AudioContent`; both leave `structured_content` as `None`. https://py.sdk.modelcontextprotocol.io/servers/media/
62. Python SDK: `from mcp.types import Icon, EmbeddedResource, TextResourceContents`. `EmbeddedResource(resource=TextResourceContents(uri=..., mime_type=..., text=...))` returns a document as a `resource` block (use `BlobResourceContents` with base64 `blob` for binary). `ResourceLink(name=..., uri=...)` sends only a pointer the client can read later with `resources/read` (the page does not name its module). Neither has a helper and neither sets `structured_content`. https://py.sdk.modelcontextprotocol.io/servers/media/
63. Claude Code limit that affects non-text and large results: see fact 28 (text results over 50,000 characters saved to a file; `_meta["anthropic/maxResultSizeChars"]`, ceiling 500,000). How Claude Code renders `image`, `audio` or `resource_link` blocks was not found on the pages opened. https://code.claude.com/docs/en/mcp

**C. Context, lifespan and dependency injection (Python SDK)**

64. `Context`: add a parameter annotated `Context` to a tool, resource or prompt function; the SDK injects a new object per request and finds the parameter by its type annotation, so the name is free (`ctx` by convention). The parameter is not part of the tool's input schema. Import: `from mcp.server.mcpserver import Context`. Context is injected only into the registered function; helpers must be passed `ctx` as an ordinary argument. https://py.sdk.modelcontextprotocol.io/handlers/context/
65. `Context` members listed on the page: `ctx.request_id`; `await ctx.read_resource(uri)` (reads one of the server's own resources); `await ctx.report_progress(progress, total, message)`; `await ctx.elicit(message, schema)` and `await ctx.elicit_url(...)`; `ctx.session`; `ctx.headers` (request headers from the transport, `None` on stdio; client-supplied, so use for locale or flags, not identity); `ctx.request_context` (its `lifespan_context` holds the object startup yielded). On `ctx.session`: `send_tool_list_changed()`, `send_resource_list_changed()`, `send_prompt_list_changed()`, `send_resource_updated(uri)`. For `subscriptions/listen` streams on 2026-07-28 connections: `notify_tools_changed()`, `notify_prompts_changed()`, `notify_resources_changed()`, `notify_resource_updated(uri)`. The page does not describe `ctx.log`/`ctx.info`; the Logging page says to use the standard `logging` module. https://py.sdk.modelcontextprotocol.io/handlers/context/
66. Lifespan: an async context manager `@asynccontextmanager async def app_lifespan(server: MCPServer) -> AsyncIterator[AppContext]` that yields exactly one object; pass it as `MCPServer("Bookshop", lifespan=app_lifespan)`. Code before `yield` is startup; a `finally` after it is shutdown. It runs once for the server's lifetime, not per request. Tools read it as `ctx.request_context.lifespan_context` (e.g. `.db`); annotate `Context[AppContext]` to get the type, a bare `Context` types it as `dict[str, Any]`. With no `lifespan=` the value is an empty dict, never `None`. The page does not cover stateless HTTP behaviour. https://py.sdk.modelcontextprotocol.io/handlers/lifespan/
67. Dependency injection: `from mcp.server.mcpserver import Resolve`; declare `stock: Annotated[Stock, Resolve(check_stock)]`. A resolver is a plain function whose return value becomes the parameter; its own parameters can be another `Resolve(...)`, a tool argument matched by name, or the `Context`. Resolvers run before the tool body in dependency order, are left out of the input schema, and a value the client sends for one is ignored. The graph is checked at registration: an unclassifiable parameter or a cycle raises `InvalidSignature` at startup. A resolver runs at most once per `tools/call` and again on the next call, so pools and HTTP clients belong in lifespan, not in resolvers. https://py.sdk.modelcontextprotocol.io/handlers/dependencies/

**D. Write (mutating) tools**

68. Spec `ToolAnnotations` (all are hints, "not guaranteed to provide a faithful description of tool behavior"; clients should never base decisions on annotations from untrusted servers): `title`; `readOnlyHint` ("does not modify its environment", default false); `destructiveHint` ("may perform destructive updates", false means additive only; meaningful only when `readOnlyHint == false`; default true); `idempotentHint` ("calling the tool repeatedly with the same arguments will have no additional effect"; meaningful only when `readOnlyHint == false`; default false); `openWorldHint` (interacts with an open world of external entities; default true). SCHEMA
69. Defaults matter: a tool with no annotations is treated by the spec's defaults as not read-only, destructive, not idempotent and open-world, so a read-only lookup should say `readOnlyHint` true explicitly. (Derived from the defaults in fact 68; the spec does not state this as advice.) SCHEMA
70. Python SDK spelling: `annotations=ToolAnnotations(...)` with `read_only_hint`, `open_world_hint`, `destructive_hint`, `idempotent_hint` (see fact 10); the page says they are hints, not security. TypeScript SDK v2: the `clear-catalog` example uses `annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true }`, and the page says annotations "never change how the SDK runs the tool"; clients use them to decide what to confirm. https://py.sdk.modelcontextprotocol.io/servers/tools/ and https://ts.sdk.modelcontextprotocol.io/v2/servers/tools
71. Confirmation: the spec says there SHOULD always be a human in the loop with the ability to deny tool invocations, and clients SHOULD prompt for confirmation on sensitive operations and show tool inputs before calling. Server-side, Python `ctx.elicit(message, schema)` asks the user; `result.action` is `"accept"`, `"decline"` or `"cancel"`; `result.data` exists only on accept; schemas must be flat (primitives or `Literal` of strings; a nested model makes `ctx.elicit` raise); the tool must be `async`; it only works on a legacy connection (spec 2025-11-25 or earlier) and fails on a 2026-07-28 connection; if the client never declared the elicitation capability the call fails with a protocol error `Elicitation not supported` (not a "decline"). TOOLSLATEST and https://py.sdk.modelcontextprotocol.io/handlers/elicitation/
72. State across calls: the spec's non-normative "Stateful Tools" guidance says MCP has no protocol-level session, so a server should return an explicit handle from a creation tool (example `create_basket` returns `{"basket_id": "bsk_a1b2c3"}`) and accept it on later calls. Handle design: validate the caller's authorization against the handle on every call; keep handles opaque; state the retention policy in the creation tool's description; return a tool execution error for an expired or unknown handle so the model can recover. The spec has no text on idempotency keys or partial failure; see section 7. TOOLSLATEST

**E. Tool naming rules and icons**

73. Spec tool names: SHOULD be 1 to 128 characters, case-sensitive, only `A-Z a-z 0-9 _ - .`, no spaces, commas or other special characters, unique within a server. Valid examples `getUser`, `DATA_EXPORT_v2`, `admin.tools.list`. A client or proxy that merges servers may see collisions and SHOULD disambiguate, for example by prefixing a server identifier; the `serverInfo` name is not guaranteed unique. TOOLSLATEST
74. Display name precedence is `title`, then `annotations.title`, then `name`. `description` is "like a 'hint' to the model". `icons` is an array of `Icon` objects: `src` (required; HTTP/HTTPS URL or `data:` URI), optional `mimeType`, `sizes` (e.g. `["48x48"]`, `["any"]`), `theme` (`light` or `dark`). Clients MUST support `image/png` and `image/jpeg`, SHOULD support `image/svg+xml` and `image/webp`; clients must treat icon bytes as untrusted and reject unsafe schemes. SCHEMA and BASE
75. Python SDK: `Icon(src=..., mime_type=..., sizes=[...], theme=...)`; `icons=[...]` is accepted by `MCPServer(...)`, `@mcp.tool()`, `@mcp.resource()`, `@mcp.prompt()`. https://py.sdk.modelcontextprotocol.io/servers/media/
76. Claude Code tool names: plugin-bundled servers use `mcp__plugin_<plugin-name>_<server-name>__<tool-name>` with characters outside `A-Z a-z 0-9 _ -` replaced by `_`; the page lists "The tool's full name is over 128 characters" as a cause of tools missing in cloud sessions. https://code.claude.com/docs/en/mcp

**F. Current-spec tools page and invalid-argument classification**

77. Resolved: both the 2025-11-25 and the 2026-07-28 tools pages list "Input validation errors (e.g., date in wrong format, value out of range)" under tool execution errors (`isError: true`), and list "Malformed requests (requests that fail to satisfy CallToolRequest schema)", unknown tools and server errors as protocol errors (JSON-RPC, `-32602` for "Unknown tool: invalid_tool_name"). The `CallToolResult.isError` text says errors originating from the tool SHOULD be reported inside the result "not as an MCP protocol-level error response. Otherwise, the LLM would not be able to see that an error occurred and self-correct." This agrees with the Python SDK behaviour (fact 8) and the TypeScript SDK v2 ("arguments that fail the schema return an ordinary result with `isError: true`, and the handler never runs"). The older 2025-06-18 page (fact 15) listed "invalid arguments" among protocol errors; that wording is the one that conflicted with the SDKs. Use the current wording. TOOLS1125, TOOLSLATEST, SCHEMA, https://ts.sdk.modelcontextprotocol.io/v2/servers/tools and https://py.sdk.modelcontextprotocol.io/servers/handling-errors/
78. Revision differences seen on the 2026-07-28 page: results carry `resultType` (`"complete"` or `"input_required"`; an absent value from older servers is treated as `"complete"`); every request MUST carry `_meta` fields `io.modelcontextprotocol/protocolVersion` and `io.modelcontextprotocol/clientCapabilities` (missing: `-32602`); `tools/list` results carry `ttlMs` and `cacheScope`; `execution.taskSupport` appears on the 2025-11-25 page (`"forbidden"` default, `"optional"`, `"required"`) but not on the 2026-07-28 tools page. TOOLSLATEST, TOOLS1125 and BASE

**G. JSON Schema 2020-12, $ref and portability**

79. Spec: the default dialect when `$schema` is absent is JSON Schema 2020-12; implementations MUST support at least 2020-12 and SHOULD document other dialects; an explicit `$schema` (example draft-07) is allowed; unsupported dialects must be handled "gracefully by returning an appropriate error". Root of `inputSchema` must be `type: "object"` (not `null`). For a tool with no parameters, `{ "type": "object", "additionalProperties": false }` is recommended; `{ "type": "object" }` accepts any object. BASE and SCHEMA
80. `inputSchema` may use composition (`oneOf`, `anyOf`, `allOf`, `not`), conditional (`if/then/else`), reference (`$ref`, `$defs`, `$anchor`) and annotation keywords. Official advice: "declare `properties` at the schema root and keep the branches to presence assertions such as `required`", because "a subschema that fails on a type error is indistinguishable from one that does not apply, so type constraints placed inside `oneOf` branches are not enforced for whichever branch does not match". Spec example `find_resource` uses `"oneOf": [{ "required": ["id"] }, { "required": ["name"] }]`. SCHEMA
81. `$ref`: implementations MUST NOT automatically dereference a `$ref` that resolves to a network URI; any opt-in fetching MUST be off by default and SHOULD use an allowlist or reject loopback, link-local and private addresses, apply timeouts and size limits, and log fetched URIs; a schema with an unresolved external `$ref` SHOULD be rejected, not treated as permissive. Composition keywords and `$defs` can be costly to validate, so implementations SHOULD bound depth, subschema count or validation time. BASE
82. Python SDK: `list[...]` return items become `$defs` references in the output schema (so generated schemas can contain `$defs`/`$ref`). https://py.sdk.modelcontextprotocol.io/servers/structured-output/ . The Inspector CLI `tools/list --strict` reports tool-schema portability problems and exits `6` (fact 46). What a given model provider or Claude Code does with `$ref` inside tool schemas was not found on the pages opened (section 8).

**H. Tool description engineering**

83. Anthropic engineering guidance: build "a few thoughtful tools targeting specific high-impact workflows"; consolidate related steps (a `schedule_event` tool rather than separate list and create tools); "Too many tools or overlapping tools can also distract agents"; namespace by service (`asana_search`, `jira_search`) and test prefix against suffix because results vary by model; name parameters unambiguously (`user_id`, not `user`). https://www.anthropic.com/engineering/writing-tools-for-agents
84. Same page: return high-signal, human-readable output, prefer names to cryptic IDs, offer a `response_format` style enum ("concise"/"detailed") so the agent can still get IDs for follow-up calls; limit output with pagination, filtering, range selection or truncation with sensible defaults ("For Claude Code, we restrict tool responses to 25,000 tokens by default"); write errors that "clearly communicate specific and actionable improvements" with a correctly formatted input example instead of codes or tracebacks; describe a tool "to a new hire", make implicit context (query formats, terminology) explicit, and test with an evaluation because "even small refinements to tool descriptions can yield dramatic improvements". https://www.anthropic.com/engineering/writing-tools-for-agents
85. Claude Code tool search is on by default: tool definitions are withheld, the agent gets a summary and loads up to five relevant tools per search; the search matches tool names and descriptions, so `search_slack_messages` surfaces for more requests than `query_slack`, and "Search Slack messages by keyword, channel, or date range" matches more than "Query Slack". Page figures: 50 tools can use 10-20K tokens; selection accuracy "degrades with more than 30-50 tools loaded at once"; with fewer than about 10 tools loading everything upfront is typically faster. `ENABLE_TOOL_SEARCH`: unset (on), `true`, `auto` (upfront until deferrable definitions reach 10% of context), `auto:N` (custom percent), `false` (all loaded every turn). Servers can be exempted with `alwaysLoad` (named on the page, mechanics not read). Fallbacks (re-opened 2026-11-27): the `(unset)` and `true` rows both say tool search is on but "Falls back to loading upfront on models earlier than Opus 4 and Sonnet 4, on the earlier Agent Platform models, and on Microsoft Foundry deployments hosted on Azure". On Google Cloud's Agent Platform, Claude Opus 4.5, Sonnet 4.5, Haiku 4.5 and later default to on; earlier Agent Platform models load upfront because their serving stacks reject the required beta header, and `ENABLE_TOOL_SEARCH` cannot override that. Azure-hosted Foundry deployments reject tool search server-side; the SDK detects the rejection and loads definitions upfront, and `ENABLE_TOOL_SEARCH` cannot override it. Setting `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS` keeps tool search off and `ENABLE_TOOL_SEARCH` cannot override it (on Claude Code v2.1.227 or later an organization can keep it on through managed settings). In a session that gets the HIPAA configuration, tool search is off, and neither `ENABLE_TOOL_SEARCH` nor managed settings turns it back on. Scope note: this is an Agent SDK page; its version notes refer to Claude Code releases (v2.1.221, v2.1.227, v2.1.304), but the page does not say in so many words that interactive Claude Code behaves identically. https://code.claude.com/docs/en/agent-sdk/tool-search

**I. Rate limiting and access control**

86. Spec: servers MUST validate all tool inputs, implement proper access controls, rate limit tool invocations and sanitize tool outputs; clients SHOULD implement timeouts for tool calls and log tool usage. The spec states these as requirements and gives no algorithm. The tools list "MAY vary by the authorization presented on the request" (for example only tools the granted scopes permit) but "MUST NOT vary per-connection". TOOLSLATEST
87. Python SDK middleware (marked provisional in the source; "its signature and semantics may change in a 2.x minor release"): one async function `(ctx, call_next)`, registered with `MCPServer(name, middleware=[...])` (exposed as `mcp.middleware`; outermost first). Import: `from mcp.server.context import CallNext, HandlerResult, ServerMiddleware`. It can observe, refuse (raise `MCPError`; only that message fails), rewrite params (`dataclasses.replace`) or answer directly. The page's examples are timing/logging and a concurrency cap that counts only `tools/call` and raises `MCPError` at the limit; it has no rate-limit or auth example and points to its Authorization page (`run/authorization/`, opened 2026-11-27, see fact 99) for access control. Middleware also sees `server/discover` or `initialize`, notifications (`ctx.request_id` is `None`) and unknown methods. https://py.sdk.modelcontextprotocol.io/advanced/middleware/
88. No built-in token-bucket rate limiter was found in the official Python SDK docs; a web search surfaced third-party FastMCP middleware and blog posts, which were not opened. A rate limit and a concurrency cap are different controls (arrival rate versus simultaneous calls); this distinction is team advice (section 7), not a docs statement.
99. Python SDK Authorization page (opened and re-checked 2026-11-27): import `from mcp.server.auth.middleware.auth_context import get_access_token`. It returns the `AccessToken` your `TokenVerifier` built (fields `client_id`, `scopes`, `subject`, `expires_at`, and any extra `claims`). "Outside an authenticated HTTP request it returns `None`. In-memory and over `stdio` it is always `None`." So a stdio server (this lesson's tickets server) and the in-memory `Client(mcp)` have no caller identity; per-caller access control needs HTTP (topic 5.6). `AuthSettings(required_scopes=[...])`: "every token must carry all of them"; a request with no token, or one the verifier rejects, gets HTTP 401 with `WWW-Authenticate: Bearer error="invalid_token", error_description="Authentication required"` plus a `resource_metadata` pointer, before any tool runs. The page does not document the status or header for a valid token that lacks a required scope; its guidance is that per-tool rules are enforced in your handler (you "read the scopes and refuse"), so check `token.scopes` inside the tool. "Pass one without the other and `MCPServer(...)` raises a `ValueError` before it ever serves a request" (`token_verifier=` without `auth=`, or the reverse). https://py.sdk.modelcontextprotocol.io/run/authorization/

**J. TypeScript SDK equivalent**

89. Current TypeScript SDK is v2, "the stable release line implementing the 2026-07-28 spec", on Node.js, Bun and Deno; server package `@modelcontextprotocol/server`, client `@modelcontextprotocol/client`; the v1 package is `@modelcontextprotocol/sdk`; schemas use `zod/v4`. https://ts.sdk.modelcontextprotocol.io/v2/
90. Quickstart (TypeScript tab): Node.js 20 or higher; `npm install @modelcontextprotocol/server zod` and `npm install -D @types/node typescript`; `package.json` gets `"type": "module"`; imports `McpServer` from `@modelcontextprotocol/server`, `serveStdio` from `@modelcontextprotocol/server/stdio`, `z` from `zod`. A `createServer()` factory builds `new McpServer({ name, version })` and calls `server.registerTool(name, { description, inputSchema: z.object({...}) }, async (args) => ({ content: [...] }))`; failures return `{ content: [...], isError: true }`. Start with `serveStdio(createServer, { onerror })`; the factory must return a fresh instance each call because `serveStdio` calls it more than once (including a discarded `server/discover` probe). Hand-wiring `server.connect(new StdioServerTransport())` compiles but "only serves 2025-era clients". Log with `console.error`, not `console.log` (the page's own helper uses `console.error`; the stdout rule is the same as fact 20). https://modelcontextprotocol.io/docs/develop/build-server
91. TypeScript v2 tools page: `inputSchema` is a Zod object whose `.describe()` becomes the JSON Schema description; add `outputSchema` and return the matching value as `structuredContent` next to `content`; arguments that fail the schema return `isError: true` and the handler never runs; a handler that throws is covered on an Errors page not opened. https://ts.sdk.modelcontextprotocol.io/v2/servers/tools
92. Inspector `--protocol-era` flag: the quickstart runs `npx @modelcontextprotocol/inspector --cli node build/index.js --protocol-era modern --method tools/list`, says the Inspector defaults to the `legacy` era (2025-era handshake) and that the same command should also be run with `--protocol-era legacy`. https://modelcontextprotocol.io/docs/develop/build-server

**K. Pagination of tools/list and deterministic ordering**

93. Spec: `tools/list` supports pagination with an opaque `cursor`; `nextCursor` present means more results; page size is chosen by the server and clients MUST NOT assume a fixed size; clients MUST NOT parse or modify cursors (an empty string is a valid cursor, not end of results); servers SHOULD provide stable cursors and handle invalid cursors gracefully; invalid cursors SHOULD give error `-32602` (Invalid params). PAGE
94. Spec: servers "SHOULD return tools in a deterministic order (i.e., the same ordering across requests when the underlying set of tools has not changed)"; the stated reason is that clients can cache the tool list and it "improves LLM prompt cache hit rates when tools are included in model context". The tool set MUST NOT vary per connection or as a side effect of other requests. TOOLSLATEST
95. Caching hints on `tools/list` (2026-07-28): servers MUST include `ttlMs` (integer ms, `>= 0`, like HTTP `max-age`; `0` means immediately stale) and `cacheScope` (`"public"`: no user-specific data, any client or proxy may reuse; `"private"`: reuse only within the same authorization context). Each page is cached independently and all pages of one list request MUST share one `cacheScope`; a changed list is signalled by `notifications/tools/list_changed` (sent to clients that opened `subscriptions/listen` with `toolsListChanged: true`). `cacheScope` must not be the only access control. CACHE and TOOLSLATEST
96. Python SDK: `MCPServer` "answers every `list_*` request with everything it has, in one page, `next_cursor=None`"; paging needs a custom list handler on the low-level `Server` (`from mcp.server import Server, ServerRequestContext`; `Server("Bookshop", on_list_resources=list_books)`). The page's example shows an invented cursor producing `MCPError(-32603, 'Internal server error', None)` when the handler does `int("page-2")`. The page does not discuss ordering or `tools/list` specifically. https://py.sdk.modelcontextprotocol.io/advanced/pagination/
97. Claude Code reaction to `list_changed`: in an interactive session it fetches the updated list without reconnecting; with `-p` and in the Agent SDK it refreshes only the tool list; if a refresh fails it keeps the previously discovered tools. https://code.claude.com/docs/en/mcp

**L. Testing a server in-process (Python SDK)**

98. The SDK "Testing" page now exists at https://py.sdk.modelcontextprotocol.io/get-started/testing/ (an earlier guessed URL returned 404). Install `uv add --dev pytest inline-snapshot`. Imports `from mcp import Client` and `from mcp.types import CallToolResult, TextContent`; `async with Client(mcp, raise_exceptions=True) as c:`; `result = await client.call_tool("add", {"a": 1, "b": 2})`; mark tests `@pytest.mark.anyio` and provide an `anyio_backend` fixture returning `"asyncio"`. A tool exception returns a normal result with `is_error=True`, with or without `raise_exceptions`. Result fields: `content=[TextContent(type="text", text="3")]`, `structured_content={"result": 3}`; the example clears `result.meta` before comparing. The page has no `list_tools` example.

## 2. Setup facts

- Python 3.10+ and the Python MCP SDK 2.0.0 or higher. https://modelcontextprotocol.io/docs/develop/build-server
- Install uv (macOS/Linux): `curl -LsSf https://astral.sh/uv/install.sh | sh`, restart the terminal. https://modelcontextprotocol.io/docs/develop/build-server
- Project setup: `uv init weather`, `cd weather`, `uv venv`, `source .venv/bin/activate`, `uv add "mcp[cli]"`. (`pip install "mcp[cli]"` also listed.) https://modelcontextprotocol.io/docs/develop/build-server and https://pypi.org/project/mcp/
- The `cli` extra adds the `mcp` command (for `mcp dev`). https://pypi.org/project/mcp/
- The quickstart HTTP client is `httpx2`, which the SDK itself depends on ("installing `mcp` already brought it in"). A mock API in this lesson can be in-process Python data, so no HTTP client is required. https://modelcontextprotocol.io/docs/develop/build-server
- `mcp dev` needs Node's `npx` on PATH (Inspector is a Node.js app). https://py.sdk.modelcontextprotocol.io/
- Claude Code must be installed (taught in 3.1/5.2). Register the server with `claude mcp add` (fact 23). Use an absolute path to the project (docs: pass the absolute path; `pwd` to get it; may need full path to `uv` from `which uv`). https://modelcontextprotocol.io/docs/develop/build-server
- Cost/account: the server itself is free and local. Using it from Claude Code needs a working Claude Code login, whose usage is billed as in 3.1. No API key is needed by the server.
- No environment variable is required by the server. Optional: `MCP_TIMEOUT`, `MAX_MCP_OUTPUT_TOKENS`. https://code.claude.com/docs/en/mcp

- (added 2026-11) Inspector setup: no install and no account; run through `npx`. Needs Node.js 22.23.4+, 24.22.1+, or 26.12.1+. Free. https://modelcontextprotocol.io/docs/tools/inspector
- (added 2026-11) Web UI uses default port 6274 (apps sandbox 6275); `MCP_INSPECTOR_API_TOKEN`, `MCP_AUTO_OPEN_ENABLED`, `DANGEROUSLY_OMIT_AUTH` are optional. Needs a browser; use `--cli` or `--tui` where none is available. https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md
- (added 2026-11) Optional: `jq` for piping `--format json` output (docs use it in examples). https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md

- (added 2026-11-27, deepening) Extra Python dev packages for in-process tests: `uv add --dev pytest inline-snapshot` (inline-snapshot is optional; the page says `result.content[0].text == "3"` works without it). https://py.sdk.modelcontextprotocol.io/get-started/testing/
- (added 2026-11-27, deepening) TypeScript path (optional): Node.js 20+, `npm install @modelcontextprotocol/server zod`, `npm install -D @types/node typescript`, `npm run build` before connecting. https://modelcontextprotocol.io/docs/develop/build-server
- (added 2026-11-27, deepening) No new accounts, API keys or paid services are needed for any of the deepening topics; elicitation, middleware and lifespan are in the same `mcp` package. Python docs page for the SDK says Python 3.11+ (see section 8).

## 3. Reference code

### A. Server instance and tools with ToolError (from the official quickstart)
Source: https://modelcontextprotocol.io/docs/develop/build-server

```python
from typing import Any

import httpx2
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

# Initialize MCPServer
mcp = MCPServer("weather")

@mcp.tool()
async def get_alerts(state: str) -> str:
    """Get weather alerts for a US state.

    Args:
        state: Two-letter US state code (e.g. CA, NY)
    """
    url = f"{NWS_API_BASE}/alerts/active/area/{state.upper()}"
    data = await make_nws_request(url)

    if not data or "features" not in data:
        raise ToolError("Unable to fetch alerts.")

    if not data["features"]:
        return "No active alerts for this state."

    alerts = [format_alert(feature) for feature in data["features"]]
    return "\n---\n".join(alerts)

if __name__ == "__main__":
    mcp.run(transport="stdio")
```

Changes from the original: combined three separate snippets (imports/instance, `get_alerts`, run block) into one block; left out the constants (`NWS_API_BASE`, `USER_AGENT`), the helpers `make_nws_request` and `format_alert`, and the second tool `get_forecast`, so this block is not runnable alone. Code lines themselves are unchanged.

### B. Validated arguments with Annotated and Field
Source: https://py.sdk.modelcontextprotocol.io/servers/tools/

```python
from typing import Annotated
from pydantic import Field
from mcp.server import MCPServer

mcp = MCPServer("Bookshop")

@mcp.tool()
def search_books(
    query: Annotated[str, Field(description="Title or author to search for.")],
    limit: Annotated[int, Field(ge=1, le=50)] = 10,
) -> str:
    """Search the catalog by title or author."""
    return f"Found 3 books matching {query!r} (showing up to {limit})."
```

Unchanged.

### C. Register a stdio server in Claude Code
Source: https://code.claude.com/docs/en/mcp (syntax and the `python server.py --port 8080` example)

```bash
claude mcp add --transport stdio myserver -- python server.py
claude mcp list
```

Adapted, not run, with the quickstart's `uv --directory` launch form (BUILD host config, fact 53) in the Claude Code `--` syntax:

```bash
claude mcp add --transport stdio tickets -- /full/path/to/uv --directory /ABSOLUTE/PATH/TO/PARENT/FOLDER/tickets run server.py
```

Here `/full/path/to/uv` comes from `which uv`. This line is my combination of two documented forms; check it in your CLI. To remove a copy from one scope: `claude mcp remove tickets --scope user` (form from CCMCP; check in your CLI), then confirm with `claude mcp list` and `claude mcp get tickets`.

Changes from the original: the docs example is `claude mcp add --env KEY=value --transport stdio myserver -- python server.py --port 8080`; I removed `--env KEY=value` and `--port 8080`. `claude mcp list` is from the "Managing servers" block of the same page. The command form is the documented one; the exact line above is adapted, not copied.

### D. Debug with MCP Inspector (added 2026-11)
Source: https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md and https://modelcontextprotocol.io/docs/tools/inspector

```bash
# Web UI against a stdio server
npx @modelcontextprotocol/inspector uv run server.py

# CLI: list tools, then call one
npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list
npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/call --tool-name get_ticket --tool-arg ticket_id=T-1234

# Branch on failure class (from the CLI page)
if out=$(mcp-inspector --cli "$URL" --transport http --method tools/list 2>err.json); then
  echo "$out"
else
  case $? in
    3) echo "needs auth: run the web inspector once to sign in" ;;
    4) echo "server unreachable" ;;
    *) jq .error < err.json ;;
  esac
fi
```

Changes from the original: the docs show `node path/to/server/index.js` (web), `node build/index.js --method tools/list` (CLI) and `--tool-name get_weather --tool-arg city=Boston`; I replaced the server command with `uv run server.py` (the docs state the launch command follows the Inspector's arguments, and show `uvx mcp-server-git` for a Python server) and used the placeholder tool `get_ticket` / `ticket_id=T-1234`. The third block is unchanged from the CLI page. Not run.

### E. TypeScript tool with registerTool and zod (added 2026-11-27, deepening)
Source: https://modelcontextprotocol.io/docs/develop/build-server (TypeScript tab)

```typescript
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

function createServer() {
  const server = new McpServer({
    name: "weather",
    version: "1.0.0",
  });

  server.registerTool(
    "get_alerts",
    {
      description: "Get weather alerts for a state",
      inputSchema: z.object({
        state: z
          .string()
          .length(2)
          .describe("Two-letter state code (e.g. CA, NY)"),
      }),
    },
    async ({ state }) => {
      // ... fetch alerts; on failure:
      return {
        content: [{ type: "text", text: "Failed to retrieve alerts data" }],
        isError: true,
      };
    },
  );

  return server;
}

serveStdio(createServer, {
  onerror: (error) => console.error("Weather MCP Server error:", error),
});
```

Changes from the original: combined imports, the `createServer()` wrapper, one tool and the `serveStdio` call; removed constants, helper functions, the success path inside the handler (replaced with a `// ... fetch alerts` comment) and the second tool `get_forecast`; removed the `console.error("Weather MCP Server running on stdio")` line. Not run; not runnable alone because the handler body is cut.

### F. Python Context plus lifespan (added 2026-11-27, deepening)
Sources: https://py.sdk.modelcontextprotocol.io/handlers/lifespan/ and https://py.sdk.modelcontextprotocol.io/handlers/context/ (the pages were read through a summarising fetch that returned these lines as fragments; I assembled them)

```python
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from mcp.server import MCPServer
from mcp.server.mcpserver import Context

@asynccontextmanager
async def app_lifespan(server: MCPServer) -> AsyncIterator[AppContext]:
    ...  # startup before the single yield; a finally block after it handles shutdown

mcp = MCPServer("Bookshop", lifespan=app_lifespan)

@mcp.tool()
def count_books(genre: str, ctx: Context[AppContext]) -> str:
    db = ctx.request_context.lifespan_context.db
    ...
```

Changes from the original: the fragments were joined into one block; the lifespan body, the `AppContext` definition (it must expose a `db` attribute) and the tool body are elided with `...` because they were not returned verbatim. Not runnable as is.

### G. Spec JSON examples: oneOf input schema and image result (added 2026-11-27, deepening)
Source: https://modelcontextprotocol.io/specification/2026-07-28/schema (Tool example) and https://modelcontextprotocol.io/specification/latest/server/tools (Image Content)

```json
{
  "name": "find_resource",
  "title": "Resource Finder",
  "description": "Find a resource by ID or name",
  "inputSchema": {
    "type": "object",
    "properties": {
      "id": { "type": "string", "description": "Resource ID" },
      "name": { "type": "string", "description": "Resource name" }
    },
    "oneOf": [{ "required": ["id"] }, { "required": ["name"] }]
  }
}
```

```json
{
  "type": "image",
  "data": "base64-encoded-data",
  "mimeType": "image/png",
  "annotations": { "audience": ["user"], "priority": 0.9 }
}
```

Changes from the original: Unchanged apart from whitespace (the first block was returned minified by the fetch tool and I re-indented it).

## 4. Versions (checked 2026-11-25)

- Python package `mcp`: 2.3.0, released Oct 2, 2026, requires Python 3.10+. https://pypi.org/project/mcp/
- Build-server quickstart requires "Python MCP SDK 2.0.0 or higher". https://modelcontextprotocol.io/docs/develop/build-server
- The build-server page links to a dated docs tree `2026-07-28` (e.g. `/docs/2026-07-28/develop/build-client.md`). The tools spec page I opened is dated 2025-06-18; I did not open a newer tools spec page. https://modelcontextprotocol.io/specification/2025-06-18/server/tools (Superseded 2026-11-27: the 2025-11-25 and 2026-07-28 tools pages were opened, see section 1c and the next bullet.)
- Claude Code: the MCP docs mention versions up to v2.1.327 (for `claude mcp add-json` piping) and v2.1.299; I did not find a single "current version" line on the pages opened. https://code.claude.com/docs/en/mcp
- TypeScript alternative (not used in this lesson): `npm install @modelcontextprotocol/server zod`, Node 20+. https://modelcontextprotocol.io/docs/develop/build-server

- (added 2026-11, checked 2026-11-26) npm package `@modelcontextprotocol/inspector`; the docs page gives no version number, only the Node.js requirement and the docs tree 2026-07-28. Also installs the experimental `mcpdo` client. https://modelcontextprotocol.io/docs/tools/inspector

- (added 2026-11-27, deepening, checked 2026-11-27) MCP spec revisions seen: 2025-06-18 (original basis of this brief), 2025-11-25, and 2026-07-28 (what `/specification/latest/` now serves). Python SDK docs pages describe the 2.x `MCPServer` API and "2026-07-28 connections" vs "legacy" (2025-era) connections. TypeScript SDK: v2 stable, implements 2026-07-28; v1 package `@modelcontextprotocol/sdk`. No exact TypeScript SDK version number was shown on pages opened. PyPI `mcp` version was not re-checked on 2026-11-27 (last seen 2.3.0). https://ts.sdk.modelcontextprotocol.io/v2/ and https://modelcontextprotocol.io/specification/latest/server/tools

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Build an MCP server (official quickstart) | https://modelcontextprotocol.io/docs/develop/build-server | Setup, `MCPServer`, tools, stdio logging rule, running, host config | 1.1, 5.1 | 40 min | Essential |
| Python SDK: Tools | https://py.sdk.modelcontextprotocol.io/servers/tools/ | Schema from type hints, `Annotated`/`Field` validation, async, annotations | 1.2, 1.3 | 20 min | Essential |
| Python SDK: Handling errors | https://py.sdk.modelcontextprotocol.io/servers/handling-errors/ | `ToolError` vs `MCPError` vs crash, validation errors | Tools page | 15 min | Essential |
| Python SDK: Structured output | https://py.sdk.modelcontextprotocol.io/servers/structured-output/ | Return types become output schemas, `structured_content` | Tools page | 15 min | Optional |
| Python SDK home (Inspector and `mcp dev`) | https://py.sdk.modelcontextprotocol.io/ | `uv run mcp dev server.py` opens the MCP Inspector; needs `npx` and the `mcp[cli]` extra | Setup done (section 2) | 10 min | Essential (lab uses `mcp dev`) |
| PyPI: mcp | https://pypi.org/project/mcp/ | Package name, `mcp[cli]` extra, current version, Python requirement | none | 5 min | Optional |
| MCP spec: Tools | https://modelcontextprotocol.io/specification/2025-06-18/server/tools | Wire format, `tools/list`, `tools/call`, `isError`, security rules | 5.1 | 20 min | Essential |
| Claude Code: Connect to tools via MCP | https://code.claude.com/docs/en/mcp | `claude mcp add`, scopes, `.mcp.json`, output limits, timeouts | 5.2 | 30 min (long page; read the stdio, scopes and output-limit parts) | Essential |
| (added 2026-11) MCP Inspector overview | https://modelcontextprotocol.io/docs/tools/inspector | Three clients, `npx` launch, Node requirement, flags, secrets warning | Server from this topic | 15 min | Essential |
| (added 2026-11) Inspector web client | https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md | Tabs, session token, Tools form, Protocol/Console tabs, sessions | Overview | 20 min | Essential |
| (added 2026-11) Inspector CLI client | https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md | `--method`, `--tool-arg`, `--format json`, exit codes, error envelope, CI recipes | Overview | 20 min (skim load-testing and skills parts) | Optional |
| (added 2026-11) MCP debugging guide | https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md | stderr logging, working directory, env vars, connection problems, logs | none | 15 min | Essential |
| (added 2026-11-27, deepening) Python SDK: Authorization | https://py.sdk.modelcontextprotocol.io/run/authorization/ | `get_access_token()` from `mcp.server.auth.middleware.auth_context` returns the `AccessToken` (`client_id`, `scopes`, `subject`, `expires_at`, `claims`) built by your `TokenVerifier`; `None` under stdio and in-memory tests; `AuthSettings(required_scopes=[...])`; missing or rejected token gets HTTP 401 with `WWW-Authenticate: Bearer` `error="invalid_token"` before any tool runs; page documents no response for insufficient scopes (check `token.scopes` in the tool); `token_verifier=` without `auth=` (or reverse) raises `ValueError`. Page opened 2026-11-27 (read via a summarising fetch, not verbatim in full). | Tools page, 5.1 | 15 min | Optional (HTTP servers only; full treatment is topic 5.6) |
| (added 2026-11-27, deepening) MCP spec: Tools, current revision | https://modelcontextprotocol.io/specification/latest/server/tools | Tool names, icons, content block types, `structuredContent`, error classes, ordering, security MUSTs, stateful-tool handles | 5.1 | 25 min | Essential |
| (added 2026-11-27, deepening) MCP spec: JSON Schema usage and `_meta` (base overview) | https://modelcontextprotocol.io/specification/2026-07-28/basic/index | 2020-12 default, `$ref` rules, composition cost, icons, error codes | 1.3 | 15 min (read the JSON Schema Usage section) | Essential |
| (added 2026-11-27, deepening) Python SDK: Context, Lifespan, Dependencies, Media, Middleware, Testing | https://py.sdk.modelcontextprotocol.io/handlers/context/ (siblings: `/handlers/lifespan/`, `/handlers/dependencies/`, `/servers/media/`, `/advanced/middleware/`, `/get-started/testing/`) | Facts 61-67, 87, 98 | Tools page | 45 min total | Essential (context, lifespan, testing); Optional (middleware, dependencies) |
| (added 2026-11-27, deepening) Writing tools for agents (Anthropic engineering) | https://www.anthropic.com/engineering/writing-tools-for-agents | Tool count, naming, response format, token limits, error text, description tips | none | 20 min | Essential |
| (added 2026-11-27, deepening) Spec: Pagination and Caching | https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination (and `/caching`) | Cursor rules, `ttlMs`, `cacheScope` | Spec tools page | 15 min | Optional |
| (added 2026-11-27, deepening) TypeScript SDK v2 tools guide and quickstart tab | https://ts.sdk.modelcontextprotocol.io/v2/servers/tools | `registerTool`, zod, `outputSchema`, annotations | JS/TS basics | 20 min | Optional |
| (added 2026-11-27, deepening) Claude Code: Tool search (Agent SDK page) | https://code.claude.com/docs/en/agent-sdk/tool-search | Deferred tool loading, `ENABLE_TOOL_SEARCH`, naming for discovery | 5.2 | 10 min | Optional |

## 6. Maturity

Established for the protocol concept and for stdio tool servers (official SDKs, spec, and a first-party client in Claude Code). Emerging for details: the Python SDK moved to 2.x with `MCPServer` (older tutorials use `FastMCP`), and Claude Code MCP docs change often. Check names against the installed `mcp` version.

(added 2026-11) Inspector: the docs call it "the reference developer tool" and it is maintained under the `modelcontextprotocol` GitHub org, so Established as a practice. Emerging for details: the docs are a 2026-07-28 tree with new flags and an experimental `mcpdo` client, and the legacy vs modern protocol-era split may change what tabs show.

(added 2026-11-27, deepening) Per-topic maturity. Established: tool definitions, `inputSchema`, `isError` results, annotations as hints, tool naming rules, JSON Schema 2020-12 default. Emerging: the 2026-07-28 revision (`resultType`, `ttlMs`/`cacheScope`, per-request `_meta`, `subscriptions/listen`) and Python SDK features tied to it; elicitation only works on legacy connections per the Python page. Experimental: Python SDK middleware (the page says it is "provisional" and may change in a 2.x minor release). The Python `Resolve` dependency mechanism is new SDK surface; check against the installed `mcp` version.

## 7. Team advice, not from the docs

- Keep the "mock internal API" as a plain in-memory Python module (a dict of tickets, say) behind a small client class. The MCP tools should call that class, so tests can call it without MCP.
- Write tool descriptions as instructions to a model: when to use, what each argument means, an example value. Check them by asking Claude Code a vague request and seeing whether it picks the right tool.
- Write error messages that say what was wrong and what to do next ("ticket_id must look like T-1234; got 'abc'"). Never put stack traces, file paths or secrets in them.
- Prefer `Literal`/enum and `ge`/`le` limits over free text where the set of valid values is small, and still re-check business rules inside the tool (for example, "ticket exists").
- Make the first exercise a deliberate break: add one `print()` to a stdio server and watch the connection fail, so the stdout rule is remembered.
- Make mock API calls async with a timeout (links to 1.4) and turn a timeout into a `ToolError` with a clear message.
- Fallback if the learner does not have 5.2 working: use `uv run mcp dev server.py` (Inspector) to test the server before wiring it to Claude Code.

(added 2026-11)
- Debug order that suits this topic: connect with the Inspector first (does it start, do `tools/list` schemas look right), call each tool with good and bad input, read Console for stderr logs, and only then wire it into Claude Code. If it works in the Inspector but not in Claude Code, suspect working directory, env vars or paths (fact 49).
- Pair the Inspector with the deliberate `print()` break in the earlier advice: watch the Protocol/Console behaviour and the failed connection.
- Use the CLI mode in a small shell check that asserts a validation error returns exit code `5` for bad input (tool errors), which makes the error-handling requirement testable without a browser.
- Do not use `DANGEROUSLY_OMIT_AUTH` or `HOST=0.0.0.0` on a shared network; the Inspector can spawn processes.
- Do not put real secrets in `env:` values for a test server; keep the mock API keyless.

(added 2026-11-27, deepening) None of the following is stated by a docs page; it is engineering judgement.
- Write tools: accept a caller-supplied `request_id` or natural key argument and store results by it, so a model retry after a timeout does not create a second ticket. Mark such tools `idempotent_hint` true only if that is really so, and keep `destructive_hint` true for anything that deletes or overwrites. Remember the hints are not enforced (docs) so confirm in the tool too.
- Partial failure: for a batch tool, return a per-item result list (ids that succeeded, ids that failed with a reason) rather than one pass/fail, and say in the description whether the batch is all-or-nothing. Prefer a plain `isError: true` only when nothing was changed.
- Structured output: for a mock internal API, return a Pydantic model so the lesson gets both a schema and validation; keep the human-readable text short, because the model reads `content`.
- Rate limiting for the lab: a small per-caller token bucket or a simple counter inside a middleware or inside the tool, returning a `ToolError` that says how long to wait; also cap concurrent calls with an `asyncio.Semaphore`. Do NOT test an in-memory limiter by looping the Inspector CLI: the CLI page says each run connects, sends one request and exits (fact 41), so each run starts a new server process and the in-memory count restarts (this consequence is my reasoning, not a docs statement). Test it with a loop of calls inside one process using `Client(mcp)` (fact 98), or with calls one after another in one web-Inspector session. This is a learning prototype; the official SDK shows no built-in limiter.
- Access control for the lab: filter by caller identity from your authorization layer, not from `ctx.headers`, which the docs say is client-supplied.
- Tool descriptions: put the "when to use this and when not to" sentence first, then argument formats with one example, then side effects. Compare the model's tool choice before and after on five vague prompts.
- Keep tool names stable and the tool order fixed (sort by name or register in one fixed order) so schema changes are deliberate; add a test that snapshots `tools/list`.

## 8. Could not verify

- Python SDK "Testing" page: UPDATED 2026-11-27. The earlier guessed URL `/testing/` returned 404, but the real page is `/get-started/testing/` and was read (fact 98). "Connect to a real host" is at `/get-started/real-host/` and was not opened.
- PYERR and PYSTRUCT were read through a summarising fetch, not verbatim; the ToolError text form `Error executing tool <name>: <message>` was confirmed on re-check 2026-11-26; "Input should be less than or equal to 50" is from the tools page; other error strings are not confirmed. The `MCPError` import lines and one raise sample on the errors page were seen on re-check (2026-11-26); other samples there were not seen.
- Python version conflict: the quickstart says Python 3.10+, but a re-check of the SDK home page (summarised fetch) says Python 3.11+. PyPI said 3.10+. The SDK home page Requirements section says only "Python 3.11+" (re-opened by reviewer). Tell learners: Python 3.11 or higher (quickstart says 3.10+, SDK home page says 3.11+; use 3.11+).
- Claude Code permission-rule syntax for MCP tools (`mcp__server__tool` form, wildcards): I opened the permissions page but did not locate its MCP section in the parts read. The only confirmed evidence of the `mcp__<server>__<tool>` naming is the example `mcp__workspace__bash` and the hook matcher example `mcp__database-tools__.*` (plugin servers have a different prefix). Use topic 5.2 for the rule syntax.
- The `claude mcp add` sample in section 3C is adapted, not copied; it was not run.
- Python SDK 2.x had no migration details read ("Migration Guide" exists in the nav); I did not open it. No test was run of any code in this brief.
- Latest Claude Code version number not found on opened pages.
- (added 2026-11) Inspector pages were read through a summarising fetch. No Inspector version number was shown. The sample `npx @modelcontextprotocol/inspector uv run server.py` is adapted from the docs' generic "pass the launch command" rule and was not run. Whether `uv run mcp dev server.py` (fact 22) still works unchanged with Python SDK 2.x was not re-checked. The Inspector's exact flag for passing server env vars (`-e KEY=value`) was seen only in a CLI catalog example, not the full flag reference (Configuration page not opened). Protocol-eras page not opened. Claude Code's own MCP debugging output (`claude --mcp-debug`, `/mcp`) not re-checked here.

(added 2026-11-27, deepening)
- All new pages were read through a summarising fetch tool, so wording is close paraphrase except where quoted; the schema reference and the `build-server` TypeScript tab were read in part from the fetch output only.
- Claude Code truncation of MCP tool descriptions and server instructions at about 2,048 characters: a web search showed user-filed GitHub issues and said a docs issue was closed after docs were updated, but I did not open any of those pages and did not find the statement on the Claude Code MCP page parts I read. NOT verified; do not teach the number as fact.
- How Claude Code uses `structuredContent`, renders `image`/`audio`/`resource_link` blocks, or treats `$ref` in tool schemas: not found on the pages opened.
- Claude Code's own treatment of tool annotations (`readOnlyHint` affecting permission prompts): not found.
- (The Python SDK Authorization page was opened 2026-11-27; see fact 99.) Errors page of the TypeScript SDK, `alwaysLoad` mechanics, Python `Progress`/`Cancellation` pages: not opened.
- Rate limiting: only the spec MUST is sourced. No official implementation pattern or built-in limiter was found; third-party results (FastMCP middleware, blog posts) were seen in search results only and not opened.
- Idempotency keys and partial-failure handling for write tools: no official MCP page states guidance; covered in section 7 as team advice. The 2025-06-18 page was not re-opened in this run (its wording in fact 15 comes from the earlier run).
- No code from this deepening was run.
