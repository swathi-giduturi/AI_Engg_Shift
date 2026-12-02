# 5.8 Advanced MCP: sampling, roots, notifications, transports and state

**Outcome:** you can add progress notifications and one sampling call to the 5.3 server, run it over both transports, and explain what changes when the server holds no session state.

**Maturity:** mixed. Read this first.

- Progress notifications and the two transports (stdio and Streamable HTTP) are **Established**.
- Sampling and roots are **deprecated** in the 2026-07-28 spec. They still work on older ("handshake era") connections. Treat the sampling part of this lesson as a learning exercise about a feature that is being retired, not as a design to copy.
- The stateless 2026-07-28 model, Multi Round-Trip Requests, and the way Python SDK 2.x serves both eras are **Emerging**. The SDK is new, the docs say the `streamable_http_app()` API "may change", and many host apps may still speak the older era.

(Source: this topic's `resources.md`, section 6; [SDK whats-new](https://py.sdk.modelcontextprotocol.io/whats-new/), [SPEC26 sampling](https://modelcontextprotocol.io/specification/2026-07-28/client/sampling))

**Maturity of the added material (added 2026-11, deepening).**
- Elicitation: **Established** in concept, **Emerging** through MRTR. URL mode "design and implementation may change".
- Tasks extension: **Experimental** to **Emerging** ("Beta, to Core"). Not in the Python SDK.
- Extensions mechanism, `subscriptions/listen`, per-request log level, caching hints, state handles, trace context: **Emerging**.
- Logging: **deprecated** (same window as sampling and roots).
- Where this lesson says "summary", the SDK page was read only through a summary, so wording is paraphrase.

**Cost note:** the canned sampling callback in this lesson needs no API key and costs nothing. Only if you swap in a real Claude call do you need an Anthropic API key and credits (see 2.2 and 5.5).

**Keep your code.** It extends the 5.3 ticket server. Topic 5.6 (remote servers) builds on it.

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP (Model Context Protocol) servers that connect agents to internal systems, APIs, and data sources." A real server must handle slow tools, report progress, and run on more than one transport.
- **P1** — "Experience building or deploying MCP servers." Deploying means choosing a transport and deciding whether the server keeps state between requests. This lesson teaches that choice.

**In real systems**

A tool that takes a minute looks frozen to the user unless the server reports progress. A server that keeps per-user session data in one process's memory breaks as soon as a load balancer sends the next request to a different copy. And a server that asks the client's model for help (sampling) needs a channel back to the client, which some deployments do not have.

The protocol has two eras, and you will meet both in jobs. This lesson teaches both and says which is which. ([resources.md](https://py.sdk.modelcontextprotocol.io/whats-new/))

---

## 2. Prerequisites

- **5.4 Resources and prompts.** You know the three building blocks and have a server with more than tools. (5.4 builds on 5.3, so you also have the `MCPServer`, the `@mcp.tool()` decorator and `ToolError` from 5.3, and the words host, client, server and transport from 5.1.)
- **5.5 Build an MCP client.** You can connect a Python `Client` to your server, list its tools and call one.

Nothing else is assumed beyond basic Python.

---

## 3. Concept in plain English

One idea at a time.

### 3.1 Two eras of the protocol

An MCP **revision** is a dated version of the specification. This lesson uses two.

- **Handshake era** (up to 2025-11-25). The client first sends an `initialize` request (the handshake). The server may hand out an `Mcp-Session-Id`. The server may send its own requests to the client.
- **Modern era** (2026-07-28). No handshake. No session. The server must not start requests.

([resources.md, header note](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http))

The Python SDK 2.x can serve both eras from one server. ([SDK whats-new](https://py.sdk.modelcontextprotocol.io/whats-new/))

Every later idea has an "in the old era" and "in the new era" half.

### 3.2 Progress notifications

A **notification** is a one-way message. It has no reply. A **progress notification** tells the caller how far a slow request has got.

How it works ([SPEC26 progress](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress)):

- The caller adds a `progressToken` to the request's `_meta` field. It must be a string or integer and unique among active requests.
- The server sends messages with method `notifications/progress`. The params are `progressToken`, `progress`, an optional `total` and an optional `message`.
- `progress` MUST go up with every message, even if `total` is unknown. Values may be floats.
- Notifications MUST stop when the request completes.
- Progress is optional. The server may send none, may pick the rate, may leave out `total`. Both sides SHOULD rate limit to prevent flooding.

Direction differs by era. In 2025-06-18, "either side can send progress notifications". In 2026-07-28 only the server may, for requests the client issued. ([SPEC25 progress](https://modelcontextprotocol.io/specification/2025-06-18/basic/utilities/progress), [SPEC26 progress](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress))

### 3.3 The `Context` object

In the Python SDK, add a parameter typed `Context` to a tool. The SDK fills it in on each request, and it does not appear in the tool's input schema. Call `await ctx.report_progress(progress, total, message)`. ([SDK Context](https://py.sdk.modelcontextprotocol.io/handlers/context/))

On the client, pass `progress_callback=` to `client.call_tool(...)`. It is per call, not per client. The callback is async and gets `progress`, `total` and `message`. `total` and `message` can be `None`. If you pass no callback, `report_progress` does nothing, so a tool can report without checking. Over a real transport the callback may still run after `call_tool` returns. ([SDK progress, summary](https://py.sdk.modelcontextprotocol.io/handlers/progress/); [official client story](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/streaming/client.py))

A helper function that is not registered as a tool does not get `ctx` injected. Pass `ctx` to it as an argument. (Team advice; the Context page says injection applies to the registered function.)

### 3.4 Sampling (deprecated)

**Sampling** lets a server ask the client's model for a completion, using the method `sampling/createMessage`. The server needs no LLM API key. The client keeps control of the model choice and permissions. ([SPEC25 sampling](https://modelcontextprotocol.io/specification/2025-06-18/client/sampling))

The request has ([SPEC26 sampling](https://modelcontextprotocol.io/specification/2026-07-28/client/sampling)):

- `messages`: each with `role` ("user" or "assistant") and `content`.
- `maxTokens`: required. The client MUST respect it.
- Optional: `systemPrompt`, `temperature`, `stopSequences`, `metadata`, `modelPreferences`. The client MAY change or ignore the first four.

`modelPreferences` has `hints` (substring model names, advisory, tried in order) and three priorities from 0 to 1: `costPriority`, `speedPriority`, `intelligencePriority`. The client makes the final choice.

The result has `role`, `content`, `model` and `stopReason`. Defined stop reasons (not a complete list): `"endTurn"`, `"stopSequence"`, `"maxTokens"`, `"toolUse"`.

A client that supports sampling MUST declare the `sampling` capability. There SHOULD always be a human able to deny a sampling request. ([SPEC26 sampling](https://modelcontextprotocol.io/specification/2026-07-28/client/sampling))

**Deprecation.** As of 2026-07-28, sampling and roots are deprecated (SEP-2577). They stay in the spec for at least twelve months. New work SHOULD NOT adopt sampling: call an LLM provider API directly. ([SPEC26 sampling](https://modelcontextprotocol.io/specification/2026-07-28/client/sampling), [SPEC26 roots](https://modelcontextprotocol.io/specification/2026-07-28/client/roots))

### 3.5 Roots (deprecated)

**Roots** are directories the client says are relevant to the server. A root has a `uri` (MUST be a `file://` URI) and an optional `name`. In 2026-07-28 roots are "informational guidance rather than an access-control mechanism". The protocol does not stop a server leaving them. ([SPEC26 roots](https://modelcontextprotocol.io/specification/2026-07-28/client/roots))

In the 2025-06-18 era the server sends `roots/list`. The client declares the `roots` capability with `listChanged: true` and MUST send `notifications/roots/list_changed` when roots change. A client without roots answers with error `-32601` (Method not found). ([SPEC25 roots](https://modelcontextprotocol.io/specification/2025-06-18/client/roots))

Correction (added 2026-11, deepening): `notifications/roots/list_changed` belongs to the 2025 era only. The 2026-07-28 revision removed it. The same changelog also deprecates Logging (section 3.14) and the `includeContext` values `"thisServer"` and `"allServers"`. ([2026-07-28 changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog))

The replacement: pass directories or files as tool parameters, resource URIs or server configuration. ([SPEC26 roots](https://modelcontextprotocol.io/specification/2026-07-28/client/roots))

### 3.6 The two transports

A **transport** is how messages travel. There are two standard ones: stdio and Streamable HTTP. The older HTTP+SSE transport is deprecated; new code SHOULD NOT use it. The meaning of messages is the same on every transport. ([SPEC26 transports](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports), [SPEC26 streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http))

**stdio.** The client starts the server as a subprocess. Messages are newline-delimited JSON-RPC on stdin and stdout. The server MUST NOT write anything but valid MCP messages to stdout. It may log to stderr. ([SPEC25 transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports))

**Streamable HTTP (2026-07-28).** ([SPEC26 streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http))

- One endpoint, for example `https://example.com/mcp`, that accepts POST.
- Each JSON-RPC message is its own POST.
- The client MUST send an `Accept` header listing both `application/json` and `text/event-stream`.
- The server answers a request with one JSON object, or with an **SSE stream** (Server-Sent Events: a response that stays open and sends several messages) scoped to that request. The client MUST support both.
- A notification gets `202 Accepted`.
- Headers: `MCP-Protocol-Version`, `Mcp-Method` on all requests, `Mcp-Name` on `tools/call`, `resources/read` and `prompts/get`. A mismatch returns `400` with JSON-RPC error `-32020` (`HeaderMismatch`).

In an SSE response stream, the server MAY send `notifications/progress` and `notifications/message` before the final response. They must relate to that request and flow only on its stream. The server MUST NOT send independent requests there. Closing the stream is itself cancellation. Servers SHOULD send `X-Accel-Buffering: no`. ([SPEC26 streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http))

### 3.7 State and sessions

**Session state** is information the server remembers between requests from one client.

*Handshake era (2025-06-18).* The server MAY return an `Mcp-Session-Id` header on the `InitializeResult`. If it does, the client MUST send it on every later request. The server MAY end the session and then MUST answer that ID with `404`. On `404` the client MUST send a new `InitializeRequest`. The client SHOULD send HTTP DELETE to end the session. Servers must validate the `Origin` header and SHOULD bind to 127.0.0.1 locally. ([SPEC25 transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports))

*Modern era (2026-07-28).* Protocol-level sessions, the GET stream endpoint and `Last-Event-ID` resumability were removed. A server that supports only 2026-07-28 SHOULD answer GET or DELETE with `405`, ignore `Mcp-Session-Id`, and never mint or echo session IDs. Each request carries protocol version, client info and capabilities in `_meta` (`io.modelcontextprotocol/protocolVersion`, `clientInfo`, `clientCapabilities`). ([SPEC26 streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http))

What this means in the Python SDK ([SDK whats-new](https://py.sdk.modelcontextprotocol.io/whats-new/), [SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/), summaries):

- On the 2026 path there is no `Mcp-Session-Id`, any replica can answer, and no sticky sessions are needed.
- On 2025-11-25 and earlier, the default keeps the session in one worker's memory. A load balancer then needs **sticky sessions** (always route one client to the same copy) or follow-ups fail with "Session not found".
- `stateless_http=True` (legacy path) gives no sessions and a new transport per request. The cost is losing the server-to-client channel (sampling, elicitation, roots listing) and resumability.

### 3.8 Sampling with no back channel: Multi Round-Trip Requests

If the server may not start requests, how can it ask for sampling? It answers the original request with an **InputRequiredResult**: `resultType: "input_required"`, an `inputRequests` map (server-chosen keys to request objects) and an optional `requestState`. ([SPEC26 patterns](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns), [SPEC26 MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

The client then **retries the original request** with `inputResponses` (keys matching `inputRequests`) and echoes `requestState` exactly. The retry MUST use a different JSON-RPC `id`. This is allowed only on `prompts/get`, `resources/read` and `tools/call`. The spec says this works "without requiring a shared storage layer across server instances or requiring stateful load balancing". ([SPEC26 MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

`requestState` is opaque to the client. The server MUST treat it as attacker-controlled input. If it affects authorization, resource access or business logic, the server MUST protect its integrity (HMAC or AEAD) and reject state that fails verification. Servers SHOULD put the principal, a short expiry and a request identifier inside. ([SPEC26 MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

Where the state lives is the whole point: it travels with the request instead of sitting in server memory.

### 3.9 Elicitation: asking the human (added 2026-11, deepening)

**Elicitation** means the server asks the user for input mid-call. Unlike sampling, roots and logging, elicitation is **not deprecated** in 2026-07-28. ([elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation), [spec overview](https://modelcontextprotocol.io/specification/2026-07-28/basic/index))

- **Two modes.** `form` is in-band structured data, and the client sees it. `url` is out-of-band: the user goes to a web page, and the client sees nothing except the URL.
- **How it travels in 2026-07-28.** The server returns an `InputRequiredResult` whose `inputRequests` holds an `elicitation/create` request. The answer comes back in `inputResponses` on the retry (see 3.10).
- **Capability.** The client declares `elicitation` in `_meta.io.modelcontextprotocol/clientCapabilities` on each request, with `form` and/or `url`. An empty `elicitation: {}` means `{ "form": {} }`. The server MUST NOT send a mode the client did not declare.
- **Request params.** `message` always. `mode` is `"form"` or `"url"` (it defaults to `"form"`). Form adds `requestedSchema`. URL adds `url`.
- **Schema limits.** `requestedSchema` is a flat object. Property types: string, number or integer, boolean, enum. The only arrays allowed are multi-select enums. No nesting. String formats: `email`, `uri`, `date`, `date-time`. Enums use `enum`, or `oneOf`/`anyOf` with `const` and `title`.
- **Three outcomes (`action`).** `accept` (user submitted; form: `content` matches the schema; url: `content` is omitted). `decline` (user explicitly refused). `cancel` (user dismissed it: closed the dialog, pressed Escape, browser failed to load). Decline and cancel are normal results, not errors. Your tool must handle all three.
- **URL mode detail.** `accept` means "I agree to open the URL", not "the work is done". On the retry the server decides from the echoed `requestState` (or its own store) whether the out-of-band step finished. It returns the final result or another `InputRequiredResult`. The old `notifications/elicitation/complete` and `elicitationId` were removed in 2026-07-28, so put your own correlation id inside `requestState`.
- **Security MUSTs.** Never use form mode for passwords, API keys, access tokens or payment credentials (use URL mode). Bind elicitation requests to client and user identity. A URL MUST NOT carry sensitive user data or be pre-authenticated. Clients MUST show the full URL, MUST NOT pre-fetch it, and MUST NOT open it without explicit consent. URL mode is not for authorizing the MCP client to the MCP server.
- **Phishing rule.** The server MUST verify that the user who opens the URL is the user the elicitation was made for. The page's example compares the `sub` claim with a session cookie on a "connect" URL on the server's own domain.
- **Old error code.** `-32042` (URL elicitation required) is 2025-11-25 only. 2026-07-28 implementations MUST NOT emit it.

([elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation), [changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog), [spec overview](https://modelcontextprotocol.io/specification/2026-07-28/basic/index))

**Python SDK names** (from SDK page summaries, so wording is paraphrase). The preferred server form is a resolver: `Annotated[T, Resolve(fn)]`, where `fn` returns a value or `Elicit(...)`. The tool can take `ElicitationResult[Model]` and `match` on accept, decline and cancel. A resolver works on every connection, and its parameter is not in the tool's input schema. In a tool body, `ctx.elicit(message, schema=Model)` and `ctx.elicit_url(message, url, elicitation_id)` are server-to-client requests and work only on legacy (2025-11-25 and earlier) connections. Schema fields must be flat `str`, `int`, `float`, `bool` or `Literal` of strings; nested models fail before reaching the client. On the client, pass `elicitation_callback=` to `Client(...)`. It returns `ElicitResult(action=..., content=...)` or `ErrorData(...)`. Registering it declares the capability. Without it the error is "Elicitation not supported." ([SDK elicitation](https://py.sdk.modelcontextprotocol.io/handlers/elicitation/), [SDK callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/))

### 3.10 Multi Round-Trip Requests in detail (added 2026-11, deepening)

Section 3.8 gave the idea. Here are the exact rules. ([MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

**Flow.**

1. The client sends a request.
2. The server answers `resultType: "input_required"` with `inputRequests` and/or `requestState`.
3. The client gathers the input and **retries the same request** with `inputResponses` and the echoed `requestState`.
4. The server returns the final result.

Each leg is an independent client request. The server that handles the retry needs nothing beyond what is in the retry.

**Types.** `InputRequests` maps server-chosen string keys to an `ElicitRequest`, a `CreateMessageRequest` or a `ListRootsRequest`. Only these three. `InputResponses` uses the same keys, with an `ElicitResult`, `CreateMessageResult` or `ListRootsResult`.

**Server rules.**
- Every `InputRequiredResult` MUST carry at least one of `inputRequests` or `requestState`.
- Keys MUST be unique within the request.
- The server MUST NOT send a request type the client did not declare in its capabilities.
- The server MUST NOT assume the client will answer or retry. It MAY return `InputRequiredResult` again on later attempts.
- Validate `InputResponses`. Protocol errors return a JSON-RPC error. Unexpected extra keys SHOULD be ignored. If needed answers are missing, SHOULD send a new `InputRequiredResult` asking again, not an error.

**Client rules.**
- If `inputRequests` is present, build the inputs before retrying. (Without it, the client MAY retry at once.)
- Echo `requestState` exactly. MUST NOT inspect, parse or modify it. MUST NOT send a `requestState` if none was given.
- The retry MUST use a different JSON-RPC `id`.
- Both fields affect only the retry, not parallel requests.

**`requestState` security.** It is attacker-controlled. If it affects authorization, resource access or business logic, protect its integrity (HMAC or AEAD) and reject failures. To limit replay, put in the sealed payload the authenticated principal, a short TTL, and an identifier of the originating request (method plus a digest of salient params). These do NOT guarantee single use. One-time redemptions MUST be enforced server-side.

**Python SDK behaviour** (SDK page summaries, paraphrase). `MCPServer` seals `request_state` by default with a per-process key (`os.urandom(32)`). With more than one worker, a retry that lands on another one fails with JSON-RPC `-32602`, message "Invalid or expired requestState", reason `invalid_request_state`. The server logs `requestState rejected on tools/call: unknown key`. The fix is `request_state_security=RequestStateSecurity(keys=[key])` on every instance. The key must be at least 32 bytes. `keys[0]` seals and all listed keys unseal, so you can rotate. Use the same server name on every instance, or set `audience="..."`. The per-round `ttl` defaults to 600 seconds. A key generator: `python -c "import secrets; print(secrets.token_hex(32))"`.

On the client, `Client` runs the retry loop for you when `elicitation_callback`, `sampling_callback` or `list_roots_callback` is registered. The default cap is `input_required_max_rounds=10`. For manual control call `session.call_tool(..., allow_input_required=True)` and keep `request_state` yourself. Returning `InputRequiredResult` on a pre-2026 session raises `-32603`. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/), [SDK multi-round-trip](https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/), [SDK callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/))

**Sampling through MRTR in Python.** A resolver returns `Sample(messages, max_tokens=...)` and the tool receives the client's `CreateMessageResult`. Passing `tools` or `tool_choice` changes the result to `CreateMessageResultWithTools`. A client without the `sampling` capability gives error `-32021`. On 2026-07-28 the request must be built only from the tool's arguments and other stable data. On 2025-11-25 it is a standalone request. Avoid `include_context` other than `"none"`. The deprecated `ctx.session.create_message()` is the direct form. ([SDK sampling-and-roots](https://py.sdk.modelcontextprotocol.io/handlers/sampling-and-roots/), summary)

**Resolving the old `mode="legacy"` doubt.** The SDK docs say `legacy` is needed for server-initiated requests (push style), because a 2026-07-28 connection has no handshake-era session. On a 2026 session the same callbacks answer entries inside an `InputRequiredResult`. So with `mode="auto"` against a 2026 server, registered callbacks are driven by the MRTR loop. This is a reading of two summaries. Your lab in section 5 shows what really happens. ([SDK protocol-versions](https://py.sdk.modelcontextprotocol.io/protocol-versions/), [SDK callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/))

### 3.11 Tasks extension: work that outlives a request (added 2026-11, deepening)

A **task** is a handle to long-running work that the client polls. In 2026-07-28 tasks left the core protocol. They are an official **extension** with identifier `io.modelcontextprotocol/tasks` (stage on the extensions page: "Beta, to Core"). The redesign replaced blocking `tasks/result` with polling `tasks/get`, added `tasks/update` (client sends input), removed `tasks/list`, and lets servers return a task handle unsolicited. ([changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog), [extensions overview](https://modelcontextprotocol.io/extensions/overview), [tasks overview](https://modelcontextprotocol.io/extensions/tasks/overview))

- **Negotiation.** The client puts `io.modelcontextprotocol/tasks: {}` under `extensions` in `_meta.io.modelcontextprotocol/clientCapabilities` on each request. The server lists it in its `server/discover` capabilities. The server MUST NOT return a task to a client that did not declare it. If it cannot serve without one, it returns `-32021` with `data.requiredCapabilities`. The server alone decides, per request, whether to return a task. The client must handle either a normal result or a task. Only `tools/call` supports tasks.
- **Creation result.** `CreateTaskResult` has `resultType: "task"` and fields `taskId`, `status`, optional `statusMessage`, `createdAt`, `lastUpdatedAt` (ISO 8601), `ttlMs` (integer or null for unlimited) and optional `pollIntervalMs` (clients SHOULD honor it). The task must be durably created before the response is sent.
- **Statuses.** `working`; `input_required` (`tasks/get` returns `inputRequests`); `completed` (`result` holds what the request would have returned, including tool results with `isError: true`); `failed` (JSON-RPC error in `error`); `cancelled`. The last three are terminal.
- **Methods.** `tasks/get` polls. `tasks/update` sends `inputResponses` keyed to outstanding `inputRequests`; the ack is an empty result, and unknown or already-satisfied keys are ignored. `tasks/cancel` is cooperative: the server acks and honors it when it can, and the task may still reach another terminal status. Optional push: `notifications/tasks` carries full task state, opted into through `subscriptions/listen`. Polling is the default.
- **Why tasks.** No long-lived connections. The task ID survives a client disconnect or restart (clients should persist task IDs). Status is visible. Input can arrive mid-flight without server-to-client requests.

([SEP-2663](https://modelcontextprotocol.io/seps/2663-tasks-extension), [tasks overview](https://modelcontextprotocol.io/extensions/tasks/overview). The SEP page calls itself a historical record; the overview page is the current guide.)

**SDK status.** The Python SDK v2 does **not** implement the tasks extension yet. The old experimental Tasks API was removed from v2, and the story README says the feature is deferred. The ext-tasks repo lists one SDK: TypeScript `@modelcontextprotocol/ext-tasks`. So there is no Python lab for tasks in this lesson: read, do not run. ([SDK whats-new](https://py.sdk.modelcontextprotocol.io/whats-new/), [python-sdk stories/tasks](https://github.com/modelcontextprotocol/python-sdk/tree/main/examples/stories/tasks), [ext-tasks](https://github.com/modelcontextprotocol/ext-tasks)) The exact request and response shapes of `tasks/get`, `tasks/update` and `tasks/cancel` beyond the fields above were not fully read; check the ext-tasks specification before building one.

### 3.12 The extensions mechanism (added 2026-11, deepening)

An **extension** is an optional add-on to the protocol that both sides must opt into. ([extensions overview](https://modelcontextprotocol.io/extensions/overview), [changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog))

- **Identifier** format: `{vendor-prefix}/{extension-name}`. Official ones use `io.modelcontextprotocol` (for example `io.modelcontextprotocol/oauth-client-credentials`). Third parties should use a reversed domain they own, such as `com.example/my-extension`.
- `extensions` is a field in `ClientCapabilities` and `ServerCapabilities` from 2026-07-28.
- **Negotiation.** The client sends `extensions` in `_meta["io.modelcontextprotocol/clientCapabilities"]` on every request. The server advertises them in the `server/discover` result, `capabilities.extensions`. Each extension defines its own settings object (an empty object means no settings). For 2025-11-25 and earlier, extensions ride `params.capabilities.extensions` in `initialize`; that field is not in those published schemas.
- **Stages.** Experimental (any change, no notice), Beta (breaking changes rare), Stable (changes only with a new core revision). Extensions are always disabled by default.
- **Versioning.** A breaking change may add or bump a `revision` string in the settings. A peer that sees an unknown `revision` should not enable the extension. If one side lacks the extension, the other should fall back to core behaviour, or reject if the extension is mandatory.
- **Python** (SDK page summary): server `MCPServer("demo", extensions=[Apps()])`. Custom ones subclass `Extension` with `identifier` and optional `settings()`. Client `Client(url, extensions=[advertise("com.example/search")])`, or a `ClientExtension` subclass. They are fixed at construction (no `add_extension`). `require_client_extension(ctx, ...)` returns `-32021` when the client did not declare it. `io.modelcontextprotocol/*` is reserved. ([SDK extensions](https://py.sdk.modelcontextprotocol.io/advanced/extensions/))

### 3.13 Cancellation, timeouts and no resumability (added 2026-11, deepening)

([cancellation](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation), [stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio), [streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http), [changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog))

- **How the client cancels.** `notifications/cancelled` with `requestId` and optional `reason`. On **stdio** the client MUST send it, because there is no per-request stream. On **Streamable HTTP**, closing the SSE response stream IS the cancellation. The server MUST treat a client disconnect as cancellation, so no `notifications/cancelled` is needed.
- **What the server does.** SHOULD stop processing, free resources, and send no response for the cancelled request (on stdio it MUST NOT send further messages for it). It MAY ignore unknown, finished or uncancellable requests. A race with completion is expected. Both sides MUST handle it, and the client SHOULD ignore a late response. Invalid cancellations are ignored.
- **Timeouts.** Implementations SHOULD set a timeout on every request and cancel on expiry, configurable per request. They MAY reset the clock on a progress notification but SHOULD enforce a maximum regardless. Servers send `notifications/cancelled` ONLY to tear down a `subscriptions/listen` stream.
- **No resumability.** 2026-07-28 removed `Last-Event-ID` and SSE event ids. If a response stream breaks, the in-flight request is lost. The client MUST re-issue it as a new request with a new id. On stdio, if the server dies, the client SHOULD restart it, retry lost requests and re-send `subscriptions/listen`. Stdio shutdown: the client closes stdin, waits, then sends SIGTERM, then SIGKILL. Servers SHOULD exit when stdin closes.

**Python tool cleanup** (SDK page summary). Use `finally`, not `except`, so cancellation keeps propagating. Async cleanup needs a shield: `with anyio.move_on_after(5, shield=True): await release_hold(title)`. A plain `def` tool must poll `anyio.from_thread.check_cancelled()` between units of work. Otherwise it runs to the end and its result is discarded. The client gives up by cancelling the task that awaits `call_tool`, or with `read_timeout_seconds`. The handler is NOT told about cancellation with `json_response=True` on a 2026-07-28 connection, or `stateless_http=True` on a legacy connection. The page does not name the exception type a cancelled handler sees. ([SDK cancellation](https://py.sdk.modelcontextprotocol.io/handlers/cancellation/))

### 3.14 Logging: per-request level, and its deprecation (added 2026-11, deepening)

Logging is **deprecated** in 2026-07-28 along with roots and sampling (SEP-2577). It stays for at least twelve months. Migrate to `stderr` on stdio or to OpenTelemetry. `logging/setLevel`, `ping` and `notifications/roots/list_changed` were removed. ([changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog), [logging](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging))

While it lasts:

- The client sets `io.modelcontextprotocol/logLevel` in the request `_meta`.
- The server MUST NOT emit `notifications/message` for a request without it. If present, it MAY send messages at or above that level, only on that request's own response stream, before the final response (never on a `subscriptions/listen` stream).
- An unrecognized level: the server SHOULD reject with `-32602`. The server declares the `logging` capability.
- Levels (RFC 5424), increasing: `debug`, `info`, `notice`, `warning`, `error`, `critical`, `alert`, `emergency`.
- `notifications/message` params: `level`, optional `logger`, `data`. Messages MUST NOT contain credentials, PII or exploitable internals.

Python (SDK page summaries): the SDK logging page documents only standard-library logging (`logging.getLogger(__name__)`, output to stderr, `MCPServer(..., log_level="DEBUG")`, default "INFO"). Never use `print()` on stdio. On the client for 2026 connections, pass `log_level` to `Client(...)` and use `logging_callback`. This brief did not see `ctx.info()` documented, so this lesson does not teach it. ([SDK logging](https://py.sdk.modelcontextprotocol.io/handlers/logging/), [SDK callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/))

### 3.15 `subscriptions/listen`: server push with no session (added 2026-11, deepening)

In the handshake era a client opened an HTTP GET stream and called `resources/subscribe`. Both are gone. `subscriptions/listen` replaces them: one long-lived request whose response is an open stream. ([subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions))

- **Params.** A `notifications` filter, all optional: `toolsListChanged`, `promptsListChanged`, `resourcesListChanged` (booleans) and `resourceSubscriptions` (array of URIs). The server MUST NOT send types not requested.
- **First message.** MUST be `notifications/subscriptions/acknowledged`, carrying `_meta["io.modelcontextprotocol/subscriptionId"]` and the subset of filters the server honors. Unsupported types are left out. The client SHOULD compare with what it asked for.
- **Later messages.** Every later notification carries the same `subscriptionId`, which equals the JSON-RPC id of the listen request. Several subscriptions may run at once. On stdio the client MUST use the id to demultiplex.
- **Ending.** The client closes the SSE stream (HTTP), or sends `notifications/cancelled` for the listen request id (stdio). The server SHOULD send a normal `subscriptions/listen` result (`resultType: "complete"`) then close. A close without that result is an abrupt drop, and the client MAY reconnect. On stdio the client MUST re-send `subscriptions/listen`, because the server keeps no subscription state.
- **What stays elsewhere.** `notifications/progress` and `notifications/message` stay on the stream of their own request, not on the listen stream. ([changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog))

**Python server** (SDK page summaries): `await ctx.notify_resource_updated(uri)`, `ctx.notify_tools_changed()`, `ctx.notify_prompts_changed()`, `ctx.notify_resources_changed()` reach `subscriptions/listen` streams. `ctx.session.send_resource_updated(uri)` is the 2025 path for clients that called `resources/subscribe`. URIs match as exact strings. Events are cues, not payloads: the client refetches. There is no replay, and no subscribers means a no-op. The default `InMemorySubscriptionBus` is per process. With several replicas, a publish on one never reaches a stream on another, and **nothing errors**. Implement the two-method `SubscriptionBus` protocol (`publish`, `subscribe`) over real pub/sub and pass `MCPServer(..., subscriptions=bus)`. `subscriptions=False` makes `subscriptions/listen` return Method not found. With no middleware any caller can watch any URI, because access is decided once when the stream opens. ([SDK subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/), [SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

**Python client:** `async with client.listen(tools_list_changed=True, resource_subscriptions=[URI]) as sub:` then `async for event in sub`. Useful names: `sub.honored`, `sub.subscription_id`, and events `ToolsListChanged`, `PromptsListChanged`, `ResourcesListChanged`, `ResourceUpdated(uri=...)` from `mcp.client.subscriptions`. A graceful close ends the loop. An abrupt drop raises `SubscriptionLost`. `ListenNotSupportedError` appears on pre-2026 connections. The backlog limit is 1024 unconsumed events (then `SubscriptionLost`). Identical unconsumed events coalesce. There is no unsubscribe call: leave the `async with`. Refetch with `client.read_resource(uri)` or `client.list_tools()`. ([SDK client subscriptions](https://py.sdk.modelcontextprotocol.io/client/subscriptions/))

### 3.16 State handles: keeping state without a session (added 2026-11, deepening)

The spec overview says MCP is a **stateless protocol**. ([spec overview](https://modelcontextprotocol.io/specification/2026-07-28/basic/index))

- Servers MUST NOT rely on prior requests on the same connection for capabilities, version or client identity.
- Servers SHOULD NOT require the same connection or process for related operations.
- Clients SHOULD NOT use one task, thread or conversation as the lifetime of the stdio process. An open stdio process is not a session.
- State that spans requests MUST be referenced by an explicit identifier the client passes on each request.

The pattern that follows is the **state handle** (SEP-2567, Final). It is a tool-design pattern, not a protocol construct. A creation tool returns an id (the example is `create_basket()` returning `structuredContent: {"basket_id": "bsk_a1b2c3"}`). Later tools take it as an ordinary argument (`add_item(basket_id, ...)`). `tools/list`, `resources/list` and `prompts/list` may no longer vary per connection, or as a side effect of other calls. So the old trick where `connect_database` makes a `query` tool appear is no longer allowed. Expose `query` always and take a `connection_id`. ([SEP-2567](https://modelcontextprotocol.io/seps/2567-sessionless-mcp), [changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog))

SEP-2567 handle guidance (explicitly non-normative):
- Opaque ids.
- Validate `(handle, auth_context)` on every call.
- An unauthenticated server needs at least 128 bits of secure randomness plus a bounded lifetime.
- Document durability in the `create_*` tool description.
- Expired handles return a clear "expired" error.
- Creation takes parameters.
- Offer `destroy_*` and `list_*`.
- Client duty: keep the handle through context compaction.

Per-request identity. A 2026-07-28 request carries its own context: `params._meta` holds `io.modelcontextprotocol/protocolVersion`, `io.modelcontextprotocol/clientCapabilities` and `io.modelcontextprotocol/clientInfo`. `protocolVersion` and `clientCapabilities` are required. A request missing one is rejected with `-32602` (HTTP 400). A missing capability gives `MissingRequiredClientCapabilityError` `-32021` with `data.requiredCapabilities`. Other codes: `HeaderMismatch` `-32020`, `UnsupportedProtocolVersion` `-32022`. Codes `-32020` to `-32099` are reserved for the spec. Every result carries a required `resultType`: `"complete"` (final) or `"input_required"` (MRTR interim). Extensions may add values (tasks adds `"task"`). An absent value from an older server MUST be treated as `"complete"`. An unrecognized value MUST be treated as invalid. ([extensions overview](https://modelcontextprotocol.io/extensions/overview), [spec overview](https://modelcontextprotocol.io/specification/2026-07-28/basic/index))

### 3.17 Trace context in `_meta` (added 2026-11, deepening)

`traceparent`, `tracestate` and `baggage` are reserved `_meta` keys (an exception to the prefix rule) for OpenTelemetry propagation. Values MUST follow W3C Trace Context and W3C Baggage. Example: `"traceparent": "00-0af7651916cd43dd8448eb211c80319c-00f067aa0ba902b7-01"` inside `params._meta` of a `tools/call`. SEP-414 introduced it. ([spec overview](https://modelcontextprotocol.io/specification/2026-07-28/basic/index), [changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog))

Python SDK (summary): one `SERVER` span per inbound message, named method plus target (`tools/call search_books`, `tools/list`). Attributes: `mcp.method.name`, `mcp.protocol.version`, `jsonrpc.request.id` (requests only), `gen_ai.operation.name` = `"execute_tool"` and `gen_ai.tool.name` on `tools/call`, `gen_ai.prompt.name` on `prompts/get`. A raising handler or `is_error=True` marks the span as an error. The client injects and the server extracts trace context automatically when both run the SDK. Only `opentelemetry-api` is a dependency, so spans are no-ops without an SDK and exporter. ([SDK OpenTelemetry](https://py.sdk.modelcontextprotocol.io/run/opentelemetry/))

### 3.18 Caching hints: `ttlMs` and `cacheScope` (added 2026-11, deepening)

([caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching), [changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog))

- Servers MUST include `ttlMs` and `cacheScope` on `resultType: "complete"` results of `server/discover`, `tools/list`, `prompts/list`, `resources/list`, `resources/templates/list` and `resources/read`.
- `input_required` results are not cacheable. Results of an MRTR retry (carrying `inputResponses` or `requestState`) MUST NOT be cached.
- `ttlMs` is an integer in milliseconds. The server MUST give a value `>= 0`. `0` means immediately stale. Absent or negative is treated as 0. An entry is fresh while `now < t_received + ttlMs`. It is a hint, like HTTP `max-age`, not a guarantee.
- Clients SHOULD NOT turn the TTL into a polling loop. If they poll, they MUST use jitter and backoff. They MAY serve stale data when a refetch fails.
- `cacheScope` is `"public"` (no user-specific data; shared caches may serve it to anyone) or `"private"` (same authorization context only; caches MUST NOT be shared across contexts, such as different access tokens).
- All pages of one list MUST share the same `cacheScope`. Each page has its own TTL. Servers MUST NOT rely on `cacheScope` for access control.
- A `list_changed` or `resources/updated` notification invalidates a fresh cached entry.
- Servers SHOULD return `tools/list` in a deterministic order so client caches and LLM prompt caches hit more often.

**Python** (SDK page summary): server `cache_hints={"tools/list": CacheHint(ttl_ms=60_000, scope="public"), "resources/read": CacheHint(ttl_ms=5_000)}` on `MCPServer`. Defaults are `ttlMs: 0` and `cacheScope: "private"`. Client `Client(url, cache=CacheConfig(default_ttl_ms=5_000))`, with per-call `cache_mode` of `"use"`, `"refresh"` or `"bypass"`. `cache=None` disables it. Limits: no stale-if-error, no background refresh, no request coalescing. `server/discover`, continuation pages and MRTR reads are never cached. Eviction is by exact URI only. TTL is clamped to 24 hours (`MAX_TTL_MS`). A cache `partition` must come from a verified credential. ([SDK caching](https://py.sdk.modelcontextprotocol.io/client/caching/))

### 3.19 Which one: MRTR, task or state handle? (added 2026-11, deepening)

This comparison is the content team's synthesis of the pages above, not a spec rule.

| Situation | Use | Why |
|---|---|---|
| The server needs one answer from a human, in seconds | MRTR (elicitation) | The question rides back on the same request. Nothing is stored. |
| The work takes minutes, or must survive a client disconnect | Tasks extension | A durable task id and polling. No long-lived connection. (No Python SDK support yet.) |
| State must outlive one request, such as a basket or a connection | State handle | An explicit id passed on every call. |

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant C as Client (Python Client)
    participant S as Your server (MCPServer)
    participant L as Client's model (sampling callback)

    Note over C,S: Handshake era (legacy mode, back channel exists)
    C->>S: initialize (optional Mcp-Session-Id returned)
    C->>S: tools/call export_tickets (_meta.progressToken)
    S-->>C: notifications/progress (progress, total, message) x N
    S-->>C: result
    C->>S: tools/call summarize_ticket
    S->>C: sampling/createMessage (server-initiated request)
    C->>L: callback decides (human may deny)
    L-->>C: CreateMessageResult
    C-->>S: response
    S-->>C: tool result

    Note over C,S: Modern era 2026-07-28 (no session, no server requests)
    C->>S: POST tools/call (version, clientInfo in _meta)
    S-->>C: SSE stream: progress notifications, then final result
    C->>S: POST tools/call summarize_ticket
    S-->>C: InputRequiredResult (inputRequests, requestState)
    C->>S: POST tools/call again (inputResponses, requestState, new id)
    S-->>C: final result
```

Illustration built by the content team from facts in the spec pages cited in section 3. The last exchange (MRTR) is shown in detail for elicitation in the next diagram. For sampling in Python it goes through a `Sample(...)` resolver (section 3.10, summary only, not seen as code). The old `ctx.session.create_message()` call does not do it: in the lab check it raised `MCPError` on 2026 connections (section 5).

### Diagram: one MRTR round, elicitation (added 2026-11, deepening)

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client (elicitation_callback)
    participant A as Server replica A
    participant B as Server replica B

    C->>A: POST tools/call deploy {env: prod} (id 1)
    A-->>C: result: input_required, inputRequests{confirm}, requestState (sealed)
    C->>U: show message "Deploy to prod?"
    U-->>C: accept, confirm = true
    C->>B: POST tools/call deploy {env: prod} + inputResponses + requestState (id 2)
    Note over B: unseals state with shared key, no memory of request 1
    B-->>C: result: complete, "deployed to prod"
```

Built by the content team from the MRTR rules in section 3.10. Replica B only works if both replicas share the sealing key.

### Step by step: one MRTR round (added 2026-11, deepening)

1. The client sends `tools/call`. No `inputResponses`, no `requestState`.
2. The tool sees no answers yet. It returns an `InputRequiredResult` with a key (`"confirm"`) mapped to an `elicitation/create` request, plus a `requestState`.
3. The server SDK seals the state (Python: by default, with a per-process key) and sends the result. The server forgets the request.
4. The client checks that it declared `elicitation`, asks the user, and builds `inputResponses` with the same key.
5. The client retries the same `tools/call` with a NEW JSON-RPC `id`, the `inputResponses`, and the `requestState` echoed unchanged.
6. The server unseals and verifies the state, reads the answer, and returns the final result (`resultType: "complete"`). If the answer is missing, it asks again.

([MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr), [SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

### Step by step: cancel and subscribe (added 2026-11, deepening)

Cancel over stdio:
1. The client sends `tools/call` (id 7). The tool runs.
2. The user gives up. The client sends `notifications/cancelled` with `requestId: 7`.
3. The server stops work, frees resources and sends nothing for id 7.

Cancel over Streamable HTTP: the client closes the SSE stream. The server treats the disconnect as the cancel.

Subscribe (modern era):
1. The client POSTs `subscriptions/listen` (id 1) with a `notifications` filter.
2. The server's first message is `notifications/subscriptions/acknowledged` with `subscriptionId` 1 and the honored filters.
3. When something changes, the server pushes a cue (for example `ResourceUpdated`). The client refetches.
4. The client closes the stream (HTTP) or cancels id 1 (stdio). If the stream drops, the client reconnects and re-subscribes, because no state was kept.

([cancellation](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation), [subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions))

### Step by step: progress over Streamable HTTP, modern era

1. The client sends a POST with `tools/call` and a `progressToken` in `_meta`. It sets `Accept` to both `application/json` and `text/event-stream`. ([SPEC26 streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http))
2. The server sees the `Mcp-Method` header, runs the tool, and chooses an SSE stream for the reply.
3. Inside the tool, `ctx.report_progress(...)` sends `notifications/progress` on that stream.
4. The server sends the final result on the same stream. Progress then stops.
5. If the client closes the stream early, that cancels the request. ([SPEC26 streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http))

### Step by step: sampling, handshake era

1. The client connected with a `sampling_callback`, so it declared the `sampling` capability. ([SDK callbacks, summary](https://py.sdk.modelcontextprotocol.io/client/callbacks/))
2. The client calls `summarize_ticket`.
3. The tool calls `ctx.session.create_message(...)`. The server sends `sampling/createMessage` to the client.
4. The callback runs. A human SHOULD be able to deny. It returns a `CreateMessageResult` or an `ErrorData` to refuse.
5. The tool gets the result and returns text.

### Step by step: what changes with no session state

1. A request arrives at any copy of the server. It carries its own version, client info and capabilities. ([SPEC26 streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http))
2. The server answers from that request alone. Nothing was stored for this client.
3. If it needs input, it returns `input_required` with a signed `requestState` and forgets the request.
4. The client retries with the answers and the state. Any copy can finish the job. ([SPEC26 MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

---

## 5. Small working example

We extend the 5.3 ticket server (`ticket_api.py` with `TicketAPI`, `server.py` with `mcp = MCPServer("tickets")`). Add two tools: one with progress, one with sampling. Then run it over both transports.

### Setup

Python 3.11 or later and the `mcp` package, version 2.x. The version checked was 2.3.0. ([PyPI](https://pypi.org/project/mcp/), [SDK home](https://py.sdk.modelcontextprotocol.io/)) Your 5.3 project already has it.

### Part 1: a tool that reports progress (learning prototype)

Add to `server.py`. Add `from mcp.server.mcpserver import Context` to the imports.

```python
@mcp.tool()
async def export_tickets(ctx: Context) -> str:
    """Export all tickets, reporting progress. Slow on purpose."""
    ids = ["T-1001", "T-1002", "T-1003"]
    lines = []
    for i, ticket_id in enumerate(ids, start=1):
        ticket = await api.get(ticket_id)
        lines.append(f"{ticket['id']}: {ticket['title']}")
        await ctx.report_progress(float(i), float(len(ids)), f"ticket {i}/{len(ids)}")
    return "\n".join(lines)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official streaming story, which has `async def countdown(steps: int, ctx: Context)` and `await ctx.report_progress(float(i), float(steps), f"step {i}/{steps}")`. We changed the loop to read tickets from the 5.3 mock API. The loop body is ours. Source: [streaming/server.py](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/streaming/server.py) (excerpt only).

**What each important part does**

- `ctx: Context` is injected per request and is not in the input schema. ([SDK Context](https://py.sdk.modelcontextprotocol.io/handlers/context/))
- `ctx.report_progress(progress, total, message)` sends one `notifications/progress`. The value `i` rises every time, as the spec requires. ([SPEC26 progress](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress))
- With no client callback, the call does nothing. So the tool needs no `if`. ([SDK progress, summary](https://py.sdk.modelcontextprotocol.io/handlers/progress/))
- `api.get` has a 0.1 second sleep in 5.3, so the three updates are spread out.

### Part 2: a tool that uses sampling (learning prototype, deprecated feature)

```python
from mcp.types import SamplingMessage, TextContent


@mcp.tool()
async def summarize_ticket(ticket_id: str, ctx: Context) -> str:
    """Summarize one ticket by asking the client's model (sampling)."""
    ticket = await api.get(ticket_id)
    prompt = f"Summarize in one sentence: {ticket['title']} ({ticket['status']})"
    result = await ctx.session.create_message(  # deprecated API
        messages=[SamplingMessage(role="user", content=TextContent(text=prompt))],
        max_tokens=200,
    )
    assert isinstance(result.content, TextContent)
    return result.content.text
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official sampling story (`summarize`). Kept: the imports, `ctx.session.create_message(...)`, the `SamplingMessage` and `TextContent` shape, `max_tokens=200` and the `assert`. Changed: the text comes from a ticket. Source: [sampling/server.py](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/sampling/server.py)

**What each important part does**

- `create_message` sends `sampling/createMessage`. `max_tokens` is required by the spec. ([SPEC26 sampling](https://modelcontextprotocol.io/specification/2026-07-28/client/sampling))
- The SDK says this call is deprecated, emits a deprecation warning, and raises `NoBackChannelError` on 2026 connections. It works only on 2025-era connections that have a back channel. ([SDK whats-new](https://py.sdk.modelcontextprotocol.io/whats-new/), [SDK sampling-and-roots](https://py.sdk.modelcontextprotocol.io/handlers/sampling-and-roots/))
- The server holds no API key. The client's model answers.

### Part 3: run over both transports (learning prototype)

Replace the run block at the bottom of `server.py`:

```python
import sys

if __name__ == "__main__":
    if "--http" in sys.argv:
        mcp.run(transport="streamable-http", port=3001)  # http://127.0.0.1:3001/mcp
    else:
        mcp.run()  # stdio is the default
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the run page: `mcp.run()` defaults to stdio, and `mcp.run(transport="streamable-http", port=3001)` serves `http://127.0.0.1:3001/mcp`. The `--http` switch is ours. Transport options go to `run()`, not to `MCPServer(...)`. Defaults: host `127.0.0.1`, port `8000`, path `/mcp`. Source: [SDK run](https://py.sdk.modelcontextprotocol.io/run/)

Remember the stdio rule: no `print()` in the server. ([SPEC25 transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports))

### Part 4: a client for both transports (learning prototype)

```python
import asyncio
from mcp import Client, StdioServerParameters
from mcp.client import ClientRequestContext
from mcp.types import CreateMessageRequestParams, CreateMessageResult, TextContent

stdio = StdioServerParameters(command="uv", args=["run", "server.py"])
http = "http://127.0.0.1:3001/mcp"


async def on_sample(context: ClientRequestContext, params: CreateMessageRequestParams) -> CreateMessageResult:
    print("server asks:", params)  # human-in-the-loop point: ask y/n here
    return CreateMessageResult(role="assistant", content=TextContent(text="[canned summary]"),
                               model="stub-model", stop_reason="endTurn")


async def run(target, mode: str) -> None:
    updates = []

    async def collect(progress: float, total: float | None, message: str | None) -> None:
        updates.append((progress, total, message))

    async with Client(target, mode=mode, sampling_callback=on_sample) as client:
        await client.call_tool("export_tickets", {}, progress_callback=collect)
        print(mode, "progress:", updates)
        try:
            print(mode, "sampling:", await client.call_tool("summarize_ticket", {"ticket_id": "T-1001"}))
        except Exception as exc:
            print(mode, "sampling failed:", repr(exc))  # read the real error text


asyncio.run(run(stdio, "legacy"))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code B (progress callback), C (sampling callback) and D (transports). Kept from the docs: `Client(target, mode=mode, sampling_callback=on_sample)`, the `collect` signature, `call_tool(..., progress_callback=collect)`, and the `CreateMessageResult` fields. Changed: merged the three, added the try/except and the prints. Sources: [streaming client](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/streaming/client.py), [sampling client](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/sampling/client.py), [SDK transports](https://py.sdk.modelcontextprotocol.io/client/transports/)

**What each important part does**

- The type of `target` picks the transport: a URL string means Streamable HTTP, `StdioServerParameters` launches a subprocess. Nothing connects until `async with`. ([SDK transports](https://py.sdk.modelcontextprotocol.io/client/transports/))
- `mode="auto"` (default) sends `server/discover` and falls back to `initialize` for old servers. `mode="legacy"` skips the probe and runs `initialize`. You can also pin a version such as `"2026-07-28"`. `client.protocol_version` shows the result. The SDK page says to use `mode="legacy"` when you pass a `sampling_callback`. ([SDK protocol-versions, summary](https://py.sdk.modelcontextprotocol.io/protocol-versions/))
- Registering `sampling_callback` declares the `sampling` capability. Returning `ErrorData(...)` refuses. ([SDK callbacks, summary](https://py.sdk.modelcontextprotocol.io/client/callbacks/))
- An HTTP client with no explicit timeout uses a 5-second default that can cut off long calls. ([SDK transports](https://py.sdk.modelcontextprotocol.io/client/transports/))

### The test matrix to fill in during the lab

Run the client with stdio and HTTP, each with `mode="auto"` and `mode="legacy"`. Per cell, record: did progress arrive, did sampling work, and the exact error text if not. Do not predict. Read the real error. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

What the SDK docs say (added 2026-11, deepening): server-side `NoBackChannelError` has the message "Cannot send 'sampling/createMessage': this transport context has no back-channel for server-initiated requests." (the docs quote it for `elicitation/create`). It is raised on any 2026-07-28 connection, on a legacy connection to a `stateless_http=True` server, and on a legacy connection to a `json_response=True` server. The client sees only a base `MCPError`, not an `is_error` tool result. Notifications on such connections are dropped silently. The import path of `NoBackChannelError` was not found in the docs. ([SDK troubleshooting](https://py.sdk.modelcontextprotocol.io/troubleshooting/), [SDK legacy-clients](https://py.sdk.modelcontextprotocol.io/run/legacy-clients/))

What the team's code check observed on 2026-11-27 with `mcp` 2.3.0 (a test run by the team, see `code-check.md`): in all four cells progress arrived (3 updates). Sampling with `mode="auto"` (protocol `2026-07-28`) raised `MCPError` with the back-channel text above, on both stdio and HTTP. Sampling with `mode="legacy"` (protocol `2025-11-25`) worked and returned the canned summary. So the class you catch on the client is `MCPError`, not `NoBackChannelError`. Confirm it in your own lab.

| Transport | mode | Progress arrived? | Sampling worked? | Error text |
|---|---|---|---|---|
| stdio | auto | | | |
| stdio | legacy | | | |
| HTTP | auto | | | |
| HTTP | legacy | | | |

### Seeing "no session state" for yourself

Start two copies of the HTTP server on two ports and alternate requests between them. This test is team advice, not from the docs. The docs only state the behaviour. Expected from the docs: on the 2026 path any copy answers; on the legacy path with sessions, a follow-up sent to the other copy fails with "Session not found". ([SDK deploy, summary](https://py.sdk.modelcontextprotocol.io/run/deploy/)) To run two copies you will need to make the port configurable (for example `--port`). That edit is yours to make.

### What stateless mode looks like on the wire

```json
{"resultType": "input_required",
 "inputRequests": {"summary": {"method": "sampling/createMessage", "params": {"...": "..."}}},
 "requestState": "<opaque signed string>"}
```

Illustration by the content team from the field names in the MRTR spec. Update (added 2026-11, deepening): the spec page's real example uses `method` plus `params` inside each input request, as shown for elicitation in Part 6 below. The page also has a sampling entry; the brief did not keep its params, so the `"..."` above stays a placeholder. Source: [SPEC26 MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)

Not run by the content team — you will run and verify it in the lab.

Where `stateless_http` goes (added 2026-11, deepening): both placements are documented. The Run page lists it among `run()` options ("a fresh transport per request, no session tracking"). The legacy-clients page shows `app = mcp.streamable_http_app(stateless_http=True)`. The flag only affects legacy (2025-era) traffic, because routing on the `MCP-Protocol-Version` header happens first. Legacy session limits: `session_idle_timeout` default 1800 s and `max_sessions` default 10 000 (over it: `503 Too many open sessions`, JSON-RPC `-32603`). An unknown session id gives `404 Session not found`, and the server logs `Rejected request with unknown or expired session ID: <id>`. The fix is to leave the `async with Client(...)` and enter a new one. ([SDK run](https://py.sdk.modelcontextprotocol.io/run/), [SDK legacy-clients](https://py.sdk.modelcontextprotocol.io/run/legacy-clients/), [SDK troubleshooting](https://py.sdk.modelcontextprotocol.io/troubleshooting/))

### Part 5: the same request, as the stateless wire sees it (added 2026-11, deepening)

This is the whole "session" in 2026-07-28. Version, capabilities and identity travel with every call. This is a spec page example, with whitespace changed (the `traceparent` key is explained in 3.17).

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "get_weather",
    "arguments": { "location": "New York" },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientInfo": { "name": "ExampleClient", "version": "1.0.0" },
      "io.modelcontextprotocol/clientCapabilities": {},
      "traceparent": "00-0af7651916cd43dd8448eb211c80319c-00f067aa0ba902b7-01"
    }
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Source: [spec overview](https://modelcontextprotocol.io/specification/2026-07-28/basic/index). Label: learning prototype (a wire example, not code to run).

### Part 6: MRTR with elicitation, server (added 2026-11, deepening)

Learning prototype. This is the official MRTR story with its helper wrapper removed. It is not deprecated, and it needs no API key.

```python
from mcp.server.mcpserver import Context, MCPServer
from mcp.types import ElicitRequest, ElicitRequestedSchema, ElicitRequestFormParams, ElicitResult, InputRequiredResult

CONFIRM_SCHEMA: ElicitRequestedSchema = {
    "type": "object",
    "properties": {"confirm": {"type": "boolean", "description": "Proceed with the deployment?"}},
    "required": ["confirm"],
}

mcp = MCPServer("mrtr-example")

@mcp.tool(description="Deploy to an environment, asking the user to confirm first.")
async def deploy(env: str, ctx: Context) -> str | InputRequiredResult:
    responses = ctx.input_responses
    if responses is None or "confirm" not in responses:
        ask = ElicitRequest(
            params=ElicitRequestFormParams(message=f"Deploy to {env}?", requested_schema=CONFIRM_SCHEMA)
        )
        return InputRequiredResult(input_requests={"confirm": ask}, request_state="awaiting-confirm")
    assert ctx.request_state == "awaiting-confirm", ctx.request_state
    answer = responses["confirm"]
    if isinstance(answer, ElicitResult) and answer.action == "accept" and (answer.content or {}).get("confirm"):
        return f"deployed to {env}"
    return f"deployment to {env} cancelled"

if __name__ == "__main__":
    mcp.run()
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official story [mrtr/server.py](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/mrtr/server.py), which the brief saw verbatim. Changed: the original wraps everything in `build_server()` and ends with a helper from `stories._hosting`; we moved `mcp` to module level, removed the helper and comments, and ended with `mcp.run()`.

**What each important part does**

- The return type `str | InputRequiredResult` says the tool may finish or ask.
- `ctx.input_responses` is `None` on the first call. On the retry it holds the answers, keyed like `input_requests`.
- `CONFIRM_SCHEMA` is a flat object with one boolean, as the elicitation schema rules require (3.9).
- `request_state="awaiting-confirm"` is plaintext in your code. The story's comment says the SDK boundary seals it on the way out and unseals the echo on retry. That is why `ctx.request_state` reads back the plain string.
- The last lines treat anything except accept-with-true as "cancelled". That covers `decline` and `cancel` (3.9).
- With more than one worker, the default per-process key makes a retry that lands on another worker fail with `-32602` "Invalid or expired requestState". Fix: share a key with `RequestStateSecurity` (3.10).

### Part 7: MRTR client (added 2026-11, deepening)

Learning prototype. The brief did NOT see a verbatim client for this story. This is built from the SDK summaries (3.10), so the callback's exact parameter types are an assumption. Check them in your lab and fix what the interpreter tells you.

```python
import asyncio
from mcp import Client
from mcp.types import ElicitResult


async def on_elicit(context, params) -> ElicitResult:
    print("server asks:", params)  # human-in-the-loop point: ask y/n here
    return ElicitResult(action="accept", content={"confirm": True})


async def main() -> None:
    async with Client("http://127.0.0.1:8000/mcp", elicitation_callback=on_elicit) as client:
        print("protocol:", client.protocol_version)
        result = await client.call_tool("deploy", {"env": "staging"})
        print(result.content)


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- Registering `elicitation_callback` declares the `elicitation` capability. Without it the error is "Elicitation not supported."
- With the callback registered, `Client` runs the retry loop itself (cap `input_required_max_rounds=10`). You see one `call_tool` call. Two requests cross the wire.
- To watch the two legs yourself, use `client.session.call_tool(..., allow_input_required=True)` and keep `request_state` yourself.
- To test refusal, return `ElicitResult(action="decline")` and check the tool says "cancelled".
- Run the server over HTTP (`mcp.run(transport="streamable-http")` uses port 8000 by default) and pin `mode="auto"`. Then try `mode="legacy"` and note what changes. Do not predict.

([SDK callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/), [SDK multi-round-trip](https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/))

### Part 8: MRTR wire messages (added 2026-11, deepening)

Learning prototype (spec examples, trimmed; comments and the page's second, sampling entry removed). First the interim result from the server:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "github_login": {
        "method": "elicitation/create",
        "params": {
          "mode": "form",
          "message": "Please provide your GitHub username",
          "requestedSchema": {
            "type": "object",
            "properties": { "name": { "type": "string" } },
            "required": ["name"]
          }
        }
      }
    },
    "requestState": "AEAD-protected blob"
  }
}
```

Then the `inputResponses` the client sends on the retry (keys match):

```json
{
  "github_login": { "action": "accept", "content": { "name": "octocat" } }
}
```

Not run by the content team — you will run and verify it in the lab.

Source: [MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr). The page does not show a full retry request. The retry envelope is a new `id` (for example 2), the same `method` and `params`, plus `inputResponses` and the echoed `requestState` (rules in 3.10).

### Part 9: subscribe, cache and state-handle shapes (added 2026-11, deepening)

Learning prototype (spec examples, whitespace changed). The listen request and its first message:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "subscriptions/listen",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientInfo": { "name": "ExampleClient", "version": "1.0.0" },
      "io.modelcontextprotocol/clientCapabilities": {}
    },
    "notifications": {
      "toolsListChanged": true,
      "resourceSubscriptions": ["file:///project/config.json"]
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/subscriptions/acknowledged",
  "params": {
    "_meta": { "io.modelcontextprotocol/subscriptionId": 1 },
    "notifications": {
      "toolsListChanged": true,
      "resourceSubscriptions": ["file:///project/config.json"]
    }
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Source: [subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions). Note the `subscriptionId` equals the `id` of the listen request. Python consumer line, from the SDK page: `async with client.listen(tools_list_changed=True, resource_subscriptions=[BOARD]) as sub:`. The full story server and client were only summarised.

Caching hints in Python (the first part is an argument to `MCPServer(...)`, not a statement; `CacheHint` is from `mcp.server` and `CacheConfig` from `mcp.client`, per the page's API list):

```python
cache_hints={
    "tools/list": CacheHint(ttl_ms=60_000, scope="public"),
    "resources/read": CacheHint(ttl_ms=5_000),
}
# client
client = Client("https://api.example.com/mcp", cache=CacheConfig(default_ttl_ms=5_000))
```

Not run by the content team — you will run and verify it in the lab.

Source: [SDK caching](https://py.sdk.modelcontextprotocol.io/client/caching/) (snippets as the fetch summary quoted them).

State handle sketch. Spec guidance, not code: a creation tool `create_basket()` returns `structuredContent: {"basket_id": "bsk_a1b2c3"}`. Later calls are `add_item(basket_id="bsk_a1b2c3", ...)`. Any replica can serve them, as long as the basket lives in shared storage and `(handle, auth_context)` is checked on every call. ([SEP-2567](https://modelcontextprotocol.io/seps/2567-sessionless-mcp))

### Lab drills for the new material (added 2026-11, deepening; team advice, not from the docs)

- Make elicitation, not sampling, your main MRTR lab (Parts 6 and 7).
- MRTR failure drills: (1) start two workers without shared keys and watch `Invalid or expired requestState`; (2) tamper with the echoed `request_state`; (3) call with a client that has no callback and read the error; (4) let a retry arrive after the TTL. Record each message.
- Design `requestState` as the minimum needed to resume (tool name, args digest, step, principal, expiry), not a copy of data. Keep secrets out of it even when sealed.
- Cancellation: write a slow tool with a `finally` that records cleanup. Cancel it over stdio and over HTTP and compare. A `def` tool without `check_cancelled()` finishes anyway (documented). Verify it.
- Subscriptions: run two server processes with the in-memory bus and publish on one. Watch the other stream stay silent.
- Add `cache_hints` with `scope="private"` unless a list is identical for everyone.

---

## 6. Real-world use

- **Progress for long jobs.** A build or export tool reports progress so a UI can show a bar. Keep the rate low: both sides SHOULD rate limit. Progress must go up every time. Write a test that fails if `progress` ever goes down. ([SPEC26 progress](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress); the test is team advice)
- **Proxies and buffering.** Behind a reverse proxy, send `X-Accel-Buffering: no` so progress is not held back. ([SPEC26 streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http))
- **Local tools use stdio.** The client starts the process. The child process does not inherit your full environment, so pass `env=` on `StdioServerParameters`. ([SDK transports](https://py.sdk.modelcontextprotocol.io/client/transports/))
- **Shared servers use Streamable HTTP.** Validate the `Origin` header and bind to 127.0.0.1 when local. ([SPEC25 transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)) Authentication comes in 5.6.
- **Scaling.** On the 2026 path, run many replicas behind any load balancer. On the legacy path, either use sticky sessions or `stateless_http=True` and accept the loss of the back channel. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))
- **Signing state.** If you carry `requestState`, sign it (HMAC or AEAD), include principal, expiry and request ID, and reject bad state. ([SPEC26 MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

Which hosts support sampling, roots or progress was not checked, including Claude Code. Do not promise a Claude Code sampling demo.

### Production notes for the new material (added 2026-11, deepening)

- **Confirm-before-act.** A deploy or delete tool uses elicitation to ask for confirmation (Part 6). Handle accept, decline and cancel. Never collect secrets in form mode; use URL mode and verify the user who opens the URL. ([elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation))
- **Several replicas and MRTR.** Give every instance the same `RequestStateSecurity` key (at least 32 bytes), the same server name or `audience`. Rotate by listing the new key first. Enforce one-time redemptions server-side. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/), [MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))
- **Several replicas and subscriptions.** The default in-memory bus is per process and fails silently across replicas. Use a real pub/sub bus. ([SDK subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/))
- **Several workers.** The SDK has no `workers=` option. Use `uvicorn server:app --workers 4`. `mcp.run("streamable-http")` starts a single uvicorn process. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))
- **Long jobs.** Use the tasks extension where a client and SDK support it (the Python SDK does not yet), with persisted task ids. Otherwise use a state handle plus a status tool. (The second option is team advice.)
- **Cancellation and timeouts.** Set a timeout on every request and a maximum even if progress resets the clock. Clean up in `finally`. ([cancellation](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation))
- **Caching.** Set `ttlMs` and `cacheScope` on lists and reads. Use `"private"` for lists that vary with user entitlements. Keep `tools/list` order deterministic. ([caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching))
- **Tracing.** Propagate `traceparent` in `_meta`. With the Python SDK on both sides it is automatic. Install `opentelemetry-sdk` and an exporter (for example `uv add opentelemetry-sdk opentelemetry-exporter-otlp`) or the spans are no-ops. Logfire is an alternative (`pip install logfire`, `logfire.configure()`). ([SDK OpenTelemetry](https://py.sdk.modelcontextprotocol.io/run/opentelemetry/))
- **Logging.** Plan the move from MCP logging to stderr or OpenTelemetry within the twelve-month window. ([logging](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging))
- **Reading the wire.** Official MCP Inspector docs exist at https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector. That page was not opened by the content team.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- Sampling needs a way back to the client. In `stateless_http=True` mode, on 2026 connections, and in `json_response=True` mode, `ctx.session.create_message()` raises `NoBackChannelError`. In `json_response=True` mode, progress and per-call log messages are also dropped. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/), [SDK run](https://py.sdk.modelcontextprotocol.io/run/))
- Roots are guidance only, not access control. ([SPEC26 roots](https://modelcontextprotocol.io/specification/2026-07-28/client/roots))
- The `mode="legacy"` advice and the callbacks page looked like a conflict. The SDK docs resolve it: `legacy` is for server-initiated requests, and on a 2026 session callbacks answer MRTR entries (section 3.10). The team's code check agrees for sampling via `ctx.session.create_message()`: it failed on 2026 connections and worked in legacy mode. ([SDK protocol-versions](https://py.sdk.modelcontextprotocol.io/protocol-versions/), [SDK callbacks](https://py.sdk.modelcontextprotocol.io/client/callbacks/))
- The `streamable_http_app()` API "may change". ([resources.md, section 6](https://py.sdk.modelcontextprotocol.io/whats-new/))

**Alternatives**

| Need | Option | Trade-off | Maturity |
|---|---|---|---|
| Server needs a model | Call an LLM provider API directly, as in 2.2. This is what the spec now advises. ([SPEC26 sampling](https://modelcontextprotocol.io/specification/2026-07-28/client/sampling)) | The server holds the API key and pays. No client approval step. | Established |
| Server needs a model | Sampling | No key on the server; client controls model and a human can deny. Deprecated. | Deprecated |
| Server needs a directory | Tool parameter, resource URI or server config ([SPEC26 roots](https://modelcontextprotocol.io/specification/2026-07-28/client/roots)) | Caller must pass it explicitly. | Established |
| Scale on the legacy path | Sticky sessions, or `stateless_http=True` ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/)) | Stickiness adds routing work. Stateless loses the back channel. | Established (legacy) |
| Server needs input mid-call | MRTR ([SPEC26 MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)) | Client must retry; state must be signed. | Emerging |

Compare sampling and a direct call on three points: who holds the API key, who pays, who approves. (Team advice.)

### More limits (added 2026-11, deepening)

- **Tasks:** no Python SDK support yet, and the extension stage is "Beta, to Core". Treat as Experimental to Emerging. ([extensions overview](https://modelcontextprotocol.io/extensions/overview))
- **Elicitation:** the concept is Established (since 2025-06-18; URL mode since 2025-11-25), but delivery through MRTR is Emerging, and the spec says URL mode "design and implementation may change". Schemas are flat only.
- **No resumability:** a dropped response stream loses the request. Design tools so a re-issue is safe (idempotent), or use a task. (The idempotency advice is team advice.) ([changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog))
- **Subscriptions:** cues only, no replay, per-process bus by default, no per-URI access control without middleware.
- **Caching:** the Python client has no stale-if-error, background refresh or coalescing. TTL is clamped to 24 hours.
- **Logging, sampling, roots:** all deprecated, same twelve-month window.
- **State handles:** the spec gives guidance, not rules. Durability, expiry and security are your design.
- **Not verified:** the exception type a cancelled Python handler sees, the exact `Client(..., log_level=...)` values, the full `server/discover` result shape, `x-mcp-header` custom headers, and the OpenTelemetry semantic conventions for MCP were not read.

| Need | Option | Trade-off | Maturity |
|---|---|---|---|
| Ask the user mid-call | Elicitation via MRTR ([elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)) | Flat schema; client must retry; sign state | Emerging |
| Work longer than a request | Tasks extension ([tasks overview](https://modelcontextprotocol.io/extensions/tasks/overview)) | No Python SDK yet | Experimental to Emerging |
| State across requests | Explicit state handle ([SEP-2567](https://modelcontextprotocol.io/seps/2567-sessionless-mcp)) | You build storage, expiry and auth checks | Emerging |
| Learn when a list changes | `subscriptions/listen` ([subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)) | Per-process bus by default | Emerging |
| Avoid refetching lists | `ttlMs` and `cacheScope` ([caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching)) | Hints only; scope is not access control | Emerging |

**When not to use it**

- Do not adopt sampling in new work. ([SPEC26 sampling](https://modelcontextprotocol.io/specification/2026-07-28/client/sampling))
- Do not add progress to a fast tool. It is optional. ([SPEC26 progress](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress))
- Do not use the old HTTP+SSE transport. ([SPEC26 transports](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports))

---

## 8. Common mistakes

**1. Progress that goes down or repeats**
- *Spot it:* a test shows `progress` not rising, or a client bar jumps back.
- *Fix it:* make each value larger than the last, even when `total` is unknown. ([SPEC26 progress](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress))

**2. Passing `progress_callback` to the `Client` constructor**
- *Spot it:* no updates arrive.
- *Fix it:* pass it to `client.call_tool(...)`. It is per call. ([SDK progress](https://py.sdk.modelcontextprotocol.io/handlers/progress/))

**3. Expecting `ctx` inside a helper function**
- *Spot it:* the helper has no context or fails.
- *Fix it:* the SDK injects `ctx` only into the registered function. Pass it as an argument. (Team advice)

**4. Reading the callback result right after `call_tool` returns**
- *Spot it:* the update list is sometimes short.
- *Fix it:* over a real transport the callback may run after `call_tool` returns. Wait, or check after the call settles. ([SDK progress, summary](https://py.sdk.modelcontextprotocol.io/handlers/progress/))

**5. Using sampling on a connection with no back channel**
- *Spot it:* `NoBackChannelError` or similar on `summarize_ticket`.
- *Fix it:* use `mode="legacy"` for a lesson demo, or call a model directly. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

**6. Sticky sessions forgotten on the legacy path**
- *Spot it:* "Session not found" after the first request behind a load balancer.
- *Fix it:* enable stickiness, or use `stateless_http=True`. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

**7. `print()` in a stdio server**
- *Spot it:* the connection breaks.
- *Fix it:* log to stderr. ([SPEC25 transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports))

**8. Transport options on `MCPServer(...)`**
- *Spot it:* the option is ignored or rejected.
- *Fix it:* `host`, `port`, `streamable_http_path`, `stateless_http`, `json_response` go to `run()`. ([SDK run](https://py.sdk.modelcontextprotocol.io/run/)) The brief saw one story using `streamable_http_app(stateless_http=True)`; check the placement in the lab.

**9. A 5-second HTTP timeout cutting a long call**
- *Spot it:* a long tool fails with a timeout though the server is fine.
- *Fix it:* pass `timeout=` to a custom `httpx2.AsyncClient`. ([SDK transports](https://py.sdk.modelcontextprotocol.io/client/transports/))

**10. Trusting `requestState`**
- *Spot it:* state is plain text and drives authorization.
- *Fix it:* sign it and verify it. ([SPEC26 MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

**11. Treating roots as a security boundary**
- *Spot it:* a tool reads any path because a root was set.
- *Fix it:* validate paths in the tool. Roots are guidance. ([SPEC26 roots](https://modelcontextprotocol.io/specification/2026-07-28/client/roots))

### More mistakes (added 2026-11, deepening)

**12. Catching `NoBackChannelError` on the client**
- *Spot it:* your `except` never fires. In the team's code check the client saw a base `MCPError` with the back-channel message.
- *Fix it:* catch `MCPError` and read the text. `NoBackChannelError` is raised on the server side. ([SDK troubleshooting](https://py.sdk.modelcontextprotocol.io/troubleshooting/); code-check.md)

**13. MRTR retry fails with "Invalid or expired requestState"**
- *Spot it:* JSON-RPC `-32602`, reason `invalid_request_state`, server log `requestState rejected on tools/call: unknown key`. Happens with several workers, or after the 600 s TTL.
- *Fix it:* share `RequestStateSecurity(keys=[key])` on every instance. Retry within the TTL. ([SDK deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

**14. Inspecting or editing `requestState` on the client, or reusing the JSON-RPC `id`**
- *Spot it:* the server rejects the retry.
- *Fix it:* echo the state byte for byte. Use a new `id` for the retry. ([MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

**15. Treating decline or cancel as an error, or asking for a password in form mode**
- *Spot it:* the tool raises when the user says no. A form asks for a token.
- *Fix it:* handle `accept`, `decline`, `cancel` as normal outcomes. Use URL mode for credentials. ([elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation))

**16. A nested schema in elicitation**
- *Spot it:* the request fails before reaching the client (Python: nested models fail early).
- *Fix it:* use a flat object of string, number, boolean or enum. ([elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation))

**17. Tool list that changes after another call, or per connection**
- *Spot it:* a `connect_*` tool makes new tools appear.
- *Fix it:* always list the same tools. Pass a handle argument. ([SEP-2567](https://modelcontextprotocol.io/seps/2567-sessionless-mcp))

**18. Silent subscription gaps across replicas**
- *Spot it:* a client on replica B never hears an update published on replica A. No error.
- *Fix it:* a `SubscriptionBus` over real pub/sub. ([SDK subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/))

**19. Cleanup in `except`, or a `def` tool that never checks for cancel**
- *Spot it:* cancelled calls leave holds behind, or the tool runs to the end and its result is discarded.
- *Fix it:* clean up in `finally` (shield async cleanup with `anyio.move_on_after(5, shield=True)`). In a `def` tool call `anyio.from_thread.check_cancelled()`. ([SDK cancellation](https://py.sdk.modelcontextprotocol.io/handlers/cancellation/))

**20. Expecting to resume a broken stream**
- *Spot it:* code waits for `Last-Event-ID` replay.
- *Fix it:* re-issue the request with a new id. ([changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog))

**21. Using `cacheScope: "public"` as access control, or caching an MRTR retry**
- *Spot it:* one user sees another's list; stale answers after a retry.
- *Fix it:* use `"private"` unless the data is identical for all. Never cache results of retries. ([caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching))

---

## 9. Explain it back

Answer in your own words, without looking at the lesson. Vague answers will be challenged.

1. A tool runs for a minute. Describe how the server reports progress and how a Python client receives it. Name the token, the method, the rule for `progress`, and say what happens if the client passes no callback.
2. The same server runs over stdio and Streamable HTTP, in handshake mode and in modern mode. For sampling, say what works in each case and why. Then say why sampling is deprecated and what you would do instead, comparing who holds the key, who pays and who approves.
3. Explain what "the server holds no session state" means. What breaks behind a load balancer on the legacy path? What does not break on the 2026 path? How does `requestState` let a server ask for input with nothing in memory, and why must it be signed?

Added 2026-11, deepening:

4. Walk through one MRTR elicitation round: what the server returns, what the client sends back, which `id` rules apply, and what the three `action` values mean. Then explain what goes wrong with two workers and no shared key, and how to fix it.
5. Cancelling a slow tool: say what the client does over stdio and over Streamable HTTP, what the server should do, and what Python cleanup pattern to use. Why can a broken stream not be resumed in 2026-07-28?
6. Choose between MRTR, the tasks extension and a state handle for three jobs: a confirm-before-delete, a 20-minute export, and a shopping basket. Then say what `ttlMs` and `cacheScope` do, and why `cacheScope` is not access control.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Progress (2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress
- Progress (2025-06-18) — https://modelcontextprotocol.io/specification/2025-06-18/basic/utilities/progress
- Sampling (2026-07-28, deprecated) — https://modelcontextprotocol.io/specification/2026-07-28/client/sampling
- Sampling (2025-06-18) — https://modelcontextprotocol.io/specification/2025-06-18/client/sampling
- Roots (2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/client/roots
- Roots (2025-06-18) — https://modelcontextprotocol.io/specification/2025-06-18/client/roots
- Transports (2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/basic/transports
- Streamable HTTP (2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
- Transports (2025-06-18) — https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
- Patterns and Multi Round-Trip Requests — https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns and https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
- Python SDK home, Context, progress, sampling-and-roots, callbacks, protocol-versions, client transports, run, deploy, whats-new — https://py.sdk.modelcontextprotocol.io/ (pages under `/handlers/context/`, `/handlers/progress/`, `/handlers/sampling-and-roots/`, `/client/callbacks/`, `/protocol-versions/`, `/client/transports/`, `/run/`, `/run/deploy/`, `/whats-new/`)
- Official stories: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/streaming/server.py , .../streaming/client.py , .../sampling/server.py , .../sampling/client.py
- `mcp` on PyPI — https://pypi.org/project/mcp/

Added 2026-11, deepening:

- Changelog (all changes and SEP numbers) — https://modelcontextprotocol.io/specification/2026-07-28/changelog
- Spec overview — https://modelcontextprotocol.io/specification/2026-07-28/basic/index
- Elicitation — https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
- Cancellation — https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation
- Subscriptions — https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
- Logging — https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging
- Caching — https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
- Stdio transport (2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio
- Extensions overview — https://modelcontextprotocol.io/extensions/overview
- Tasks extension — https://modelcontextprotocol.io/extensions/tasks/overview , https://modelcontextprotocol.io/seps/2663-tasks-extension , https://github.com/modelcontextprotocol/ext-tasks
- SEP-2567 Sessionless MCP — https://modelcontextprotocol.io/seps/2567-sessionless-mcp
- Python SDK pages: `/handlers/multi-round-trip/`, `/handlers/elicitation/`, `/handlers/subscriptions/`, `/handlers/cancellation/`, `/handlers/logging/`, `/client/caching/`, `/client/subscriptions/`, `/run/opentelemetry/`, `/run/legacy-clients/`, `/troubleshooting/`, `/advanced/extensions/` under https://py.sdk.modelcontextprotocol.io/
- Official MRTR story — https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/mrtr/server.py ; tasks story folder — https://github.com/modelcontextprotocol/python-sdk/tree/main/examples/stories/tasks

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson was run by the content team. A separate team code check on 2026-11-27 (`code-check.md`, `mcp` 2.3.0) ran the lesson's original samples and they passed. The new MRTR client (Part 7) was written from summaries and has not been run.
- Several SDK pages were read only as summaries, so their wording is paraphrase. This includes every `Resolve`, `Elicit`, `Sample`, `RequestStateSecurity`, `SubscriptionBus`, `CacheHint` and extension name above. The `Sample(...)`/`Resolve(...)` resolver code was never seen.
- The `NoBackChannelError` import path was not found. The exact "Session not found" text comes from a summary.
- Not read: the exact tasks method shapes beyond the fields listed, `x-mcp-header`, the full `server/discover` result, the Versioning compatibility matrix, the `UnsupportedProtocolVersionError` data fields, OpenTelemetry MCP semantic conventions, the MCP Inspector pages, and the exception type a cancelled Python handler sees.
- The spec for 2025-11-25 was not opened; statements about it come from 2026-07-28 pages, the changelog and SDK pages.
- Current model ID for a real sampling callback was not re-checked.
- Claude Code's support for sampling, roots and progress was not checked.
- The brief's team advice names a `BuildAPI` build-system server; this lesson uses the `TicketAPI` server from the 5.3 lesson instead.
