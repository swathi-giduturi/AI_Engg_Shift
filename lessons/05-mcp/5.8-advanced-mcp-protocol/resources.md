# Resources: 5.8 Advanced MCP: sampling, roots, notifications, transports and state

Date researched: 2026-11-26. Deepened 2026-11-27 (all blocks marked "(added 2026-11, deepening)"; earlier text kept). Outcome: add progress notifications and one sampling call to the 5.3 server, run it over both transports, and explain what changes when the server holds no session state. Prerequisites: 5.4, 5.5. JD: R2, P1.

Reading note: pages were read through WebFetch (processed text). Several Python SDK pages (progress, sampling-and-roots, deploy, whats-new) were returned as summaries, not verbatim, so their wording is paraphrase. Code samples under section 3 were shown verbatim by the fetch tool unless stated.

Important: the MCP spec has two eras. Handshake era (up to 2025-11-25): `initialize`, optional `Mcp-Session-Id`, server may send requests. Modern era (2026-07-28): no handshake, no session, no server-initiated requests. Sampling and roots are DEPRECATED in 2026-07-28. The lesson must teach both eras and say so plainly.

Source short names:
- SPEC25 = https://modelcontextprotocol.io/specification/2025-06-18/ (pages: basic/utilities/progress, client/sampling, client/roots, basic/transports)
- SPEC26 = https://modelcontextprotocol.io/specification/2026-07-28/ (pages: basic/transports, basic/transports/streamable-http, basic/patterns, basic/patterns/progress, basic/patterns/mrtr, client/sampling, client/roots)
- PYSDK = https://py.sdk.modelcontextprotocol.io/

## 1. Key facts

1. Progress: a sender that wants updates puts a `progressToken` in the request `_meta`. The token MUST be a string or integer and MUST be unique across active requests. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress
2. A progress notification has method `notifications/progress` and params `progressToken`, `progress`, optional `total`, optional `message`. `progress` MUST increase with every notification, even if `total` is unknown. Values MAY be floats. Notifications MUST stop after completion, and MUST only reference tokens of an active request. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress
3. Progress is optional: the server MAY send none, MAY choose the frequency, MAY omit `total`. Both parties SHOULD rate limit to prevent flooding. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress
4. Direction differs by era. 2025-06-18: "Either side can send progress notifications". 2026-07-28: only the server MAY send them, for requests the client issued. https://modelcontextprotocol.io/specification/2025-06-18/basic/utilities/progress and https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress
5. Python server side: add a parameter typed `Context` to a tool (`from mcp.server.mcpserver import Context`); the SDK injects it per request and it never appears in the tool's input schema. Call `await ctx.report_progress(progress, total, message)`. https://py.sdk.modelcontextprotocol.io/handlers/context/
6. Python client side: pass `progress_callback=` to `client.call_tool(...)` (per call, not on the `Client` constructor). The callback is async and receives `progress`, `total`, `message`; `total` and `message` can be `None`. If no callback is passed, `report_progress` does nothing, so tools can report unconditionally. Over a real transport the callback may still run after `call_tool` returns. https://py.sdk.modelcontextprotocol.io/handlers/progress/ (summary) and https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/streaming/client.py (verbatim signature)
7. Official example call: `await ctx.report_progress(float(i), float(steps), f"step {i}/{steps}")` inside `async def countdown(steps: int, ctx: Context)`. https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/streaming/server.py (excerpt only; full file was not returned verbatim)
8. Sampling lets a server ask the client's model for a completion (`sampling/createMessage`) so the server needs no LLM API key. The client keeps control of model choice and permissions. https://modelcontextprotocol.io/specification/2025-06-18/client/sampling
9. Sampling request params: `messages` (each with `role` of "user" or "assistant" and `content`), `maxTokens` (required; client MUST respect it), optional `systemPrompt`, `temperature`, `stopSequences`, `metadata`, `modelPreferences`. The client MAY modify or ignore `systemPrompt`, `temperature`, `stopSequences`, `metadata`. https://modelcontextprotocol.io/specification/2026-07-28/client/sampling
10. `modelPreferences` has `hints` (substring model names, advisory, tried in order) and three 0 to 1 priorities: `costPriority` (higher prefers cheaper models), `speedPriority` (prefers faster), `intelligencePriority` (prefers more capable). The client makes the final model choice. https://modelcontextprotocol.io/specification/2026-07-28/client/sampling
11. Sampling result fields: `role`, `content`, `model`, `stopReason`. Defined `stopReason` values (non-exhaustive): `"endTurn"` (participant yields the turn), `"stopSequence"` (hit a requested stop sequence), `"maxTokens"` (token limit reached), `"toolUse"` (model wants to use tools). https://modelcontextprotocol.io/specification/2026-07-28/client/sampling
12. A client that supports sampling MUST declare the `sampling` capability (`sampling.tools` for tool-enabled sampling). Servers MUST NOT send tool-enabled sampling to a client without `sampling.tools`. There SHOULD always be a human in the loop able to deny sampling requests. https://modelcontextprotocol.io/specification/2026-07-28/client/sampling
13. Sampling and roots are DEPRECATED as of protocol 2026-07-28 (SEP-2577). They stay in the spec for at least twelve months. New work SHOULD NOT adopt sampling: call an LLM provider API directly instead. For roots, pass directories or files via tool parameters, resource URIs or server configuration. https://modelcontextprotocol.io/specification/2026-07-28/client/sampling and https://modelcontextprotocol.io/specification/2026-07-28/client/roots
14. Roots: the client tells the server which directories it considers relevant. A root has `uri` (MUST be a `file://` URI) and optional `name`. In 2026-07-28 roots are "informational guidance rather than an access-control mechanism"; the protocol does not enforce that servers stay inside them. https://modelcontextprotocol.io/specification/2026-07-28/client/roots
15. Roots in the 2025-06-18 era: server sends `roots/list`; client declares `roots` capability with `listChanged: true`; client MUST send `notifications/roots/list_changed` when roots change; if the client lacks roots the error is `-32601` (Method not found). https://modelcontextprotocol.io/specification/2025-06-18/client/roots
16. In 2026-07-28 the server cannot send its own requests. "Servers MUST NOT initiate JSON-RPC requests." A server that needs sampling, elicitation or roots returns an `InputRequiredResult` (`resultType: "input_required"`) with `inputRequests` (map of server-chosen keys to request objects) and optional `requestState`. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns and https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
17. Multi Round-Trip Requests (MRTR): the client retries the original request with `inputResponses` (keys match `inputRequests`) and echoes `requestState` exactly. The retry MUST use a different JSON-RPC `id`. Allowed only on `prompts/get`, `resources/read`, `tools/call`. The page says it works "without requiring a shared storage layer across server instances or requiring stateful load balancing". https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
18. `requestState` is opaque to the client and MUST be treated by the server as attacker-controlled input. If it influences authorization, resource access or business logic, the server MUST protect its integrity (HMAC or AEAD) and reject state that fails verification. Servers SHOULD put principal, short expiry and a request identifier inside it. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
19. Transports: two standard ones, stdio and Streamable HTTP. (2024-11-05 HTTP+SSE is deprecated; new code SHOULD NOT adopt it.) Protocol semantics are identical on every transport. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports and https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
20. stdio: client launches the server as a subprocess; newline-delimited JSON-RPC on stdin/stdout; the server MUST NOT write anything but valid MCP messages to stdout; it MAY log to stderr. https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
21. Streamable HTTP, 2026-07-28: one MCP endpoint that accepts POST (example `https://example.com/mcp`). Each JSON-RPC message is its own POST. Client MUST send `Accept` listing both `application/json` and `text/event-stream`. The server answers a request with one JSON object or an SSE stream scoped to that request; the client MUST support both. Notifications get `202 Accepted`. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
22. 2026-07-28 Streamable HTTP request headers: `MCP-Protocol-Version` (MUST match `_meta` `io.modelcontextprotocol/protocolVersion`), `Mcp-Method` (all requests), `Mcp-Name` (for `tools/call`, `resources/read`, `prompts/get`). A mismatch returns `400` with JSON-RPC error `-32020` (`HeaderMismatch`). https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
23. In an SSE response stream the server MAY send `notifications/progress` and `notifications/message` before the final response; they MUST relate to the originating request and flow only on that request's stream. The server MUST NOT send independent requests on it. Closing the SSE stream is itself cancellation. Servers SHOULD send `X-Accel-Buffering: no`. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
24. State: 2026-07-28 removed protocol-level sessions, the GET stream endpoint and `Last-Event-ID` resumability. A server that only supports 2026-07-28 SHOULD answer GET or DELETE with `405`, ignore `Mcp-Session-Id` and not mint or echo session IDs. Each request carries protocol version, client info and capabilities in `_meta` (`io.modelcontextprotocol/protocolVersion`, `clientInfo`, `clientCapabilities`). https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
25. 2025-06-18 session model (for contrast): a server MAY return an `Mcp-Session-Id` header on the `InitializeResult` response; if it did, the client MUST send it on every later request; the server MAY end the session and then MUST answer that ID with `404`; on `404` the client MUST start a new `InitializeRequest`; the client SHOULD send HTTP DELETE to end the session. Servers must validate the `Origin` header and SHOULD bind to 127.0.0.1 locally. https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
26. Python SDK 2.x serves both eras from one server. On the 2026 path there is no `Mcp-Session-Id`, any replica can answer, no sticky sessions. On 2025-11-25 and earlier the default keeps the session in one worker's memory, so a load balancer needs sticky sessions or follow-ups fail with "Session not found". https://py.sdk.modelcontextprotocol.io/whats-new/ and https://py.sdk.modelcontextprotocol.io/run/deploy/ (summaries)
27. `stateless_http=True` (legacy path): no sessions, a new transport per request, no stickiness needed; the cost is losing the server-to-client channel (sampling, elicitation, roots listing) and resumability. In the SDK, `ctx.elicit()` and `ctx.session.create_message()` raise `NoBackChannelError` on 2026 connections (and in `json_response=True` mode, where progress and per-call log messages are also dropped). https://py.sdk.modelcontextprotocol.io/run/deploy/ , https://py.sdk.modelcontextprotocol.io/whats-new/ and https://py.sdk.modelcontextprotocol.io/run/
28. Python run: `mcp.run()` defaults to `stdio`; `mcp.run(transport="streamable-http", port=3001)` serves `http://127.0.0.1:3001/mcp`. Transport options (`host`, `port`, `streamable_http_path`, `stateless_http`, `json_response`) go to `run()`, not `MCPServer(...)`. Defaults: host `127.0.0.1`, port `8000`, path `/mcp`. `sse` is legacy. https://py.sdk.modelcontextprotocol.io/run/
29. Python client picks transport from the argument to `Client`: a URL string means Streamable HTTP; a `StdioServerParameters` launches a subprocess; a server object connects in memory. Nothing connects until `async with`. https://py.sdk.modelcontextprotocol.io/client/transports/
30. Python client negotiation `mode=`: `"auto"` (default; sends `server/discover`, falls back to `initialize` for older servers; `client.protocol_version` shows the result), `"legacy"` (skips the probe, runs `initialize`), or a version pin such as `"2026-07-28"`. The page says to use `mode="legacy"` when you pass a `sampling_callback`, an `elicitation_callback` or a `message_handler`. https://py.sdk.modelcontextprotocol.io/protocol-versions/
31. Client sampling callback: `async (context: ClientRequestContext, params: CreateMessageRequestParams) -> CreateMessageResult`; registering it declares the `sampling` capability; it may return `ErrorData(...)` to refuse. `list_roots_callback` returns `ListRootsResult(roots=[Root(uri=..., name=...)])`. https://py.sdk.modelcontextprotocol.io/client/callbacks/ (summary)

### 1b. Deepening additions (added 2026-11, deepening)

Source short names for this block: CHANGELOG = https://modelcontextprotocol.io/specification/2026-07-28/changelog ; MRTR = https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr ; BASIC = https://modelcontextprotocol.io/specification/2026-07-28/basic/index . Python SDK pages (py.sdk.modelcontextprotocol.io) were again returned as summaries by the fetch tool, so their wording is paraphrase; exact names are as the summaries gave them.

#### Elicitation (added 2026-11, deepening)

D1. Elicitation is NOT deprecated in 2026-07-28 (the overview lists elicitation as a client feature; sampling, roots and logging are the deprecated ones). Two modes: `form` (in-band structured data, exposed to the client) and `url` (out-of-band; data other than the URL is not exposed to the client). https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation and https://modelcontextprotocol.io/specification/2026-07-28/basic/index
D2. In 2026-07-28 the server asks by returning an `InputRequiredResult` whose `inputRequests` holds an `elicitation/create` request; the answer comes back inside `inputResponses` on the retried request. https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
D3. Capability: the client declares `elicitation` in `_meta.io.modelcontextprotocol/clientCapabilities` on each request, with `form` and/or `url`. An empty `elicitation: {}` equals `{ "form": {} }`. Servers MUST NOT send a mode the client did not declare. https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
D4. Request params: `mode` ("form" or "url"; optional for form, defaults to "form") and `message` always; form adds `requestedSchema`; url adds `url`. https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
D5. `requestedSchema` is limited to a flat object whose properties are string, number/integer, boolean or enum; the only arrays allowed are multi-select enums; no nesting. String formats supported: `email`, `uri`, `date`, `date-time`. Enums may use `enum` or `oneOf`/`anyOf` with `const` and `title`. https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
D6. Result `action` has three values. `accept`: user approved and submitted (form: `content` holds data matching the schema; url: `content` omitted). `decline`: user explicitly refused. `cancel`: user dismissed without choosing (closed dialog, pressed Escape, browser failed to load). Servers must handle all three; decline and cancel are normal outcomes, not errors. https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
D7. URL mode: `action: "accept"` means consent to open the URL, not that the interaction finished. On retry the server decides from the echoed `requestState` (or its own store) whether the out-of-band step completed, and returns either the final result or another `InputRequiredResult`. `notifications/elicitation/complete` and the `elicitationId` field were REMOVED in 2026-07-28; servers needing correlation put their own identifier in `requestState`. https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation and CHANGELOG
D8. Security MUSTs: servers MUST NOT use form mode for passwords, API keys, access tokens or payment credentials (use URL mode); servers MUST bind elicitation requests to client and user identity; a URL MUST NOT carry sensitive user data or be pre-authenticated; clients MUST show the full URL, MUST NOT pre-fetch it, MUST NOT open it without explicit consent. URL mode is not for authorizing the MCP client to the MCP server. https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
D9. Phishing rule for URL mode: the server MUST verify that the user who opens the URL is the user for whom the elicitation was generated (page example: compare the `sub` claim with a session cookie on a "connect" URL on the server's own domain). https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
D10. Error code `-32042` (URL elicitation required) is 2025-11-25 only; 2026-07-28 implementations MUST NOT emit it. https://modelcontextprotocol.io/specification/2026-07-28/basic/index
D11. Python SDK: preferred server form is a resolver, `Annotated[T, Resolve(fn)]`, where `fn` returns a value or `Elicit(...)`; the tool can take `ElicitationResult[Model]` and `match` on accept, decline, cancel. The resolver works on every connection and its parameter is not in the tool's input schema. In the tool body `ctx.elicit(message, schema=Model)` and `ctx.elicit_url(message, url, elicitation_id)` are server-to-client requests and work only on legacy (2025-11-25 and earlier) connections. Schema fields must be flat `str`, `int`, `float`, `bool` or `Literal` of strings; nested models fail before reaching the client. Client: `elicitation_callback=` on `Client(...)`; it returns `ElicitResult(action=..., content=...)` or `ErrorData(...)`; registering it declares the capability; without it the error is "Elicitation not supported." https://py.sdk.modelcontextprotocol.io/handlers/elicitation/ and https://py.sdk.modelcontextprotocol.io/client/callbacks/ (summaries)

#### Multi Round-Trip Requests built end to end (added 2026-11, deepening)

D12. Flow: (1) client sends request; (2) server answers `resultType: "input_required"` with `inputRequests` and/or `requestState`; (3) client gathers input and RETRIES the same request with `inputResponses` and the echoed `requestState`; (4) server returns the final result. Each leg is an independent client request; the server handling the retry needs nothing beyond what is in the retry. MRTR
D13. Types: `InputRequests` = map of server-chosen string keys to `ElicitRequest`, `CreateMessageRequest` or `ListRootsRequest` (only these three). `InputResponses` = map with the same keys to `ElicitResult`, `CreateMessageResult` or `ListRootsResult`. MRTR
D14. Server rules: every `InputRequiredResult` MUST carry at least one of `inputRequests` or `requestState`; keys MUST be unique within the request; server MUST NOT send a request type the client did not declare in its capabilities; server MUST NOT assume the client will answer or retry, and MAY return `InputRequiredResult` again on later attempts. MRTR
D15. Client rules: if `inputRequests` is present the client MUST build the inputs before retrying (without it, it MAY retry at once); MUST echo `requestState` exactly and MUST NOT inspect, parse or modify it; MUST NOT send a `requestState` if none was given; the retry MUST use a different JSON-RPC `id`; both fields affect only the retry, not parallel requests. MRTR
D16. Error handling: validate `InputResponses`; protocol errors return a JSON-RPC error; unexpected extra keys SHOULD be ignored; if needed answers are missing the server SHOULD send a new `InputRequiredResult` asking again instead of an error. MRTR
D17. `requestState` security: attacker-controlled; protect integrity (HMAC or AEAD) if it affects authorization, resource access or business logic; reject failures. To limit replay put in the sealed payload the authenticated principal, a short TTL and an identifier of the originating request (method plus digest of salient params). These do NOT guarantee single use: one-time redemptions MUST be enforced server-side. MRTR
D18. Python server (verified verbatim story, section 3 sample E): a tool returns `str | InputRequiredResult`; reads `ctx.input_responses` (None on first call) and `ctx.request_state`; builds `ElicitRequest(params=ElicitRequestFormParams(message=..., requested_schema=...))` and returns `InputRequiredResult(input_requests={"confirm": ask}, request_state="awaiting-confirm")`. The story comment says the boundary seals the plaintext `request_state` on the way out and unseals the echo on retry. https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/mrtr/server.py
D19. Python sealing: `MCPServer` seals `request_state` by default with a per-process key (`os.urandom(32)`). With more than one worker/instance a retry landing elsewhere fails with JSON-RPC `-32602`, message "Invalid or expired requestState", reason `invalid_request_state`; the server logs `requestState rejected on tools/call: unknown key`. Fix: `request_state_security=RequestStateSecurity(keys=[key])` on every instance (at least 32 bytes; `keys[0]` seals, all listed keys unseal; same server name on every instance, or `audience="..."`); per-round `ttl` default 600 s; key generator `python -c "import secrets; print(secrets.token_hex(32))"`. https://py.sdk.modelcontextprotocol.io/run/deploy/ and https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/ (summaries)
D20. Python client: `Client` runs the retry loop automatically when `elicitation_callback`, `sampling_callback` or `list_roots_callback` is registered (default cap `input_required_max_rounds=10`). For manual control call `session.call_tool(..., allow_input_required=True)` and keep `request_state` yourself. Returning `InputRequiredResult` on a pre-2026 session raises `-32603`. https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/ and https://py.sdk.modelcontextprotocol.io/client/callbacks/ (summaries; the story client was also summarised, not seen verbatim)
D21. Sampling through MRTR in Python (closes the old open question): a resolver returns `Sample(messages, max_tokens=...)`, the tool receives the client's `CreateMessageResult`; passing `tools`/`tool_choice` changes the result to `CreateMessageResultWithTools`; client without `sampling` capability gives error `-32021`; on 2026-07-28 the request must be built only from the tool's arguments and other stable data; on 2025-11-25 it is a standalone request; avoid `include_context` other than `"none"`. The deprecated `ctx.session.create_message()` is the direct form. https://py.sdk.modelcontextprotocol.io/handlers/sampling-and-roots/ (summary; the tutorial code file was summarised, not seen verbatim)
D22. How the docs resolve the earlier `mode="legacy"` doubt: `legacy` is needed for server-initiated REQUESTS (push-style), because there is no handshake-era session at 2026-07-28; on a 2026 session the same callbacks answer entries inside an `InputRequiredResult`. So with `mode="auto"` against a 2026 server, registered callbacks are driven by the MRTR loop. This is a reading of two summaries; not run. https://py.sdk.modelcontextprotocol.io/protocol-versions/ and https://py.sdk.modelcontextprotocol.io/client/callbacks/

#### Tasks extension (added 2026-11, deepening)

D23. Tasks left the core protocol: in 2026-07-28 they are an official extension, identifier `io.modelcontextprotocol/tasks`; stage on the extensions page: "Beta, to Core". The redesign replaced blocking `tasks/result` with polling `tasks/get`, added `tasks/update` (client sends input), removed `tasks/list`, and lets servers return a task handle unsolicited. CHANGELOG, https://modelcontextprotocol.io/extensions/overview and https://modelcontextprotocol.io/extensions/tasks/overview
D24. Negotiation: client puts `io.modelcontextprotocol/tasks: {}` under `extensions` in `_meta.io.modelcontextprotocol/clientCapabilities` on each request; server lists it in `server/discover` capabilities. Server MUST NOT return a task to a client that did not declare it (if it cannot serve without one it returns `-32021` with `data.requiredCapabilities`). The server alone decides per request; the client must handle either a normal result or a task. Only `tools/call` supports tasks. https://modelcontextprotocol.io/seps/2663-tasks-extension and https://modelcontextprotocol.io/extensions/tasks/overview
D25. Task creation result: `CreateTaskResult` with `resultType: "task"` and fields `taskId`, `status`, optional `statusMessage`, `createdAt`, `lastUpdatedAt` (ISO 8601), `ttlMs` (integer or null for unlimited), optional `pollIntervalMs` (clients SHOULD honor). The task must be durably created before the response is sent. https://modelcontextprotocol.io/seps/2663-tasks-extension and https://modelcontextprotocol.io/extensions/tasks/overview (note: the SEP page says it is a historical record; the overview page is the current guide)
D26. Task statuses: `working` (in progress), `input_required` (needs client input; `tasks/get` returns `inputRequests`), `completed` (`result` holds what the request would have returned; includes tool results with `isError: true`), `failed` (JSON-RPC error in `error`), `cancelled`. `completed`, `failed`, `cancelled` are terminal. https://modelcontextprotocol.io/seps/2663-tasks-extension and https://modelcontextprotocol.io/extensions/tasks/overview
D27. Methods: `tasks/get` (poll), `tasks/update` (send `inputResponses` keyed to outstanding `inputRequests`; ack with empty result; ignore unknown or already-satisfied keys), `tasks/cancel` (cooperative: ack, honor when possible; the task may still reach another terminal status). Optional push: `notifications/tasks` carrying full task state, opted into through `subscriptions/listen`; polling is the default. https://modelcontextprotocol.io/extensions/tasks/overview
D28. Why tasks instead of blocking: no long-lived connections, the task ID survives client disconnect/restart (clients should persist task IDs), status visibility, mid-flight input without server-to-client requests. https://modelcontextprotocol.io/extensions/tasks/overview
D29. SDK status: the Python SDK v2 does NOT implement the tasks extension yet (the old experimental Tasks API was removed from v2); its `examples/stories/tasks` README says the feature is deferred. The ext-tasks repo lists one SDK: TypeScript `@modelcontextprotocol/ext-tasks`. https://py.sdk.modelcontextprotocol.io/whats-new/ , https://github.com/modelcontextprotocol/python-sdk/tree/main/examples/stories/tasks , https://github.com/modelcontextprotocol/ext-tasks (summaries)

#### Extensions mechanism (added 2026-11, deepening)

D30. Extension identifier format `{vendor-prefix}/{extension-name}` (e.g. `io.modelcontextprotocol/oauth-client-credentials`); official ones use `io.modelcontextprotocol`; third parties should use a reversed domain they own (e.g. `com.example/my-extension`). `extensions` is a field in `ClientCapabilities` and `ServerCapabilities` as of 2026-07-28. https://modelcontextprotocol.io/extensions/overview and CHANGELOG
D31. Negotiation: client sends `extensions` in `_meta["io.modelcontextprotocol/clientCapabilities"]` on every request; server advertises in the `server/discover` result `capabilities.extensions`. Each extension defines its own settings object (empty object = no settings). For 2025-11-25 and earlier, extensions ride `params.capabilities.extensions` in `initialize`; the field is not in those published schemas. https://modelcontextprotocol.io/extensions/overview
D32. Lifecycle stages: Experimental (any change, no notice), Beta (breaking changes rare), Stable (changes only with a new core revision). Extensions are always disabled by default and need explicit opt-in. A breaking change may add or bump a `revision` string in the settings; a peer that sees an unknown `revision` should not enable the extension. If one side lacks the extension, the other should fall back to core behavior or reject if the extension is mandatory. https://modelcontextprotocol.io/extensions/overview
D33. Python: server `MCPServer("demo", extensions=[Apps()])`; custom ones subclass `Extension` with `identifier` and optional `settings()`; client `Client(url, extensions=[advertise("com.example/search")])` or a `ClientExtension` subclass. Fixed at construction (no `add_extension`); `require_client_extension(ctx, ...)` returns `-32021` when the client did not declare it; `io.modelcontextprotocol/*` reserved. https://py.sdk.modelcontextprotocol.io/advanced/extensions/ (summary)

#### Cancellation, timeouts and no resumability (added 2026-11, deepening)

D34. Client cancels with `notifications/cancelled` params `requestId` and optional `reason`. stdio: the client MUST send it (no per-request stream). Streamable HTTP: closing the SSE response stream IS the cancellation; the server MUST treat a client disconnect as cancellation and no `notifications/cancelled` is needed. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation
D35. Server on cancel: SHOULD stop processing, free resources, send no response for it (stdio: MUST NOT send further messages for it). Server MAY ignore unknown, finished or uncancellable requests. Race with completion is expected; both sides MUST handle it; client SHOULD ignore a late response. Invalid cancellations are ignored. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation and https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio
D36. Timeouts: implementations SHOULD set a timeout on every request and cancel on expiry, configurable per request; MAY reset the clock on a progress notification but SHOULD enforce a maximum regardless. Servers send `notifications/cancelled` ONLY to tear down a `subscriptions/listen` stream. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation
D37. No resumability: 2026-07-28 removed `Last-Event-ID` and SSE event ids. A broken response stream loses the in-flight request and the client MUST re-issue it as a new request with a new id. stdio: if the server dies the client SHOULD restart it and retry lost requests, and re-send `subscriptions/listen`. stdio shutdown: client closes stdin, waits, then SIGTERM then SIGKILL; servers SHOULD exit when stdin closes. CHANGELOG and https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio
D38. Python tool cleanup: use `finally` (not `except`) so cancellation keeps propagating; async cleanup needs a shield: `with anyio.move_on_after(5, shield=True): await release_hold(title)`. A plain `def` tool must poll `anyio.from_thread.check_cancelled()` between units of work; otherwise it runs to the end and its result is discarded. Client gives up by cancelling the task awaiting `call_tool` or by `read_timeout_seconds`. The handler is NOT told of cancellation with `json_response=True` on a 2026-07-28 connection, or `stateless_http=True` on a legacy connection. The page does not name the exception type. https://py.sdk.modelcontextprotocol.io/handlers/cancellation/ (summary)

#### Per-request log level and the Logging deprecation (added 2026-11, deepening)

D39. Logging is DEPRECATED in 2026-07-28 along with roots and sampling (SEP-2577); it stays for at least twelve months; migrate to `stderr` on stdio or OpenTelemetry. `logging/setLevel`, `ping` and `notifications/roots/list_changed` were REMOVED. CHANGELOG and https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging
D40. Per-request level: the client puts `io.modelcontextprotocol/logLevel` in the request `_meta`. The server MUST NOT emit `notifications/message` for a request without it; if present it MAY send messages at or above that level, only on that request's own response stream before the final response (never on a `subscriptions/listen` stream). Unrecognized level: SHOULD reject with `-32602`. Server declares the `logging` capability. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging
D41. Levels (RFC 5424): `debug`, `info`, `notice`, `warning`, `error`, `critical`, `alert`, `emergency` (increasing severity; `debug` = detailed debugging, `emergency` = system unusable). `notifications/message` params: `level`, optional `logger`, `data`. Log messages MUST NOT contain credentials, PII or exploitable internals. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging
D42. Python: the SDK logging page documents only stdlib logging (`logging.getLogger(__name__)`, output to stderr, `MCPServer(..., log_level="DEBUG")`, default "INFO"); never use `print()` on stdio. Client side, 2026 connections: pass `log_level` to `Client(...)` and use `logging_callback` (from the callbacks page summary; `LoggingMessageNotificationParams` has `level`, `logger`, `data`). I did not see `ctx.info()` documented. https://py.sdk.modelcontextprotocol.io/handlers/logging/ and https://py.sdk.modelcontextprotocol.io/client/callbacks/ (summaries)

#### subscriptions/listen built and consumed (added 2026-11, deepening)

D43. `subscriptions/listen` replaces the HTTP GET endpoint and `resources/subscribe`/`unsubscribe`: one long-lived request whose response is an open stream. Params `notifications` filter, all optional: `toolsListChanged` (bool), `promptsListChanged` (bool), `resourcesListChanged` (bool), `resourceSubscriptions` (array of URIs). The server MUST NOT send types not requested. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
D44. First message MUST be `notifications/subscriptions/acknowledged` with `_meta["io.modelcontextprotocol/subscriptionId"]` and the subset of filters the server honors (unsupported types omitted); the client SHOULD compare with what it asked for. Every later notification carries the same `subscriptionId`, which equals the JSON-RPC id of the listen request; multiple concurrent subscriptions are allowed; on stdio the client MUST use the id to demultiplex. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
D45. Ending: client closes the SSE stream (HTTP) or sends `notifications/cancelled` for the listen request id (stdio); server SHOULD send a normal `subscriptions/listen` result (`resultType: "complete"`) then close (graceful); a close without that result is an abrupt drop and the client MAY reconnect. On stdio reconnect the client MUST re-send `subscriptions/listen` because the server keeps no subscription state. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
D46. Request-scoped notifications (`notifications/progress`, `notifications/message`) stay on the stream of their own request, not on the listen stream. https://modelcontextprotocol.io/specification/2026-07-28/changelog
D47. Python server: `await ctx.notify_resource_updated(uri)`, `ctx.notify_tools_changed()`, `ctx.notify_prompts_changed()`, `ctx.notify_resources_changed()` reach `subscriptions/listen` streams; `ctx.session.send_resource_updated(uri)` is the 2025 path for clients that called `resources/subscribe`. URIs match as exact strings. Events are cues, not payloads (client refetches). No replay; no subscribers = no-op. Default `InMemorySubscriptionBus` is per process, so with several replicas a publish on one never reaches a stream on another and nothing errors; implement the two-method `SubscriptionBus` protocol (`publish`, `subscribe`) over real pub/sub and pass `MCPServer(..., subscriptions=bus)`. `subscriptions=False` makes `subscriptions/listen` return Method not found. With no middleware any caller can watch any URI; access is decided once when the stream opens. https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/ and https://py.sdk.modelcontextprotocol.io/run/deploy/ (summaries)
D48. Python client: `async with client.listen(tools_list_changed=True, resource_subscriptions=[URI]) as sub:` then `async for event in sub`. `sub.honored` (acknowledged filter), `sub.subscription_id`; events `ToolsListChanged`, `PromptsListChanged`, `ResourcesListChanged`, `ResourceUpdated(uri=...)` from `mcp.client.subscriptions`. Graceful close ends the loop; abrupt drop raises `SubscriptionLost`; `ListenNotSupportedError` on pre-2026 connections; backlog limit 1024 unconsumed events (then `SubscriptionLost`); identical unconsumed events coalesce; no unsubscribe call (leave the `async with`). Refetch with `client.read_resource(uri)` / `client.list_tools()`. https://py.sdk.modelcontextprotocol.io/client/subscriptions/ (summary)

#### Server-minted state handles and statelessness (added 2026-11, deepening)

D49. BASIC says MCP is a stateless protocol: servers MUST NOT rely on prior requests on the same connection for capabilities, version or client identity; SHOULD NOT require the same connection or process for related operations; clients SHOULD NOT use one task/thread/conversation as the lifetime of the stdio process; state spanning requests MUST be referenced by an explicit identifier the client passes on each request. An open stdio process is not a session. https://modelcontextprotocol.io/specification/2026-07-28/basic/index
D50. State handles (SEP-2567, Final): no protocol construct, no schema; it is a tool-design pattern. A creation tool returns an id (example `create_basket()` returns `structuredContent: {"basket_id": "bsk_a1b2c3"}`), later tools take it as an ordinary argument (`add_item(basket_id, ...)`). `tools/list`, `resources/list`, `prompts/list` may no longer vary per connection or as a side effect of other calls (the old `connect_database` makes `query` appear pattern is no longer allowed: expose `query` always and take a `connection_id`). https://modelcontextprotocol.io/seps/2567-sessionless-mcp and CHANGELOG
D51. SEP-2567 handle guidance (explicitly non-normative): opaque ids; validate `(handle, auth_context)` on every call; unauthenticated servers need at least 128 bits of secure randomness plus a bounded lifetime; document durability in the `create_*` tool description; expired handles return a clear "expired" error; creation takes parameters; offer `destroy_*` and `list_*`. Client duty: keep the handle through context compaction. https://modelcontextprotocol.io/seps/2567-sessionless-mcp
D52. The 2026-07-28 wire view of a request (verbatim from the extensions page): `tools/call` with `params._meta` containing `io.modelcontextprotocol/protocolVersion: "2026-07-28"`, `io.modelcontextprotocol/clientCapabilities`, `io.modelcontextprotocol/clientInfo`. Required per request: `protocolVersion` and `clientCapabilities`; a request missing one is rejected `-32602` (HTTP 400). Missing capability: `MissingRequiredClientCapabilityError` `-32021` with `data.requiredCapabilities`. Other codes: `HeaderMismatch` `-32020`, `UnsupportedProtocolVersion` `-32022`. Codes `-32020` to `-32099` are reserved for the spec. https://modelcontextprotocol.io/extensions/overview and BASIC
D53. Every result carries a required `resultType`: `"complete"` (final), `"input_required"` (MRTR interim); extensions may add values (tasks adds `"task"`); an absent value from an older server MUST be treated as `"complete"`; an unrecognized value MUST be treated as invalid. BASIC

#### OpenTelemetry trace context in _meta (added 2026-11, deepening)

D54. `traceparent`, `tracestate`, `baggage` are reserved `_meta` keys (an exception to the prefix rule) for OpenTelemetry propagation; values MUST follow W3C Trace Context and W3C Baggage. Example: `"traceparent": "00-0af7651916cd43dd8448eb211c80319c-00f067aa0ba902b7-01"` inside `params._meta` of a `tools/call`. Introduced by SEP-414; references the OpenTelemetry semantic conventions for MCP. BASIC and CHANGELOG
D55. Python SDK: one `SERVER` span per inbound message, named method plus target (`tools/call search_books`, `tools/list`); attributes `mcp.method.name`, `mcp.protocol.version`, `jsonrpc.request.id` (requests only), `gen_ai.operation.name` = `"execute_tool"` and `gen_ai.tool.name` on `tools/call`, `gen_ai.prompt.name` on `prompts/get`; raising handler or `is_error=True` marks the span error. Client injects, server extracts trace context automatically when both run the SDK. Only `opentelemetry-api` is a dependency; spans are no-ops without an SDK/exporter. https://py.sdk.modelcontextprotocol.io/run/opentelemetry/ (summary)

#### Caching hints ttlMs and cacheScope (added 2026-11, deepening)

D56. Servers MUST include `ttlMs` and `cacheScope` on `resultType: "complete"` results of `server/discover`, `tools/list`, `prompts/list`, `resources/list`, `resources/templates/list`, `resources/read`. `input_required` results are not cacheable; results of an MRTR retry (carrying `inputResponses` or `requestState`) MUST NOT be cached. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
D57. `ttlMs`: integer ms, server MUST give a value `>= 0`; `0` = immediately stale; absent = treat as 0; negative = treat as 0; fresh while `now < t_received + ttlMs`; it is a hint, like HTTP `max-age`, not a guarantee. Clients SHOULD NOT turn TTL into a polling loop (if they poll, MUST use jitter and backoff). MAY serve stale on refetch errors. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
D58. `cacheScope`: `"public"` (no user-specific data; shared caches may serve it to any user) or `"private"` (same authorization context only; caches MUST NOT be shared across contexts, e.g. different access tokens). All pages of one list MUST share the same `cacheScope`; each page has its own TTL. Servers MUST NOT rely on `cacheScope` for access control. A `list_changed` or `resources/updated` notification invalidates a fresh cached entry. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
D59. Servers SHOULD return `tools/list` in a deterministic order so client caches and LLM prompt caches hit more often. CHANGELOG
D60. Python: server `cache_hints={"tools/list": CacheHint(ttl_ms=60_000, scope="public"), "resources/read": CacheHint(ttl_ms=5_000)}` on `MCPServer`/`Server` (defaults `ttlMs: 0`, `cacheScope: "private"`); client `Client(url, cache=CacheConfig(default_ttl_ms=5_000))`, per-call `cache_mode` of `"use"`, `"refresh"` or `"bypass"`; `cache=None` disables. Limits: no stale-if-error, no background refresh, no request coalescing; `server/discover`, continuation pages and MRTR reads never cached; exact-URI eviction only; TTL clamped to 24 h (`MAX_TTL_MS`); `partition` must come from a verified credential. https://py.sdk.modelcontextprotocol.io/client/caching/ (summary)

#### Corrections and clarifications to earlier facts (added 2026-11, deepening)

D61. Fact 13 says sampling and roots are deprecated; the changelog also deprecates Logging (see D39) and the `includeContext` values `"thisServer"` and `"allServers"`. Fact 15 (`notifications/roots/list_changed`) is 2025-era only: the notification is removed in 2026-07-28. https://modelcontextprotocol.io/specification/2026-07-28/changelog
D62. `stateless_http` placement: the Run page lists it among `run()` options ("a fresh transport per request, no session tracking"); the Serving legacy clients page shows `app = mcp.streamable_http_app(stateless_http=True)`. Both are documented; the flag only affects legacy (2025-era) traffic, because routing on the `MCP-Protocol-Version` header happens first. https://py.sdk.modelcontextprotocol.io/run/ and https://py.sdk.modelcontextprotocol.io/run/legacy-clients/ (summaries)
D63. `NoBackChannelError` is now confirmed by three SDK pages. Message: "Cannot send 'elicitation/create': this transport context has no back-channel for server-initiated requests." Raised server-side on any 2026-07-28 connection, on a legacy connection to a `stateless_http=True` server, and on a legacy connection to a `json_response=True` server. The client sees only a base `MCPError`, not an `is_error` tool result. Notifications on such connections are silently dropped, no error. Import path still not seen. https://py.sdk.modelcontextprotocol.io/troubleshooting/ and https://py.sdk.modelcontextprotocol.io/run/legacy-clients/ (summaries)
D64. Legacy session limits (Python): `session_idle_timeout` default 1800 s, `max_sessions` default 10 000 (over it: `503 Too many open sessions`, JSON-RPC `-32603`); unknown session id gives `404 Session not found`, server log `Rejected request with unknown or expired session ID: <id>`; fix is to leave the `async with Client(...)` and enter a new one. https://py.sdk.modelcontextprotocol.io/run/legacy-clients/ and https://py.sdk.modelcontextprotocol.io/troubleshooting/ (summaries)

## 2. Setup facts

- Package: `mcp` (PyPI). Install `uv add "mcp[cli]"` or `pip install "mcp[cli]"`; the `cli` extra adds the `mcp` command (`mcp dev`, `mcp run`, `mcp install`). https://pypi.org/project/mcp/
- Python: PyPI page says 3.10 or later; the SDK home page says "Python 3.11+". Use 3.11 or later. https://pypi.org/project/mcp/ and https://py.sdk.modelcontextprotocol.io/
- The build-server quickstart requires "Python MCP SDK 2.0.0 or higher". Imports used by this topic: `from mcp.server import MCPServer`, `from mcp.server.mcpserver import Context`, `from mcp import Client, StdioServerParameters`. https://modelcontextprotocol.io/docs/develop/build-server (from the 5.3 brief) and https://py.sdk.modelcontextprotocol.io/handlers/context/ and https://py.sdk.modelcontextprotocol.io/client/transports/
- Sampling client imports (official story): `from mcp.client import Client, ClientRequestContext` and `from mcp.types import CreateMessageRequestParams, CreateMessageResult, TextContent`. https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/sampling/client.py
- Server-side sampling imports (official story): `from mcp.types import SamplingMessage, TextContent`. https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/sampling/server.py
- Run the server over stdio: `uv run server.py` (default transport); over HTTP: `mcp.run(transport="streamable-http", port=3001)` then connect to `http://127.0.0.1:3001/mcp`. https://py.sdk.modelcontextprotocol.io/run/
- stdio child process does not inherit your full environment; use `env=` on `StdioServerParameters`. https://py.sdk.modelcontextprotocol.io/client/transports/
- An HTTP client with no explicit timeout uses httpx2's 5-second default, which can cut off long tool calls; for a custom `httpx2.AsyncClient` pass `timeout=`. https://py.sdk.modelcontextprotocol.io/client/transports/
- Cost and account: none needed if the sampling callback returns a canned `CreateMessageResult` (as the official story does). If the callback calls a real model, an Anthropic API key and credits are needed (see 2.2 and 5.5 for `ANTHROPIC_API_KEY`). No other environment variable is required.
- For an Inspector (optional): `uv run mcp dev server.py` needs `npx` (from the 5.3 brief; source https://py.sdk.modelcontextprotocol.io/).

### Setup additions (added 2026-11, deepening)

- No new package is needed for MRTR, elicitation, subscriptions, caching or extensions: all are in `mcp` 2.x. https://py.sdk.modelcontextprotocol.io/whats-new/ (summary)
- Optional tracing export: `uv add opentelemetry-sdk opentelemetry-exporter-otlp` (only `opentelemetry-api` is built in; without an exporter spans are no-ops). Logfire alternative: `pip install logfire` then `logfire.configure()`. https://py.sdk.modelcontextprotocol.io/run/opentelemetry/ (summary)
- Key for sealed `requestState` shared across instances: `python -c "import secrets; print(secrets.token_hex(32))"` (at least 32 bytes). https://py.sdk.modelcontextprotocol.io/run/deploy/ (summary)
- Several workers: the SDK has no `workers=` option; use `uvicorn server:app --workers 4` (`mcp.run("streamable-http")` starts a single uvicorn process). To test statelessness run two copies on two ports. https://py.sdk.modelcontextprotocol.io/run/deploy/ (summary; the two-ports test is team advice)
- The tasks extension cannot be run from the Python SDK today (see D29). A TypeScript package `@modelcontextprotocol/ext-tasks` exists. https://github.com/modelcontextprotocol/ext-tasks (summary)
- Reading the wire: official MCP Inspector docs exist at https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector (listed in llms.txt; page not opened in this run, including its "Protocol eras" page).
- Cost/account: unchanged. Elicitation, subscriptions, caching and MRTR with canned callbacks need no key.

## 3. Reference code

### A. Progress: server tool (official excerpt)
Source: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/streaming/server.py (the fetch tool returned only this excerpt; the lines between are elided)

```python
    @mcp.tool()
    async def countdown(steps: int, ctx: Context) -> dict[str, int]:
        ...
            for i in range(1, steps + 1):
                await ctx.report_progress(float(i), float(steps), f"step {i}/{steps}")
```

Changes: none to the lines shown, but the original body is elided (`...`) and it also sends a log notification and handles cancellation; this is not runnable alone. The 5.3 build-system tools can use the same `ctx: Context` plus `ctx.report_progress(...)` shape.

### B. Progress: client with `progress_callback` (official, trimmed)
Source: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/streaming/client.py

```python
from mcp.client import Client
from stories._harness import Target, run_client


async def main(target: Target, *, mode: str = "auto") -> None:
    async with Client(target, mode=mode) as client:
        updates: list[tuple[float, float | None, str | None]] = []

        async def collect(progress: float, total: float | None, message: str | None) -> None:
            updates.append((progress, total, message))

        result = await client.call_tool("countdown", {"steps": 3}, progress_callback=collect)
        assert result.structured_content == {"completed": 3, "total": 3}, result
        assert updates == [(1.0, 3.0, "step 1/3"), (2.0, 3.0, "step 2/3"), (3.0, 3.0, "step 3/3")]
```

Changes: removed the logging callback (`logging_callback`, `log_level`, `LoggingMessageNotificationParams`, the `logs` list and its assertions), the whole cancellation section, the follow-up call, and the `if __name__` block; the constructor call is now `Client(target, mode=mode)`. `stories._harness` is the repo's test helper and is not installable; learners replace `target` with a URL string or `StdioServerParameters`.

### C. Sampling: server tool and client callback (official, deprecated feature)
Server source: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/sampling/server.py. Client source: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/sampling/client.py

```python
# server
from mcp.server.mcpserver import Context, MCPServer
from mcp.types import SamplingMessage, TextContent

mcp = MCPServer("sampling-example")

@mcp.tool(description="Summarize text by asking the host's LLM via sampling/createMessage.")
async def summarize(text: str, ctx: Context) -> str:
    result = await ctx.session.create_message(  # pyright: ignore[reportDeprecated]
        messages=[SamplingMessage(role="user", content=TextContent(text=f"Summarize in one sentence:\n\n{text}"))],
        max_tokens=200,
    )
    assert isinstance(result.content, TextContent)
    return result.content.text

# client
from mcp.client import Client, ClientRequestContext
from mcp.types import CreateMessageRequestParams, CreateMessageResult, TextContent

async def on_sample(context: ClientRequestContext, params: CreateMessageRequestParams) -> CreateMessageResult:
    return CreateMessageResult(
        role="assistant",
        content=TextContent(text="[canned summary]"),
        model="stub-model",
        stop_reason="endTurn",
    )

async with Client(target, mode=mode, sampling_callback=on_sample) as client:
    result = await client.call_tool("summarize", {"text": "hello world"})
```

Changes: the original server wraps the tool in `build_server()` with `run_server_from_args`; I moved `mcp = MCPServer(...)` to module level and dropped that helper and `from stories._hosting import ...`. In the client I removed `Target`/`run_client`, the comment, the assertions and `main`. `target` and `mode` are placeholders. Per the SDK, `ctx.session.create_message()` is deprecated, emits a deprecation warning, and raises `NoBackChannelError` on 2026 connections; it only works on 2025-era connections that have a back channel (https://py.sdk.modelcontextprotocol.io/whats-new/ and https://py.sdk.modelcontextprotocol.io/handlers/sampling-and-roots/).

### D. Client transports (official)
Source: https://py.sdk.modelcontextprotocol.io/client/transports/

```python
from mcp import Client, StdioServerParameters

server = StdioServerParameters(
    command="uv",
    args=["run", "server.py"],
    env={"BOOKSHOP_API_KEY": "secret"},
)

async with Client(server) as client:
    result = await client.list_tools()

# Streamable HTTP
async with Client("http://localhost:8000/mcp") as client:
    result = await client.list_tools()
```

Changes: merged two separate samples into one block; removed the surrounding prose. Each `async with` must run inside an `async def`.

### Reference code additions (added 2026-11, deepening)

#### E. MRTR server: elicitation with echoed state (added 2026-11, deepening)
Source: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/examples/stories/mrtr/server.py (returned verbatim)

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

Changes: the original wraps everything in `def build_server() -> MCPServer:` with a comment about sealing, and ends with `run_server_from_args(build_server)` imported from `stories._hosting`. I moved `mcp` to module level, removed the helper import and comments, and ended with `mcp.run()`. Not run. Client side: the story client's auto-loop was only summarised (a `Client` with an `elicitation_callback` that accepts with `confirm: True`; manual loop via `client.session.call_tool(..., allow_input_required=True)`); write the client from D20, not from a verbatim source.

#### F. MRTR wire messages (added 2026-11, deepening)
Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr (the page's own comments and values; one request trimmed)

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

and the `inputResponses` the client sends on the retry (keys match):

```json
{
  "github_login": { "action": "accept", "content": { "name": "octocat" } }
}
```

Changes: removed the second (sampling) entry `capital_of_france` and the `//` comments from the page's `InputRequiredResult`; the `inputResponses` object is the page's `github_login` entry only. The page does not show a full retry request, so the retry envelope (`id: 2`, same `method` and `params`, plus `inputResponses` and `requestState`) is described in D12 and D15, not shown.

#### G. subscriptions/listen request and acknowledgment (added 2026-11, deepening)
Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions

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

Changes: only whitespace (single-line objects). Python consumer line (verbatim, from https://py.sdk.modelcontextprotocol.io/client/subscriptions/): `async with client.listen(tools_list_changed=True, resource_subscriptions=[BOARD]) as sub:`. The full story server and client (`examples/stories/subscriptions`) were only summarised.

#### H. Caching hints, server and client (added 2026-11, deepening)
Source: https://py.sdk.modelcontextprotocol.io/client/caching/ (snippets as the fetch summary quoted them)

```python
cache_hints={
    "tools/list": CacheHint(ttl_ms=60_000, scope="public"),
    "resources/read": CacheHint(ttl_ms=5_000),
}
# client
client = Client("https://api.example.com/mcp", cache=CacheConfig(default_ttl_ms=5_000))
```

Changes: joined two separate snippets; the first is the argument passed to `MCPServer(...)` (it is not a standalone statement). Imports (`CacheHint` from `mcp.server`, `CacheConfig` from `mcp.client`) are from the page's API list; not run.

#### I. Stateless request with trace context (added 2026-11, deepening)
Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/index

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

Changes: whitespace only. This is the whole "session" in 2026-07-28: version, capabilities and identity travel with every call.

## 4. Versions (checked 2026-11-26)

- Python package `mcp`: 2.3.0, released Oct 2, 2026; requires Python 3.10+ per PyPI. https://pypi.org/project/mcp/
- Python SDK docs describe v2 and the 2026-07-28 MCP revision, and serve both eras. https://py.sdk.modelcontextprotocol.io/whats-new/
- Protocol revisions read: 2025-06-18, 2026-07-28 (current in the docs; the SDK's modern pin list is exactly `["2026-07-28"]`). https://modelcontextprotocol.io/specification/2026-07-28/basic/transports and https://py.sdk.modelcontextprotocol.io/protocol-versions/
- I did not open a 2025-11-25 spec page. The SDK docs refer to 2025-11-25 as the last handshake-era version.
- Package `mcp-types` holds wire types (`import mcp_types`); `mcp.types` is an alias. https://py.sdk.modelcontextprotocol.io/whats-new/

### Versions re-check (added 2026-11, deepening)

- 2026-11-27: https://pypi.org/project/mcp/ still shows `mcp` 2.3.0, released October 2, 2026, Requires Python >=3.10.
- 2026-07-28 changelog (opened 2026-11-27) lists the sources of each change: SEP-2575 (stateless, `server/discover`, `subscriptions/listen`, logLevel), SEP-2567 (no sessions), SEP-2322 (MRTR), SEP-2663 (tasks extension), SEP-2133 (extensions), SEP-414 (trace context), SEP-2549 (caching), SEP-2577 (deprecations), SEP-2596 (feature lifecycle, twelve-month deprecation window). https://modelcontextprotocol.io/specification/2026-07-28/changelog
- Error code renumbering inside the 2026-07-28 revision: `HeaderMismatch` `-32020`, `MissingRequiredClientCapability` `-32021`, `UnsupportedProtocolVersion` `-32022` (earlier drafts used `-32001`, `-32003`, `-32004`). https://modelcontextprotocol.io/specification/2026-07-28/changelog

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| MCP spec 2026-07-28: Streamable HTTP | https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http | Single POST endpoint, headers, SSE streams, no sessions, cancellation, backward compatibility | 5.1 | 25 min | Essential |
| MCP spec 2026-07-28: Multi Round-Trip Requests | https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr | How sampling, roots and elicitation work with no server-held state; `requestState` rules | 5.1 | 20 min | Essential |
| MCP spec 2026-07-28: Progress | https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress | `progressToken`, `notifications/progress`, rules | 5.1 | 5 min | Essential |
| MCP spec 2026-07-28: Sampling (deprecated) | https://modelcontextprotocol.io/specification/2026-07-28/client/sampling | Request/result fields, `modelPreferences`, human in the loop, deprecation notice | 5.1 | 20 min | Essential |
| Python SDK: What's new in v2, Deploy & scale, Run | https://py.sdk.modelcontextprotocol.io/whats-new/ , https://py.sdk.modelcontextprotocol.io/run/deploy/ , https://py.sdk.modelcontextprotocol.io/run/ | Era differences, `stateless_http`, `NoBackChannelError`, sticky sessions, `run()` options | 5.3, 5.5 | 30 min | Essential |
| Python SDK stories (streaming, sampling, stateless_legacy) | https://github.com/modelcontextprotocol/python-sdk/tree/main/examples/stories | Self-verifying official examples per feature (progress, sampling, stateless HTTP) | 5.3, 5.5 | 20 min | Optional |
| MCP spec 2025-06-18: Transports | https://modelcontextprotocol.io/specification/2025-06-18/basic/transports | The older session model: `Mcp-Session-Id`, GET stream, resumability | 5.1 | 20 min | Optional (needed for the "before and after" comparison) |

### Resources additions (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| MCP spec 2026-07-28: Key Changes | https://modelcontextprotocol.io/specification/2026-07-28/changelog | Every change and deprecation with SEP numbers; best map of the whole topic | 5.1 | 15 min | Essential |
| MCP spec 2026-07-28: Elicitation | https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation | Form and URL modes, schema limits, actions, security MUSTs, phishing | 5.1 | 25 min | Essential |
| MCP spec 2026-07-28: Cancellation, Subscriptions | https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation , https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions | Per-transport cancel, timeouts, `subscriptions/listen` lifecycle | 5.1 | 20 min | Essential |
| MCP spec 2026-07-28: Logging, Caching | https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging , https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching | Per-request `logLevel`, deprecation; `ttlMs`/`cacheScope` | 5.1 | 20 min | Essential |
| MCP Tasks extension overview; Extensions overview | https://modelcontextprotocol.io/extensions/tasks/overview , https://modelcontextprotocol.io/extensions/overview | Task lifecycle, methods, negotiation, extension stages | 5.1 | 25 min | Essential (read, no Python lab) |
| SEP-2567: Sessionless MCP via Explicit State Handles | https://modelcontextprotocol.io/seps/2567-sessionless-mcp | Why sessions were removed and the handle pattern with examples and security | 5.3 | 25 min | Optional |
| Python SDK: Multi-round-trip, Elicitation, Subscriptions, Caching, OpenTelemetry pages | https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/ , https://py.sdk.modelcontextprotocol.io/handlers/elicitation/ , https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/ , https://py.sdk.modelcontextprotocol.io/client/caching/ , https://py.sdk.modelcontextprotocol.io/run/opentelemetry/ | SDK names, defaults and failure modes for each feature | 5.3, 5.5 | 40 min | Essential |
| Python SDK story: mrtr | https://github.com/modelcontextprotocol/python-sdk/tree/main/examples/stories/mrtr | Official self-checking MRTR server and client | 5.3, 5.5 | 15 min | Essential |

## 6. Maturity

Mixed. Progress notifications and the stdio and Streamable HTTP transports are Established (in the spec since 2025 and in the official SDKs). Sampling and roots are Deprecated in the spec as of 2026-07-28 (still working on handshake-era connections). The stateless 2026-07-28 model, MRTR, `server/discover` and Python SDK 2.x handling of both eras are Emerging: they are new (SDK 2.3.0 released Oct 2026), the docs say the `streamable_http_app()` API "may change", and many clients (including host apps) may still speak the older era. Label the sampling part as a learning exercise about a deprecated feature, not a recommended design.

### Maturity additions (added 2026-11, deepening)

- Elicitation: Established in concept (since 2025-06-18; URL mode since 2025-11-25) but its 2026 delivery through MRTR is Emerging; the spec itself notes URL mode "design and implementation may change".
- Tasks extension: Experimental to Emerging. Extensions page rates it "Beta, to Core"; Python SDK does not implement it; only a TypeScript package is listed.
- Extensions mechanism (`capabilities.extensions`): Emerging; official in the protocol only from 2026-07-28 (SDKs already carried it earlier).
- `subscriptions/listen`, per-request `logLevel`, caching hints, explicit state handles, trace context in `_meta`: Emerging (new in 2026-07-28; Python SDK 2.x implements them; many hosts may still speak the older era).
- Logging: Deprecated in 2026-07-28 (same twelve-month window as sampling and roots).

## 7. Team advice, not from the docs

- Teach sampling as "know it, and know why it is being retired". Make the exercise end with the replacement: the server calls a model provider directly (as in 2.2), and compare the two (who holds the API key, who pays, who approves).
- Keep the 5.3 build-system server (`BuildAPI`, `builds` folder) and add: a `report_progress` call inside a slow tool (for example a `wait_for_build` loop over the mock API) and one `summarize_log` tool that uses sampling. Reuse the 5.5 client for the client side.
- Use a canned sampling callback first (no key, deterministic), then optionally a real Claude call. Show the human-in-the-loop point in the callback by printing the request and asking for y/n.
- Test matrix for the lab: stdio and Streamable HTTP, each with `mode="auto"` and `mode="legacy"`. Record, per cell, whether progress arrived and whether sampling worked. Expect sampling to fail with `NoBackChannelError` (or similar) where there is no back channel; have the learner read the real error text instead of predicting it.
- Make the "no session state" explanation concrete: start two copies of the HTTP server on two ports and alternate requests between them. State what breaks on the legacy path with sessions, and what does not on the 2026 path. This exact test is not in the docs; the docs only state the behavior.
- Tell learners which tools use `ctx` and that a helper function must receive `ctx` as an argument (the Context page says injection only applies to the registered function).
- Remind them progress must be monotonic: write a test that fails if `progress` ever goes down.
- Claude Code as a host: this brief did not check whether it supports sampling, so do not promise a Claude Code demo of sampling.

### Team advice additions (added 2026-11, deepening; not from the docs)

- Make elicitation, not sampling, the main MRTR lab: it is not deprecated and the official story is verbatim. Run it with a canned `elicitation_callback` first, then with a callback that prompts y/n.
- MRTR lab failure drills: (1) start two workers without shared keys and watch `Invalid or expired requestState`; (2) tamper with the echoed `request_state`; (3) call with a client that has no callback and read the error; (4) let a retry arrive after the TTL. Record each message.
- Design `requestState` as the minimum needed to resume (tool name, args digest, step, principal, expiry), not a copy of data; keep secrets out of it even when sealed.
- Teach the decision "MRTR vs Tasks vs state handle": MRTR for a question that needs one human answer in seconds; Tasks for work that takes minutes or must survive a disconnect; a handle for state that outlives one request. This comparison is our synthesis of the pages above.
- For cancellation, have learners write a slow tool with a `finally` that records cleanup, cancel it over stdio and over HTTP, and compare. Expect that a `def` tool without `check_cancelled()` finishes anyway (documented) and verify it.
- For `subscriptions/listen`, test the "silent multi-replica failure" deliberately with two server processes and the in-memory bus.
- Treat `ttlMs` conservatively on lists that change with user entitlements; use `"private"` unless you are sure the list is identical for everyone. The spec says never to use `cacheScope` as access control.
- Since sampling, roots and logging are all on the deprecation list, a lesson that uses them should show the replacement beside them (direct provider call, tool parameters, stderr or OpenTelemetry).

## 8. Could not verify

- Python SDK pages progress, sampling-and-roots, deploy, whats-new, protocol-versions, callbacks were returned as summaries; exact wording and any code on them was not seen. The `Sample(...)`, `Resolve(...)`, `ListRoots()` and `InputRequiredResult` Python names are from those summaries only; I did not see the code. Use the official stories files (section 3) for code.
- The full `streaming/server.py` was not returned verbatim, only the `countdown` excerpt. The `stateless_legacy/server.py` was summarised: it calls `streamable_http_app(stateless_http=True)`; the exact line was not seen.
- Unclear conflict: the protocol-versions page says to use `mode="legacy"` with a `sampling_callback`; the callbacks page says the callbacks still answer requests that arrive inside an `InputRequiredResult`. I did not run either, so I cannot say which of these a 2026-era server and client pair will actually do. Treat as untested; have the lab observe it.
- Whether the Python SDK's server-side sampling can use MRTR directly, without the deprecated `ctx.session.create_message()`, in a way that works on the 2026 path: the summaries mention a `Resolve`/`Sample` resolver, but I did not see its code.
- `NoBackChannelError` import path and exact message text: not seen.
- `stateless_http` flag placement: the run page says it goes to `run()`; the story uses `streamable_http_app(stateless_http=True)`. I did not run either. UPDATE 2026-11-27: the legacy-clients page also shows `mcp.streamable_http_app(stateless_http=True)`; both placements are documented (see D62). Still not run.
- The exact "Session not found" error text is quoted from the deploy page summary.
- Claude Code's handling of sampling, roots and progress: not checked.

#### Could not verify, deepening pass 2026-11-27 (added 2026-11, deepening)

- Python SDK pages (multi-round-trip, elicitation, sampling-and-roots, subscriptions, cancellation, logging, caching, extensions, opentelemetry, deploy, legacy-clients, troubleshooting, callbacks, protocol-versions, whats-new) were returned by the fetch tool as summaries; the tool refused verbatim copies. Names in D11, D19-D22, D33, D38, D42, D47, D48, D55, D60 are as the summaries stated. The docs_src tutorial files (elicitation tutorial003/004, sampling_and_roots tutorial001) and the mrtr client, subscriptions server and client stories were also only summarised, so no verbatim `Resolve(...)`, `Elicit(...)` or `Sample(...)` code is in this brief.
- Resolved this pass: the `mode="legacy"` vs callbacks doubt (D22, reading only); `NoBackChannelError` message text (D63); `stateless_http` placement (D62); MRTR sampling path in Python (D21, summary only). Still open: the `NoBackChannelError` import path (the API reference page did not list it), the exception type a cancelled handler sees, and the exact `Client(..., log_level=...)` accepted values.
- Tasks: the Python SDK does not implement the extension, so no runnable code exists in this brief. The ext-tasks repo README showed no JSON examples; the `tasks/get`, `tasks/update` and `tasks/cancel` request and response shapes beyond D25-D27 were read only partly (SEP-2663 was returned in a large persisted file and I read about the first 300 lines: task fields, statuses, creation). The SEP page says it is a historical record, so field details should be re-checked against the ext-tasks specification before teaching a wire-level lab. I did not open tasks.extensions.modelcontextprotocol.io.
- `x-mcp-header` custom headers, `server/discover` result shape in full, the Versioning page's compatibility matrix and `UnsupportedProtocolVersionError` data fields: read only as changelog lines or not at all.
- OpenTelemetry semantic conventions for MCP (opentelemetry.io) not opened. MCP Inspector pages not opened.
- Spec 2025-11-25 pages (elicitation, tasks, cancellation) not opened; statements about 2025-11-25 come from 2026-07-28 pages, the changelog and SDK pages.
- Nothing in this brief was run.
- Current model ID for a real sampling callback: `claude-sonnet-5-5` is the ID in the 5.5 brief; I did not re-open a models page in this run.
- Spec 2025-11-25 pages were not opened. No code in this brief was run.
- "Notes for the content team" section of TOPICS.md: I did not locate it (my search tool was unavailable and I read only the first 40 lines of the file), so I could not apply any note naming 5.8.
