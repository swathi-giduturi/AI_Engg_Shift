# 5.8 Interview questions — advanced MCP

Five questions an interviewer may ask for an agent engineering role (plus four senior-level questions, 6 to 9, added 2026-11). They map to JD lines R2 (build MCP servers that connect agents to internal systems) and P1 (building or deploying MCP servers).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Use your own lab and exercise as the example: "in my triage server I ..." is stronger than a general statement.

---

## Question 1 — A tool takes a minute. How do you make it feel alive to the user, and what are the rules?

**A strong answer contains**

- The caller puts a `progressToken` (string or integer, unique among active requests) in the request `_meta`. The server sends `notifications/progress` with `progress`, optional `total` and optional `message`.
- `progress` must rise with every notification, even with an unknown total. Notifications stop when the request completes.
- Progress is optional. The server picks the rate, and both sides should rate limit. A concrete example: "I reported only every second item and always the last one".
- In the Python SDK: a `Context` parameter on the tool, `await ctx.report_progress(...)`, and `progress_callback=` on `call_tool` on the client. With no callback it does nothing.
- A real fault you met: a helper without `ctx`, or progress counting down, and the test you wrote to catch it.
- Over Streamable HTTP the updates travel on that request's SSE stream, and a reverse proxy should not buffer it (`X-Accel-Buffering: no`).

**A common weak answer**

"I print a log line every few seconds." This is not progress: it is not a protocol message, and on stdio a `print()` can break the connection. A second weak answer is to ignore rate limits and report on every item.

---

## Question 2 — When would you choose stdio, and when Streamable HTTP? Does your tool code change?

**A strong answer contains**

- Protocol semantics are the same on every transport. Your tool code does not change. Only the last line (`mcp.run()` or `mcp.run(transport="streamable-http", ...)`) and how the client connects.
- stdio: the client launches the server as a subprocess; local tools; newline-delimited JSON-RPC; stdout is for protocol only, log to stderr; the child process does not inherit your whole environment.
- Streamable HTTP: one endpoint that takes POST; each message its own POST; the server replies with JSON or an SSE stream; the client must send `Accept` with both types; shared servers; check `Origin` and bind to 127.0.0.1 when local. Authentication comes in 5.6.
- The deprecated HTTP+SSE transport should not be used for new work.
- Evidence from the lab: "I ran the same server over both, and recorded a four-cell matrix".

**A common weak answer**

"HTTP is for production and stdio is for testing." This misses the real reason (who starts the process, who can reach it) and implies the code changes. Another weak answer: not knowing that the old SSE transport is deprecated.

---

## Question 3 — What is sampling, and would you use it in a new server today?

**A strong answer contains**

- Sampling (`sampling/createMessage`) lets the server ask the client's model for a completion, so the server needs no API key. The client keeps control of model choice and permissions, and a human should be able to deny the request.
- The request has `messages` and a required `maxTokens`; the client may change or ignore several settings, and `modelPreferences` is advice only.
- It needs a channel back to the client. It fails with no back channel (for example in stateless mode or on 2026 connections), and the SDK raises `NoBackChannelError` there.
- It is deprecated as of 2026-07-28, and new work should call a model provider directly. Compare three points: key (client or server), payer, approver.
- Roots are deprecated too, and are guidance, not access control. Pass paths as tool parameters, resource URIs or configuration, and validate them in the tool.
- The mature answer: "I would use sampling only to maintain or understand existing servers. In a new one I would put the summary behind one function shape, with a direct provider route, so that sampling is removable."

**A common weak answer**

"Sampling lets the server call an LLM, so it is how you add AI to a server." This hides the direction (the server asks the client), the deprecation, the back-channel need and the approval step. A second weak answer recommends sampling for new work without mentioning that the spec advises against it.

---

## Question 4 — Your MCP server has to scale to three replicas. What changes if it holds no session state?

**A strong answer contains**

- Define the term: session state is what the server remembers between requests from one client.
- Handshake era: a session id may be issued, the default keeps the session in one worker's memory, so a load balancer needs sticky sessions or follow-ups fail with "Session not found". The alternative on the legacy path is `stateless_http=True`, at the cost of the server-to-client channel and resumability.
- Modern era (2026-07-28): no handshake, no session, no GET stream and no resumability. Every request carries its protocol version, client info and capabilities in `_meta`. Any replica can answer, with no sticky sessions.
- How a stateless server asks for input: an input-required result with `inputRequests` and `requestState`, and a client retry with `inputResponses`. The state travels with the request instead of sitting in memory.
- Your own test: two copies on two ports, alternating requests. Say plainly that the test is yours, and what you actually saw.
- Maturity: the modern model and the SDK path are Emerging, and many hosts still speak the older era.

**A common weak answer**

"Just put the state in Redis." That may be a valid design on the legacy path, but it dodges the question: it misses what the protocol changed, and it skips the stateless alternative where nothing needs to be shared. Another weak answer: "stateless means no auth", which mixes up session state with identity.

---

## Question 5 — A client's `requestState` comes back on a retry. What do you do with it? And how do you test a server that must serve both protocol eras?

**A strong answer contains**

- `requestState` is opaque to the client and attacker-controlled input to the server. If it influences authorization, resource access or business logic, its integrity must be protected (HMAC or AEAD) and state that fails verification rejected. Put the principal, a short expiry and a request identifier inside.
- The retry carries a new JSON-RPC `id` and is allowed only on `prompts/get`, `resources/read` and `tools/call`.
- Testing both eras: run a matrix (stdio and HTTP, `auto` and `legacy` modes), record progress arrival, sampling result and exact error text per cell, and keep it with the code. Read the real error rather than predicting it. Check `client.protocol_version` to know which era you got.
- Add a test that fails if progress ever goes down, and a two-copies test for the state claim.
- Be honest about what you did not verify: for example, whether the SDK can do sampling through the modern path, or exactly where `stateless_http` belongs.

**A common weak answer**

"It's just a token we echo back, so we trust it." That is the vulnerability. A second weak answer says "we tested it once on stdio, so it works everywhere", which ignores that behaviour differs by transport and era.

---

## Questions 6 to 9 (added 2026-11, deepening) — senior level

These test design judgement, not recall. Answer aloud in about three minutes each. Say what you verified and what you did not.

## Question 6 — Design confirm-before-delete for an MCP server that runs on five replicas. Walk me through the wire and the failure modes.

**A strong answer contains**

- The mechanism: the client calls `tools/call`. The server returns `resultType: "input_required"` with an `inputRequests` map (key to an `elicitation/create` request with a flat form schema) and a `requestState`. The client collects the answer and retries the same request with `inputResponses` and the echoed state. The retry uses a different JSON-RPC `id`. Each leg is an independent request, so any replica can serve either one.
- The server must handle `accept`, `decline` and `cancel` as normal outcomes, and `accept` with `confirm: false`. It must not assume the client will answer or retry.
- `requestState` is attacker-controlled. It needs an HMAC or AEAD seal, with principal, a short expiry and a request identifier inside, and failed state must be rejected. In Python the SDK seals by default with a per-process key, so five replicas need the same `RequestStateSecurity` key (at least 32 bytes), the same server name or `audience`, and key rotation by listing the new key first.
- Failure modes by name: a retry on another replica gives `-32602 "Invalid or expired requestState"`; a retry after the 600 s TTL fails; sealing does not give single use, so one-time redemption needs a shared store; the data can change between legs, so carry what the user saw in the state and ask again on a mismatch.
- Maturity: elicitation is Established as a concept but delivered through MRTR, which is Emerging. Use form mode only for non-sensitive data. A credential needs URL mode with a check that the person who opens the URL is the person asked.
- Evidence from your own work: "in my exercise I carried the ticket count in the state and re-asked on a mismatch".

**A common weak answer**

"The server waits for the user's reply, then continues." That describes a held connection or a server-to-client request, which the 2026-07-28 server may not make. Another weak answer: "I store the pending delete in a dictionary keyed by session", which is the state the design removes and breaks on replica two.

---

## Question 7 — A tool must run for 20 minutes and survive the client restarting. What do you build with the Python SDK today?

**A strong answer contains**

- The ideal is the tasks extension (`io.modelcontextprotocol/tasks`): the server returns a `CreateTaskResult` (`resultType: "task"`, `taskId`, `status`, `ttlMs`, `pollIntervalMs`), the client polls `tasks/get`, may send input with `tasks/update` and cancel with `tasks/cancel`, and the task id survives a client restart. Statuses `completed`, `failed` and `cancelled` are terminal. The client must declare the extension, and the server alone decides per request whether to return a task.
- The honest limit: the Python SDK v2 does not implement the tasks extension yet, and the extension is "Beta, to Core". The exact method shapes were not read beyond the fields above, so check the ext-tasks specification before building.
- The fallback (team advice, say it is advice): a start tool that returns a state handle (a job id) after creating the job in shared storage, plus a status tool that takes the id. Use 128 bits of randomness, check `(handle, principal)` on every call, return a clear "expired" error, and offer a way to cancel.
- Why not one long call: there is no resumability in 2026-07-28. If the response stream breaks, the request is lost and must be re-issued with a new id. Timeouts: set one on every request and a maximum even if progress resets the clock. A default 5-second HTTP client timeout can cut a long call.
- Progress and cancellation: report progress on the request's stream while it lives. On cancel, stop work and clean up in `finally`. Make a re-issued start call idempotent.

**A common weak answer**

"Make the call long and send progress notifications." That ignores that a broken stream cannot be resumed, that the client cannot restart and find the work again, and that proxies and timeouts cut long calls. A second weak answer claims tasks "just work in the Python SDK", which is not what the docs say.

---

## Question 8 — Review this: a server keeps a per-connection `current_basket` dictionary and a `select_basket` tool that makes `add_item` appear in the tool list. What is wrong, and what do you change?

**A strong answer contains**

- The spec calls MCP a stateless protocol: servers MUST NOT rely on prior requests on the same connection, SHOULD NOT require the same connection or process for related operations, and state spanning requests MUST be referenced by an explicit identifier the client passes on each request. An open stdio process is not a session.
- Tool, resource and prompt lists may no longer vary per connection or as a side effect of other calls, so the `select_basket` pattern is not allowed.
- The fix is a state handle (SEP-2567): `create_basket` returns an opaque id in `structuredContent`; `add_item(basket_id, ...)` is always listed and takes the id. The pattern is guidance, not a protocol construct.
- Handle design: at least 128 bits of secure randomness and a bounded lifetime when unauthenticated; validate `(handle, auth_context)` on every call; same error for missing and foreign handles; a clear "expired" error; creation takes parameters; offer `destroy_*` and `list_*`; document durability in the `create_*` description. The client must keep the handle through context compaction.
- A dictionary in process memory is still session state in disguise. Another replica does not know the handle, so the baskets must live in shared storage.
- What does not change: authentication and identity. Stateless is not "no auth".

**A common weak answer**

"Use sticky sessions so each client keeps its dictionary." That is a legacy-path workaround. It ignores that 2026-07-28 removed sessions and that restarting a process loses every basket. Another weak answer: "stateless means we cannot keep any data", which confuses server state with state the client names explicitly.

---

## Question 9 — You run three replicas. Which things fail silently, and how do you find out before a customer does?

**A strong answer contains**

- Subscriptions: the default `InMemorySubscriptionBus` is per process. A publish on one replica never reaches a `subscriptions/listen` stream on another, and nothing errors. Fix: implement the two-method `SubscriptionBus` (`publish`, `subscribe`) over real pub/sub. Events are cues with no replay. With no middleware, any caller can watch any URI.
- Request state: a per-process sealing key breaks retries on other replicas, with a loud `-32602`. Share the key.
- Caching: `ttlMs` and `cacheScope` are hints. Use `"private"` for lists that vary with entitlements, because `cacheScope` is not access control. Never cache MRTR retries. Keep `tools/list` order deterministic. Python defaults are `ttlMs: 0` and `"private"`.
- Legacy path: without sticky sessions, "Session not found" (`404`). Session limits: `session_idle_timeout` 1800 s and `max_sessions` 10 000 (`503`).
- How to find out: a two-copies test (alternate requests between two ports, as in lab step 10 and step 17), a cross-replica test for each feature, and tracing. `traceparent`, `tracestate` and `baggage` travel in `_meta`; with the Python SDK on both sides it is automatic, but spans are no-ops without `opentelemetry-sdk` and an exporter. Server logs of rejected state and unknown session ids are the other signal.
- Be honest about what was verified: say which of these you ran and which you read.

**A common weak answer**

"We test on one instance and monitor errors." The worst of these bugs raise no error, so an error monitor sees nothing. Another weak answer: "put everything behind a load balancer and it scales", which skips the per-process bus, the sealing key and the cache scope.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
