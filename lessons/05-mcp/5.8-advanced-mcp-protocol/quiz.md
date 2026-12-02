# 5.8 Quiz — advanced MCP: progress, sampling, roots, transports and state

16 questions, from easy to hard (10 original, 6 added 2026-11). Write your answers down before you look at the answers at the end. No code needs to be run.

**Pass mark:** 8 out of 10 on questions 1 to 10, with questions 7 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the two standard MCP transports. Which older HTTP transport is deprecated?

**2. (easy)** Which method name carries a progress update, and which of its parameters are required and which optional?

**3. (easy)** Where does the sender put the progress token, and what types may it have?

**4. (easy)** In the Python SDK, where do you pass `progress_callback`: to `Client(...)` or to `call_tool(...)`? What happens on the server if the client passes none?

**5. (medium)** A server sends progress values 1, 3, 2 for one request. What is wrong? And what is the rule when the total is unknown?

**6. (medium)** Your server runs over stdio and a developer adds one `print("starting")` at the top. What goes wrong, and where should the message go?

**7. (medium)** A sampling request must carry one field that a normal chat call often leaves out, and the client has a duty about it. Name the field. Name two other things the client may do to the request, and say who makes the final choice of model.

**8. (hard)** On the old handshake path, you put three copies of your HTTP server behind a load balancer. Clients get "Session not found" on their second request. Explain why, and give two ways to fix it. What does each fix cost?

**9. (hard)** In the 2026-07-28 era a server may not start requests. A tool needs the client's model to write a summary. Describe how this still works. Name the result type, two things it carries, what the client sends on the retry, and one rule about the retry's JSON-RPC `id`.

**10. (hard)** A teammate says: "`requestState` is just an opaque string the client sends back, so we can put the user's role in it as plain JSON." What is wrong with this, and what must the server do? Also say why sampling is not recommended for new work, and what to do instead.

### Questions 11 to 16 (added 2026-11, deepening)

Pass mark for these: 5 out of 6, with 14 to 16 in full sentences.

**11. (medium)** A confirm-before-delete tool uses elicitation. The user closes the dialog and presses Escape. What `action` does the server get, and should the tool raise an error? Name the other two actions.

**12. (medium)** A server runs on 3 workers with the Python SDK's default settings. About one in three MRTR retries fails with JSON-RPC `-32602`. Give the message and the fix.

**13. (medium)** Over stdio, what must a client send to cancel request 7? Over Streamable HTTP, what is the cancellation? What should Python tool cleanup use, `except` or `finally`, and why?

**14. (hard)** Your `connect_database` tool, when called, makes a `query` tool appear in `tools/list`. Why is this not allowed in 2026-07-28, and what do you change? Name the design pattern and give three rules for the ids it uses.

**15. (hard)** Pick MRTR, the tasks extension or a state handle for each: (a) "ask the user which of two files to overwrite", (b) a 20-minute data export that must survive a client restart, (c) a shopping basket. For the tasks answer, say what the Python SDK offers today, and name the terminal statuses.

**16. (hard)** A server sets `cacheScope: "public"` on `tools/list` because "only logged-in users can reach it anyway". Two users with different entitlements see each other's tools. What is wrong? What value is right, and what does `ttlMs: 0` mean? Also: a client on replica B subscribes with `subscriptions/listen`, and a publish happens on replica A. What does the client see, and why?

---
---

## Answers

**1.** stdio and Streamable HTTP. The 2024-11-05 HTTP+SSE transport is deprecated, and new code should not use it. — Lesson 3.6.

**2.** `notifications/progress`. Required params: `progressToken` and `progress`. Optional: `total` and `message`. — Lesson 3.2.

**3.** In the request's `_meta` field, as `progressToken`. It must be a string or an integer, and unique among active requests. — Lesson 3.2.

**4.** To `call_tool(...)`, per call. If the client passes none, `ctx.report_progress(...)` does nothing, so the tool can report without checking. — Lesson 3.3.

**5.** `progress` must increase with every notification, so 2 after 3 breaks the rule. The rule holds even if `total` is unknown. Values may be floats. — Lesson 3.2.

**6.** On stdio, standard output carries the protocol messages, so the line is read as a bad message and can break the connection. Log to stderr instead (for example with `logging`). — Lesson 3.6, mistake 7.

**7.** `maxTokens` is required and the client MUST respect it. The client MAY change or ignore `systemPrompt`, `temperature`, `stopSequences` and `metadata` (any two). The client makes the final model choice; `modelPreferences` (hints and cost, speed and intelligence priorities) is advice. — Lesson 3.4.

**8.** On the handshake path the server may issue a session id, and the default keeps the session in one worker's memory. A request routed to another copy has no such session, so it fails. Fixes: (a) sticky sessions, which route one client to the same copy, at the cost of routing work and uneven load; (b) `stateless_http=True` on the legacy path, which needs no stickiness but loses the server-to-client channel (sampling, elicitation, roots listing) and resumability. — Lesson 3.7.

**9.** The server answers the original `tools/call` with an `InputRequiredResult` (`resultType: "input_required"`) that carries `inputRequests` (server-chosen keys mapped to request objects) and optionally `requestState`. The client retries the original request with `inputResponses` (keys matching) and echoes `requestState` exactly. The retry MUST use a different JSON-RPC `id`. It is allowed only on `prompts/get`, `resources/read` and `tools/call`. No state is stored on the server between the two requests. — Lesson 3.8.

**10.** The client controls `requestState`, so the server MUST treat it as attacker-controlled input. If it affects authorization, resource access or business logic, the server must protect its integrity (HMAC or AEAD) and reject state that fails verification. It should hold the principal, a short expiry and a request identifier. Plain JSON with a role would let any client write `"admin"`. Sampling is deprecated as of 2026-07-28; new work should call an LLM provider API directly. That means the server holds the key and pays, and there is no client approval step. — Lessons 3.4 and 3.8.

### Answers 11 to 16 (added 2026-11, deepening)

**11.** `cancel` (the user dismissed it without choosing). The tool should not raise: `decline` and `cancel` are normal outcomes that the tool must handle. The other two actions are `accept` (user submitted; for a form, `content` matches the schema) and `decline` (the user explicitly refused). — Lesson 3.9, mistake 15.

**12.** Message "Invalid or expired requestState", reason `invalid_request_state`, and the server logs `requestState rejected on tools/call: unknown key`. The SDK seals `requestState` with a per-process random key, so a retry that lands on another worker cannot unseal it. Fix: give every instance the same `RequestStateSecurity(keys=[key])` (key at least 32 bytes, the same server name or `audience`). Retrying after the 600 s default TTL fails the same way. — Lesson 3.10, mistake 13.

**13.** Over stdio the client MUST send `notifications/cancelled` with `requestId: 7`. Over Streamable HTTP, closing the SSE response stream is the cancellation, and no notification is needed. Use `finally`, because it runs the cleanup while cancellation keeps propagating, whereas `except` can swallow it. Async cleanup needs a shield: `with anyio.move_on_after(5, shield=True): ...`. — Lesson 3.13, mistake 19.

**14.** In 2026-07-28 `tools/list`, `resources/list` and `prompts/list` may no longer vary per connection or as a side effect of other calls, because the protocol has no session. Always expose `query` and add a `connection_id` argument. The pattern is the state handle (SEP-2567): a creation tool returns an id, later tools take it as an ordinary argument. Rules (non-normative guidance): opaque ids; validate `(handle, auth_context)` on every call; at least 128 bits of secure randomness plus a bounded lifetime for an unauthenticated server. Also acceptable: document durability, return a clear "expired" error, offer `destroy_*` and `list_*`. — Lesson 3.16, mistake 17.

**15.** (a) MRTR with elicitation: one answer, in seconds, nothing stored. (b) The tasks extension: a durable task id and polling, so the work survives a disconnect or restart. The Python SDK v2 does not implement the tasks extension yet (TypeScript has `@modelcontextprotocol/ext-tasks`), so in Python a state handle plus a status tool is the team's suggested workaround. Terminal statuses: `completed`, `failed`, `cancelled`. (c) A state handle: an explicit basket id passed on every call. — Lessons 3.11 and 3.19.

**16.** `cacheScope` is a cache-sharing hint, not access control, and servers MUST NOT rely on it for access control. `"public"` means no user-specific data, so a shared cache may serve it to anyone. With different entitlements the list is user-specific, so use `"private"` (same authorization context only). `ttlMs: 0` means the result is immediately stale. Subscriptions: the client sees nothing and no error. The default `InMemorySubscriptionBus` is per process, so a publish on A never reaches a stream on B. The fix is a `SubscriptionBus` over real pub/sub, passed as `subscriptions=bus`. — Lessons 3.15 and 3.18, mistakes 18 and 21.
