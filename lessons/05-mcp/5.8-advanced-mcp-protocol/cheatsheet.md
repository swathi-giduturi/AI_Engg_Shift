# 5.8 Cheat sheet: Advanced MCP (progress, sampling, roots, transports, state)

**What it is:** how an MCP server reports progress, optionally asks the client's model for help (sampling), runs over stdio or Streamable HTTP, and what changes when it keeps no session state.

**Maturity:** progress and the two transports are **Established**. Sampling and roots are **deprecated** in 2026-07-28 (still work on handshake-era connections). The stateless model, MRTR and the Python SDK 2.x dual-era support are **Emerging**. All code is a learning prototype, "not run by the content team".

## 1. Key terms

| Term | Meaning |
|---|---|
| Revision | A dated version of the MCP spec |
| Handshake era | Up to 2025-11-25: `initialize`, optional `Mcp-Session-Id`, server may send requests |
| Modern era | 2026-07-28: no handshake, no session, server must not start requests |
| Notification | One-way message, no reply |
| `progressToken` | String or integer in request `_meta`, unique among active requests |
| `Context` / `ctx` | Per-request object the SDK injects into a registered tool; not in the input schema |
| Sampling | Server asks client's model for a completion (`sampling/createMessage`). Deprecated |
| Roots | Directories (`file://` URIs) the client says are relevant. Guidance, not access control. Deprecated |
| stdio | Client launches server as subprocess; newline-delimited JSON-RPC on stdin/stdout |
| Streamable HTTP | One POST endpoint; reply is JSON or a per-request SSE stream |
| SSE stream | Open response that sends several messages |
| Session state | What the server remembers between requests from one client |
| Sticky sessions | Load balancer always routes one client to the same copy |
| MRTR | Multi Round-Trip Requests: server returns `input_required`, client retries with answers |
| `requestState` | Opaque string echoed by client; attacker-controlled input to the server |

## 2. How it works

```
Handshake era:  initialize -> tools/call (_meta.progressToken)
                <- notifications/progress xN <- result
                server -> sampling/createMessage -> client callback (human may deny)
Modern era:     POST tools/call -> SSE: progress..., final result
                POST tools/call -> InputRequiredResult(inputRequests, requestState)
                POST tools/call again (inputResponses, requestState, NEW id) -> result
```

1. Client sends `tools/call` with `progressToken` in `_meta` and `Accept` of both `application/json` and `text/event-stream`.
2. Server runs the tool; `ctx.report_progress(...)` sends `notifications/progress` on that request's stream.
3. Final result goes on the same stream; progress stops. Closing the stream early cancels the request.
4. Sampling (handshake era): tool calls `ctx.session.create_message(...)`; client callback answers or refuses.
5. No session state: each request carries version, client info and capabilities in `_meta`; any replica answers.
6. If input is needed, server returns `input_required` with signed `requestState` and forgets the request.
7. Client retries with `inputResponses` plus the echoed state; any copy finishes the job.

## 3. Syntax and commands

Server progress (`from mcp.server.mcpserver import Context`):
```python
@mcp.tool()
async def export_tickets(ctx: Context) -> str:
    ...
    await ctx.report_progress(float(i), float(len(ids)), f"ticket {i}/{len(ids)}")
```

Server sampling (deprecated API):
```python
from mcp.types import SamplingMessage, TextContent
result = await ctx.session.create_message(
    messages=[SamplingMessage(role="user", content=TextContent(text=prompt))],
    max_tokens=200,
)
```

Run over both transports (options go to `run()`, not `MCPServer(...)`):
```python
if "--http" in sys.argv:
    mcp.run(transport="streamable-http", port=3001)  # http://127.0.0.1:3001/mcp
else:
    mcp.run()  # stdio is the default
```

Client (target type picks transport; `progress_callback` is per call):
```python
async with Client(target, mode=mode, sampling_callback=on_sample) as client:
    await client.call_tool("export_tickets", {}, progress_callback=collect)
# collect(progress: float, total: float | None, message: str | None)
```

Wire shapes and keys:
```json
{"resultType": "input_required",
 "inputRequests": {"summary": {"method": "sampling/createMessage", "params": {"...": "..."}}},
 "requestState": "<opaque signed string>"}
```
- Progress params: `progressToken`, `progress`, optional `total`, optional `message`.
- Sampling request: `messages`, required `maxTokens`; optional `systemPrompt`, `temperature`, `stopSequences`, `metadata`, `modelPreferences` (`hints`, `costPriority`, `speedPriority`, `intelligencePriority`).
- Result: `role`, `content`, `model`, `stopReason` (`endTurn`, `stopSequence`, `maxTokens`, `toolUse`).
- Headers: `MCP-Protocol-Version`, `Mcp-Method` (all), `Mcp-Name` (`tools/call`, `resources/read`, `prompts/get`); mismatch gives `400` / `-32020`.
- `mode`: `"auto"` (default, tries `server/discover`, falls back to `initialize`), `"legacy"` (runs `initialize`), or a pinned version like `"2026-07-28"`. `client.protocol_version` shows the result.
- Server options for `run()`: `host`, `port`, `streamable_http_path`, `stateless_http`, `json_response`.
- Files: `server.py` (`mcp = MCPServer("tickets")`), `ticket_api.py` (`TicketAPI`).

## 4. Decision rules

- Use **stdio** when the client launches a local tool; use **Streamable HTTP** for shared servers. Tool code does not change, only `run()` and how the client connects.
- Use **progress** when a tool is slow; not for a fast tool (it is optional).
- Use **a direct LLM provider call** for new work needing a model; not sampling (deprecated). Cost: server holds the key and pays, no client approval step.
- Treat **sampling** as a learning exercise about a deprecated feature; new work SHOULD NOT adopt it.
- Use **tool parameters, resource URIs or config** for directories; not roots.
- Use **sticky sessions or `stateless_http=True`** on the legacy path; `stateless_http` loses sampling, elicitation, roots listing and resumability.
- Use **MRTR** when a stateless server needs input mid-call; sign `requestState`.
- Use `mode="legacy"` for a sampling demo; not the old HTTP+SSE transport (deprecated).

## 5. Common mistakes

- Progress goes down or repeats -> each value larger than the last, even with unknown `total`.
- `progress_callback` on `Client(...)` -> pass it to `client.call_tool(...)`.
- `ctx` used in a helper -> pass `ctx` as an argument; only the registered function gets it.
- Reading updates right after `call_tool` returns -> callback may run later; wait for it to settle.
- Sampling with no back channel (`NoBackChannelError`) -> `mode="legacy"` or call a model directly.
- "Session not found" behind a load balancer -> sticky sessions or `stateless_http=True`.
- `print()` in a stdio server -> log to stderr.
- Transport options on `MCPServer(...)` -> put them on `run()`.
- Long HTTP call times out -> pass `timeout=` to a custom `httpx2.AsyncClient`.
- Plain-text `requestState` -> sign it (HMAC or AEAD), verify, reject bad state.
- Roots as a security boundary -> validate paths inside the tool.
- Catching `NoBackChannelError` on the client -> catch `MCPError`.
- "Invalid or expired requestState" -> share `RequestStateSecurity` keys; retry inside the TTL.
- Edited `requestState` or reused `id` on retry -> echo exactly, new `id`.
- Decline/cancel treated as errors; secrets in form mode -> handle all three actions; URL mode for secrets.
- Tools list that changes per connection -> fixed list plus handle argument.
- Cleanup in `except` -> use `finally`; poll `check_cancelled()` in `def` tools.
- `public` cacheScope as access control -> use `private`; never cache retries.

## 6. Numbers and limits

- Deprecated sampling and roots stay in the spec for at least 12 months (SPEC26, SEP-2577).
- Client HTTP default timeout is 5 seconds when none is set (SDK transports page).
- `run()` defaults: host `127.0.0.1`, port `8000`, path `/mcp` (SDK run page).
- Python 3.11+, `mcp` 2.x; version checked was 2.3.0 (lesson section 5).
- Error `-32601` = client without roots; `-32020` = `HeaderMismatch`; notification gets `202 Accepted`; `404` on ended session; `405` for GET/DELETE on modern-only servers.
- `JSON-RPC id` on an MRTR retry must differ; MRTR allowed only on `prompts/get`, `resources/read`, `tools/call`.
- Lesson examples: `export_tickets` reports on every ticket over 3 tickets (T-1001 to T-1003); `summarize_ticket` uses `max_tokens=200`.
- Not verified: no code was run by the content team (a later team check ran the lesson's original samples); `NoBackChannelError` import path was not found. `stateless_http` is documented on both `run()` and `streamable_http_app()`; it affects legacy traffic only.
- Client sees a base `MCPError` (text "Cannot send 'sampling/createMessage': this transport context has no back-channel for server-initiated requests.") on 2026 connections; sampling worked with `mode="legacy"` (team check, mcp 2.3.0).

## 6b. Deepening additions (added 2026-11, deepening)

**Elicitation (not deprecated).** Modes `form` (flat schema: string, number, boolean, enum) and `url` (never for secrets in form mode). Actions: `accept`, `decline`, `cancel` (all normal). Server returns `input_required` with `elicitation/create`; answer returns in `inputResponses`. `-32042` is 2025-11-25 only. Python: `elicitation_callback=` on `Client`; resolver `Annotated[T, Resolve(fn)]`; `ctx.elicit()` is legacy-only.

**MRTR rules.**
- Server: at least one of `inputRequests` or `requestState`; unique keys; only declared capabilities; ask again if answers missing.
- Client: echo `requestState` unchanged, never parse it; retry with a NEW `id`; only `tools/call`, `prompts/get`, `resources/read`.
- Types allowed in `inputRequests`: elicitation, sampling, roots only.
- Seal state (HMAC/AEAD) with principal, short TTL, request id. Sealing does not give single use.
- Python: default per-process key; many workers give `-32602` "Invalid or expired requestState". Fix: `RequestStateSecurity(keys=[key])` on all instances (32+ bytes, `keys[0]` seals, TTL 600 s). `Client` auto-loops, cap `input_required_max_rounds=10`; manual: `allow_input_required=True`.

```python
async def deploy(env: str, ctx: Context) -> str | InputRequiredResult:
    if ctx.input_responses is None or "confirm" not in ctx.input_responses:
        return InputRequiredResult(input_requests={"confirm": ask}, request_state="awaiting-confirm")
```

**Tasks extension** `io.modelcontextprotocol/tasks`: client declares it per request; server decides per request (`resultType: "task"`). Statuses `working`, `input_required`, `completed`, `failed`, `cancelled`. Methods `tasks/get` (poll), `tasks/update`, `tasks/cancel`; `tasks/list` removed. Only `tools/call`. Python SDK v2 does not implement it.

**Extensions:** id `vendor/name` (`io.modelcontextprotocol/...` reserved); negotiated in `_meta` clientCapabilities and `server/discover`; off by default; stages Experimental, Beta, Stable; missing capability gives `-32021`.

**Cancellation.** stdio: client sends `notifications/cancelled` (`requestId`, `reason`). HTTP: closing the SSE stream is the cancel. Server stops and sends no response. No resumability: re-issue with a new id. Python: cleanup in `finally`, shield async cleanup; `def` tools need `anyio.from_thread.check_cancelled()`. Set a timeout on every request plus a maximum.

**Logging (deprecated).** Per-request `io.modelcontextprotocol/logLevel` in `_meta`; no level means no messages; levels debug, info, notice, warning, error, critical, alert, emergency. Migrate to stderr or OpenTelemetry. `logging/setLevel`, `ping`, `roots/list_changed` removed.

**`subscriptions/listen`.** Filters `toolsListChanged`, `promptsListChanged`, `resourcesListChanged`, `resourceSubscriptions`. First message `notifications/subscriptions/acknowledged` with `subscriptionId` (= listen request id). Re-subscribe after a drop. Python: `client.listen(...)`, `SubscriptionLost`, backlog 1024. Default bus is per process: silent loss across replicas; use a `SubscriptionBus`. Progress and log messages stay on their own request's stream.

**State.** Protocol is stateless: no `Mcp-Session-Id`; lists must not vary per connection; use handles (`create_basket()` returns `basket_id`, later tools take it; opaque, 128-bit random if unauthenticated, validate `(handle, auth)`). Each request carries `protocolVersion`, `clientCapabilities`, `clientInfo` in `_meta`. Codes: `-32020` HeaderMismatch, `-32021` missing capability, `-32022` unsupported version, `-32602` missing required `_meta`. `resultType`: `complete`, `input_required`, `task`.

**Trace context.** `traceparent`, `tracestate`, `baggage` in `_meta` (W3C). Python SDK makes one SERVER span per message; no-ops without an OpenTelemetry SDK and exporter.

**Caching.** `ttlMs` (>= 0, 0 = stale) and `cacheScope` (`public` or `private`) on complete list/read/discover results; not on `input_required` or MRTR retries. Scope is not access control. Python: `cache_hints=`, `CacheConfig`, `cache_mode` use/refresh/bypass, TTL max 24 h.

**Pick:** one human answer in seconds, MRTR; minutes or survive disconnect, tasks; state beyond one request, handle (team synthesis).

**Legacy limits (Python):** `session_idle_timeout` 1800 s, `max_sessions` 10 000 (`503`), unknown session `404 Session not found`.

## 7. Interview one-liners

1. **How do you show progress on a minute-long tool?** Caller sets `progressToken` in `_meta`; server sends `notifications/progress`; `progress` must always rise; no callback means a no-op.
2. **stdio or Streamable HTTP?** stdio when the client launches the process locally; HTTP for shared servers. Same tool code, only the run line and client target change.
3. **What is sampling, would you use it now?** Server asks the client's model, so no server key and a human can deny. It is deprecated and needs a back channel; call a provider directly instead.
4. **What changes with no session state?** Modern era has no `Mcp-Session-Id`, so any replica answers and no sticky sessions are needed; legacy default needs stickiness.
5. **What do you do with `requestState`?** Treat it as attacker-controlled; sign it with HMAC or AEAD, include principal, short expiry and request ID, reject failures.

6. **MRTR vs tasks vs handle?** MRTR for one answer in seconds, tasks for minutes or disconnects, a handle for state beyond one request.
7. **Why can't you resume a broken stream now?** 2026-07-28 removed `Last-Event-ID`; re-issue with a new id.

## 8. Explain it back

Answer in your own words, without looking at the lesson.

1. A tool runs for a minute. How does the server report progress and how does a Python client receive it? Name the token, the method, the rule for `progress`, and what happens with no callback.
2. Same server over stdio and Streamable HTTP, in handshake mode and modern mode: what works for sampling in each case and why? Why is sampling deprecated, and what do you do instead (who holds the key, who pays, who approves)?
3. What does "the server holds no session state" mean? What breaks behind a load balancer on the legacy path, what does not break on the 2026 path, and how does a signed `requestState` let a server ask for input with nothing in memory?

## 9. Sources

From this topic's `lesson.md` and `resources.md`.

- Streamable HTTP (2026-07-28): https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
- Multi Round-Trip Requests: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
- Python SDK deploy and scale: https://py.sdk.modelcontextprotocol.io/run/deploy/
- Changelog: https://modelcontextprotocol.io/specification/2026-07-28/changelog
- Elicitation: https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
- Cancellation: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation
- Subscriptions: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
- Caching: https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
- Logging: https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging
- Tasks and extensions: https://modelcontextprotocol.io/extensions/tasks/overview , https://modelcontextprotocol.io/extensions/overview
- Sessionless MCP (state handles): https://modelcontextprotocol.io/seps/2567-sessionless-mcp
