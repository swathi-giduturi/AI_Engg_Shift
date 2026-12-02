# 1.5 Quiz — calling HTTP APIs

10 questions, from easy to hard, plus 8 added 2026-11 (deepening) as questions 11 to 18. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10 on questions 1 to 10, with questions 6 to 10 answered in full sentences. On the added questions 11 to 18, 6 out of 8, with 14 to 18 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the three parts of an HTTP response. For each, give the `httpx` expression that reads it from a response `r`.

**2. (easy)** Put each status code in its class, and say whose problem it points to: 201, 404, 429, 503.

**3. (easy)** True or false: "If the server answers 500, `client.get(...)` raises an exception." Explain.

**4. (easy)** Write one `client.post` call that sends the dict `{"title": "Printer is down"}` as a JSON body to the path `/tickets`, with a `user-agent` header of `my-app/0.0.1` and the query parameter `page=2`.

**5. (medium)** A server replies 401 to one call and 403 to another. What does each mean, and why is "send the same credentials again" the wrong reaction to the 403?

**6. (medium)** What is the default timeout in `httpx`, and what exactly does it limit? Name the four timeouts and the phase each one covers.

**7. (medium)** The server never answers and `httpx` raises `ReadTimeout`. What does this function return, and why?

```python
def fetch(client, path):
    try:
        r = client.get(path)
        r.raise_for_status()
    except httpx.HTTPError:
        return "request failed"
    except httpx.TimeoutException:
        return "timed out, may retry"
    return r.json()
```

Give two things that are wrong with it.

**8. (medium)** A response has status 503. Your code runs `wait = int(r.headers["Retry-After"])`. Give two different replies for which this line fails, and say what the code should do in each case.

**9. (hard)** The server replies 503 with the body `{"error": "maintenance"}`. Trace this code line by line. What does the user see?

```python
try:
    r = client.get("/price/42")
    data = r.json()
except httpx.HTTPStatusError as exc:
    print("server said", exc.response.status_code)
    data = {}
print("price is", data["price"])
```

**10. (hard)** A client is built with `httpx.Client(timeout=httpx.Timeout(10.0, connect=60.0))`. A colleague says: "So no call through this client can take longer than 60 seconds." Is that right? Then name two things that a test suite running against `MockTransport` cannot tell you about this client's timeout behaviour.

### Added questions (added 2026-11, deepening)

**11. (medium)** Which of `GET`, `PUT`, `DELETE`, `POST`, `PATCH` are idempotent according to MDN? A `PUT` and a `POST` each end in a `ReadTimeout`. Why may you resend the `PUT` without thinking twice but not the `POST`?

**12. (medium)** What does an `Idempotency-Key` header let you do, who creates the key, when, and what does the server do when it sees the same key again? What is the status of this header as a standard, and what does the draft say a server should answer when a key is reused with a different payload?

**13. (medium)** A response has status 401 with a `WWW-Authenticate` header, and another has status 403. What does each tell the client? Name two `httpx` ways to send credentials, and say why Basic authentication on its own gives no cryptographic security.

**14. (hard)** A streamed Messages-style call returns HTTP 200, `raise_for_status()` passes, and yet the answer is incomplete. Give two different things you might find in the stream. How must the reading loop treat `ping`, an event name it has never seen, and an `error` event?

**15. (hard)** `timeout=5.0` is set, and a streamed call still runs for two minutes. Explain why, show how to bound the whole call, say which Python version that needs, and say which exception you catch and where. Is that exception the same as `httpx.TimeoutException`?

**16. (hard)** Your loop pages through a list API. Name the two ways the next page is announced in the lesson, say what ends the loop in each, and say what protects you from a server that never stops. Which `httpx` attribute parses the `Link` header?

**17. (hard)** A call gets a 429 with no `retry-after` header, again and again. Give one explanation from the Claude docs, say what the SDK's default retry policy would do, and say which reply headers you would log to see how close you are to the limit. What does "token bucket" mean for a burst of calls?

**18. (hard)** You set a response event hook on an `AsyncClient` with a plain `def` function. What goes wrong? Give two useful things to do in a hook, one thing never to log, and three things a `MockTransport` test run cannot tell you about the client.

---
---

## Answers

**1.** The status code: `r.status_code` (an `int`). The headers: `r.headers` (lookup ignores upper and lower case). The body: `r.json()` for decoded JSON, or `r.text` for the body as a string. — Lesson 3.3.

**2.** 201 Created: Successful (200-299), no problem. 404 Not Found: Client error (400-499), the request is the problem. 429 Too Many Requests: Client error, the client is sending too fast, and waiting helps. 503 Service Unavailable: Server error (500-599), the server is the problem. — Lesson 3.4.

**3.** False. A response came back, so the HTTP exchange worked and `httpx` returns a normal response object. Nothing is raised until your code calls `r.raise_for_status()`, which raises `httpx.HTTPStatusError` for an error status. — Lesson 3.6.

**4.**

```python
r = client.post("/tickets", json={"title": "Printer is down"},
                headers={"user-agent": "my-app/0.0.1"}, params={"page": 2})
```

`json=` takes the dict, `headers=` takes a dict, `params=` takes the query parameters. — Lesson 3.2.

**5.** 401 Unauthorized really means "unauthenticated": the client has not proved who it is and must authenticate. 403 Forbidden means the client does not have access rights, so the server refuses. Sending the same credentials again after a 403 changes nothing, because the server is not asking who you are. It is refusing what you asked for. — Lesson 3.4 and mistake 9.

**6.** `httpx` raises a `TimeoutException` after 5 seconds of network inactivity. It is a limit on inactivity in each phase, not on the whole request. The four are: connect (establishing the socket connection), write (sending a chunk of data), read (receiving a chunk of data), pool (getting a connection from the pool). — Lesson 3.8.

**7.** It returns `"request failed"`. `ReadTimeout` is a child of `TimeoutException`, which sits under `TransportError`, `RequestError` and finally `HTTPError`. Python uses the first `except` that matches, so the `HTTPError` block catches the timeout and the timeout block never runs. Two things wrong: (1) the order, most specific class must come first; (2) one `except httpx.HTTPError` treats every failure the same, so a 404, a 500 and a connection failure cannot be told apart. Catch `TimeoutException`, then `HTTPStatusError`, then `RequestError`. — Lesson 3.7, mistakes 5 and 6.

**8.** (a) The header is absent. The square-bracket lookup fails, and even with `.get(...)` the result would be `None`, which `int` cannot convert. The code should treat it as "no wait time given". (b) The header is in the date form, for example `Wed, 21 Oct 2026 07:28:00 GMT`. `int` fails on that text. The code should recognise that it is not a whole number and either handle the date or report the raw value. `Retry-After` has two forms, and it is optional. — Lesson 3.5 and mistake 8.

**9.** Line 2: a normal response with status 503 comes back. Nothing is raised. Line 3: the body is valid JSON, so `data` becomes `{"error": "maintenance"}`. The `except` block does not run, because nothing called `raise_for_status()`. Last line: `data["price"]` raises `KeyError: 'price'`. The user sees a traceback about a missing key, with no mention of the 503. Even if `r.raise_for_status()` were added, the `except` block sets `data = {}`, so the last line would still raise `KeyError`. The failure must be handled, not replaced with empty data. — Lesson 3.6, mistakes 1 and 2.

**10.** Not right. The settings mean up to 60 seconds of waiting to connect and up to 10 seconds of waiting in each other phase. Each one limits the wait for one step, such as one chunk of data, not the whole call. By the lesson's reading of the timeouts page, a server that keeps sending small chunks may hold a request open far longer, and no exception is raised. Two things the mock cannot tell you: (1) whether the chosen values suit the real server, because with `MockTransport` the timeout is simulated and nothing really waits; (2) how the client behaves against a slow or flaky real network, such as a reply that arrives in slow pieces. The mock proves only that your code handles the exception when it is raised. — Lesson 3.8, section 7 (limits), mistake 4.

### Answers to the added questions (added 2026-11, deepening)

**11.** Idempotent: `GET`, `PUT` and `DELETE` (all safe methods, plus `PUT` and `DELETE`). `POST` and `PATCH` are "not guaranteed to be idempotent". A method is idempotent if one request has the same effect on the server as several identical ones. After a `ReadTimeout` you do not know whether the server did the work. Resending the `PUT` replaces the target with the same content again, so the outcome is the same. Resending the `POST` may do the work again, like `POST /add_row` adding a second row. — Lesson 3.11 and mistake 15.

**12.** It makes a non-idempotent call such as `POST` safe to retry. The **client** creates the key, once per logical action, before the first attempt (a random UUID is recommended), and sends the same key on every retry. The server stores the key with the result, and when the key comes again it does not repeat the work. The header is only an **IETF Internet-Draft** (version 09), not an RFC, so it is **Emerging**, and a given API may ignore it. The draft says a server should answer `422` when a key is reused with a different payload (and `400` when a required key is missing, `409` when the original is still being processed). — Lesson 3.12 and mistakes 16 and 17.

**13.** `401` means unauthenticated: the client has not proved who it is, and the `WWW-Authenticate` header names the schemes the server accepts, so the client asks again with an `Authorization` header. `403` means the server knows the client and refuses, so sending the same credentials again changes nothing. In `httpx`: `auth=("user", "pass")` or `httpx.BasicAuth(...)` (also `DigestAuth`, `NetRCAuth`), a custom `httpx.Auth` subclass, or a header set directly, such as `Authorization: Bearer <token>` (which is how the Claude API takes a key; `x-api-key` is its legacy fallback). Basic joins `username:password` and base64-encodes it, which MDN says "can easily be reversed", so it gives no cryptographic security and needs HTTPS. — Lesson 3.13 and mistake 9.

**14.** `raise_for_status()` sees only the status line, which was sent before the problem. In the stream you might find (a) an `event: error` message, for example `overloaded_error`, after some deltas, or (b) a stream that simply ends with no `message_stop` (cut short; the last point is the lesson's reading of the event flow). The loop must skip `ping` and any unknown event name (the docs say new types may appear and code should handle unknown types gracefully), must raise the `error` event itself and keep any partial text, and must treat the end without `message_stop` as a failure. — Lesson 3.17 and mistakes 21 and 22.

**15.** The `httpx` timeouts are per phase (connect, write, read, pool). They limit waiting for the next chunk, not the whole call, so a server that keeps trickling bytes can hold the call open (the lesson's reading of "network inactivity"; the `requests` docs say outright that `timeout` is not a limit on the entire response download). Wrap the whole call in `async with asyncio.timeout(seconds):`. That needs Python 3.11 or later; on 3.10 use `asyncio.wait_for(coro, timeout)`. When time runs out the cancellation becomes `TimeoutError`, and it "can only be caught outside of the context manager". It is **not** `httpx.TimeoutException`, which is a different class in the `httpx` tree, so a client that has both limits must handle both. — Lessons 3.8 and 3.18, mistake 19.

**16.** (1) The `Link` header: `Link: <...?page=4>; rel="next"` and so on. In `httpx`, `response.links` parses it into a dict keyed by `rel`. The loop ends when there is no `next`. (2) A cursor in the body (the Claude API): `next_page` holds an opaque token that you send back as the `page` parameter, and `null` means no more pages. Whichever you use, keep a hard cap on the number of pages, so a server that never stops (or a link that points at itself) cannot loop you for ever. A cursor is only valid with the `order` it was made with. — Lesson 3.15, mistake 24.

**17.** One explanation: the monthly spend cap was reached. That 429 has no `retry-after` header and "keeps failing until access resumes" (`rate_limit_error`, `error_code` `enforced_spend_limit_reached`), so you must limit retries after a 429. The SDK's default: up to two retries (three attempts), following `x-should-retry` if present, otherwise retrying connection errors, timeouts and statuses 408, 409, 429 and 500 and above, waiting for `retry-after` or using backoff from 0.5 to 8 seconds. Log `request-id`, `retry-after` and the `anthropic-ratelimit-*-remaining` values. "Token bucket" means capacity is continuously replenished up to your maximum rather than reset at fixed intervals, so 60 requests per minute may be enforced as about 1 per second, and a short burst can get a 429 even when you are under the per-minute number. — Lessons 3.12 and 3.16, mistake 18.

**18.** On an `AsyncClient`, the docs say hooks "MUST be async functions" (event hooks page). What happens with a plain function was not checked, so write the hook as `async def`. Useful hook jobs: log method, path, status and `request-id` for every call; add a trace header; record rate-limit headers; raise on 4xx and 5xx with `response.raise_for_status()`. Never log the `Authorization` or `x-api-key` header (or full headers and bodies). A `MockTransport` run cannot tell you about: TLS, HTTP/2, pool limits (`PoolTimeout`), real timeouts, proxies, or how the real server behaves. Keep one optional smoke test against a real endpoint. — Lessons 3.20 and 6, mistakes 25, 27 and 30.
