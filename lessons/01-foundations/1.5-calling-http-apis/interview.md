# 1.5 Interview questions — calling HTTP APIs

Nine questions an interviewer may ask for an agent engineering role (questions 1 to 5 are the base set, 6 to 9 were added 2026-11 at senior level). They map to JD lines R1 (agents on the Claude API, which is an HTTP API) and R2 (custom tools that connect agents to internal APIs). This topic supports those lines. It does not cover them alone.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my stock client I ..." is stronger than a general statement.

---

## Question 1 — Your code makes one HTTP call. Walk me through everything that can go wrong, and how your code tells the cases apart.

*The interviewer may ask you to draw the request going out and the response coming back.*

**A strong answer contains**

- Two families of failure: a response came back with a bad status, or no response came back at all.
- No response: the client library raises by itself. Timeouts (connect, read, write, pool) and other request failures such as a connection error.
- A response with a 4xx or 5xx: it is a normal response object. Nothing is raised until you call `raise_for_status()`, which raises `HTTPStatusError`. The exception still carries the response, so the status code and headers can be read.
- A third case people forget: a 2xx whose body is not what you expect. No status code catches it. You decode it with a guard and validate it against a schema.
- How the code separates them: narrow `except` blocks, most specific first (`TimeoutException`, `HTTPStatusError`, `RequestError`), because the classes form a tree and Python takes the first match.
- The result is a small, fixed set of outcomes the caller can act on.

**A common weak answer**

"I wrap it in a try/except and log the error." One `except` cannot tell a 404 from a timeout, and the answer never mentions that an error status does not raise by itself, or that a 200 can still carry a bad body.

---

## Question 2 — A call failed. How do you decide whether it is worth trying again?

**A strong answer contains**

- Start from the status class. 4xx says the request is the problem: the same request gets the same answer, so fix it, do not resend it.
- The exception is 429 (rate limiting): waiting helps.
- 5xx says the server is the problem, and a timeout says no answer came in time. Both may be worth another attempt later.
- `Retry-After`: a response header that says how long to wait. It goes with 429 and 503. It has two forms, a number of seconds or a date, and it may be absent. Code must handle all three.
- An honest label: "4xx do not retry, 5xx may retry" is common practice and a rule of thumb, not a rule from the HTTP documents. A particular API may differ, so read its documentation.
- Separation of duties: the client classifies and reports. The policy (how many attempts, how long to wait) sits one level up.
- 401 against 403, if the interviewer goes there: unauthenticated against refused. Resending the same credentials does not fix a 403.

**A common weak answer**

"I retry three times with a sleep." It retries everything, including a 400 or a 404 that can never succeed, and it ignores what the server said in `Retry-After`.

---

## Question 3 — What timeout do you set on an HTTP call, and what does that number actually guarantee?

**A strong answer contains**

- Always an explicit timeout, set on the client or on the request. Never `timeout=None`.
- Why it matters for agents: a tool that wraps a hung call stalls the whole agent loop.
- What the number means in `httpx`: a limit on inactivity in each phase, not on the whole call. The default is 5 seconds.
- The four phases: connect, write, read, pool. They can be set separately, for example a different value for connecting.
- The limit of that: a server that keeps sending small pieces can hold a call open much longer than the number suggests. If you need a cap on the whole operation, the per-phase timeout does not give it to you.
- A timeout is a classified outcome, not a crash: it is caught, reported, and may be retried later.

**A common weak answer**

"Five seconds, so the call never takes more than five seconds." This reads a per-phase inactivity limit as a total limit. A second weak answer is "I removed the timeout because the API is slow", which turns a visible error into a silent hang.

---

## Question 4 — How do you test code that calls an API you do not control?

**A strong answer contains**

- Replace the transport, not the code under test. With `httpx.MockTransport` a handler function receives the request and returns the response you choose. No server, no network, no account, no cost.
- What to script: a success, a 4xx, a 429 with `Retry-After`, a 5xx, a timeout raised by the handler, and a 2xx with a body of the wrong shape.
- Design that makes it possible: the client object is passed in, so a test can hand in one that uses the mock.
- What to assert: the returned outcome, and what the mock received (method, path, body, and that no second request was sent).
- The same code can run against the mock or the real transport, chosen by configuration.
- The limits, stated without being asked: a mock returns only what you told it to. Timeouts are simulated and nothing waits. It does not show the real server's error bodies, rate limits or speed. Passing against a mock is not proof against a slow or flaky real system.

**A common weak answer**

"I call the real API in my tests", or "I mock it" with no account of what the mock leaves unproven. The first is slow, may cost money and cannot produce a 500 on demand. The second treats a green test run as proof of real-world behaviour.

---

## Question 5 — You are wrapping an internal HTTP API as a tool for an agent. The API returns 200. What can still be wrong, and what do you keep out of your logs?

**A strong answer contains**

- A 200 says the exchange worked. It does not say the body is JSON, or that it has the fields you need. Decode it with a guard, then validate it against a schema before using it.
- Treat the reply as untrusted input, even from an internal system.
- 204 means there is no content. Check the status before decoding.
- A 3xx is neither success nor error. `httpx` does not follow redirects by default, so the reply comes back as it is.
- Check what you send as well: values that go into the URL path or the body are validated first, so the tool never sends a request it already knows is wrong.
- Logs: method, path, status code and elapsed time. Not full headers and not bodies, because they may hold secrets such as API keys, or personal data.
- Secrets come from the environment, not from a file.
- One client reused across calls, closed properly, so connections are pooled.

**A common weak answer**

"If it's a 200, I return `response.json()`." This trusts the status code to vouch for the body. A second weak answer is "I log the full request and response for debugging", which puts keys and personal data into the logs.

---

## Senior-level questions (added 2026-11, deepening)

Four more, harder questions. They cover retries and idempotency, streaming, production concurrency, and migrating libraries. Answer them aloud before reading the notes. Use your own lab steps 11 to 19 and exercise Part B as examples: "in my feed client I ..." is the strongest opening.

---

## Question 6 (added 2026-11, deepening) — Design the retry policy for an agent tool that creates things with `POST`. What may you retry, and what stops you creating duplicates?

*The interviewer may add: "the tool times out after the server already processed the request. Then what?"*

**A strong answer contains**

- The core problem: a timeout does not say whether the server did the work. Say "I do not know", not "it failed".
- Safe and idempotent methods from MDN: `GET`, `HEAD`, `OPTIONS`, `TRACE` are safe, and `PUT` and `DELETE` are idempotent but not safe. `POST` and `PATCH` are not guaranteed to be idempotent. A client can safely retry an idempotent request when in doubt.
- For `POST`: an `Idempotency-Key` header. One key per logical action, made before the first attempt, the same on every retry, never reused for a different payload. The server stores key and result and does not repeat the work.
- The honest status: the header is an IETF Internet-Draft (version 09), not an RFC. A given API may ignore it. Read that API's docs before relying on it, and say you do not know of a named API that honours it from these sources.
- The draft's server answers: `400` missing key, `422` key reused with a different payload, `409` retry while the original is still in progress.
- What to retry: connection errors (usually safe, the request was probably not sent), timeouts and 5xx for idempotent calls or calls with a key, and 429 after waiting. Not other 4xx. Cap the attempts. A spend-cap 429 has no `retry-after` and keeps failing until access resumes.
- Wait for `retry-after` when present (seconds or a date), else back off. Name a documented policy you would copy: the Claude SDK retries connection errors, timeouts, 408, 409, 429 and 500 and above, follows `x-should-retry`, backs off from 0.5 to 8 seconds, and stops after two retries by default.
- Separation of duties: classify in the client, decide the policy one level up, and log the attempt count.

**A common weak answer**

"I retry three times with exponential backoff." It does not distinguish methods, so a `POST` after a read timeout creates duplicate orders. It never says what a timeout means, mentions no key, and does not cap a 429 loop.

---

## Question 7 (added 2026-11, deepening) — You call an LLM API with streaming on. What can fail after the status line says 200, and how does your client stay safe?

*The interviewer may ask you to sketch the loop.*

**A strong answer contains**

- The status line and headers are sent first. `raise_for_status()` sees only those. The failure can arrive later as an event: `event: error` with `data: {"type": "error", "error": {"type": "overloaded_error", ...}}`. Outside a stream the same condition is HTTP 529. The official SDK does not retry an error inside a stream.
- The wire format: Server-Sent Events, MIME type `text/event-stream`, UTF-8 text, messages separated by a blank line, fields `event`, `data`, `id`, `retry`, comment lines starting with a colon. Several `data:` lines join with a newline.
- The Claude event flow: `message_start`, then per block `content_block_start`, `content_block_delta`, `content_block_stop`, then `message_delta`, then `message_stop`, with `ping` at any time.
- The loop's rules: skip `ping` and unknown events (new types may be added), raise on `error` and keep the partial text, and treat a stream that ends without `message_stop` as truncated (a reading of the flow, say so).
- Resource safety: `async with client.stream(...)` so the response is closed. In manual mode, `aclose()` is the developer's duty.
- Time: per-phase timeouts do not bound the whole stream. Put `asyncio.timeout` (Python 3.11 or later) around the whole read, catch `TimeoutError` outside the block, and remember it is a different class from `httpx.TimeoutException`.
- Parsing: use the SDK or a maintained parser (`httpx-sse` is beta and **Emerging**) in production, not a hand-written one. The hand-written one is for understanding.
- A candid limit: you tested it against a mock. A mock cannot trickle bytes, so the deadline's value against a real slow server is unproven.

**A common weak answer**

"I check the status code and then read the stream." It treats a 200 as success, has no plan for an `error` event or an early end, and has no deadline, so a stalled stream hangs the agent loop.

---

## Question 8 (added 2026-11, deepening) — You are told to make your HTTP layer production-ready for fifty concurrent agent calls. What do you change, and what do you log?

*The interviewer may ask what a mock-based test suite does not prove.*

**A strong answer contains**

- One long-lived `AsyncClient` per process (or per agent), closed on shutdown. Not one per call: the docs warn that pooling only helps with a shared client.
- Explicit settings: per-phase `httpx.Timeout`, a total deadline with `asyncio.timeout` around each logical call, and `httpx.Limits` set on purpose. The defaults are `max_connections` 100, `max_keepalive_connections` 20 and `keepalive_expiry` 5 seconds. If the pool is smaller than the number of concurrent calls, the extra calls wait and can end in `PoolTimeout` (say this is a reading of two docs pages).
- Rate limits: concurrency is not the same as a rate. The Claude API uses a token bucket, so a short burst can get a 429 even under the per-minute number. Read `retry-after` and the `anthropic-ratelimit-*` headers, spread calls, and cap retries.
- HTTP/2 only when many concurrent calls go to a server that supports it. It is opt-in (`httpx[http2]`), the docs call HTTP/1.1 more battle-tested, and `response.http_version` tells you which you got.
- TLS: verification on by default. A corporate CA means a custom `ssl` context, not `verify=False`. Proxies are set on the client.
- Observability in one place: an async response event hook that logs method, path, status, `request-id` and elapsed time (measured yourself), and `retry-after` and remaining-limit values on a 429. Forward a `traceparent` header to follow a request across services. Never log `Authorization` or `x-api-key`.
- Auth: a token that expires is handled by an `httpx.Auth` subclass that refreshes on a 401 and retries.
- What a mock does not prove: TLS, HTTP/2, pool limits, real timeouts, proxies, and real error bodies. Keep one smoke test against a real endpoint.

**A common weak answer**

"I use asyncio.gather and a semaphore." It never mentions the pool, the deadline, the rate limit as a separate limit, per-call logging, or what the tests do not cover. A second weak answer is "I turn off verification because of the proxy".

---

## Question 9 (added 2026-11, deepening) — Your team is moving a tool from `requests` to `httpx` (or the other way). What behaves differently, and which differences cause outages?

**A strong answer contains**

- Redirects: `requests` follows them by default for all verbs except `HEAD`. `httpx` does not (`follow_redirects=True` to follow). A 3xx that used to be followed now arrives as a response, and `raise_for_status()` on it raises in the checked version.
- Timeouts: `requests` has no default timeout ("nearly all production code should use" `timeout`). `httpx` defaults to 5 seconds of network inactivity. Neither bounds the whole call.
- Exception names: `RequestException`, `ConnectionError`, `Timeout`, `HTTPError` against `httpx.HTTPError`, `ConnectError`, `TimeoutException` with four children, `HTTPStatusError`. Code that catches by name must be rewritten, and the `httpx` tree has to be read for ordering.
- `r.json()` on bad JSON or a 204: `requests.exceptions.JSONDecodeError`. In `httpx` the checked version raised the standard `json.JSONDecodeError`, a `ValueError`.
- Authorization on a cross-host redirect: `requests` removes it. What `httpx` does was not found in the pages read, so check before turning `follow_redirects` on.
- Body details: with `requests`, `data=json.dumps(payload)` does not set the JSON `Content-Type`. `json=payload` does in both.
- Testing: `MockTransport`, `pytest-httpx` and RESPX for `httpx`. The mocks of the old library do not carry over.
- Candour about sources: only the `requests` quickstart was read, so the advanced features (Session, adapters, retries) are not compared, and `httpx` is still below 1.0.

**A common weak answer**

"They are basically the same, just change the import." That misses the redirect and timeout defaults and the exception names, which are exactly the changes that cause silent hangs or uncaught errors.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
