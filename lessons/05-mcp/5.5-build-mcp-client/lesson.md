# 5.5 Build an MCP client

**Outcome:** you can write a client that connects to your server, lists what it offers and feeds its tools into your 2.2 loop.

**Maturity:** the pattern in this lesson is **Established**: a client lists tools, converts them, forwards calls and returns results. The details are **Emerging**. The Python SDK moved to version 2 with a new `Client` API, and the specification used here is dated 2026-07-28. Names and imports differ from older tutorials and can shift again. Many older blog posts use the version 1 API (`ClientSession`). Do not mix the two. (Source: this topic's `resources.md`, sections 6 and reading note; [SDK docs home](https://py.sdk.modelcontextprotocol.io/))

**Cost note:** connecting to your own server over stdio costs nothing, and listing tools makes no model call. The loop in Part 3 calls Claude, so it needs an Anthropic Console account, an API key and credits, and has a small cost. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP (Model Context Protocol) servers that connect agents to internal systems, APIs, and data sources." In 5.3 you built the server side. A server is only useful when something connects to it. This lesson builds that other side, so you understand the full connection between an agent and an internal system.

**In real systems**

In 5.3 you used your server from Claude Code. Claude Code did the client work for you: it started your server, asked what tools it had, and passed them to the model. You never saw that code.

In this lesson you write it yourself. After it, you will know exactly what a program does when it "supports MCP":

1. It opens a connection to a server.
2. It asks the server for its tool list.
3. It converts each tool into the shape the model's API expects.
4. It forwards the model's tool calls to the server and returns the results.

([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

The module 5 lab asks you to call your server "from the learner's own client". That client is what you start here.

---

## 2. Prerequisites

You need two earlier topics.

- **5.3 Build an MCP server that offers tools.** You must have a server that runs over stdio and offers at least one tool. You will connect to it.
- **2.2 Tool use and the hand-written agent loop.** You must have your loop: a `tools` list, a `run_tool` dispatcher, and the code that appends the assistant message and the `tool_result` message each round. This lesson changes that loop in two places.

Two topics come with those prerequisites, because 5.3 needs them: **1.4 Async code** (`async def`, `await`, `asyncio.run`) and **5.1 MCP architecture** (host, client, server, transport).

**If your earlier work is not usable.** The official tutorial names a fallback server: the weather server from the quickstart resources, at `.../quickstart-resources/weather-server-python/weather.py`. The content team did not open that path. The tutorial also assembles a full `client.py` you can start from. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What the client is

In the Python SDK, the **client** is one object called `Client`. It is the single object for talking to a server. Listing tools, calling a tool and reading resources are all methods on it. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client), [sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

Think of the work as three small pieces. This framing is the content team's, not a statement from the docs.

1. **Connect.**
2. **List and convert.**
3. **Call and return.**

### 3.2 Connect: the transport

A **transport** is the way messages travel between client and server. You pick it by what you give to `Client`. ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/))

| You pass | Transport | What happens |
|---|---|---|
| A `StdioServerParameters` object | **stdio** | The client launches the server as a local **subprocess** (a child program started by your program). They talk over the child's stdin and stdout. |
| A URL string, such as `"http://localhost:8000/mcp"` | **Streamable HTTP** | The client talks to a server at that URL. |

This lesson uses stdio. Topic 5.6 covers servers reached over the network.

`StdioServerParameters` takes three things: `command` (the program to run), `args` (a list of arguments) and `env` (a dictionary of environment variables). The tutorial code passes only `command` and `args` ([build-client](https://modelcontextprotocol.io/docs/develop/build-client)). `env=` is shown on the transports page ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/)).

Two facts about connecting matter a lot.

- **Building the object does not connect.** `Client(server)` only selects the transport. The connection opens when you enter `async with`. For stdio, that is the moment the server process is launched. Leaving the `async with` block closes the connection. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/), [sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/))
- **A `Client` cannot be reused** after its `async with` block ends. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

### 3.3 The child process does not get your environment

You might expect the server process to see the same environment variables as your client. It does not. The stdio child gets only a minimal allow-list. On POSIX systems (macOS and Linux) that list is `HOME`, `LOGNAME`, `PATH`, `SHELL`, `TERM` and `USER`. Anything else, such as an API key the server needs, must be passed through `env=` on `StdioServerParameters`. ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/))

### 3.4 List: what the server offers

`await client.list_tools()` returns an object with a `.tools` list. Each tool has: ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/), [build-client](https://modelcontextprotocol.io/docs/develop/build-client))

- `name`
- `title` (may be `None`)
- `description`
- `input_schema` — the JSON Schema for the tool's inputs (topic 1.3)

A naming point: in Python the field is `input_schema`, in snake_case. On the wire, and in the TypeScript client, it is `inputSchema`. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/), [spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**Pagination** means a long list arrives in pages. Every `list_*` method accepts `cursor=`, and the result has `next_cursor`. A **cursor** is a marker that says "start the next page here". You loop until `next_cursor is None`. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

### 3.5 Convert: from an MCP tool to an Anthropic tool

In 2.2 you wrote each tool definition by hand, with `name`, `description` and `input_schema`. An MCP tool already has those three things. So the conversion is one small dictionary:

`{"name": tool.name, "description": tool.description, "input_schema": tool.input_schema}`

The MCP schema is passed through unchanged. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

One trap: **names**. MCP tool names may contain a dot. Anthropic's rule for `name` is `^[a-zA-Z0-9_-]{1,128}$`, which has no dot. So a tool name with a dot must be renamed before it goes to Claude. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools). The Anthropic rule was confirmed on the define-tools page on 2026-11-26.)

### 3.6 Call: running a tool on the server

`await client.call_tool(name, arguments)` sends the call to the server and returns a `CallToolResult`. It has three fields. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

| Field | What it holds | Who it is for |
|---|---|---|
| `content` | A list of blocks: `TextContent`, `ImageContent`, `AudioContent`, `ResourceLink`, `EmbeddedResource`. | The model. |
| `structured_content` | JSON that matches the tool's `output_schema`. `None` on error. | Your application code. |
| `is_error` | `True` if the tool failed. | Both. |

### 3.7 Two kinds of error

This is the idea most people get wrong, so read it slowly.

- A **tool execution error** means the tool ran and failed: an API failure, bad input, a business rule. It comes back as a **normal result** with `is_error=True` and the message in `content`. It does **not** raise an exception on the client. An unknown tool name behaves the same way in the Python SDK. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))
- A **protocol error** means the request itself was wrong, for example a malformed request. The server returns a JSON-RPC error object instead of a result (JSON-RPC is the message format MCP uses, from topic 5.1). Then, and only then, a `Client` method raises `MCPError`. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/), [spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

The specification says clients SHOULD give tool execution errors to the model, so that it can correct itself. They MAY give protocol errors to the model. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

This fits your 2.2 loop well. The `tool_result` block already has an `is_error` field. You copy `result.is_error` into it, and Claude can recover. The official tutorial does exactly this. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

### 3.8 More than one server: routing (added 2026-11, deepening)

So far the client talks to one server. A real agent often uses several. Two problems appear at once.

- **Collisions.** Tool names are unique only inside one server. Two servers may both offer `search`. The specification says a client that combines servers SHOULD disambiguate, for example with a server-identifier prefix. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- **Routing.** When Claude calls a tool, your code must know which server owns it.

The SDK has a helper for this: `ClientSessionGroup` (`from mcp import ClientSessionGroup`). A **session group** holds connections to many servers and merges their tools, resources and prompts into dictionaries. ([session-groups](https://py.sdk.modelcontextprotocol.io/client/session-groups/))

How it works:

- Use `async with ClientSessionGroup() as group:`. Then call `await group.connect_to_server(params)` once per server.
- `connect_to_server` takes transport parameters (`StdioServerParameters`, or `StreamableHttpParameters` / `SseServerParameters` from `mcp.client.session_group`). It does not take a URL string. It returns the `ClientSession` it opened.
- `await group.call_tool(name, arguments)` finds the owning session itself. You do not name the server. The result has `.structured_content`.
- Names must be unique across the whole group. A second server with `search` raises `mcp.shared.exceptions.MCPError: {'search'} already exist in group tools.` The error comes before that server's components are registered. ([session-groups](https://py.sdk.modelcontextprotocol.io/client/session-groups/))

The fix is a **name hook**: `ClientSessionGroup(component_name_hook=fn)`, where `fn(name: str, server_info: Implementation) -> str`. (`Implementation` is from `mcp.types`.) The group calls it on every name from every server. The string it returns becomes the dictionary key. ([session-groups](https://py.sdk.modelcontextprotocol.io/client/session-groups/))

Three details matter.

1. **Only the key changes.** `group.tools["Web.search"].name` is still `"search"`. That is the name sent to the server.
2. **There is no "prefix only on collision" mode.** The hook runs for every name. It also applies to resources and prompts.
3. **Tension in the docs.** The docs example builds the prefix from `server_info.name`, the name given to `MCPServer(...)`. The specification says the `serverInfo` name is not guaranteed unique and SHOULD NOT be relied on for disambiguation. Both statements are on their own pages. ([session-groups](https://py.sdk.modelcontextprotocol.io/client/session-groups/), [spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

The docs example key is `Web.search`, which has a dot. Claude rejects dots (section 3.5). So on top of the group key you still need a Claude-safe name.

Other group methods ([session-groups](https://py.sdk.modelcontextprotocol.io/client/session-groups/)):

- `disconnect_from_server(session)` removes that server's tools, resources and prompts.
- `connect_with_session(server_info, session)` adds a session you already opened. The group does not close sessions it did not open. If `client.server_info` is `None`, pass your own `Implementation(name=..., version=...)`.
- `connect_to_server` runs the classic `initialize` handshake, not the `server/discover` probe.

**The design this lesson builds (content team advice, not from the docs).** Keep your own routing dictionary: `claude_name -> (server_key, original_name)`. Build `claude_name` as `f"{server_key}__{tool}"`. Clean it to `^[a-zA-Z0-9_-]{1,128}$`. Check for collisions after cleaning. Look up the original name before calling `call_tool`. Use a key you choose yourself, such as the config key, not `serverInfo.name`. Part 4 shows this.

A second prefix convention exists. Claude Code and the Agent SDK name MCP tools `mcp__<server-name>__<tool-name>`. Characters in the server name such as `.` and spaces become `_`. A server keyed `my.server` gives `mcp__my_server__list_issues`. ([agent-sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

### 3.9 Mapping non-text results into `tool_result` (added 2026-11, deepening)

The result of `call_tool` can hold several block kinds. The specification defines these ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)):

| MCP block | Fields |
|---|---|
| `text` | `text` |
| `image` | `data` (base64), `mimeType` |
| `audio` | `data`, `mimeType` |
| `resource_link` | `uri`, `name`, optional `description`, `mimeType` |
| embedded `resource` | a `resource` object with `uri`, `mimeType`, and `text` or a blob, plus optional `annotations` |

All of them may carry optional `annotations` (`audience`, `priority`, `lastModified`). A resource link returned by a tool is not guaranteed to show up in `resources/list`.

Claude's side is narrower. A `tool_result` `content` is "a string or a list of content blocks". Those blocks "can use the `text`, `image`, `document`, or `search_result` types". Audio is not in the list. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

The block shapes Claude accepts inside a `tool_result` ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)):

- image: `{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": "..."}}`
- text document: `{"type": "document", "source": {"type": "text", "media_type": "text/plain", "data": "..."}}`

Formatting rules for the user message that carries results ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)):

- The `tool_result` blocks must immediately follow the assistant `tool_use` message.
- They must come FIRST in the content array. Any text goes AFTER them.
- There must be one `tool_result` per `tool_use`, even when the tool failed.
- Breaking these gives errors such as "tool_use ids were found without tool_result blocks immediately after".

So the mapping is a small table of choices. This is the content team's conclusion from those facts, not a doc claim:

- text becomes a text block;
- image becomes an image block with `media_type` taken from `mimeType`;
- embedded text resource becomes a text block or a `document` block;
- `resource_link` becomes a text line with the URI (you may follow it with `read_resource`);
- audio has no Claude block, so describe it in text or drop it and say so;
- always add a text fallback, so the model never gets an empty result, and cap the size yourself.

One more fact helps old clients. A tool that returns `structuredContent` SHOULD also return the serialised JSON in a `TextContent` block. So a text-only converter, like the tutorial's, still sees the data. The specification adds that `structuredContent` "is unrelated to LLM 'structured outputs'". ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**Size.** Claude Code and the Agent SDK guard result size: a successful MCP result with no image content larger than 25,000 tokens is saved to a file and replaced by an error naming the path (change it with `MAX_MCP_OUTPUT_TOKENS`). A text result over 50,000 characters is saved to a file unless the tool declares `anthropic/maxResultSizeChars`. Your own client has no such guard unless you write one. ([agent-sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**Trust.** Tool results are untrusted input. The Anthropic page warns that they can carry indirect prompt injection. It says to keep untrusted content inside `tool_result` blocks, not in `system` prompts or plain user text. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

### 3.10 Validating `structured_content` (added 2026-11, deepening)

A tool may declare an `outputSchema`. The rules ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)):

- The server MUST return `structuredContent` that conforms to it.
- The client SHOULD validate it.
- The schema is JSON Schema 2020-12 when it has no `$schema`.
- Clients SHOULD follow the specification's `$ref` resolution rules when validating inputs and outputs.
- `structuredContent` can be any JSON value: object, array, string, number, boolean or null.

The Python SDK Clients page says `structured_content` "matches" the declared `output_schema`. It does not describe any client-side validation, and no SDK validation call was found in the pages read. So validation is code you write. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/)) The Rust section of the tutorial shows the two messages worth copying: the tool declares an output schema but returned no structured content, and the structured content does not match the schema. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

Content team advice, not from the docs: use a library such as `jsonschema` with its Draft 2020-12 validator. Decide in advance what a mismatch means. Either set `is_error` to true in the `tool_result`, or log it and pass the text content. Tell the model something short, never the raw invalid payload. Part 5 shows this.

### 3.11 Servers that ask questions back: MRTR and elicitation (added 2026-11, deepening)

Until now, the client asked and the server answered. Sometimes a tool needs more input in the middle of a call. For example, it needs a yes or no from the user, or a missing field.

In specification 2026-07-28, servers MUST send such server-to-client requests (`roots/list`, `sampling/createMessage`, `elicitation/create`) using **MRTR**, short for multi-round-trip requests. The spec says: "the previous pattern of server-initiated requests is no longer supported. This is a breaking change." ([mrtr-spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

How MRTR works on the wire ([mrtr-spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)):

- MRTR can be used on only three client requests: `prompts/get`, `resources/read` and `tools/call`.
- The server answers a `tools/call` with a `result` holding `"resultType": "input_required"`. That is an **InputRequiredResult**.
- It may hold `inputRequests`: a map from a server-chosen key to a request object. Each one MUST be an `ElicitRequest`, a `CreateMessageRequest` or a `ListRootsRequest`.
- It may hold `requestState`: an opaque string.
- Every InputRequiredResult MUST have at least one of the two.

What the client must do:

- If `inputRequests` is present, build every input before retrying.
- Retry the same request with `inputResponses` in `params`: a map with the same keys as `inputRequests`.
- If the result carried `requestState`, echo the exact value. Never inspect, parse or modify it. If it did not carry one, MUST NOT send one.
- The JSON-RPC `id` of the retry MUST differ from the first request.
- These fields apply only to that retry, not to parallel requests.

Server side rules that affect you: if the client does not send everything asked for, the server SHOULD answer with a new InputRequiredResult, not an error. Servers MUST NOT send `inputRequests` for capabilities the client has not declared. Servers MUST treat `requestState` as attacker-controlled and protect its integrity (with HMAC or AEAD, which are cryptographic integrity checks) when it affects authorisation or logic. ([mrtr-spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

**What the Python `Client` does for you.** With the default `mode="auto"`, on an InputRequiredResult from `tools/call` it sends each `input_requests` entry to your `elicitation_callback`, `sampling_callback` or `list_roots_callback`. It retries with `input_responses` and the echoed `request_state`. `call_tool` returns only the final `CallToolResult`. `get_prompt` and `read_resource` use the same loop. ([mrtr-sdk](https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/))

- **Round cap.** `Client(..., input_required_max_rounds=10)`; the default is 10. Past the cap, `call_tool` raises. The API reference names `InputRequiredRoundsExceededError`; its definition and import path were not read. If a round has `request_state` but no `input_requests`, the client waits before retrying (50 ms, doubling, capped at 250 ms). ([mrtr-sdk](https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/))
- **Manual loop.** `client.session.call_tool(..., allow_input_required=True)` returns `CallToolResult | InputRequiredResult`. Loop while the result is an `InputRequiredResult`. Pass `input_responses` keyed like `input_requests`, pass `request_state` through, and use the same tool name and arguments every round. ([mrtr-sdk](https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/))
- **Failure modes.** No matching callback: the stand-in callback rejects and `call_tool` raises `MCPError` "Elicitation not supported". An InputRequiredResult on a `mode="legacy"` connection gives `-32603` "Handler returned an invalid result". A failed `requestState` check gives `-32602` "Invalid or expired requestState", and the client must restart the flow. ([mrtr-sdk](https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/), [troubleshooting](https://py.sdk.modelcontextprotocol.io/troubleshooting/))

**Elicitation** means the server asks the user for something through the client. The callback signature is `async (context: ClientRequestContext, params: ElicitRequestParams) -> ElicitResult`, passed as `Client(..., elicitation_callback=...)`. Imports: `from mcp.client import ClientRequestContext` and `from mcp.types import ElicitRequestParams, ElicitResult`. ([callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/))

- `params.mode` is `"form"` or `"url"`. Form mode uses `params.message` and `params.requested_schema`. URL mode uses `params.url`.
- Return `ElicitResult(action="accept", content=...)`, or `"decline"`, or `"cancel"`.
- Returning `ErrorData(...)` refuses and fails the whole call.
- Registering the callback is what declares the capability. ([callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/), [troubleshooting](https://py.sdk.modelcontextprotocol.io/troubleshooting/))

The three actions ([elicitation-spec](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)):

- `accept`: the user approved and submitted. Form mode has `content` matching the schema. URL mode omits it.
- `decline`: an explicit no.
- `cancel`: dismissed without choosing.

For URL mode, `accept` means consent to open the URL. It does not mean the out-of-band step is finished. The server learns that on the retry. Form mode passes data through the client. URL mode is for sensitive data, which must not pass through the client. Form-mode `requestedSchema` is a restricted flat JSON Schema: strings (formats `email`, `uri`, `date`, `date-time`), numbers, integers, booleans and enums (single or multi-select). No nested objects. The only arrays are multi-select enums. An empty `elicitation: {}` capability means form mode only. ([elicitation-spec](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation))

Client MUSTs for elicitation ([elicitation-spec](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)):

- show which server is asking;
- give clear decline and cancel options;
- in form mode, let the user review and modify before sending;
- in URL mode, show the full URL and get consent before opening it, never pre-fetch it, and open it where neither client nor LLM can read the page.

Clients SHOULD validate responses against the schema. Servers MUST NOT ask for passwords or API keys in form mode.

Other callbacks on `Client(...)`: `sampling_callback`, `sampling_capabilities`, `list_roots_callback`, `logging_callback` (receives `LoggingMessageNotificationParams` with `level`, `logger`, `data`), `message_handler` (annotate with `IncomingMessage` from `mcp.client`), `log_level` and `mode`. Use `mode="legacy"` when the client must answer server-to-client requests from a pre-2026 server. ([callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/))

### 3.12 Resources and prompts from the client (added 2026-11, deepening)

Tools are one of three things a server can offer. The same `Client` reads the other two. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

- `await client.list_resources()` returns `.resources` (concrete resources only).
- `await client.list_resource_templates()` returns `.resource_templates`, each with `uri_template`.
- `await client.read_resource(uri)` returns `.contents`: a list of `TextResourceContents` or `BlobResourceContents`.
- `await client.list_prompts()` returns `.prompts`. Each has `name`, `title` and `arguments` of type `PromptArgument`.
- `await client.get_prompt(name, arguments)` takes string argument values and returns `.messages`, a list of `PromptMessage`.
- `client.complete(ref=..., argument={...})` returns `result.completion.values`.

The page's imports are `from mcp.types import TextContent, TextResourceContents, PromptReference, Tool`. Listing methods accept `cursor=`, like `list_tools`. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

Resources are read by your application, not chosen by the model. How you present them to Claude is your design: for example, read one and place its text in the user message, or wrap it in a `document` block. This is the content team's point, not a doc claim.

### 3.13 Caching and tool-list changes (added 2026-11, deepening)

**Caching.** `Client` can cache listings. `list_tools`, `list_prompts`, `list_resources`, `list_resource_templates` and `read_resource` take a `cache_mode` keyword: `"use"` (default), `"refresh"` or `"bypass"`. ([caching](https://py.sdk.modelcontextprotocol.io/client/caching/))

`CacheConfig` (from `mcp.client`) has `store`, `partition`, `target_id`, `default_ttl_ms`, `share_public` and `clock`. Facts that bite ([caching](https://py.sdk.modelcontextprotocol.io/client/caching/)):

- `default_ttl_ms` defaults to 0, so a result with no server hint is not cached.
- `Client(..., cache=None)` disables caching. The default is a fresh in-memory `CacheConfig`.
- `share_public` is off by default.
- TTLs are capped at 24 hours.
- Pre-2026 sessions ignore the server hints.
- Continuation pages (calls with a cursor) are never cached.
- `partition` should come from a verified credential.
- In `tools/list` results the fields `ttlMs` and `cacheScope` appear, for example `"ttlMs": 300000` and `"cacheScope": "public"`. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**Tool-list changes.** Your client read the list once. A server may change its tools later. The wire protocol ([subscriptions-spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)):

- The client opens a `subscriptions/listen` request. `params.notifications` holds booleans such as `toolsListChanged`, `promptsListChanged`, `resourcesListChanged`, and `resourceSubscriptions` (a list of URIs). The server MUST NOT send types not requested.
- The server's first message is `notifications/subscriptions/acknowledged`. Its `notifications` field lists the subset it honours. The client SHOULD compare it with what it asked for.
- Every notification carries `_meta["io.modelcontextprotocol/subscriptionId"]`, equal to the JSON-RPC `id` of the listen request. On stdio, clients MUST use it to correlate.
- Ending: the client cancels (closes the SSE stream on HTTP; SSE means Server-Sent Events, a one-way HTTP stream from server to client; sends `notifications/cancelled` on stdio). The server ends gracefully with a `resultType: "complete"` response. An abrupt transport close carries no response, and the client MAY reconnect. On stdio after reconnecting, the client MUST re-send `subscriptions/listen`, because the server keeps no state.

The Python API ([subscriptions-sdk](https://py.sdk.modelcontextprotocol.io/client/subscriptions/)):

- `async with client.listen(tools_list_changed=True) as sub:` then `async for event in sub:`. Entering waits for the acknowledgment.
- Event classes from `mcp.client.subscriptions`: `ToolsListChanged`, `PromptsListChanged`, `ResourcesListChanged`, `ResourceUpdated(uri=...)`.
- Filter keywords: `tools_list_changed`, `prompts_list_changed`, `resource_subscriptions=[uri, ...]`. The handle exposes `sub.honored` and `sub.subscription_id`.
- On `ToolsListChanged`, call `await client.list_tools()` again. Events say what changed, never how.
- Errors: `SubscriptionLost` (abrupt stream drop, or the client's 1024-event backlog overflowed). A graceful server close just ends the `async for`. `MCPError` means the connection failed or the server does not serve the method. `TimeoutError` means no acknowledgment. `ListenNotSupportedError` means the connection predates 2026.

A `list_changed` notification evicts the matching cached listing, overriding the TTL. Eviction is eventual. ([caching](https://py.sdk.modelcontextprotocol.io/client/caching/)) The callback pages gave no separate `list_changed` callback for tools. The documented route is `client.listen(...)`.

### 3.14 Timeouts and cancellation (added 2026-11, deepening)

A tool call can hang. The specification says implementations SHOULD set timeouts for all sent requests. On expiry the sender SHOULD cancel and stop waiting. ([cancellation-spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/utilities/cancellation))

In the SDK ([api-client](https://py.sdk.modelcontextprotocol.io/api/mcp/client/client/)):

- The `Client` constructor has `read_timeout_seconds: float | None = None`.
- `call_tool(name, arguments=None, read_timeout_seconds=None, progress_callback=None, *, input_responses=None, request_state=None, meta=None)` also takes a per-call `read_timeout_seconds`. The default is `None`, so there is no timeout unless you set one.
- The constructor also takes `raise_exceptions=False`, `mode="auto"`, `client_info`, `extensions` and `prior_discover`.
- What happens on expiry is only partly shown. The SDK cancellation page says giving up means "cancelling the task that awaits `call_tool`, or letting its `read_timeout_seconds` run out". The exception type was not shown. ([cancellation-sdk](https://py.sdk.modelcontextprotocol.io/handlers/cancellation/))

How cancellation reaches the server ([cancellation-spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/utilities/cancellation)):

- Streamable HTTP: close the SSE response stream. No `notifications/cancelled` is needed.
- stdio: the client MUST send `notifications/cancelled` with `requestId` (and optional `reason`).
- A progress notification MAY reset the clock. Implementations SHOULD enforce a maximum timeout regardless.
- The client SHOULD ignore any response that arrives after cancellation. Servers MAY ignore a cancel if the request is unknown, finished or cannot be cancelled.
- The SDK says cancellation "works the same over stdio and Streamable HTTP". But `json_response=True` on a 2026-07-28 connection, or `stateless_http=True` on a legacy one, stops the server handler learning of the cancel, so it runs to the end. ([cancellation-sdk](https://py.sdk.modelcontextprotocol.io/handlers/cancellation/))

Do not mix up three clocks:

1. **Call timeout** (`read_timeout_seconds`): how long you wait for one MCP result.
2. **Transport timeout** (HTTP only): see section 6, Streamable HTTP options.
3. **Anthropic timeout**: the Anthropic SDK default is 10 minutes. `timeout=` accepts a float or `httpx2.Timeout`, and a timeout raises `APITimeoutError`. Retries default to 2 (`max_retries`). `APIConnectionError` and `APIStatusError` are the other error classes named. ([anthropic-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

### 3.15 The async model client (added 2026-11, deepening)

The tutorial's `Anthropic()` is the synchronous client. Its `messages.create(...)` calls sit inside `async def process_query`. A synchronous call blocks the **event loop** (the scheduler that runs your async code, from topic 1.4) while the model call runs. This follows from the tutorial code and the async client facts below. Any other task, such as a `client.listen` loop or a ticker, stalls meanwhile. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client), [anthropic-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

The fix is `AsyncAnthropic`. ([anthropic-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

- `from anthropic import AsyncAnthropic`, then `client = AsyncAnthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))`.
- `message = await client.messages.create(max_tokens=..., messages=[...], model=...)`. "The async client uses the exact same interface."
- Streaming: `async with client.messages.stream(...) as stream: async for text in stream.text_stream`, then `await stream.get_final_message()`.
- Optional faster backend: `pip install "anthropic[aiohttp]"` and `AsyncAnthropic(http_client=DefaultAioHttpClient())` used as `async with`.
- The SDK sends requests with `httpx2`. A custom client must be an `httpx2` client. A plain `httpx` client raises `TypeError`.
- It needs no extra package beyond `pip install anthropic`, and Python 3.10 or later.

### 3.16 Human approval and audit (added 2026-11, deepening)

The specification asks for a lot here, and gives you no code. Its SHOULDs ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)):

- "always be a human in the loop with the ability to deny tool invocations";
- show which tools are exposed, and give visual indicators when tools are invoked;
- use confirmation prompts for operations;
- show tool inputs to the user before calling the server "to avoid malicious or accidental data exfiltration";
- validate results before passing them to the LLM;
- implement timeouts;
- log tool usage for audit.

Clients MUST treat tool annotations as untrusted unless the server is trusted. The specification gives no log format and no approval API. That design is yours.

Anthropic recommends instructive error text in a `tool_result` (what went wrong and what to try next). It also recommends limiting how many retries the loop allows when Claude re-calls a failing tool. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

Content team advice, not from the docs: wrap `call_tool` in one function that (1) checks an allowlist, (2) asks the human for tools on your own "destructive" list (do not trust the `destructiveHint` annotation on servers you do not own), and (3) logs one JSON line with timestamp, server, tool, redacted arguments, duration and `is_error`. A denial goes back as a `tool_result` with `is_error: true` and an instructive message. Part 6 shows this.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant L as Your loop (from 2.2)
    participant A as Claude API
    participant C as MCP Client object
    participant S as Your 5.3 server (subprocess)

    L->>C: async with Client(server)
    C->>S: launch process (stdio)
    L->>C: list_tools()
    C->>S: tools/list
    S-->>C: tools (+ nextCursor if more pages)
    Note over L: convert each tool to name / description / input_schema
    L->>A: messages + converted tools
    A-->>L: stop_reason = "tool_use", tool_use blocks
    L->>C: call_tool(name, input)
    C->>S: tools/call (name, arguments)
    S-->>C: content, structuredContent, isError
    Note over L: build tool_result with is_error = result.is_error
    L->>A: longer messages + the same tools
    A-->>L: stop_reason = "end_turn", final text
    Note over L,S: leaving async with closes the connection
```

Wire message names (`tools/list`, `tools/call`) and result fields are from the specification. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

### What changed from 2.2

```text
2.2 loop                                   5.5 loop
------------------------------------       ------------------------------------------
tools = [ hand-written dictionaries ]  ->  tools = converted from client.list_tools()
run_tool(name, input)  (your function) ->  await client.call_tool(name, input)
plain script                           ->  inside async def, started by asyncio.run
```

Everything else stays: the `messages` list, the stop-reason check, the two `append` lines, the turn cap. The "two places" framing is the content team's, not a doc claim.

### Step by step

1. **You describe the server.** You build `StdioServerParameters(command=..., args=[...])`. Nothing starts yet. ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/))
2. **You enter `async with Client(server) as client`.** The SDK launches the server process and opens the connection. ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/))
3. **Every request carries identity fields.** The specification says each request MUST include `_meta` fields: the protocol version, client information and client capabilities. The SDK `Client` adds them for you. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
4. **You call `list_tools()`.** The client sends `tools/list`. If the result has a `next_cursor`, you call again with that cursor until it is `None`. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))
5. **You convert the tools.** Each one becomes a dictionary with `name`, `description` and `input_schema`. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
6. **You send the request to Claude**, with `messages` and the converted tools. You pass the tool list on every request, as in 2.2. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
7. **Claude replies with `tool_use` blocks.** You keep all the `tool_use` blocks of that one turn. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
8. **For each block you call `client.call_tool(block.name, block.input)`.** The client sends `tools/call` with `name` and `arguments`. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
9. **The server answers** with `content`, an optional `structuredContent`, and `isError`. In Python you read them as `result.content`, `result.structured_content` and `result.is_error`. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))
10. **You build one `tool_result` per `tool_use`.** The text goes in `content`. `result.is_error` goes in `is_error`. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
11. **You append two messages.** First the assistant message, replayed exactly as returned. Then ONE user message that answers all the tool calls. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
12. **You call Claude again** and repeat, up to your turn cap. The tutorial caps at `MAX_TOOL_TURNS = 10`. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
13. **You leave the `async with` block.** The connection closes. That `Client` object cannot be used again. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

### Extra flows (added 2026-11, deepening)

**A. Several servers, one routing table.** Content team design built from sections 3.8 and 3.5.

```mermaid
flowchart LR
    C[Claude: tool_use name = tk__get_ticket] --> R{routes dict}
    R -->|"('tk', 'get_ticket')"| A[Client for server tk]
    R -->|"('web', 'search')"| B[Client for server web]
    A --> S1[tools/call name=get_ticket]
    B --> S2[tools/call name=search]
```

1. At start-up, list the tools of every server. Build `claude_name = f"{server_key}__{tool}"` and clean it.
2. Store `routes[claude_name] = (server_key, original_name)`. Stop if two names collide.
3. Send the converted tools to Claude.
4. When Claude calls `claude_name`, look it up, pick that server's client, and call the original name.

**B. A tool call that needs input (MRTR).** ([mrtr-spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr), [mrtr-sdk](https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/))

```mermaid
sequenceDiagram
    participant L as Your loop
    participant C as Client (mode auto)
    participant S as Server
    L->>C: call_tool(name, args)
    C->>S: tools/call
    S-->>C: resultType input_required, inputRequests, requestState
    C->>L: elicitation_callback(context, params)
    L-->>C: ElicitResult(action=accept, content=...)
    C->>S: tools/call again, new id, inputResponses, requestState echoed
    S-->>C: resultType complete, content
    C-->>L: CallToolResult
```

1. Your loop calls `call_tool`. It sees only one call and one result.
2. The server answers with `input_required`. The `Client` routes each `inputRequests` entry to your callback.
3. The `Client` retries with a new JSON-RPC `id`, `inputResponses` (same keys) and the `requestState` echoed unchanged.
4. This repeats up to `input_required_max_rounds` (default 10). The final `CallToolResult` comes back to your loop.

**C. A live tool list.** ([subscriptions-spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions), [subscriptions-sdk](https://py.sdk.modelcontextprotocol.io/client/subscriptions/))

1. `client.listen(tools_list_changed=True)` sends `subscriptions/listen`.
2. The server sends `notifications/subscriptions/acknowledged` listing what it honours. Entering the `async with` waits for this.
3. A change arrives as a `ToolsListChanged` event. It carries no detail.
4. Your code calls `list_tools()` again, rebuilds the converted list, and the next model turn uses it.

---

## 5. Small working example

The example is one file, `client.py`, shown in three parts. Put each part below the one before it. Part 1 runs alone and makes no model call, so start there.

**Setup** ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

```bash
uv init mcp-client
cd mcp-client
uv venv
source .venv/bin/activate
uv add mcp anthropic python-dotenv
rm main.py
touch client.py
```

Setup commands, production-ready as written (they are the official tutorial's own commands).

Not run by the content team — you will run and verify it in the lab.

- The tutorial needs "Python MCP SDK 2.0.0 or higher". ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- Use Python 3.11 or later. The SDK docs say 3.11+, while the PyPI summary page said 3.10+. The two disagree, so take the higher one. ([SDK docs home](https://py.sdk.modelcontextprotocol.io/), [PyPI mcp](https://pypi.org/project/mcp/))
- This lesson reads the key from the environment, as your 2.2 script does, and the lab does the same: export `ANTHROPIC_API_KEY` in your shell. We left out the tutorial's two `echo` lines that create a `.env` file, because the parts below never load it. `python-dotenv` is still installed by the tutorial's command and is not used here. If you want a `.env` file anyway, the tutorial adds `from dotenv import load_dotenv` and `load_dotenv()` at the top, and adds `.env` to `.gitignore`. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

### Part 1 — connect and list (learning prototype)

```python
import asyncio
import sys

from mcp import Client, StdioServerParameters


async def list_all_tools(client):
    tools, cursor = [], None          # starting value added by us
    while True:                       # loop added by us
        page = await client.list_tools(cursor=cursor)
        tools.extend(page.tools)
        if page.next_cursor is None:
            return tools
        cursor = page.next_cursor


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server) as client:
        for tool in await list_all_tools(client):
            print(tool.name, "-", tool.description)
            print("   ", tool.input_schema)


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from two official samples: the stdio client on the transports page and the pagination fragment on the clients page. What we changed: the transports sample uses `command="uv", args=["run", "server.py"]` with an `env=` value, and we use `command="python"` with the script path from the command line, as the tutorial does. The pagination page shows only the four lines inside the loop. The `while True` and the starting `cursor = None` are ours and are **not confirmed** by the docs. Sources: [sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/), [sdk-client](https://py.sdk.modelcontextprotocol.io/client/), [build-client](https://modelcontextprotocol.io/docs/develop/build-client)

Run it with `uv run client.py path/to/server.py`. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

**What each important part does**

- `from mcp import Client, StdioServerParameters` — both names come from the top-level `mcp` package. ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/))
- `StdioServerParameters(command="python", args=[sys.argv[1]])` describes the subprocess. `sys.argv[1]` is the server script path you typed. The tutorial picks `"python"` for a `.py` script and `"node"` for a `.js` script. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- There is no `env=` here. If your 5.3 server needs an environment variable, add `env={"NAME": "value"}`, because the child does not inherit your environment. ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/))
- `async with Client(server) as client:` is where the server process starts. When the block ends, the connection closes. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))
- `list_all_tools` follows `next_cursor` until it is `None`, so you get every page, not just the first. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))
- `asyncio.run(main())` starts the async code from a normal script (topic 1.4). `Client` is async, so this wrapper is required. That is why the 2.2 loop must move inside an `async def`.

### Part 2 — convert and call (learning prototype)

Replace the `main` function and the `asyncio.run` line from Part 1 with Parts 2 and 3.

```python
import re

from mcp_types import TextContent   # see the import warning below

CLAUDE_NAME = re.compile(r"^[a-zA-Z0-9_-]{1,128}$")


def to_anthropic_tools(mcp_tools):
    converted = []
    for tool in mcp_tools:
        if not CLAUDE_NAME.match(tool.name):          # check added by us
            raise ValueError(f"Rename this tool before sending it: {tool.name}")
        converted.append({
            "name": tool.name,
            "description": tool.description,
            "input_schema": tool.input_schema,
        })
    return converted


async def run_mcp_tool(client, block):
    try:
        result = await client.call_tool(block.name, block.input)
        text = "\n".join(b.text for b in result.content
                         if isinstance(b, TextContent))
        is_error = result.is_error
    except Exception as exc:                          # added by us
        text, is_error = f"Tool call failed: {exc}", True
    return {"type": "tool_result", "tool_use_id": block.id,
            "content": text, "is_error": is_error}
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official tutorial's `process_query`. What we changed: we split the conversion and the call into two functions, added the name check, and added the `try` / `except`. The tutorial has neither addition. Source: [build-client](https://modelcontextprotocol.io/docs/develop/build-client)

**Import warning.** The tutorial page imports `from mcp_types import TextContent`. The SDK clients page shows `from mcp.types import TextContent`. The two disagree and neither was run. If the import fails, try the other one, and note which works with your installed `mcp` version. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client), [sdk-client](https://py.sdk.modelcontextprotocol.io/client/)) Update: the team's later code check (this folder's `code-check.md`, 2026-11-27, `mcp` 2.3.0) found that both imports worked, and that Part 1 ran against a small fallback server. The check did not run the live Claude calls in Part 3.

**What each important part does**

- `to_anthropic_tools` builds the three-key dictionary for each tool. The schema is passed through unchanged. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- `CLAUDE_NAME` is Anthropic's name rule from 2.2. The check stops a name with a dot before it reaches the API. Here it raises an error. Renaming is the other option, but then you must map the new name back to the real one when you call the tool. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- `client.call_tool(block.name, block.input)` replaces `run_tool(block.name, block.input)` from 2.2. `block` is the `tool_use` block from Claude. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- The `"\n".join(...)` line keeps only `TextContent` blocks and joins them with newlines. Images and other block types are dropped by this code. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- `is_error = result.is_error` forwards the server's flag. A failed tool did not raise. It returned normally with `is_error=True`, and Claude now sees that. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))
- The `except Exception` branch covers the cases that do raise, such as `MCPError` for a protocol error. It keeps the 2.2 rule: every `tool_use` gets a `tool_result`. The specification says clients MAY give protocol errors to the model. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) We catch the broad `Exception` so that a dead connection or a timeout also produces a `tool_result`. The import path for `MCPError` is `mcp.shared.exceptions.MCPError`, so you can catch protocol errors on their own. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/), [session-groups](https://py.sdk.modelcontextprotocol.io/client/session-groups/))

### Part 3 — the 2.2 loop, fed by the server (learning prototype)

```python
import anthropic

claude = anthropic.Anthropic()   # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-sonnet-5-5"
MAX_TOKENS = 10000
MAX_TURNS = 10


async def run_agent(client, task):
    tools = to_anthropic_tools(await list_all_tools(client))
    messages = [{"role": "user", "content": task}]
    for _ in range(MAX_TURNS):
        response = claude.messages.create(
            model=MODEL, max_tokens=MAX_TOKENS, tools=tools, messages=messages
        )
        if response.stop_reason != "tool_use":
            break
        tool_results = []
        for block in response.content:
            if block.type == "tool_use":
                tool_results.append(await run_mcp_tool(client, block))
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})
    if response.stop_reason == "tool_use":
        print(f"[Stopped after {MAX_TURNS} tool-use turns]")
    return next((b.text for b in response.content if b.type == "text"), "")


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server) as client:
        print(await run_agent(client, sys.argv[2]))


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the 2.2 loop and the official tutorial's `process_query`. What we changed from the tutorial: the loop shape follows 2.2 (it checks `stop_reason`, where the tutorial collects `tool_use` blocks and stops when there are none), the model ID is the 2.2 one, and the final text is the first text block only, where the tutorial joins all text. Source: [build-client](https://modelcontextprotocol.io/docs/develop/build-client)

Run it with `uv run client.py path/to/server.py "your task in quotes"`. The second argument is our addition; the tutorial reads queries in a chat loop instead.

**What each important part does**

- `claude = anthropic.Anthropic()` — in 2.2 this variable was called `client`. Here `client` is the MCP client, so we renamed the Anthropic one to `claude` to avoid mixing them up.
- `MODEL` keeps the 2.2 ID. The tutorial uses `claude-haiku-5-5`, which you may use for cheaper practice. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- `MAX_TOKENS = 10000` is the tutorial's value. Its comment explains why it is larger than the 1024 in 2.2: the model thinks adaptively unless told otherwise, and `max_tokens` caps thinking plus the reply, so leave room for both. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- `tools = to_anthropic_tools(await list_all_tools(client))` is **change one** from 2.2. The tool list now comes from the server. Change a tool on the server and this client picks it up on the next run, with no client edit.
- `await run_mcp_tool(client, block)` is **change two**. The server runs the tool, not a local function.
- The inner `for` handles every `tool_use` block of the turn, and the single user `append` answers them all in ONE message. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- `messages.append({"role": "assistant", "content": response.content})` replays the assistant message exactly as returned. The tutorial stresses this includes thinking blocks and their signatures. Do not rebuild it by hand. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- `MAX_TURNS = 10` is the hard stop. The tutorial has the same cap, named `MAX_TOOL_TURNS`, and its output includes `[Stopped after 10 tool-use turns]` when the cap is hit. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- `main` opens ONE connection and runs the whole task inside it. Keep one connection for the whole session, not one per query, because each stdio connection launches a process. (Content team advice; the launch-on-enter fact is from [sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/).)

**What this prototype does not do**

- It has no timeout on tool calls, no confirmation before a call and no audit log. The specification says a client SHOULD have all three (see section 6). ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- It drops non-text results and ignores `structured_content`. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- It treats every stop reason except `tool_use` as "finished", the same known gap as in 2.2.
- It calls the Anthropic API with the synchronous client inside an async function, as the tutorial does. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client)) That call blocks the event loop. Section 3.15 and Part 8 show the fix.
- It does not handle Anthropic API errors, retries or rate limits. That is topic 2.4.

### Parts 4 to 10: closing the gaps (added 2026-11, deepening)

Each part below fixes one of the "does not do" items above. They are independent. Add the ones you need to your `client.py`. All are learning prototypes. Where a line is our own addition, the text says so.

### Part 4 — several servers with a routing table (learning prototype) (added 2026-11, deepening)

```python
import re

SAFE = re.compile(r"[^a-zA-Z0-9_-]")


def build_routes(tools_by_server):
    claude_tools, routes = [], {}
    for key, tools in tools_by_server.items():
        for tool in tools:
            claude_name = SAFE.sub("_", f"{key}__{tool.name}")[:128]
            if claude_name in routes:
                raise ValueError(f"Name collision after cleaning: {claude_name}")
            routes[claude_name] = (key, tool.name)
            claude_tools.append({"name": claude_name,
                                 "description": tool.description,
                                 "input_schema": tool.input_schema})
    return claude_tools, routes


async def call_routed(clients, routes, block):
    if block.name not in routes:
        raise ValueError(f"Unknown tool name from the model: {block.name}")
    key, original = routes[block.name]
    return await clients[key].call_tool(original, block.input)


async def main():
    one = StdioServerParameters(command="python", args=[sys.argv[1]])
    two = StdioServerParameters(command="python", args=[sys.argv[2]])
    async with Client(one) as a, Client(two) as b:
        clients = {"tk": a, "web": b}
        listed = {k: await list_all_tools(c) for k, c in clients.items()}
        claude_tools, routes = build_routes(listed)
        print(routes)
```

Not run by the content team — you will run and verify it in the lab.

This is our own design, from the team advice in `resources.md` section 7a. It reuses `list_all_tools` from Part 1. The server keys `"tk"` and `"web"` are names you choose.

- `claude_name` is `server_key__tool`, cleaned so every character fits `^[a-zA-Z0-9_-]`, and cut to 128 characters.
- The collision check runs after cleaning, because two different names can clean to the same string.
- `routes` is the map back. Without it you would send `tk__get_ticket` to a server that only knows `get_ticket`.
- `call_routed` replaces `client.call_tool(block.name, ...)`. An unknown name raises. That `ValueError` becomes an error `tool_result` only if `run_mcp_tool` calls `call_routed` inside its `try`. The Part 2 version calls `client.call_tool` directly, so rewrite those two lines:

  ```python
  # inside run_mcp_tool, in place of the client.call_tool line
  result = await call_routed(clients, routes, block)   # clients and routes passed in
  ```

  Part 6's `guarded_call` already does this for you and is the wrapper to use with several servers.
- Two clients are opened in one `async with` line. Both stay open for the whole session.

**The SDK helper instead** (adapted from the session-groups example; the hook name and `__` separator are ours): ([session-groups](https://py.sdk.modelcontextprotocol.io/client/session-groups/))

```python
from mcp import ClientSessionGroup, StdioServerParameters
from mcp.types import Implementation


def claude_safe(name: str, server_info: Implementation) -> str:
    return f"{server_info.name}__{name}"


async def main() -> None:
    library = StdioServerParameters(command="uv", args=["run", "mcp", "run", "library_server.py"])
    web = StdioServerParameters(command="uv", args=["run", "mcp", "run", "web_server.py"])
    async with ClientSessionGroup(component_name_hook=claude_safe) as group:
        await group.connect_to_server(library)
        await group.connect_to_server(web)
        print(sorted(group.tools))
        result = await group.call_tool("Web__search", {"query": "model context protocol"})
        print(result.structured_content)
```

Not run by the content team — you will run and verify it in the lab.

The docs example uses a dot (`f"{server_info.name}.{name}"`) and prints `['Library.search', 'Web.search']`. We changed the separator to `__` because Claude rejects dots. The key `"Web__search"` depends on the server being named `Web` in `MCPServer(...)`. If that name has spaces or other characters, you still need the cleaning step. The `uv run mcp run` commands need the `mcp[cli]` extra. The group gives you routing and the key-to-wire-name mapping for free. It does not give you a Claude-safe name, a collision rule you control, or independence from `serverInfo.name`.

### Part 5 — map every result block, then validate structured output (learning prototype) (added 2026-11, deepening)

```python
from jsonschema import Draft202012Validator   # uv add jsonschema (our choice)


def to_claude_content(result):
    parts = []
    for b in result.content:
        kind = getattr(b, "type", None)
        if isinstance(b, TextContent):
            parts.append({"type": "text", "text": b.text})
        elif kind == "image":
            parts.append({"type": "image", "source": {
                "type": "base64", "media_type": b.mime_type, "data": b.data}})
        elif kind == "resource_link":
            parts.append({"type": "text", "text": f"[resource link] {b.uri}"})
        elif kind == "audio":
            parts.append({"type": "text", "text": "[audio omitted: Claude has no audio block]"})
        else:
            parts.append({"type": "text", "text": f"[{kind} block not shown]"})
    return parts or [{"type": "text", "text": "(the tool returned no content)"}]


def check_structured(tool, result):
    if tool.output_schema is None or result.is_error:
        return None
    if result.structured_content is None:
        return "The tool declares an output schema but returned no structured content."
    problems = list(Draft202012Validator(tool.output_schema)
                    .iter_errors(result.structured_content))
    if problems:
        return f"Structured content does not match the output schema ({len(problems)} problems)."
    return None
```

Not run by the content team — you will run and verify it in the lab.

Both functions are our own design, from the mapping advice and the validation advice in `resources.md` section 7a, and the image and text shapes in [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls).

- The text branch keeps what the tutorial kept. The other branches replace "dropped" with a visible stand-in, so the model never sees an empty result.
- The image shape is the one Claude accepts inside a `tool_result` (section 3.9).
- **Unverified:** the Python attribute names `b.mime_type`, `b.uri` and `b.type`. The specification names the wire fields `mimeType` and `uri`. Print one real block in the lab and correct the names before relying on this.
- Embedded resources fall into the last branch. Add a branch that turns an embedded text resource into a text or `document` block if your server sends them.
- `check_structured` returns a short message or `None`. In your loop, call it with the tool object you listed (keep a dict `name -> tool`). On a message, set `is_error` to true or log it, as you decided in section 3.10. Pass the short message to the model, not the payload.
- `Draft202012Validator` follows the specification's default dialect. The SDK pages do not name a validator, so the library is your choice.
- In `run_mcp_tool`, use `"content": to_claude_content(result)` instead of the joined text. A `tool_result` `content` may be a list of blocks. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

### Part 6 — an approval gate, timeouts and an audit log (learning prototype) (added 2026-11, deepening)

```python
import json
import time

ALLOW = {"tk__get_ticket", "tk__search_tickets"}
CONFIRM = {"tk__close_ticket"}          # our own list, not the server's hints


async def guarded_call(clients, routes, block, timeout_s=30.0):
    key, original = routes.get(block.name, (None, None))
    denied = None
    if key is None or block.name not in ALLOW | CONFIRM:
        denied = f"Tool {block.name} is not allowed. Allowed: {sorted(ALLOW | CONFIRM)}."
    elif block.name in CONFIRM and input(f"Run {block.name} {block.input}? [y/N] ").lower() != "y":
        denied = "The user declined this call. Do not retry. Ask the user what to do."
    started, text, is_error = time.monotonic(), denied, True
    if denied is None:
        try:
            async with asyncio.timeout(timeout_s + 5):        # outer cap
                result = await clients[key].call_tool(
                    original, block.input, read_timeout_seconds=timeout_s)
            text = "\n".join(b.text for b in result.content if isinstance(b, TextContent))
            is_error = result.is_error
        except Exception as exc:
            text = f"Tool call failed ({type(exc).__name__}). Check the arguments."
    print(json.dumps({"ts": time.time(), "server": key, "tool": original,
                      "args": block.input, "seconds": round(time.monotonic() - started, 3),
                      "is_error": is_error, "denied": denied is not None}), file=sys.stderr)
    return {"type": "tool_result", "tool_use_id": block.id,
            "content": text, "is_error": is_error}
```

Not run by the content team — you will run and verify it in the lab.

This is our design, from the approval and timeout advice in `resources.md` section 7a. The two timeout parameters come from the API reference ([api-client](https://py.sdk.modelcontextprotocol.io/api/mcp/client/client/)); `asyncio.timeout` is from topic 1.4.

- The allowlist check runs first. A tool not on either list is denied, and Claude is told what is allowed.
- `CONFIRM` is a list you own. The `destructiveHint` annotation is untrusted unless the server is trusted.
- A denial and a failure both return a normal `tool_result` with `is_error: True`. The 2.2 rule holds: every `tool_use` gets a `tool_result`. The messages say what to do next, as Anthropic advises.
- `read_timeout_seconds=timeout_s` is the call timeout. `asyncio.timeout(timeout_s + 5)` is a second cap around the whole call. Test both against a server tool that sleeps. What exact exception the first one raises was not shown in the docs, so the `except Exception` covers it.
- The exception branch sends only the exception type to the model, not the text. The text of an unknown exception can hold a secret. Put the full text in the audit log, not in the model's context. This is content team advice (see `resources.md` section 7), not a documented rule. In this prototype, add `"error": str(exc)` to the log line yourself, after redacting it.
- The audit line goes to stderr as JSON. It has the timestamp, server, tool, arguments, duration and `is_error`. **Redact secrets from `args` first.** This prototype does not.
- `input()` blocks the event loop while the human thinks. That is acceptable for a one-user prototype. For anything concurrent, ask through an async channel.
- Use `guarded_call` in place of `run_mcp_tool` in the loop.

### Part 7 — answering a server's question (learning prototype) (added 2026-11, deepening)

```python
from mcp import Client, StdioServerParameters
from mcp.client import ClientRequestContext
from mcp.types import ElicitRequestParams, ElicitResult

ANSWERS = iter(["decline", "accept"])    # fake user: say no first, then yes


async def on_elicit(context: ClientRequestContext,
                    params: ElicitRequestParams) -> ElicitResult:
    action = next(ANSWERS, "cancel")
    print(f"Server asks ({params.mode}):", params.message if params.mode == "form" else params.url)
    if action == "accept" and params.mode == "form":
        return ElicitResult(action="accept", content={"confirm": True})  # must match the schema
    return ElicitResult(action=action)


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server, elicitation_callback=on_elicit,
                      input_required_max_rounds=10) as client:
        result = await client.call_tool("needs_confirmation", {})
        print(result.is_error, result.content)
```

Not run by the content team — you will run and verify it in the lab.

The signature and imports are from [callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/). The fake answers and the tool name `needs_confirmation` are ours. `resources.md` records that no working server-plus-client elicitation example was found, so you need a server tool that returns `input_required` to test this. If you have none, treat this part as reading material.

- Registering `elicitation_callback` is what declares the capability. Without it, `call_tool` raises `MCPError` "Elicitation not supported".
- `params.mode` decides which fields exist: `message` and `requested_schema` for form, `url` for URL mode.
- `content` in the accept case must match `requested_schema`. `{"confirm": True}` is only an illustration.
- A real callback must show which server is asking, offer decline and cancel, and, for URL mode, show the full URL and get consent before opening it.
- This `main` makes one call. The first answer is `decline`. Run it a second time, or have the server ask again, to see `accept`. Compare what the tool does in each case.
- The client handles the retry, the new request `id`, `inputResponses` and the echoed `requestState`. Do not touch `requestState`.

### Part 8 — async model call, live tool list and caching (learning prototype) (added 2026-11, deepening)

```python
import asyncio
from anthropic import AsyncAnthropic
from mcp.client import CacheConfig
from mcp.client.subscriptions import ToolsListChanged

claude = AsyncAnthropic()      # same interface as Anthropic(), awaited


async def ask(messages, tools):
    return await claude.messages.create(
        model=MODEL, max_tokens=MAX_TOKENS, tools=tools, messages=messages)


async def watch_tools(client, state, lock):
    async with client.listen(tools_list_changed=True) as sub:
        async for event in sub:
            if isinstance(event, ToolsListChanged):
                fresh = to_anthropic_tools(await list_all_tools(client))
                async with lock:
                    state["tools"] = fresh


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    cache = CacheConfig(default_ttl_ms=5_000)
    async with Client(server, cache=cache) as client:
        state = {"tools": to_anthropic_tools(await list_all_tools(client))}
        watcher = asyncio.create_task(watch_tools(client, state, asyncio.Lock()))
        ...   # run_agent: take a snapshot of state["tools"] once per model turn
        watcher.cancel()
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the `client.listen` fragment on [subscriptions-sdk](https://py.sdk.modelcontextprotocol.io/client/subscriptions/), the caching example on [caching](https://py.sdk.modelcontextprotocol.io/client/caching/) and [anthropic-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python). What we changed: the docs show a `match` statement, we use `isinstance`; the background task, the lock and the `state` dictionary are our design (team advice in `resources.md` section 7a). The `...` stands for your loop. Calling `to_anthropic_tools` inside the watcher uses the Part 2 function.

- `AsyncAnthropic` plus `await` stops the model call blocking the event loop. To see the difference, run a small `async def ticker()` that prints every half second next to the sync call, then next to this one.
- `watch_tools` rebuilds the whole converted list, then swaps it in under a lock. The loop reads one snapshot per model turn, so a turn never sees half an update.
- A list change evicts the cached listing, but eviction is eventual. If you see the old list, call `list_tools(cache_mode="refresh")` on the first page.
- If you pass tools to the Messages API with `cache_control`, a changed list invalidates that prompt cache. (Team advice.)
- `CacheConfig(default_ttl_ms=5_000)` makes results without a server hint cacheable for 5 seconds. The default is 0, meaning no caching. In the cache example from the docs, `cache_mode="refresh"` fetches and replaces the entry, and `"bypass"` makes a round trip and leaves the cache untouched.
- `listen` raises `ListenNotSupportedError` on a pre-2026 connection and `SubscriptionLost` if the stream drops. Catch both in a real watcher.
- Cancel the watcher task before leaving the `async with Client` block.

### Part 9 — resources and prompts (learning prototype) (added 2026-11, deepening)

```python
async def explore(client):
    listing = await client.list_resources()
    templates = await client.list_resource_templates()
    print("resources:", listing.resources)
    print("templates:", templates.resource_templates)
    prompts = await client.list_prompts()
    print("prompts:", prompts.prompts)
```

Then, with a real URI and prompt name from those lists. This is a fragment, not a standalone file. The lines are indented because they continue the body of `async def explore(client)` above, and `await` only works inside an `async def`. Paste them at the end of `explore`:

```python
    # continues inside async def explore(client)
    contents = await client.read_resource("<a uri from the list>")
    for item in contents.contents:                 # TextResourceContents or BlobResourceContents
        print(type(item).__name__)
    prompt = await client.get_prompt("<a prompt name>", {"<arg>": "<string value>"})
    print(prompt.messages)                         # list of PromptMessage
```

Not run by the content team — you will run and verify it in the lab.

Method names and return fields are from [sdk-client](https://py.sdk.modelcontextprotocol.io/client/). The code prints whole objects on purpose: the page does not name the fields on a resource or a prompt message, so look at the printed output before you build on them. `get_prompt` argument values must be strings. The placeholders in angle brackets are not real values.

### Part 10 — Streamable HTTP with headers (learning prototype) (added 2026-11, deepening)

```python
import httpx2
from mcp import Client
from mcp.client.streamable_http import streamable_http_client


async def main():
    http = httpx2.AsyncClient(
        headers={"Authorization": "Bearer <token from the environment>"},
        timeout=httpx2.Timeout(30.0, read=300.0),
    )
    async with http:                                   # you own it; the SDK never closes it
        transport = streamable_http_client("http://localhost:8000/mcp", http_client=http)
        async with Client(transport) as client:
            print([t.name for t in (await client.list_tools()).tools])
```

Not run by the content team — you will run and verify it in the lab.

From [transports](https://py.sdk.modelcontextprotocol.io/client/transports/). Our additions: the `headers=` argument on `httpx2.AsyncClient` (the page says to pass your own client for headers or auth, but the exact keyword is assumed from that wording), and the placeholder token. Facts to keep:

- `streamable_http_client(headers=...)` raises `TypeError: streamable_http_client() got an unexpected keyword argument 'headers'`. Put headers on the `httpx2` client.
- A client built without a timeout uses httpx2's 5-second default, which cuts off long tool calls. The SDK's own client uses 30 s for connect, write and pool, and 300 s for read. Keep `httpx2.Timeout(30.0, read=300.0)` or similar.
- You own and must exit any `httpx2.AsyncClient` you pass in. The `async with http:` line does that.
- `max_sse_event_size` defaults to 1 MiB. Set `None` to remove the cap.
- For OAuth: `httpx2.AsyncClient(auth=OAuthClientProvider(...))`.

---

## 6. Real-world use

A production client keeps the same three pieces. The differences are in what surrounds them.

**Safety duties the specification gives the client** ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

A client SHOULD:

- prompt the user for confirmation on sensitive operations;
- show tool inputs to the user before calling the server;
- validate tool results before passing them to the model;
- implement timeouts for tool calls;
- log tool usage for audit.

The specification also says there SHOULD be a human in the loop who is able to deny tool invocations. Topics 10.6 and 10.7 build these in full.

**Trust**

- Connect only to trusted servers and executable commands. With stdio, your client runs the command you give it. ([build-client, Rust section](https://modelcontextprotocol.io/docs/develop/build-client); the advice is in the Rust section, not the Python one)
- A tool can carry `annotations`, which are hints about its behaviour. Clients MUST treat annotations as untrusted unless the server is trusted. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- Content team advice, not from the docs: treat `result.content` as untrusted input to the model. Text in a tool result may try to give the model instructions, as you saw in 2.2.

**More than one server**

Tool names are unique only within one server. A client that combines several servers may meet two tools with the same name, for example two `search` tools. It SHOULD disambiguate, for example by prefixing a server identifier. The server `name` from `serverInfo` should not be relied on for this, so choose your own prefix. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) Section 3.8 and Part 4 build this.

**Structured results**

If a tool declares an `outputSchema`, the server MUST return structured results that conform to it, and the client SHOULD validate them. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) The Python tutorial client in this lesson does not validate output schemas. Only the Rust section of the build-client page does. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client)) If you rely on structured results, add the validation yourself. Part 5 shows the validation.

**Tool lists that change**

A server can declare `tools.listChanged`. It then sends `notifications/tools/list_changed` to clients that opened a `subscriptions/listen` stream with `toolsListChanged: true`. The client calls `tools/list` again. Servers SHOULD return tools in a deterministic order, which helps client caching and prompt-cache hits (topic 2.6). ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**Session handling** ([build-client, Rust section](https://modelcontextprotocol.io/docs/develop/build-client))

These three rules come from the Rust section of the build-client page, not the Python section. They are still sound for a Python client. The Python section's own advice is to let the `async with` block own the connection and keep it open as long as you need the server.

- Report one query's error without ending the whole session. (build-client, Rust section)
- Always close the MCP session in cleanup, even on failure. `async with` does this for you. (build-client, Rust section)
- Do not start a second server while a session is active. (build-client, Rust section)

**Logs and remote servers** ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/))

- To send a stdio server's stderr to a file, build the transport yourself: `Client(stdio_client(server, errlog=log_file))`. The transports page says `stdio_client` comes from `mcp` but shows no import line; the tutorial imports it from `mcp.client.stdio` (`from mcp.client.stdio import stdio_client`). Neither was run, so try the tutorial form first and fall back to `from mcp import stdio_client`. ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/), [build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- For Streamable HTTP with headers or authentication, pass your own `httpx2.AsyncClient` to `streamable_http_client(url, http_client=...)` from `mcp.client.streamable_http`, and wrap it in `Client(transport)`. `streamable_http_client` does not accept `headers=` or `timeout=`. A client built without a timeout uses httpx2's 5-second default, which can cut off long tool calls. Topic 5.6 uses this.

**Observability (content team advice, not from the docs)**

Log every `call_tool` with the tool name, the arguments (with secrets removed) and the duration. Add a per-call timeout, for example with `asyncio.wait_for` from topic 1.4. Part 6 does this with `read_timeout_seconds` plus an outer `asyncio.timeout`.

**Production detail (added 2026-11, deepening)**

- **Multi-server.** Keep a routing table and a Claude-safe name per tool (Part 4). The group key, the Claude name and the wire name are three different strings. Test collisions on purpose with two servers that both offer `search`.
- **Mixed content.** Map each block kind and add a text fallback (Part 5). Cap result size yourself, because the bare `Client` has no guard. Claude Code and the Agent SDK do have one (section 3.9). ([agent-sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- **Streamable HTTP.** Headers, auth and timeouts live on the `httpx2.AsyncClient` you pass in (Part 10). Mixing up transport timeouts and call timeouts is a common cause of cut-off tool calls (section 3.14).
- **Failures you will see.** The SDK troubleshooting page names these client-side messages ([troubleshooting](https://py.sdk.modelcontextprotocol.io/troubleshooting/)):

| Message | Meaning and action |
|---|---|
| `RuntimeError: Client must be used within an async context manager` | You used the client outside `async with`. |
| `ExceptionGroup: unhandled errors in a TaskGroup (1 sub-exception)` | A wrapper from anyio, the async library the SDK runs on. Read the last traceback line. |
| `MCPError: Session not found` | The server restarted or the session expired. Reconnect. |
| `MCPError: Method not found` | Protocol-version mismatch. See `e.error.data`. |
| `MCPError: Server returned an error response` | The server rejected the HTTP request, often a bad `Host` header. |
| Error codes `-32020` and `-32022` | These cannot come from a conforming client, so suspect a proxy. |

- **Logs.** With stdio, the server's stderr is the place for logs. `Client(stdio_client(server, errlog=log_file))` sends it to a file. A stdio server must not write protocol-breaking text to stdout. The page does not state that second point; the content team's reading is that stdout carries the protocol. ([transports](https://py.sdk.modelcontextprotocol.io/client/transports/))
- **If you use the Agent SDK instead of your own client** (section 7): a server that fails to connect does NOT raise. The `system` `init` message lists each server with a `status` of `"pending"`, `"connected"`, `"failed"`, `"needs-auth"` or `"disabled"`. `"pending"` is not a failure by itself. `get_mcp_status()` and `reconnect_mcp_server()` exist on `ClaudeSDKClient`. The connection timeout is 30 s by default (`MCP_TIMEOUT`, in ms), and the tool-call limit is `MCP_TOOL_TIMEOUT`. ([agent-sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Only text reaches the model in this client (in the Part 2/3 prototype; Part 5 maps the other block types).** Image, audio and resource blocks are dropped by the join. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))
- **Names may not fit.** An MCP name with a dot is legal in MCP and not accepted by Claude. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- **The tool list is read once per task.** If the server's tools change mid-session, this client does not notice. Part 8 shows how to listen for changes. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- **The API is young.** The `mcp_types` versus `mcp.types` mismatch between two official pages shows that names can shift. Check against your installed version. (Source: this topic's `resources.md`, section 6.)
- **Every listed tool costs tokens.** You pass the tool list on every request. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client)) As 2.2 taught, tool definitions count as input tokens, so a server with many tools makes each call more expensive.

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| An existing host, such as Claude Code (topics 5.2, 5.3) | The client work is done for you. | You do not control the loop, the logging or the approval step. |
| Local tools written by hand, as in 2.2 | No subprocess, no protocol, no async. | The tools live only in that one program and cannot be shared. |
| Streamable HTTP instead of stdio | The server can run elsewhere and serve many clients. ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/)) | You must handle timeouts, headers and authentication (topic 5.6). |
| The SDK's `ClientSessionGroup` ("Multiple servers") | One object that connects to many servers, merges their tools, and routes `call_tool` by name. | Names must be unique across the group; the name hook runs on every name and has no prefix-only-on-collision mode; the docs example uses `server_info.name` and a dot, which conflicts with the spec advice and Claude's rule (section 3.8). ([session-groups](https://py.sdk.modelcontextprotocol.io/client/session-groups/)) |
| Messages API MCP connector (beta) | "Connect to remote MCP servers directly from the Messages API without a separate MCP client." | Tools only; the server must be publicly reachable over HTTPS; no stdio. See below. ([mcp-connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector)) |
| Agent SDK MCP support | Claude Code's loop, permissions and tool search, with your servers attached through options. | You give up your own loop. See below. ([agent-sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp)) |

The first two rows are the content team's comparison, based on what topics 2.2 and 5.3 taught.

**The Messages API MCP connector (added 2026-11, deepening)**

The connector moves the client to Anthropic's side. You send server details in the request, and the API connects to the server. ([mcp-connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector))

```python
client = anthropic.Anthropic()

response = client.beta.messages.create(
    model="claude-opus-5-5",
    max_tokens=1000,
    messages=[{"role": "user", "content": "What tools do you have available?"}],
    mcp_servers=[{
        "type": "url",
        "url": "https://example-server.modelcontextprotocol.io/sse",
        "name": "example-mcp",
        "authorization_token": "YOUR_TOKEN",
    }],
    tools=[{"type": "mcp_toolset", "mcp_server_name": "example-mcp"}],
    betas=["mcp-client-2025-11-20"],
)
print(response)
```

Not run by the content team, and not run in the lab: reference only.

Reference sample from the connector page, unchanged (learning prototype; it is a beta feature, so **Emerging**). The model ID is the one on that page. Running it is a paid Claude API call to an Opus model. It also needs a public `https` MCP server, and the token must come from the environment (for example `os.environ["MCP_TOKEN"]`), never typed into the file.

- **Beta headers.** `mcp-client-2025-11-20` is used in current examples. `mcp-client-2026-09-15` adds pinning. `mcp-client-2025-04-04` is deprecated.
- **Limits.** Only MCP tool calls are supported, not resources or prompts. The server must be publicly reachable over HTTP (Streamable HTTP and SSE). "Local STDIO servers cannot be connected directly", so your 5.3 server cannot use it. The URL must start with `https://` and `type` must be `url`. Only a bearer-style `authorization_token` field is offered. It is not eligible for ZDR (Zero Data Retention).
- **Config.** `mcp_servers[]` has `type`, `url`, `name` and optional `authorization_token`. The toolset has `type: "mcp_toolset"`, `mcp_server_name`, and optional `default_config`, `configs` (per tool) and `cache_control`. Per-tool options: `enabled` (default `true`) and `defer_loading` (default `false`). Precedence: tool-specific `configs`, then `default_config`, then system defaults.
- **Allowlist and denylist.** Allowlist = `default_config.enabled: false` plus per-tool `enabled: true`, for example `{"type": "mcp_toolset", "mcp_server_name": "google-calendar-mcp", "default_config": {"enabled": false}, "configs": {"search_events": {"enabled": true}}}`. Denylist = per-tool `enabled: false`.
- **Validation.** Every `mcp_servers` entry must be referenced by exactly one `mcp_toolset`, and each server by only one toolset. An unknown tool name in `configs` logs a backend warning but returns no error.
- **Responses.** They contain `mcp_tool_use` blocks (`id`, `name`, `server_name`, `input`) and `mcp_tool_result` blocks (`tool_use_id`, `is_error`, `content`). With `mcp-client-2026-09-15` the response may start with an `mcp_tool_listing` block. Send the assistant message back unchanged and keep the header on every later request. Copy a block's `tools` into the toolset's `tools` field to pin the list.

**The Agent SDK (added 2026-11, deepening)**

The Agent SDK accepts servers as options: `ClaudeAgentOptions(mcp_servers={...}, allowed_tools=[...])`. ([agent-sdk-mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

- Server config shapes: stdio `{"command", "args", "env"}`; remote `{"type": "http" | "sse", "url", "headers"}`. `"streamable-http"` is an alias only in JSON config files. Use `"http"` in code.
- Tool names are `mcp__<server>__<tool>`. `allowed_tools=["mcp__github__*"]` allows a whole server.
- MCP tools need explicit permission. `acceptEdits` does not auto-approve them. `bypassPermissions` does, but it disables most other prompts.
- Tool search is on by default.
- The SDK does not run an interactive OAuth flow. Pass a token in `headers`.
- Import: `from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage`. The install command for the package was not verified.

**Decision guide (content team framing, not from the docs).**

| You need | Choose |
|---|---|
| A remote HTTPS server, tools only, no client code | The connector |
| Claude Code's loop, permissions and tool search | The Agent SDK |
| stdio, resources, prompts, elicitation, your own approval step, or routing across providers | Your own client (this lesson) |

**More limits (added 2026-11, deepening)**

- **No automatic output validation.** Nothing in the pages read shows the SDK validating `structured_content`. Treat it as not done (Part 5).
- **No size guard.** The bare `Client` does not cap result size (section 3.9).
- **Elicitation needs testing against a real server.** No working server-plus-client example was found for the brief, so Part 7 is only partly checked.
- **Extensions and Tasks** (`capabilities.extensions`, `Client(extensions=...)`) are not covered here. They belong to topic 5.8.
- **The Agent SDK install command and the exception raised past the MRTR round cap** were not verified.

**When not to write your own client**

- When an existing host already does what you need. Writing a client means you now own the specification's safety duties: confirmation, timeouts, validation and audit logs. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- When the tools are used by one program only and will never be shared. Plain functions with a 2.2 dispatcher are simpler. (Content team judgement.)
- When you cannot trust the server or the command. Do not connect at all. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

Write one when you need your own loop: your own logging, approvals, evaluation harness or cost control. That is what later modules in this curriculum build on.

---

## 8. Common mistakes

**1. Wrong server path or command**

- *How to spot it:* `FileNotFoundError` means the `python` or `node` command is not on PATH. `Connection closed` means the server exited: check the server path.
- *How to fix it:* run the server command directly in a terminal first and see whether it starts. Then correct the path or command. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

**2. Expecting the server to see your environment variables**

- *How to spot it:* the server works when you start it by hand, but its tools fail from your client, often with a message about a missing key or setting. The Python tutorial's error list names this case: `Tool execution failed` (verify the tool's required environment variables are set).
- *How to fix it:* pass the values through `env=` on `StdioServerParameters`. The child gets only `HOME`, `LOGNAME`, `PATH`, `SHELL`, `TERM` and `USER` on POSIX. ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/), [build-client](https://modelcontextprotocol.io/docs/develop/build-client))

**3. Sending a tool name Claude does not accept**

- *How to spot it:* the Anthropic request fails as soon as tools are passed, and one tool name contains a dot.
- *How to fix it:* check each name against `^[a-zA-Z0-9_-]{1,128}$` during conversion. Reject it, or rename it and map the new name back when calling. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**4. Wrapping `call_tool` in `try` / `except` and thinking that catches tool failures**

- *How to spot it:* a tool fails on the server, but the `except` branch never runs, and Claude treats the error text as a normal answer.
- *How to fix it:* read `result.is_error` and forward it as `"is_error"` in the `tool_result`. A failed tool does not raise. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/), [build-client](https://modelcontextprotocol.io/docs/develop/build-client))

**5. Using the client after its `async with` block ended**

- *How to spot it:* a call to `list_tools` or `call_tool` fails, and the line is outside the `async with` block, or the same `Client` object is entered twice.
- *How to fix it:* do all the work inside the block. Build a new `Client` for a new connection. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

**6. Opening a new connection for every query**

- *How to spot it:* each question is slow to start, and a new server process appears every time.
- *How to fix it:* open one connection and run all queries inside it. Also, do not start a second server while a session is active. ([sdk-transports](https://py.sdk.modelcontextprotocol.io/client/transports/), [build-client](https://modelcontextprotocol.io/docs/develop/build-client))

**7. Reading only the first page of tools**

- *How to spot it:* some of the server's tools are missing from your list, and your code calls `list_tools()` once and never looks at `next_cursor`.
- *How to fix it:* loop until `next_cursor is None`. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

**8. Mixing version 1 and version 2 code**

- *How to spot it:* an `ImportError`, or code copied from a blog post that uses `ClientSession`.
- *How to fix it:* use `from mcp import Client` and follow the version 2 docs only. Check that the installed `mcp` is 2.0.0 or higher. For `TextContent`, try both import paths named in section 5. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client), [SDK docs home](https://py.sdk.modelcontextprotocol.io/))

**9. Passing the wrong field name**

- *How to spot it:* an `AttributeError` on `tool.inputSchema`.
- *How to fix it:* in Python it is `tool.input_schema`. `inputSchema` is the wire name and the TypeScript name. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

**10. Not noticing dropped results**

- *How to spot it:* a tool returns an image or a resource link, and Claude receives an empty `tool_result`.
- *How to fix it:* know that the join keeps only `TextContent`. Handle the other block types yourself if your server returns them. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

**11. A slow tool call is cut off**

- *How to spot it:* a `Timeout error`.
- *How to fix it:* the tutorial says to raise `read_timeout_seconds` on the `Client`. It is a `Client(...)` constructor parameter (default `None`) and also a `call_tool(...)` parameter. What it raises on expiry was not shown in the docs. Over Streamable HTTP, also check the `httpx2` timeout (mistake 15). ([build-client](https://modelcontextprotocol.io/docs/develop/build-client), [api-client](https://py.sdk.modelcontextprotocol.io/api/mcp/client/client/))

**12. Blaming MCP for an Anthropic error**

- *How to spot it:* the error comes from the `claude.messages.create` call, not from `client.list_tools` or `client.call_tool`. The Rust version of the tutorial prints `Anthropic request failed with ...` for this case. The Python version has no such message, so read the exception itself.
- *How to fix it:* read the error body. The Rust section says it names the cause, such as an invalid key or insufficient credits. The MCP side is not involved. ([build-client](https://modelcontextprotocol.io/docs/develop/build-client))

**Added in the deepening pass (added 2026-11, deepening)**

**13. Two servers with the same tool name**

- *How to spot it:* with `ClientSessionGroup`, `MCPError: {'search'} already exist in group tools.` With your own code, one server's tool silently replaces the other in a dictionary.
- *How to fix it:* give every tool a Claude-safe name with your own server key, check for collisions after cleaning, and keep a map back to the original name (Part 4). ([session-groups](https://py.sdk.modelcontextprotocol.io/client/session-groups/))

**14. Using the group key as the wire name**

- *How to spot it:* a call to `search` is rejected as unknown, or reaches nothing. You sent `Web__search` to the server.
- *How to fix it:* only the group key changes. The server knows the original name (`group.tools["Web.search"].name` is `"search"`). With your own table, call `routes[name][1]`. ([session-groups](https://py.sdk.modelcontextprotocol.io/client/session-groups/))

**15. Passing `headers=` or `timeout=` to `streamable_http_client`**

- *How to spot it:* `TypeError: streamable_http_client() got an unexpected keyword argument 'headers'`. Or long tool calls fail with a read timeout after about 5 seconds.
- *How to fix it:* build your own `httpx2.AsyncClient` with the headers and `timeout=httpx2.Timeout(30.0, read=300.0)` or similar, pass it as `http_client=`, and exit it yourself. ([transports](https://py.sdk.modelcontextprotocol.io/client/transports/))

**16. Putting text before the `tool_result` blocks, or skipping one**

- *How to spot it:* an Anthropic error such as "tool_use ids were found without tool_result blocks immediately after".
- *How to fix it:* the user message must follow the assistant `tool_use` message at once, with all `tool_result` blocks first and any text after. Send one `tool_result` per `tool_use`, even for a failed or denied call. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**17. Treating a result as safe because it came from your own server**

- *How to spot it:* the model follows instructions that appeared inside a tool result.
- *How to fix it:* keep tool output inside `tool_result` blocks, never in `system` or plain user text, and validate results before passing them on. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls), [spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**18. Assuming the SDK validated `structured_content`**

- *How to spot it:* your code reads fields that are missing or the wrong type from `structured_content`.
- *How to fix it:* validate against `tool.output_schema` yourself (Part 5). No SDK validation call was found in the pages read. ([sdk-client](https://py.sdk.modelcontextprotocol.io/client/))

**19. No elicitation callback registered**

- *How to spot it:* `call_tool` raises `MCPError` "Elicitation not supported". On a legacy connection, `-32603` "Handler returned an invalid result".
- *How to fix it:* pass `elicitation_callback=` to `Client(...)`, which also declares the capability. Use `mode="legacy"` only when answering a pre-2026 server. ([mrtr-sdk](https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/), [callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/))

**20. Touching `requestState`, or reusing the request id**

- *How to spot it:* `-32602` "Invalid or expired requestState".
- *How to fix it:* in a manual loop, echo `request_state` exactly and never parse it. Use a new request id for the retry (the SDK does). Restart the flow after the error. ([mrtr-spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr), [troubleshooting](https://py.sdk.modelcontextprotocol.io/troubleshooting/))

**21. A blocking model call stalls everything else**

- *How to spot it:* a `listen` loop or a ticker task freezes while Claude is thinking.
- *How to fix it:* use `AsyncAnthropic` and `await` the call (Part 8). ([anthropic-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**22. Never learning that the tool list changed**

- *How to spot it:* Claude calls a tool the server no longer has, or never sees a new one.
- *How to fix it:* use `client.listen(tools_list_changed=True)` and re-list on `ToolsListChanged`. If the old list persists, the cache eviction may not have happened yet: use `cache_mode="refresh"`. ([subscriptions-sdk](https://py.sdk.modelcontextprotocol.io/client/subscriptions/), [caching](https://py.sdk.modelcontextprotocol.io/client/caching/))

**23. Retrying a stdio watcher without re-sending `subscriptions/listen`**

- *How to spot it:* after a reconnect, no more events arrive. `SubscriptionLost` was raised earlier.
- *How to fix it:* on stdio the server keeps no state, so open `client.listen(...)` again after reconnecting. ([subscriptions-spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions), [subscriptions-sdk](https://py.sdk.modelcontextprotocol.io/client/subscriptions/))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your 2.2 loop changed in two places to use an MCP server. Name both. Then follow one tool call from Claude's `tool_use` block to the `tool_result` block: which method do you call, which wire message does the client send, which three fields come back, and where does each one go?
2. A tool on your server fails because a ticket ID does not exist. Separately, your client sends a malformed request. What does your Python code see in each case? Which one should the model be told about according to the specification, and how do you tell it?
3. Your server works when you start it by hand, but fails when your client launches it. Give two different causes from this lesson, say how you would tell them apart, and give the fix for each.

**More prompts (added 2026-11, deepening)**

4. You connect to two servers that both offer `search`. Explain the three names involved (group key or Claude name, wire name, original name), say where a dot would break, and describe the routing table you would build. Why not use `serverInfo.name` as the prefix?
5. A tool returns an image and an audio clip. Say what Claude's `tool_result` can hold, what you send for each, and what you do so the model never gets an empty result. Then say why `structured_content` is not the same thing as the `content` list.
6. A tool call comes back with `resultType: "input_required"`. Walk through what your `Client` does, what you must supply, what you must never touch, and what you see if you registered no callback.
7. Claude is thinking and your `listen` loop stops printing. Explain why, and the fix. Then say how your client learns the tool list changed, and why a cached list can still be old.
8. For one real task, choose between the Messages API connector, the Agent SDK and your own client. Give two facts from this lesson that decide it, including one limit of the connector.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Build an MCP client (official tutorial) — https://modelcontextprotocol.io/docs/develop/build-client
- Python SDK docs: Clients — https://py.sdk.modelcontextprotocol.io/client/
- Python SDK docs: Transports — https://py.sdk.modelcontextprotocol.io/client/transports/
- MCP specification: Tools (2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- Python SDK docs home — https://py.sdk.modelcontextprotocol.io/
- `mcp` on PyPI (version 2.3.0, read via a summary) — https://pypi.org/project/mcp/
- `anthropic` on PyPI (version 2.14.0, read via a summary) — https://pypi.org/project/anthropic/
- Anthropic: Define tools (name rule and model IDs confirmed 2026-11-26) — https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
- Python SDK docs: Multiple servers (opened 2026-11-27) — https://py.sdk.modelcontextprotocol.io/client/session-groups/
- Python SDK docs: Callbacks — https://py.sdk.modelcontextprotocol.io/client/callbacks/
- Python SDK docs: Multi-round-trip requests — https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/
- Python SDK docs: Subscriptions — https://py.sdk.modelcontextprotocol.io/client/subscriptions/
- Python SDK docs: Caching — https://py.sdk.modelcontextprotocol.io/client/caching/
- Python SDK docs: Cancellation — https://py.sdk.modelcontextprotocol.io/handlers/cancellation/
- Python SDK docs: Troubleshooting — https://py.sdk.modelcontextprotocol.io/troubleshooting/
- Python SDK API reference: Client — https://py.sdk.modelcontextprotocol.io/api/mcp/client/client/
- MCP specification: Multi Round-Trip Requests — https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
- MCP specification: Elicitation — https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
- MCP specification: Subscriptions — https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
- MCP specification: Cancellation — https://modelcontextprotocol.io/specification/2026-07-28/basic/utilities/cancellation
- Anthropic: Handle tool calls — https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Anthropic: MCP connector — https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
- Anthropic Python SDK page — https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Agent SDK: MCP — https://code.claude.com/docs/en/agent-sdk/mcp

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson was run by the content team. A separate code check (`code-check.md`, 2026-11-27) ran Parts 1 and 2 offline and found both `TextContent` imports work with `mcp` 2.3.0. It did not run Parts 3 to 10.
- Parts 4 to 10 are new and unrun. In particular: the Python attribute names `mime_type`, `uri` and `type` on result blocks; the `headers=` keyword on `httpx2.AsyncClient`; the field names on resources and prompt messages; and any working server for the elicitation example.
- The exception raised when `read_timeout_seconds` expires, and the exception past `input_required_max_rounds` (the API reference names `InputRequiredRoundsExceededError`; its import path was not read). The last 3,366 characters of the `Client` API page were not read.
- Whether the SDK validates `structured_content` against `output_schema` automatically: not stated on any page read. Treated as not done.
- The Agent SDK install command (`claude-agent-sdk`) was not shown.
- Extensions and Tasks: not covered (topic 5.8).
- (Resolved, kept for the record) Which import works for `TextContent`: `from mcp_types import TextContent` (tutorial) or `from mcp.types import TextContent` (SDK docs). Both worked in the code check.
- The `while True` loop and the starting `cursor = None` around the pagination fragment. The docs page shows only the inner lines.
- Which import works for `stdio_client`: the transports page says `stdio_client` comes from `mcp` but shows no import line; the tutorial imports it from `mcp.client.stdio`. Neither was run.
- (Resolved 2026-11-27) The import path for `MCPError` is `mcp.shared.exceptions.MCPError`. The example still catches `Exception` to cover timeouts and dead connections.
- (Resolved 2026-11-27) `read_timeout_seconds` is a `Client(...)` constructor parameter and a `call_tool(...)` parameter.
- The Python version floor: the SDK docs say 3.11+, the PyPI summary said 3.10+.
- What the Anthropic API does when a tool's `description` is missing. The specification makes `description` optional on an MCP tool, and the brief does not say how Claude's API treats an empty one. If your server's tools all have docstrings, this does not arise.
- Confirmed on 2026-11-26 (define-tools page): the name rule `^[a-zA-Z0-9_-]{1,128}$` and the model IDs `claude-sonnet-5-5` and `claude-haiku-5-5`.
- The path to the fallback weather server was not opened.
