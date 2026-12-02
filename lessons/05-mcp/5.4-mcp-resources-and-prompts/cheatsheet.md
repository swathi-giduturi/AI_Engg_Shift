# 5.4 Resources and prompts: cheat sheet

**What it is:** two MCP server building blocks besides tools: resources (read-only data the application attaches as context) and prompts (named instruction templates the user picks).

**Maturity:** core idea **Established**; details (SDK v2 `MCPServer`, `subscriptions/listen`, `resultType`, `_meta`, spec 2026-07-28) **Emerging**. Host support for resources and prompts varies; only Claude Code is verified (see section 6b). All code in the lesson is "Not run by the content team". You run it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Tool | Function the model can call. The **model** decides when. |
| Resource | Passive, read-only data for context. The **application** (host) decides when. |
| Prompt | Pre-built instruction template. The **user** decides when. The server writes the content. |
| URI | Text address naming a resource (RFC 3986), e.g. `file:///path/to/document.md`. |
| MIME type | Label for content kind, e.g. `text/plain`, `application/json`. |
| Direct resource | One fixed URI, e.g. `stats://queue`. |
| Resource template | URI with blanks (RFC 6570), e.g. `tickets://{ticket_id}/detail`. One template, many resources. |
| Prompt argument | `name`, `description`, `required`. No types: every value is a string. |
| Capability | Feature a server announces on connect: `resources`, `prompts` (optional `listChanged`). `resources` has optional `listChanged` and `subscribe`. |
| PromptMessage | `role` (`user` or `assistant`) plus `content`. |
| Embedded resource | Resource content placed inside a prompt message (`type: "resource"`). |
| Side effect | Any change made outside the function (write a record, send a message). |

## 2. How it works

Resource flow (application decides):
1. Server declares the `resources` capability.
2. Client calls `resources/list` and `resources/templates/list`. Reply is definitions only. Your function has not run.
3. Application picks a resource (picker, search, or automatic).
4. Client sends `resources/read` with the URI (template blanks filled in).
5. Your function runs. Server returns `contents`: items with `uri`, `mimeType`, and `text` or base64 `blob`.
6. Contents are added to the model's context.
7. Missing resource: error `-32602`, never an empty `contents`.

Prompt flow (user decides):
1. Server declares `prompts`. Client calls `prompts/list`.
2. User picks a prompt (slash command or button) and fills arguments.
3. Client sends `prompts/get` with `name` and `arguments`.
4. Server checks the request (missing required argument: `-32602`, before your function runs).
5. Your function runs and returns messages. They enter the conversation and the model replies.

## 3. Syntax and commands

```python
from mcp.server import MCPServer
mcp = MCPServer("Ticketing")

@mcp.resource("tickets://{ticket_id}/detail")   # template: placeholder = param name
def get_ticket_detail(ticket_id: str) -> str: ...

@mcp.resource("stats://queue", mime_type="application/json")  # direct; MIME set by hand
def queue_stats() -> dict[str, int]: ...
```

```python
from mcp.server.mcpserver.prompts.base import AssistantMessage, Message, UserMessage

@mcp.prompt()   # name = function name, description = docstring
def triage_ticket(ticket_id: str, focus: str = "priority") -> list[Message]:
    return [UserMessage("..."), AssistantMessage("...")]
```

```python
from mcp.server.mcpserver.exceptions import ResourceNotFoundError
from mcp.shared.path_security import safe_join
raise ResourceNotFoundError                # gives -32602
```

```python
@mcp.prompt(title=...)                      # title = display name in the UI
# Annotated[str, Field(description=...)]    # per-argument description
if __name__ == "__main__":
    mcp.run(transport="stdio")
```

```text
uv add "mcp[cli]"                           # or: pip install "mcp[cli]"  (use Python 3.11+)
uv run mcp dev server.py                    # MCP Inspector; Prompts tab builds a form
uv run mcp run server.py --transport streamable-http
```

Methods: `resources/list`, `resources/templates/list`, `resources/read`, `completion/complete`, `subscriptions/listen`, `prompts/list`, `prompts/get`.
Template forms: `{name}` one segment, `{+name}` keeps slashes, `{?a,b}` query, `{/name*}` segment list, `{.ext}` extension. Annotation converts type (`order_id: int`).
Return conversion: `str` is text; `bytes` is base64 blob; list/dict/Pydantic/dataclass is JSON text. Prompt returning `str` becomes one user message.
Annotations: `audience`, `priority` (0.0 to 1.0), `lastModified` (ISO 8601).

## 4. Decision rules

- Use a **tool** when it performs an action or has a side effect, or the model must decide when to fetch. Not when it is plain read-only context.
- Use a **resource** when it is read-only data the app or user should attach. Not when reading changes anything, or the model must decide mid-task to fetch.
- Use a **prompt** when it is a reusable workflow a user starts on purpose. Not when no user is present (team inference), or the model must trigger it ("Tools are for the model").
- Use a **direct resource** for one fixed thing (queue summary); a **template** for one-per-ID things (a ticket).
- Offer **both** a resource and a read-only tool when the host or the model might fetch. Cost: two things to keep consistent.
- Declare `listChanged` if the resource list changes; `subscribe` if single resources change and clients care.
- The decision rule is the content team's summary, not a spec quote.

## 5. Common mistakes

- Placeholder name differs from parameter name → server fails at import (`ValueError: Mismatch...`); make them identical.
- Expecting MIME type from return type → default is `text/plain`; pass `mime_type="application/json"`.
- Empty result or `KeyError` for a missing resource → raise `ResourceNotFoundError` (`-32602`, not `-32603`).
- Action inside a resource → move it to a tool; keep resources side-effect free.
- Expecting the function to run at list time → it runs only on read.
- Assuming the model finds a resource itself → attach it in the host, or add a read-only tool.
- Treating prompt arguments as typed → they are strings; state the format in the description, convert and check in the function.
- Expecting a tool-style error from a prompt → it fails with `-32602`; give optional args a default.
- Joining a URI value onto a path → validate, use `safe_join`, test with `..` and an absolute path.
- Mixing v1 (`FastMCP`) and v2 (`MCPServer`) code → check installed `mcp` version, use one style.

## 6. Numbers and limits

- Error `-32602` Invalid Params: missing resource, bad prompt name, missing required prompt argument (spec-resources, spec-prompts).
- Error `-32603`: internal or unexpected exception. Legacy `-32002` should also be accepted by clients (spec-resources).
- Annotation `priority`: 0.0 to 1.0, 1 most important (spec-resources).
- Spec version "latest" is 2026-07-28; `mcp` on PyPI is 2.3.0 (October 2, 2026) (resources.md).
- Python: README says 3.11+, PyPI says 3.10+; use 3.11+ (resources.md).

## 6b. Added 2026-11 (deepening)

**Completions** (`completion/complete`; prompts and resource templates only, not tools)
- Server MUST declare `completions`. Request: `ref` (`ref/prompt` with `name`, or `ref/resource` with `uri`), `argument` (`name`, `value`), optional `context.arguments`. Reply: `completion` = `values` (max 100), optional `total`, `hasMore`.
- Errors: `-32601` no capability, `-32602` bad name or args, `-32603` internal. Server MUST validate, rate limit, control sensitive suggestions. Client SHOULD debounce and cache.
- Python: one `@mcp.completion()` handler, `async def (ref, argument, context) -> Completion | None`. Tell refs apart with `isinstance` (`PromptReference`, `ResourceTemplateReference`). SDK does NOT filter by `argument.value`; you do. `None` gives an empty list. No handler gives "Method not found".

**Subscriptions** (spec 2026-07-28; older specs used `resources/subscribe`)
- `subscriptions/listen` with filter: `toolsListChanged`, `promptsListChanged`, `resourcesListChanged`, `resourceSubscriptions` (URI array).
- Server sends `notifications/subscriptions/acknowledged` first (the subset it honours), then `notifications/resources/updated` (only `uri`; re-read with `resources/read`). Every notification has `_meta["io.modelcontextprotocol/subscriptionId"]` = listen request id.
- End: close SSE stream (HTTP) or `notifications/cancelled` (stdio). On stdio, re-send listen after reconnect.
- Python: `await ctx.notify_resource_updated(uri)`; `notify_tools_changed()`, `notify_prompts_changed()`, `notify_resources_changed()`. Client: `client.listen(...)`. Exact URI match only. No replay of missed events. Default bus is per process; use a shared `SubscriptionBus` behind a load balancer (`MCPServer(..., subscriptions=bus)`). `subscriptions=False` turns it off. By default any caller can watch any URI; gate with middleware.
- Runtime prompt changes: `mcp.add_prompt` / `mcp.remove_prompt` (remove first to replace), then `ctx.notify_prompts_changed()` and `ctx.session.send_prompt_list_changed()`.

**Blob and embedded content**
- Blob item: `uri`, `mimeType`, `blob` (base64). Python: return `bytes` and set `mime_type` (never inferred).
- Prompt content types: `text`, `image`, `audio`, `resource_link` (address only), embedded `resource` (contents inside). Python: `EmbeddedResource(resource=TextResourceContents(uri=..., mime_type=..., text=...))`. Tools can return `resource_link` (not guaranteed in `resources/list`) and embedded `resource` too.

**Pagination and caching** (2026-07-28)
- Paginated: `resources/list`, `resources/templates/list`, `prompts/list`, `tools/list`. Opaque `cursor`/`nextCursor`. Missing `nextCursor` = end; empty string is NOT the end. Invalid cursor SHOULD be `-32602`. Python paging needs the low-level `Server` (`on_list_resources=...`).
- `ttlMs` (ms fresh, `>= 0`, hint only) and `cacheScope` (`public` or `private`) required on complete results of list and `resources/read`. `private` for user-specific reads. `cacheScope` is not access control. Pages cached separately; `resources/updated` invalidates.

**Access and size**
- List MAY vary by caller's authorization, not per connection. `ctx.headers` are never an identity. No documented max resource size (`size` field is optional bytes).

**Claude Code (only host verified)**
- `@server:protocol://path` attaches a resource (plain text in `claude -p`). `/mcp__server__prompt` or `/server:prompt (MCP)` runs a prompt; args split on whitespace. `deny` `ReadMcpResourceTool` blocks reads. MCP tool output limits: warn 10,000 tokens, default max 25,000 (`MAX_MCP_OUTPUT_TOKENS`). Not verified: use of completions or resource subscriptions.

## 7. Interview one-liners

- **How do you choose tool, resource or prompt?** Ask who decides: model for tools, application for resources, user for prompts.
- **Why not make everything a tool?** It works but gives every decision to the model; resources give app and user control and a stable URI, at the cost that the model may never see them.
- **What happens when a resource is read, and when it is missing?** List returns definitions only; the function runs on `resources/read`; missing gives `-32602`, never an empty `contents`.
- **Resource security?** Servers MUST validate all URIs and sanitize file paths against traversal; use `safe_join`, and test `..` and absolute paths.
- **Prompts vs tools in arguments and errors?** Prompt arguments are untyped strings and errors fail the request (`-32602`) with no model to retry, so validate inside the function.

## 8. Self-check (explain it back)

- Who decides when each block is used: tool, resource, prompt?
- A client reads `tickets://T-9999/detail` and the ticket does not exist: which methods run, when does your function run, what must the server return and not return?
- Prompts are user-controlled, and a missing argument is an error the model can fix. Find the two mistakes. (Answers: the server writes prompts, the user picks them; a missing argument fails with `-32602` and no model sees it.)

## 9. Links

- MCP spec, Resources: https://modelcontextprotocol.io/specification/latest/server/resources
- MCP spec, Prompts: https://modelcontextprotocol.io/specification/latest/server/prompts
- Understanding MCP servers: https://modelcontextprotocol.io/docs/learn/server-concepts
- Completion spec: https://modelcontextprotocol.io/specification/latest/server/utilities/completion
- Subscriptions spec: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
- Caching spec: https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
- Pagination spec: https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination
- Python SDK subscriptions: https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/
- Python SDK completions: https://py.sdk.modelcontextprotocol.io/servers/completions/
- Claude Code MCP: https://code.claude.com/docs/en/mcp
