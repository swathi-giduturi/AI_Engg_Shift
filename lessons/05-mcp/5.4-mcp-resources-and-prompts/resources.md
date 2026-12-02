# Resources brief: 5.4 Resources and prompts

Outcome: add resources and prompts to the server and say when each fits better than a tool. Prerequisite: 5.3. JD IDs: R2, P1. Researched 2026-11-25.

Short names for sources: SPEC-RES = https://modelcontextprotocol.io/specification/latest/server/resources ; SPEC-PRM = https://modelcontextprotocol.io/specification/latest/server/prompts ; CONCEPTS = https://modelcontextprotocol.io/docs/learn/server-concepts ; PY-RES = https://py.sdk.modelcontextprotocol.io/servers/resources/ ; PY-PRM = https://py.sdk.modelcontextprotocol.io/servers/prompts/ ; PY-URI = https://py.sdk.modelcontextprotocol.io/servers/uri-templates/

Note: "latest" spec pages resolve to protocol version 2026-07-28. That version has changes (every request carries `_meta` with protocol version; results carry `resultType`; change notifications go over `subscriptions/listen`). Older spec versions differ. Check which version your server and client use.

## 1. Key facts

1. MCP servers offer three building blocks. Tools: functions the LLM can call, decided by the model ("Model" controls). Resources: passive, read-only data for context ("Application" controls). Prompts: pre-built instruction templates ("User" controls). https://modelcontextprotocol.io/docs/learn/server-concepts
2. Resources are "application-driven": the host app decides how to bring them into context (a picker UI, search, or automatic inclusion by heuristics or model choice). The protocol does not mandate one UI. https://modelcontextprotocol.io/specification/latest/server/resources
3. Prompts are "user-controlled": exposed so the user can explicitly select them, for example as slash commands. This says who decides when a prompt is used, not who writes it; the server defines the content. https://modelcontextprotocol.io/specification/latest/server/prompts
4. Python SDK Resources page, quoted: "A tool is something the model decides to call. A resource is something the application decides to load." (Any longer "invoked to take actions / loaded to provide context" wording is a paraphrase, not the page's text.) https://py.sdk.modelcontextprotocol.io/servers/resources/
5. Python SDK page framing for prompts: "Tools are for the model." Prompts are picked by the user, from a client menu such as a slash command or button; the rendered messages enter the conversation. https://py.sdk.modelcontextprotocol.io/servers/prompts/
6. Each resource is uniquely identified by a URI, and the spec names RFC 3986 for it (https://modelcontextprotocol.io/specification/latest/server/resources). Example URI `file:///path/to/document.md`; a resource can declare a MIME type. https://modelcontextprotocol.io/docs/learn/server-concepts (the server-concepts page does not name an RFC)
7. Resource protocol methods: `resources/list` (list direct resources), `resources/templates/list` (list templates), `resources/read` (get contents), `completion/complete` (suggest parameter values), `subscriptions/listen` (watch for changes). Only servers that declare the `completions` capability can suggest values for template parameters; the same page says prompts support parameter completion too (`completion/complete` is also listed for prompts, "Suggest argument values"). https://modelcontextprotocol.io/docs/learn/server-concepts
8. Two discovery patterns: Direct resources (fixed URI, e.g. `calendar://events/2027-06`) and Resource templates (parameterised URI, e.g. `travel://activities/{city}/{category}`). https://modelcontextprotocol.io/docs/learn/server-concepts. The spec says templates use RFC 6570 URI templates (`uriTemplate` field); that part comes from https://modelcontextprotocol.io/specification/latest/server/resources (the server-concepts page does not name an RFC).
9. A server that supports resources MUST declare the `resources` capability. Two optional flags: `listChanged` (server emits notifications when the resource list changes) and `subscribe` (resource-specific update notifications). A server with neither may declare `"resources": {}`. https://modelcontextprotocol.io/specification/latest/server/resources
10. Resource definition fields: `uri`, `name`, optional `title`, `description`, `icons`, `mimeType`, `annotations`, `size`. Template fields: `uriTemplate`, `name`, optional `title`, `description`, `icons`, `mimeType`, `annotations`. https://modelcontextprotocol.io/specification/latest/server/resources
11. `resources/read` returns `contents`: an array of items with `uri`, `mimeType`, and either `text` (text content) or `blob` (base64 binary). A server MAY return several items for one read. https://modelcontextprotocol.io/specification/latest/server/resources
12. Missing resource: the server MUST return JSON-RPC error `-32602` (Invalid Params), example message "Resource not found" with `data.uri`; internal errors SHOULD be `-32603`. Clients SHOULD also accept legacy `-32002`. Servers MUST NOT return an empty `contents` array for a nonexistent resource. https://modelcontextprotocol.io/specification/latest/server/resources
13. Resource annotations: `audience` (array of `"user"` and/or `"assistant"`), `priority` (0.0 to 1.0; 1 = most important), `lastModified` (ISO 8601). https://modelcontextprotocol.io/specification/latest/server/resources
14. Resource security: servers MUST validate all resource URIs, and MUST sanitize file paths to prevent directory traversal when serving `file://` resources. Access controls SHOULD be implemented for sensitive resources. https://modelcontextprotocol.io/specification/latest/server/resources
15. Prompt protocol methods: `prompts/list` (discover prompts and their arguments) and `prompts/get` (returns an array of prompt messages). Server declares the `prompts` capability, optional `listChanged`. https://modelcontextprotocol.io/specification/latest/server/prompts
16. Prompt definition fields: `name`, optional `title`, `description`, `icons`, `arguments`. Each argument has `name`, `description`, `required`. https://modelcontextprotocol.io/specification/latest/server/prompts
17. Prompt arguments have no types: every value is sent as a string, so use `description` to say the expected format. Arguments are optional unless `required` is `true`. https://modelcontextprotocol.io/docs/learn/server-concepts
18. A `PromptMessage` has `role` ("user" or "assistant") and `content`. Content types: `text`, `image`, `audio`, `resource_link` (a URI the client can fetch), and embedded `resource` (`type: "resource"` with a `resource` holding `uri`, `mimeType`, and `text` or `blob`). https://modelcontextprotocol.io/specification/latest/server/prompts
19. Prompt errors: invalid prompt name `-32602`; missing required arguments `-32602`; internal errors `-32603`. Servers SHOULD validate prompt arguments. https://modelcontextprotocol.io/specification/latest/server/prompts
20. Python SDK (`mcp` v2 style): `from mcp.server import MCPServer`; `mcp = MCPServer("Bookshop")`. `@mcp.resource(uri, ...)` registers a resource. Name defaults to the function name, description to the docstring, `mime_type` defaults to `text/plain` and is NOT inferred from the return value. https://py.sdk.modelcontextprotocol.io/servers/resources/
21. Resource decorator parameters: `uri` (positional; `{placeholder}` segments make it a template), `mime_type`, `name`, `title`, `description`. https://py.sdk.modelcontextprotocol.io/servers/resources/
22. The resource function runs only on read, for the requested URI; listing does not call it. https://py.sdk.modelcontextprotocol.io/servers/resources/
23. Return conversion for resources: `str` sent as text; `bytes` becomes a base64 blob (`BlobResourceContents`); lists, dicts, Pydantic models and dataclasses are serialised to JSON text. https://py.sdk.modelcontextprotocol.io/servers/resources/
24. URI template placeholder names must match function parameter names, otherwise import-time error: `ValueError: Mismatch between URI parameters {'user_id'} and function parameters {'user'}`. https://py.sdk.modelcontextprotocol.io/servers/resources/
25. Template syntax: `{name}` (one segment, stops at `/`), `{+name}` (keeps slashes), `{?a,b}` (query), `{/name*}` (list of segments), `{.ext}`. Type annotations convert values (`order_id: int`). https://py.sdk.modelcontextprotocol.io/servers/uri-templates/
26. By default the SDK rejects decoded template values that contain `..` path components, are absolute/UNC/drive-relative paths, or contain a null byte. `safe_join(DOCS_ROOT, path)` is the containment boundary (also catches symlink escapes). `ResourceNotFoundError` returns `-32602`; other unexpected exceptions return generic `-32603`. https://py.sdk.modelcontextprotocol.io/servers/uri-templates/
27. Python prompts: `@mcp.prompt()` on a function; name = function name, description = docstring; parameters become arguments (no default = required, default = optional); `title=` sets a UI name; `Annotated[str, Field(description=...)]` describes an argument. https://py.sdk.modelcontextprotocol.io/servers/prompts/
28. Prompt return types: `str` becomes one user message; `list[Message]` built from `UserMessage` and `AssistantMessage` (from `mcp.server.mcpserver.prompts.base`). A pre-filled `AssistantMessage` steers the next reply. To attach a document, wrap an `EmbeddedResource` around `TextResourceContents` (from `mcp.types`). https://py.sdk.modelcontextprotocol.io/servers/prompts/
29. Prompt argument errors: a missing required argument fails the request before your function runs, as JSON-RPC `-32602`, raised as `MCPError`. There is no tool-style error result, because no model is in the loop. https://py.sdk.modelcontextprotocol.io/servers/prompts/
29b. What happens when a prompt function itself raises (for example `ValueError`) is NOT covered by the Python SDK Prompts page; it only covers missing required arguments. Lesson, lab and debug text must say "record what you observe; the expectation is an error and no messages", not state it as fact. The spec's general `-32603` internal-error rule (fact 19) is not shown for this case. https://py.sdk.modelcontextprotocol.io/servers/prompts/
30. Test with `uv run mcp dev server.py` (MCP Inspector); the Prompts tab builds a form from the arguments. https://py.sdk.modelcontextprotocol.io/servers/prompts/

### 1b. Completions (added 2026-11, deepening)

Verified 2026-11-27 on https://modelcontextprotocol.io/specification/latest/server/utilities/completion (spec 2026-07-28) and https://py.sdk.modelcontextprotocol.io/servers/completions/ .

31. Scope: completion offers autocomplete suggestions for the arguments of prompts and resource templates only (not tool arguments). The spec compares it to IDE code completion (dropdown as the user types). https://modelcontextprotocol.io/specification/latest/server/utilities/completion
32. Servers that support completions MUST declare `"capabilities": {"completions": {}}`. https://modelcontextprotocol.io/specification/latest/server/utilities/completion
33. Request `completion/complete` has `params.ref`, `params.argument` (`name`, `value` = text typed so far) and optional `params.context.arguments` (already-resolved argument names to values, so a later argument can depend on an earlier one). https://modelcontextprotocol.io/specification/latest/server/utilities/completion
34. Reference types: `ref/prompt` = `{"type": "ref/prompt", "name": "code_review"}`; `ref/resource` = `{"type": "ref/resource", "uri": "file:///{path}"}` (a URI or URI template). https://modelcontextprotocol.io/specification/latest/server/utilities/completion
35. Result shape: `result.completion` = `{"values": [...], "total": 10, "hasMore": true}`. Maximum 100 values per response; `total` and `hasMore` are optional; values should be ranked by relevance. https://modelcontextprotocol.io/specification/latest/server/utilities/completion
36. Wire example, spec: request `ref/prompt` `code_review`, argument `language` value `py` returns `["python", "pytorch", "pyside"]`; a second request for argument `framework` value `fla` with `context.arguments = {"language": "python"}` returns `["flask"]`. https://modelcontextprotocol.io/specification/latest/server/utilities/completion
37. Errors (SHOULD): `-32601` method not found (capability not supported); `-32602` invalid prompt name or missing required arguments; `-32603` internal error. https://modelcontextprotocol.io/specification/latest/server/utilities/completion
38. Normative duties: servers SHOULD sort by relevance, use fuzzy matching where appropriate, rate limit completion requests, validate inputs. Servers MUST validate all completion inputs, implement appropriate rate limiting, control access to sensitive suggestions, and prevent completion-based information disclosure. Clients SHOULD debounce rapid requests and cache results. https://modelcontextprotocol.io/specification/latest/server/utilities/completion
39. Python SDK: one handler per server with `@mcp.completion()`. It MUST be `async def` with signature `handle_completion(ref, argument, context) -> Completion | None`. `ref` is a `PromptReference` or `ResourceTemplateReference` (tell apart with `isinstance`); `argument` has `.name` and `.value`; `context` is `CompletionContext | None` and `context.arguments` is `dict[str, str] | None`. https://py.sdk.modelcontextprotocol.io/servers/completions/
40. Python SDK: the SDK does NOT filter by `argument.value`; your handler must. Returning `None` becomes an empty list (never an error); an unrecognised argument returns an empty list. `Completion(values=[...])` also takes `total=` and `has_more=`. Registering the handler declares the `completions` capability automatically (`client.server_capabilities.completions` is `CompletionsCapability()`, else `None`). With no handler registered the request fails with "Method not found". The page states no limit on the number of values (the spec says 100). https://py.sdk.modelcontextprotocol.io/servers/completions/
41. Python testing: in-memory `Client`, `client.complete(ref=PromptReference(name=...), argument={"name":..., "value":...})`; for templates `ref=ResourceTemplateReference(uri=...)`; pass `context_arguments=` for resolved values; read `result.completion.values`. https://py.sdk.modelcontextprotocol.io/servers/completions/

### 1c. Subscriptions and change notifications (added 2026-11, deepening)

Verified 2026-11-27 on https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions , https://modelcontextprotocol.io/specification/latest/server/resources and https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/ . Spec 2026-07-28 only: older versions used `resources/subscribe`.

42. `subscriptions/listen` opens a long-lived notification stream from server to client; it "replaces the former `resources/subscribe` RPC and the HTTP GET endpoint". The request carries a `notifications` filter; the server MUST NOT send types the client did not request. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
43. Filter fields (all optional, omitted = not subscribed): `toolsListChanged` (bool, `notifications/tools/list_changed`), `promptsListChanged` (bool, `notifications/prompts/list_changed`), `resourcesListChanged` (bool, `notifications/resources/list_changed`), `resourceSubscriptions` (string array of URIs, `notifications/resources/updated`). https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
44. Request example: `{"jsonrpc":"2.0","id":1,"method":"subscriptions/listen","params":{"notifications":{"toolsListChanged":true,"resourceSubscriptions":["file:///project/config.json"]}}}` (the page's version also carries the required `_meta` fields, omitted here). https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
45. Acknowledgment: the server MUST send `notifications/subscriptions/acknowledged` first, with `_meta["io.modelcontextprotocol/subscriptionId"]`, and MUST NOT send any notification on the subscription before it. Its `notifications` field is the subset the server agreed to honour; unsupported types are omitted. The client SHOULD check this against what it asked for. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
46. Every notification on the stream carries `io.modelcontextprotocol/subscriptionId` in `_meta`; the value is the JSON-RPC id of the `subscriptions/listen` request. A client MAY hold several concurrent subscriptions, and on stdio MUST use this field to correlate. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
47. `notifications/resources/updated` carries only `params.uri` (plus the `_meta` subscription id): it is a cue, not the content. The client re-reads with `resources/read`. https://modelcontextprotocol.io/specification/latest/server/resources
48. Capability flags: `subscribe` = server supports per-resource update notifications requested through `subscriptions/listen` with `resourceSubscriptions`; `listChanged` = server emits list-change notifications, sent to clients whose stream set `resourcesListChanged: true` (SHOULD). https://modelcontextprotocol.io/specification/latest/server/resources
49. Ending a subscription: client closes the SSE stream (HTTP) or sends `notifications/cancelled` with the listen request id (stdio); server SHOULD end gracefully with a successful `subscriptions/listen` response (`"resultType":"complete"` with the subscriptionId in `_meta`); a transport that closes without it signals an unexpected disconnect and the client MAY reconnect. On stdio the client MUST re-send `subscriptions/listen` after reconnecting, since the server holds no subscription state. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
50. Python server side: `MCPServer` serves `subscriptions/listen` automatically. In a handler, `await ctx.notify_resource_updated("board://sprint")`; siblings `notify_tools_changed()`, `notify_prompts_changed()`, `notify_resources_changed()`. Publishing with no subscribers is a no-op. https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/
51. Python limits: URI matching is exact (a subscription to `board://sprint` does not match `board://sprint/tasks/1`); streams are not replay logs (events published while disconnected are dropped, so re-listen and re-read); the default `InMemorySubscriptionBus` is per process, so behind a load balancer a publish on one replica does not reach a stream on another and nothing fails; implement `SubscriptionBus` (`publish`, `subscribe`) and pass `MCPServer("...", subscriptions=bus)`; `subscriptions=False` advertises no change notifications and returns "Method not found" for `subscriptions/listen`. https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/
52. Python client side: `async with client.listen(tools_list_changed=True, resource_subscriptions=[BOARD]) as sub:` yields `ResourceUpdated` / `ToolsListChanged` events (from `mcp.client.subscriptions`); for prompts `client.listen(prompts_list_changed=True)` yields `PromptsListChanged`. https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/ and https://py.sdk.modelcontextprotocol.io/servers/prompts/
53. Python prompts changing at runtime: `mcp.add_prompt(...)` / `mcp.remove_prompt(...)` (adding an existing name does not replace it; remove first); then call both `await ctx.notify_prompts_changed()` (clients on 2026-07-28 listening on a stream) and `await ctx.session.send_prompt_list_changed()` (calling client on an older protocol version); each is a no-op with no listener. https://py.sdk.modelcontextprotocol.io/servers/prompts/
54. Claude Code behaviour: on `list_changed` an interactive session fetches the updated list; in `-p` mode and the Agent SDK only the tool list is refreshed; a failed refresh keeps the previously discovered tools, prompts and resources. On the v2 runtime, `list_changed` arrives over a stream Claude Code holds open and reopens. https://code.claude.com/docs/en/mcp

### 1d. Binary (blob) resources and embedded content (added 2026-11, deepening)

55. Binary content on the wire: `{"uri":"file:///example.png","mimeType":"image/png","blob":"base64-encoded-data"}`; text content uses `text` instead. Security: binary data MUST be properly encoded. https://modelcontextprotocol.io/specification/latest/server/resources
56. Python: a resource function that returns `bytes` is sent as base64 `blob` (`BlobResourceContents`); set `mime_type` yourself (default `text/plain`, never inferred), e.g. `@mcp.resource("covers://placeholder", mime_type="image/gif")`. https://py.sdk.modelcontextprotocol.io/servers/resources/ (code in section 3, sample D)
57. Prompt message content types: `text`, `image` (`data` base64 + `mimeType`, MUST be base64 with valid MIME type), `audio` (same shape), `resource_link`, embedded `resource`. All support optional annotations. https://modelcontextprotocol.io/specification/latest/server/prompts
58. `resource_link` = a URI the client fetches itself (`type`, `uri`, `name`, `description`, `mimeType`); the message does not embed the contents. Embedded `resource` = `{"type":"resource","resource":{"uri":...,"mimeType":...,"text" or "blob"}}`; the resource MUST include a valid URI, the MIME type, and either text or base64 blob. https://modelcontextprotocol.io/specification/latest/server/prompts
59. Tool results can return the same two types: `resource_link` ("a URI that can be subscribed to or fetched by the client"; NOT guaranteed to appear in `resources/list`) and embedded `resource` (servers that use it SHOULD implement the `resources` capability; may carry `annotations` with `audience`, `priority`, `lastModified`). https://modelcontextprotocol.io/specification/latest/server/tools
60. Python prompt embedding: wrap `TextResourceContents(uri=..., mime_type=..., text=...)` in `EmbeddedResource(resource=...)` inside a `UserMessage`; for binary use `BlobResourceContents` with a base64 `blob`. `UserMessage`/`AssistantMessage` also accept `Image` or `Audio` helpers (MIME type inferred from the file extension; prompt arguments are strings, so the image must come from the server). The page uses `from mcp.server.mcpserver import Message, UserMessage`, while sample B above imports from `mcp.server.mcpserver.prompts.base`; both appear in official docs, check against the installed version. https://py.sdk.modelcontextprotocol.io/servers/prompts/

### 1e. Pagination and caching hints (added 2026-11, deepening)

61. Paginated operations: `resources/list`, `resources/templates/list`, `prompts/list`, `tools/list`. Opaque cursor model: result may include `nextCursor`; request passes `params.cursor`. Page size is chosen by the server; clients MUST NOT assume a fixed size. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination
62. Cursor rules: clients MUST treat cursors as opaque (no parsing or modifying); a missing `nextCursor` = end; an empty string is a valid cursor and MUST NOT be treated as the end. Servers SHOULD give stable cursors and handle invalid ones gracefully; an invalid cursor SHOULD give `-32602`. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination
63. Python pagination needs the low-level `Server`, not `MCPServer` (handlers passed to the constructor, e.g. `Server("Bookshop", on_list_resources=list_books)`); the handler gets `PaginatedRequestParams | None` and returns `ListResourcesResult(resources=page, next_cursor=...)`; the page names `on_list_tools`, `on_list_prompts`, `on_list_resource_templates` as the matching hooks. An invented cursor makes the handler fail and the client sees `MCPError(-32603, 'Internal server error', None)` (in that example; the spec says SHOULD be `-32602`). Client: `client.list_resources(cursor=cursor)` in a loop until `next_cursor is None`. The page has no `ttlMs` or `cacheScope` content. https://py.sdk.modelcontextprotocol.io/advanced/pagination/
64. Caching hints: servers MUST include `ttlMs` and `cacheScope` on `resultType: "complete"` results of `server/discover`, `tools/list`, `prompts/list`, `resources/list`, `resources/templates/list`, `resources/read`. `input_required` results and retries with `inputResponses` or `requestState` are not cacheable. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
65. `ttlMs` = integer milliseconds the client MAY treat the result as fresh (like HTTP `max-age`); servers MUST send a value `>= 0`; `0` = immediately stale; absent or negative is treated as `0`; fresh while `now < t_received + ttlMs`. It is a hint, not a guarantee. Clients SHOULD NOT treat it as a polling interval; if they poll they MUST use jitter and backoff. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
66. `cacheScope`: `"public"` = no user-specific data, any client or shared proxy MAY cache and serve it to any user; `"private"` = may be reused only within the same authorization context (a different access token needs a different cache). Spec guidance: `public` for lists identical for all users; `private` for `resources/read` results that depend on the authenticated user. Servers MUST NOT rely on `cacheScope` alone for access control. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
67. Cache key = method plus the parameters that affect the result (e.g. `uri` for `resources/read`, `cursor` for lists). Each page of a paginated list is cached independently with its own `ttlMs`; all pages of one list request MUST share the same `cacheScope`; there is no cross-page consistency (duplicates or gaps possible); on an invalid cursor the client SHOULD discard cached pages and restart. A `notifications/resources/updated` for a cached resource (or sub-resource) invalidates it immediately. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
68. Spec examples: `resources/list` result `"ttlMs": 300000, "cacheScope": "public"`; `resources/read` result `"ttlMs": 60000, "cacheScope": "private"`. https://modelcontextprotocol.io/specification/latest/server/resources

### 1f. How hosts surface resources and prompts (added 2026-11, deepening)

Verified for Claude Code only (page: https://code.claude.com/docs/en/mcp , read in full across two fetches, 2026-11-27). Other hosts: not verified.

69. Resources in Claude Code: type `@` to list resources from all connected servers (alongside files, fuzzy-searchable); reference with `@server:protocol://resource/path`, e.g. `Can you analyze @github:issue://123 and suggest a fix?`. Referenced resources are fetched and included as attachments. Claude Code also provides tools to list and read MCP resources. With `claude -p` a resource mention stays plain text. https://code.claude.com/docs/en/mcp
70. Claude Code hides MCP Apps UI resources (`ui://` URI or `text/html;profile=mcp-app`) from `@` suggestions and the resource list tool; reading one by URI still works. `deny` rule `ReadMcpResourceTool` stops Claude reading any server's resources. https://code.claude.com/docs/en/mcp
71. Prompts in Claude Code: type `/`; each MCP prompt is listed as `/servername:promptname (MCP)`; `/mcp__servername__promptname` also runs it. Arguments are space-separated after the command and split on whitespace, so each argument is one token (e.g. `/mcp__jira__create_issue login-bug high`). Characters in the server name outside `A-Z a-z 0-9 _ -` become `_`. The prompt result is injected directly into the conversation. A server named `anthropic-skills` has its prompts hidden. https://code.claude.com/docs/en/mcp
72. Size limits in Claude Code apply to MCP tool output, not documented for resource reads: warning at 10,000 tokens, default max 25,000 (`MAX_MCP_OUTPUT_TOKENS`), text results over 50,000 characters are saved to a file (raise per tool with `_meta["anthropic/maxResultSizeChars"]`, ceiling 500,000), and a single HTTP/SSE response or event over 16 MiB fails the request ("paginating results" is the page's advice). https://code.claude.com/docs/en/mcp

### 1g. Per-caller access control and size limits (added 2026-11, deepening)

73. Spec: the resource list MAY vary by the authorization on the request (e.g. only what the caller's scopes permit) but MUST NOT vary per connection or as a side effect of other requests. Same wording for prompts and tools. Servers SHOULD implement access controls for sensitive resources and check resource permissions before operations. https://modelcontextprotocol.io/specification/latest/server/resources
74. Python subscriptions: by default any caller can watch any published URI and read handlers are not consulted. To gate it, register middleware (`MCPServer(..., middleware=[gate_subscriptions])`) that validates `ctx.params` into `SubscriptionsListenRequestParams`, checks each URI against the caller, and raises `MCPError(INVALID_REQUEST, ...)` before `call_next(ctx)`, with a uniform message naming no URI. The decision holds for the stream's lifetime (no per-event recheck), so close the connection if access lapses. Access token via `from mcp.server.auth.middleware.auth_context import get_access_token`. https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/
75. In handlers, annotate a parameter with `Context` (name does not matter; injected by annotation). `ctx.headers` are client-supplied and "never an identity"; `ctx.read_resource(uri)`, `ctx.session`, `ctx.request_context.lifespan_context` exist. https://py.sdk.modelcontextprotocol.io/handlers/context/
76. Size: the resource definition has an optional `size` field (bytes). No spec page or Python SDK page opened states a maximum resource size or a server-side limit; completions are capped at 100 values; pagination is the documented way to bound list size. https://modelcontextprotocol.io/specification/latest/server/resources

## 2. Setup facts

- Package: `mcp` on PyPI. Install: `uv add "mcp[cli]"` or `pip install "mcp[cli]"`. The `cli` extra adds the `mcp` command. https://github.com/modelcontextprotocol/python-sdk
- Python: 3.11+ per the GitHub README; PyPI classifiers say `>=3.10` (3.10 to 3.14). The two pages disagree; tell learners to use 3.11+. https://github.com/modelcontextprotocol/python-sdk and https://pypi.org/project/mcp/
- Inspector: `uv run mcp dev server.py`. Streamable HTTP: `uv run mcp run server.py --transport streamable-http`; a client connects with `Client("http://localhost:8000/mcp")`. https://github.com/modelcontextprotocol/python-sdk
- Import style in v2 docs is `MCPServer`, not `FastMCP`. If the 5.3 server was written with `FastMCP` (v1 style), the learner must check which SDK version they installed. https://github.com/modelcontextprotocol/python-sdk
- (added 2026-11, deepening) New imports used by the added samples, all from official pages opened 2026-11-27: `from mcp.types import Completion, CompletionArgument, CompletionContext, PromptReference, ResourceTemplateReference, EmbeddedResource, TextResourceContents`; `from mcp.server.mcpserver import Context, Message, UserMessage`; `from mcp.server.subscriptions import InMemorySubscriptionBus` (low-level setups); client `from mcp.client.subscriptions import ResourceUpdated, ToolsListChanged`; pagination uses `from mcp.server import Server, ServerRequestContext`. No new packages, keys or cost. https://py.sdk.modelcontextprotocol.io/servers/completions/ , https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/ , https://py.sdk.modelcontextprotocol.io/advanced/pagination/
- (added 2026-11, deepening) Serve a low-level paginated server with `uvicorn server:app --port 8000`; client connects at `http://localhost:8000/mcp`. https://py.sdk.modelcontextprotocol.io/advanced/pagination/
- (added 2026-11, deepening) Claude Code env var `MAX_MCP_OUTPUT_TOKENS` (default 25,000) for large MCP tool output. https://code.claude.com/docs/en/mcp
- No API key, account or cost is needed to build and inspect a server locally (no model call is required). This is inferred from the docs above showing only local commands; no page states it. See section 7.

- Import lines for path safety (verified on the URI templates page, 2026-11-26; your installed SDK version may differ): `from mcp.server.mcpserver.exceptions import ResourceNotFoundError` and `from mcp.shared.path_security import safe_join`. The page's sample resource is `read_manual(path: str)` on `manuals://{+path}`, calling `file = safe_join(DOCS_ROOT, path)` and raising `ResourceNotFoundError` if the result is not a file. https://py.sdk.modelcontextprotocol.io/servers/uri-templates/
- Import and run block carried over from 5.3 (verified on the build-server page, 2026-11-26, https://modelcontextprotocol.io/docs/develop/build-server): `from mcp.server.mcpserver.exceptions import ToolError` and
  ```python
  if __name__ == "__main__":
      mcp.run(transport="stdio")
  ```
  The 5.3 brief (PYERR, BUILD) is where this topic's tool code gets them; the 5.4 Python SDK pages do not show them.
- Inspector tip: not stated on any page that the Inspector's template form is how to supply a percent-encoded or odd value; see section 7.

## 3. Reference code

Sample A (resource, template and return types). Source: https://py.sdk.modelcontextprotocol.io/servers/resources/ (assembled from three blocks on the page)

```python
import base64
from mcp.server import MCPServer

mcp = MCPServer("Bookshop")

@mcp.resource("config://app")
def get_config() -> str:
    """The active shop configuration."""
    return "theme=dark\nlanguage=en"

@mcp.resource("users://{user_id}/profile")
def get_user_profile(user_id: str) -> str:
    """A customer's profile."""
    return f"User {user_id}: 12 orders since 2021."

@mcp.resource("stats://catalog", mime_type="application/json")
def catalog_stats() -> dict[str, int]:
    """Live counts for the catalog."""
    return {"books": 1204, "authors": 391}
```

Changes: combined three separate snippets into one file; the `import base64` line is left over from the page's bytes example, which I did not include (remove it if unused). Otherwise code lines unchanged.

Sample B (prompts). Source: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/docs_src/prompts/tutorial002.py (the file the PY-PRM page includes)

```python
from mcp.server import MCPServer
from mcp.server.mcpserver.prompts.base import AssistantMessage, Message, UserMessage

mcp = MCPServer("Code Helper")


@mcp.prompt()
def review_code(code: str) -> str:
    """Review a piece of code."""
    return f"Please review this code:\n\n{code}"


@mcp.prompt()
def debug_error(error: str) -> list[Message]:
    """Start a debugging conversation."""
    return [
        UserMessage("I'm seeing this error:"),
        UserMessage(error),
        AssistantMessage("I'll help debug that. What have you tried so far?"),
    ]
```

Unchanged.

Sample C (spec wire format, `prompts/get` request). Source: https://modelcontextprotocol.io/specification/latest/server/prompts

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "prompts/get",
  "params": {
    "name": "code_review",
    "arguments": {
      "code": "def hello():\n    print('world')"
    }
  }
}
```

Unchanged (the page notes it omits the required `_meta` fields for brevity).

### Added 2026-11 (deepening): reference code D to G

Sample D (blob resource). Source: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/docs_src/resources/tutorial003.py (opened 2026-11-27)

```python
import base64

from mcp.server import MCPServer

mcp = MCPServer("Bookshop")


@mcp.resource("docs://readme", mime_type="text/markdown")
def readme() -> str:
    """How to use this server."""
    return "# Bookshop\n\nSearch the catalog with the `search_books` tool."


@mcp.resource("stats://catalog", mime_type="application/json")
def catalog_stats() -> dict[str, int]:
    """Live counts for the catalog."""
    return {"books": 1204, "authors": 391}


@mcp.resource("covers://placeholder", mime_type="image/gif")
def placeholder_cover() -> bytes:
    """A 1x1 transparent GIF, shown when a book has no cover."""
    return base64.b64decode("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7")
```

Unchanged.

Sample E (completions). Source: https://py.sdk.modelcontextprotocol.io/servers/completions/ (opened 2026-11-27)

```python
from mcp.server import MCPServer
from mcp.types import Completion, CompletionArgument, CompletionContext, PromptReference, ResourceTemplateReference

mcp = MCPServer("GitHub Explorer")

LANGUAGES = ["go", "javascript", "python", "rust", "typescript"]

REPOS_BY_OWNER = {
    "modelcontextprotocol": ["python-sdk", "typescript-sdk", "inspector"],
    "pydantic": ["pydantic", "pydantic-ai", "logfire"],
}

@mcp.resource("github://repos/{owner}/{repo}")
def github_repo(owner: str, repo: str) -> str:
    """A GitHub repository."""
    return f"Repository: {owner}/{repo}"

@mcp.prompt()
def review_code(language: str, code: str) -> str:
    """Review a snippet of code."""
    return f"Review this {language} code:\n{code}"

@mcp.completion()
async def handle_completion(
    ref: PromptReference | ResourceTemplateReference,
    argument: CompletionArgument,
    context: CompletionContext | None,
) -> Completion | None:
    if isinstance(ref, PromptReference) and argument.name == "language":
        return Completion(values=[lang for lang in LANGUAGES if lang.startswith(argument.value)])
    if isinstance(ref, ResourceTemplateReference) and argument.name == "repo":
        if context is None or context.arguments is None:
            return None
        repos = REPOS_BY_OWNER.get(context.arguments.get("owner", ""), [])
        return Completion(values=[repo for repo in repos if repo.startswith(argument.value)])
    return None
```

Unchanged (the page's fetch result was a verbatim code block; not run).

Sample F (prompt embedding a resource). Source: https://py.sdk.modelcontextprotocol.io/servers/prompts/ (opened 2026-11-27)

```python
from pathlib import Path

from mcp.server import MCPServer
from mcp.server.mcpserver import Message, UserMessage
from mcp.types import EmbeddedResource, TextResourceContents

mcp = MCPServer("Code Helper")

STYLE_GUIDE_FILE = Path(__file__).parent / "style-guide.md"  # or the path to your file on disk

@mcp.resource("style://python", mime_type="text/markdown")
def style_guide() -> str:
    """The team's Python style guide."""
    return STYLE_GUIDE_FILE.read_text(encoding="utf-8")

@mcp.prompt()
def review_code(code: str) -> list[Message]:
    """Review a piece of code against the team style guide."""
    guide = TextResourceContents(uri="style://python", mime_type="text/markdown", text=style_guide())
    return [
        UserMessage(EmbeddedResource(resource=guide)),
        UserMessage(f"Review this code against the style guide above:\n\n{code}"),
    ]
```

Unchanged.

Sample G (wire format: subscribe and receive an update). Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions (opened 2026-11-27). Three messages from the page, joined:

```json
{"jsonrpc":"2.0","id":1,"method":"subscriptions/listen","params":{"notifications":{"toolsListChanged":true,"resourceSubscriptions":["file:///project/config.json"]}}}
```
```json
{"jsonrpc":"2.0","method":"notifications/subscriptions/acknowledged","params":{"_meta":{"io.modelcontextprotocol/subscriptionId":1},"notifications":{"toolsListChanged":true,"resourceSubscriptions":["file:///project/config.json"]}}}
```
```json
{"jsonrpc":"2.0","method":"notifications/resources/updated","params":{"_meta":{"io.modelcontextprotocol/subscriptionId":1},"uri":"file:///project/config.json"}}
```

Changes: the page shows them as three pretty-printed blocks; I compacted whitespace and dropped the `_meta` block (`protocolVersion`, `clientInfo`, `clientCapabilities`) from the request, which the page says is required on real requests.

## 4. Versions (checked 2026-11-25)

- `mcp` on PyPI: 2.3.0, released October 2, 2026. 2.0.0 was July 28, 2026; 1.x releases continue (1.30.0 on September 7, 2026). https://pypi.org/project/mcp/
- MCP specification "latest" resolves to 2026-07-28. https://modelcontextprotocol.io/specification/latest/server/resources
- Python SDK docs site: https://py.sdk.modelcontextprotocol.io/ (uses `MCPServer`).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| MCP spec: Resources | https://modelcontextprotocol.io/specification/latest/server/resources | Methods, capabilities, templates, errors, annotations, security | 5.3 | 20 min | Essential |
| MCP spec: Prompts | https://modelcontextprotocol.io/specification/latest/server/prompts | prompts/list, prompts/get, message content types, errors | 5.3 | 15 min | Essential |
| Understanding MCP servers | https://modelcontextprotocol.io/docs/learn/server-concepts | Tools vs resources vs prompts, who controls each, worked example | 5.3 | 20 min | Essential |
| Python SDK: Resources | https://py.sdk.modelcontextprotocol.io/servers/resources/ | `@mcp.resource`, templates, return types, errors | 5.3 | 15 min | Essential |
| Python SDK: Prompts | https://py.sdk.modelcontextprotocol.io/servers/prompts/ | `@mcp.prompt`, Message classes, errors, runtime changes | 5.3 | 15 min | Essential |
| Python SDK: URI templates | https://py.sdk.modelcontextprotocol.io/servers/uri-templates/ | Template operators, path-traversal protection (checks run on the decoded value; unmatched URI and rejected value both give `-32602`) | Resources page | 10 min | Optional |
| Claude Code: Connect to MCP servers | https://code.claude.com/docs/en/mcp | Verified (first 100,000 of ~178,000 characters read): `claude mcp add [options] <name> -- <command> [args...]`; `claude mcp add --transport stdio myserver -- npx server`; Claude options go before the name and `--` separates the server command; `claude mcp list` (health status per server); `claude mcp remove <name>`; `/mcp` inside a session (status, reconnect, disable) | 5.3 | 15 min | Optional |

Added 2026-11 (deepening) resources:

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| MCP spec: Completion | https://modelcontextprotocol.io/specification/latest/server/utilities/completion | `completion/complete`, ref types, context, 100-value cap, MUST rules | Prompts and Resources specs | 10 min | Essential |
| MCP spec: Subscriptions | https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions | `subscriptions/listen`, filter, acknowledgment, subscriptionId, closure | Resources spec | 10 min | Essential |
| MCP spec: Caching | https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching | `ttlMs`, `cacheScope`, cache key, paging and notifications | Resources spec | 10 min | Essential |
| MCP spec: Pagination | https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination | cursor, `nextCursor`, opaque-cursor rules | none | 5 min | Optional |
| Python SDK: Completions | https://py.sdk.modelcontextprotocol.io/servers/completions/ | `@mcp.completion()` handler, filtering duty, testing | Python SDK Prompts page | 10 min | Essential |
| Python SDK: Subscriptions (server) | https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/ | `ctx.notify_*`, access-control middleware, scaling bus, failure modes | Python SDK Resources page | 15 min | Essential |
| Python SDK: Pagination | https://py.sdk.modelcontextprotocol.io/advanced/pagination/ | Low-level `Server` cursor handler, client loop | none | 10 min | Optional |
| Claude Code: MCP resources and prompts | https://code.claude.com/docs/en/mcp (sections "Use MCP resources", "Use MCP prompts as commands", "MCP output limits and warnings") | `@server:uri` mentions, `/mcp__server__prompt`, output limits | 5.2 | 10 min | Optional |

## 6. Maturity

Established for the core protocol: resources and prompts have been in MCP since the early spec and are on the official spec. Emerging for details: the 2026-07-28 spec and SDK v2 (`MCPServer`, `subscriptions/listen`, `resultType`, `_meta` on requests) are recent, so names differ from v1 tutorials. Also, client support for prompts and resources varies by host application (not verified here; see section 8).

## 7. Team advice, not from the docs

- Decision rule for the lesson: needs an action or a side effect, or the model must decide when to fetch it, then a tool. Read-only data the app or user should attach as context, then a resource. A reusable, user-picked workflow template, then a prompt. This is our synthesis of the control-model table in fact 1.
- Many hosts only surface tools well. If a model must reach data on its own, a tool may still be needed even if a resource fits conceptually. Verify with the learner's own client in the lab.
- Keep resource functions free of side effects, since reads may be repeated or cached.
- Do path-validation tests (`..`, absolute path) as part of the exercise, linking to 10.2.
- Use the 5.3 server's mock ticketing data so the lab (Lab 5) can reuse it: a ticket resource template, a queue-summary resource, and a "triage a ticket" prompt.
- Lab step 7 (traversal URIs), now sourced (re-opened 2026-11-26, https://py.sdk.modelcontextprotocol.io/servers/uri-templates/). The page says the checks "apply to the decoded value, so they catch traversal regardless of how it was encoded in the URI", and lists `../etc`, `..%2Fetc`, `%2E%2E/etc`, `..%5Cetc`, `%00` as caught. It also says: "The client sees the same `-32602` "Unknown resource" error it would for a URI that matches no template at all." So both an unmatched URI and a rejected parameter value reach the client as `-32602`. Expect `-32602` for `..` and for an encoded absolute path. Only the exact message text is unverified (the page quotes "Unknown resource"; have the learner write down what they see). Caveat (our advice): a URI such as `tickets://../detail` may fail to match the template at all; the code is the same `-32602` either way, so the code alone cannot tell which. The Inspector's template form is the more reliable way to supply the value (our advice).
- Lab step 12 (Claude Code): the 5.3 solution's `--directory` absolute-path form is not in this brief; I could not open it here. Tell the content team to copy the exact form from the 5.3 solution, with absolute paths, such as `claude mcp add --transport stdio <name> -- uv --directory /ABS/PATH run server_rp.py` (the `uv --directory` part is the 5.3 form per the reviewer; not verified by me). The Claude Code page only confirms the `--` shape.
- "When not to use a prompt: no user present" is the content team's inference from "user-controlled" (fact 3), not a documented statement.
- Define on first use in the lesson: Pydantic model (a Python class that validates data against type hints), dataclass (a Python class that stores fields, made with `@dataclass`), symlink (a file that points to another path), uv (the Python package and project tool used for `uv add`/`uv run`).
- Debug.md must give symptoms only; say "keep the behaviour the desk needs; decide which building block should hold it" and leave the tool hint to solution.md.
- Local building needs no key or account; to see the model use a prompt, a model call (small cost) is needed.

### Added 2026-11 (deepening): team advice

- Sections 1b to 1g are documented facts; the points below are ours. Completion handlers are a data-disclosure surface: the spec says "control access to sensitive suggestions", so filter suggestions by the caller, not only by prefix (our reading of the MUSTs).
- Treat `notifications/resources/updated` as "re-read now"; always pair it with a re-read, and plan for dropped events (the Python page says streams are not replay logs), for example by re-reading after every reconnect.
- If you set `ttlMs` on user-specific `resources/read` results, use `"private"`; a wrong `"public"` could leak data across users (the caching page's security section supports this; the rule of thumb is ours).
- Lab idea: build the ticket server with one blob resource, one completion handler, one subscription, and write down what the Inspector and Claude Code each show. Whether the Inspector exercises subscriptions or completions was not checked.
- Because older clients use `resources/subscribe` and servers on SDK v2 serve the 2026-07-28 shape, tell learners to check the client's protocol version before debugging "no notifications".

## 8. Could not verify

- (Resolved 2026-11-26) The `ResourceNotFoundError` and `safe_join` import paths are now verified (section 2). Behaviour of a prompt function that raises is still unverified (fact 29b).
- The 5.3 lesson did not exist yet; I could not check whether it used `FastMCP` or `MCPServer`.
- No resources-page code was run; no sample was executed in this session.
- Python version floor: README says 3.11+, PyPI says >=3.10; unresolved.
- How Claude Code or Claude Desktop surface resources and prompts (not opened). Not verified.
- The PY-PRM page's `Annotated`/`Field` sample and JSON outputs: only summarised by the fetch tool, not copied verbatim.
- Python client API for reading resources in tests (not opened).

### Added 2026-11 (deepening): could not verify

- How hosts other than Claude Code (Claude Desktop, Cursor, VS Code, the Inspector) surface resources, prompts, completions and subscriptions: not opened. The Claude Code resource/prompt behaviour is now verified (fact 69 to 72); the earlier line above ("How Claude Code ... surface") is resolved for Claude Code only.
- Whether Claude Code uses `completion/complete` for prompt arguments or `subscriptions/listen` for `notifications/resources/updated`: the Claude Code page says only that list_changed is handled; nothing on completion or resource-update subscriptions.
- A maximum size for a resource read or a server-side size limit: no opened spec or SDK page states one (fact 76). The Claude Code limits in fact 72 are for tool output.
- Python SDK page for pagination did not mention `ttlMs` or `cacheScope`; how to set them from `MCPServer` or the low-level `Server` was not found. The Python client Caching page (https://py.sdk.modelcontextprotocol.io/client/caching/) exists in the nav but was not opened.
- Python completion and subscription samples were fetched through a summarising tool and not run. The subscriptions page's full code samples (middleware example) were summarised, not copied verbatim.
- Spec protocol version: "latest" and 2026-07-28 pages were used; the 2025-era `resources/subscribe` request shape was not opened.
