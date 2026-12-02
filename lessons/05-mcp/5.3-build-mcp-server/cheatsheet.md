# Cheat sheet 5.3 — Build an MCP server that offers tools (Extended: debugging with MCP Inspector)

**What it is:** a separate Python program (built with the `mcp` SDK, class `MCPServer`) that turns decorated functions into tools any MCP client, such as Claude Code, can call; the MCP Inspector lets you test it with no model in the loop.

Maturity: protocol idea and local stdio tool servers are **Established**; SDK names and Inspector details are **Emerging**. All code in the lesson is "Not run by the content team" — verify it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Tool | A function the model can call, with user approval. |
| `@mcp.tool()` | Decorator that registers a function as a tool. |
| Input schema | JSON Schema the SDK builds from your type hints. |
| Layer 1 | Schema check by the SDK, before your code runs (shape). |
| Layer 2 | Your own business-rule checks inside the function (facts). |
| `ToolError` | Raise it for a failure the model could fix. Result has `is_error=True`. |
| `MCPError` | Raise it when a smarter model could not have avoided it. Whole `tools/call` fails with a JSON-RPC error. |
| `isError` / `is_error` | Same field: wire name vs Python name. |
| stdio | Server reads stdin, writes protocol to stdout; Claude Code starts it as a command. |
| stderr | Safe channel for `logging`. Never use stdout. |
| MCP Inspector | `@modelcontextprotocol/inspector`: web, CLI (`--cli`), TUI (`--tui`) clients. |
| Scope | Where Claude Code stores a server: local, project, user. |

## 2. How it works

1. Claude Code starts your server with the command from `claude mcp add`.
2. `mcp.run(transport="stdio")` starts reading stdin / writing stdout.
3. Client sends `tools/list`; server answers with name (function name), description (docstring), inputSchema (type hints).
4. Model picks a tool; user can deny.
5. Client sends `tools/call` (`params.name`, `params.arguments`).
6. Layer 1: SDK checks arguments. Bad input gives a tool error (`isError: true`) and your function never runs. Current spec (2025-11-25, 2026-07-28) and SDKs agree; only the old 2025-06-18 page called it a protocol error.
7. Layer 2: your code calls the API and raises `ToolError` on a fixable failure.
8. Server returns `content` + `isError`; Claude receives the text.

```
You -> Inspector -> starts your server (stdio) -> initialize, tools/list, tools/call
Tools tab = schema + result | Protocol tab = JSON-RPC | Console tab = stderr
```

## 3. Syntax and commands

```python
import logging
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import Field
mcp = MCPServer("tickets")
logger = logging.getLogger(__name__)  # stderr, never print()
```
```python
@mcp.tool()
async def search_tickets(
    status: Literal["open", "closed"],
    limit: Annotated[int, Field(ge=1, le=50)] = 10,
) -> str:
```
```python
raise ToolError(f"No ticket with ID {ticket_id!r}. IDs look like T-1001. "
                "Call search_tickets to find valid IDs.")
ticket = await asyncio.wait_for(api.get(ticket_id), timeout=5)
if __name__ == "__main__":
    mcp.run(transport="stdio")
```
```bash
uv add "mcp[cli]"                      # Python 3.11+, mcp SDK 2.0.0+ (2.3.0 checked)
uv run mcp dev server.py               # SDK-home Inspector route; 2.x not re-checked
claude mcp add --transport stdio tickets -- uv run server.py
claude mcp list | get tickets | remove tickets     # in session: /mcp
claude mcp add --env K=v --transport stdio tickets -- uv run server.py
```
Absolute-path form (resources.md section 3C; the `--directory` value is the PARENT folder of `tickets`):
```bash
claude mcp add --transport stdio tickets -- /full/path/to/uv --directory /ABSOLUTE/PATH/TO/PARENT/FOLDER/tickets run server.py
```
Inspector:
```bash
npx @modelcontextprotocol/inspector uv run server.py            # web; open the printed URL
npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list
npx @modelcontextprotocol/inspector --cli uv run server.py \
  --method tools/call --tool-name get_ticket --tool-arg ticket_id=T-1234
echo "exit code: $?"      # run right after the call
... --format json | jq    # one JSON object on stdout
... 2>&1 | tail -1 | jq .error   # stderr JSON line on non-zero exit
```
Other: `--tool-args-json '{...}'` (not with `--tool-arg`); `.mcp.json` stdio keys `command`, `args`, `env`, values `${VAR}` / `${VAR:-default}`.

## 4. Decision rules

- Use `ToolError` when the model could fix or work around it (bad ID, timeout); not for bugs. Use `MCPError` when a smarter model could not have avoided it.
- Put a rule in the type hint (`Literal`, `Field(ge, le)`) when it is about shape; put it in code (Layer 2) when it is about facts.
- Return a normal string for an empty result ("No open tickets."); do not raise.
- Catch only the failures you expect; do not catch everything (a real bug stays a crash, logged at ERROR).
- Use the Inspector first, then Claude Code. Use `--cli` for scripts or no browser; web for exploring schema and tabs.
- Use project scope (`.mcp.json`) to share with a team; local (default) for yourself in one project; user for all your projects.
- Build a server when many clients need a tool for a system no existing server covers; not when only one program needs it, a maintained server exists, or it is data/prompts (topic 5.4).
- Do not share a server with no access control (spec MUST: validate inputs, access controls, rate limits, sanitize outputs; the prototype has no access control and no rate limit, topics 5.6, 5.7, 10.2).

## 5. Common mistakes (mistake → fix)

- `print()` in a stdio server → remove; use `logger.info(...)`.
- `return "Error: ..."` → `raise ToolError(...)`; a returned string is a success.
- Ordinary exception escapes → model gets only "Error executing tool <name>"; catch expected ones and raise `ToolError`.
- Vague message ("failed") → say what was wrong and the next step; no traces, paths or secrets.
- Loose hints → add `Literal` and `Field(ge, le)`.
- One-word docstring → write what it does, when to use it, argument examples.
- Missing `--` in `claude mcp add` → `name -- command args`.
- Name right after `--env` → put `--transport stdio` between.
- Relative path → absolute project path, full `uv` path (`which uv`).
- `FastMCP` from old tutorials → `from mcp.server import MCPServer`.
- Returning everything → add bounded `limit`, return only needed fields.
- Annotations as security → they are hints; enforce in code.
- Typed `localhost:6274` → open the exact printed URL (per-launch token).
- Mode flag after server command → mode flag first, at most one.
- Only checking exit code → exit `5` means tool error (`isError: true`) or tool not found; also check payload text and read the stderr JSON.
- "Works in Inspector" → absolute paths, `env` key, restart client after code changes.

## 6. Numbers and limits

- Claude Code (CCMCP): warns at 10,000 tokens; default max 25,000 (`MAX_MCP_OUTPUT_TOKENS`); text over 50,000 chars saved to a file; `_meta["anthropic/maxResultSizeChars"]` ceiling 500,000.
- Error text over about 11,000 chars keeps first 5,000 + last 5,000 (CCMCP).
- `MCP_TIMEOUT=10000 claude` = wait 10 s for server start; per-server `"timeout"` in `.mcp.json` is a hard limit for tool calls (CCMCP).
- Inspector needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+ (INSP). Web port 6274; binds `127.0.0.1` (INSPWEB).
- Closed tab: backend keeps session 60 s, then ends the stdio process (INSPWEB).
- CLI exit codes (INSPCLI, subset): 0 ok, 1 usage/unexpected, 3 auth, 4 unreachable, 5 tool error or tool not found, 6 `--strict` schema problem. Stderr `code`: `tool_not_found`, `tool_is_error`, `unreachable`, `auth_required`, `error`.
- Secrets: OS keychain, else `~/.mcp-inspector/secrets.json` unencrypted (INSP).
- Unverified in the lesson: exit code for a protocol error; what Inspector shows after a `print()`; default log level.
- Code check (mcp 2.3.0): `print()` in a stdio server did not stop the SDK test client from connecting (it logged a parse error); Claude Code not tested.

## 7. Interview one-liners

- **Walk me through building one?** Client class with no MCP in it, thin `MCPServer` file with `@mcp.tool()` functions; name, docstring, hints become the tool definition; stdio; Inspector first, then `claude mcp add`.
- **Error handling?** `ToolError` for fixable (model sees message), `MCPError` fails the call, any other exception is a crash with a generic message; never return an error string.
- **Is SDK validation enough?** No. Schema checks shape; your code checks facts; the spec also requires access control, rate limits and output sanitising.
- **Works by hand, fails in Claude Code?** Check status, run the registered command, then look for stdout `print()`, relative paths, missing `--`, scope, `FastMCP` import, `MCP_TIMEOUT`.
- **Works in Inspector, fails in the client?** Inspector uses your shell's directory and env; client may use an undefined directory and limited env. Use absolute paths, an `env` key, restart the client.

## 8. Explain it back

1. What three things does the SDK take from a decorated function, and what does each become? What happens step by step when the model passes `limit=500`; does your function run?
2. Name the three ways a tool can fail: what your code did, what the model sees, what the log shows. Which fits a missing ticket ID, and why is `return "Error: not found"` worse?
3. Why does `print("got here")` break a stdio server? Explain with stdin, stdout, stderr, and say what to use instead.
4. Works for a colleague, fails on your machine: in order, how do you use the Inspector (web and CLI), which tabs and exit codes, and what next if it looks fine?

## 8b. Deepening quick facts (added 2026-11, deepening)

**Structured output (Python SDK):** return annotation = output schema (`output_schema`). `BaseModel`/`TypedDict`/dataclass/`dict[str, ...]` are sent as-is; `str`, `int`, `list[...]`, unions, `Optional` are wrapped `{"result": ...}`. Result = `content` (text for model) + `structured_content` (data for app). `@mcp.tool(structured_output=False)` = text only; `True` raises at import if no schema. Bad return value: `is_error=True`, client sees only "Error executing tool <name>", detail in ERROR log. Spec: with `outputSchema`, servers MUST conform, clients SHOULD validate; also return serialized JSON as `TextContent`. How Claude Code uses `structuredContent`: not found.

**Non-text results:** blocks `text`, `image`, `audio` (base64 `data` + `mimeType`), `resource_link`, embedded `resource`. Python: `from mcp.server.mcpserver import Image, Audio` (exactly one of `path=` / `data=`; with `data=` pass `format=`, defaults `image/png`, `audio/wav`); `EmbeddedResource(resource=TextResourceContents(uri, mime_type, text))`. How Claude Code renders them: not found.

**Names and icons:** tool name SHOULD be 1-128 chars, `A-Z a-z 0-9 _ - .`, unique per server. Title order: `title`, `annotations.title`, `name`. `Icon(src, mime_type, sizes, theme)`; clients MUST support png and jpeg. Claude Code full name `mcp__<server>__<tool>`; over 128 chars loses tools in cloud sessions.

**Schema:** default JSON Schema 2020-12; root `type: "object"`; no-arg tool: `{"type":"object","additionalProperties":false}`. For `oneOf`, put `properties` at root, branches only `required`. Never a network `$ref`. `tools/list --strict` exits `6` on portability errors.

**Context / lifespan / Resolve:** `ctx: Context[AppContext]` is injected per request, not in the schema (`from mcp.server.mcpserver import Context`). `MCPServer(name, lifespan=app_lifespan)`; read `ctx.request_context.lifespan_context`; runs once. `Annotated[T, Resolve(fn)]` runs per call; pools go in lifespan. `ctx.headers` is `None` on stdio and client-supplied. Middleware `(ctx, call_next)` is provisional.

**Write tools (hints, not locks):** defaults = not read-only, destructive, not idempotent, open-world. `destructive_hint` and `idempotent_hint` matter only if `read_only_hint` is false. Team advice: `request_id` key, per-item results for batches. `ctx.elicit`: async tool, flat schema, `action` accept/decline/cancel, legacy connections only, no capability gives a protocol error. State: return an opaque handle, check authorization each call.

**Security MUSTs and rate limits:** validate, access control, rate limit, sanitize. No algorithm in spec; no built-in limiter in the Python docs. Plain-Python limiter in lesson Part 8 (team design). Tool list MAY vary by authorization, MUST NOT vary per connection.

**Listing:** `MCPServer` returns all tools in one page (paging needs low-level `Server`). Spec: deterministic order; 2026-07-28 `tools/list` has `ttlMs` + `cacheScope`; `list_changed` is picked up by Claude Code without reconnecting.

**Descriptions:** few, high-impact tools; service-prefixed names; clear parameter names (`user_id`); concise/detailed `response_format`; actionable errors. Claude Code tool search loads up to 5 tools; accuracy drops past 30-50 loaded tools; `ENABLE_TOOL_SEARCH` = unset / `true` / `auto` / `auto:N` / `false`.

**Test in-process:** `from mcp import Client`; `async with Client(mcp, raise_exceptions=True) as c: r = await c.call_tool(name, args)`; `@pytest.mark.anyio` + `anyio_backend` fixture returning `"asyncio"`. A tool exception still gives `is_error=True`.

**TypeScript v2:** `npm install @modelcontextprotocol/server zod` (Node 20+); `McpServer`, `registerTool(name, {description, inputSchema: z.object(...)}, handler)`; failures return `isError: true`; start with `serveStdio(createServer)`; factory must return a fresh instance; log with `console.error`.

**Inspector eras:** `--protocol-era modern|legacy` (default legacy); try both.

**Not verified:** `ToolAnnotations` import path, `ResourceLink` module, Claude Code use of `structuredContent`/`$ref`/annotations, the 2,048-character description cut. Parts 4-10 code not run.

## 9. Links

- Build an MCP server (quickstart): https://modelcontextprotocol.io/docs/develop/build-server
- Python SDK: Handling errors: https://py.sdk.modelcontextprotocol.io/servers/handling-errors/
- MCP Inspector overview: https://modelcontextprotocol.io/docs/tools/inspector
- MCP spec: Tools (current): https://modelcontextprotocol.io/specification/latest/server/tools
- Python SDK: Structured output: https://py.sdk.modelcontextprotocol.io/servers/structured-output/
- Python SDK: Testing: https://py.sdk.modelcontextprotocol.io/get-started/testing/
- Writing tools for agents: https://www.anthropic.com/engineering/writing-tools-for-agents
