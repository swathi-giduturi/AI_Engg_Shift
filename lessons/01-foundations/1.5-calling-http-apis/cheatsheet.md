# Cheat sheet 1.5: Calling HTTP APIs (requests, responses, status codes, headers, timeouts)

**What it is:** sending a request to an HTTP API with `httpx` and handling the reply, an error status or no reply at all (timeout). Maturity: **Established** (`httpx` 0.29.0 released Nov 26, 2026, below 1.0; do not use the `1.0.dev6` pre-release). `Idempotency-Key` header and `httpx-sse`: **Emerging**.

Code in the lesson is "Not run by the content team"; confirm it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Client / server | Client sends the request; server sends the response. The server never speaks first. |
| Request parts | Method, URL (path), query params, headers, body. |
| Response parts | Status code, headers, body. |
| Status class | First digit: 1xx info, 2xx success, 3xx redirect, 4xx client error, 5xx server error. |
| Rate limiting | 429: too many requests in a given time. |
| Gateway | A server in front of another server that passes requests on (502, 504). |
| `HTTPStatusError` | Raised by `raise_for_status()`; has `.request` and `.response`. |
| `RequestError` | The request itself failed (no response). |
| Timeout | Limit on how long you wait; four kinds: connect, write, read, pool. |
| `Retry-After` | Response header: seconds (`120`) or an http-date. Goes with 429, 503, redirects. |
| `Content-Type` | Media type of the body; JSON is `application/json`. Strict server may answer 415. |
| `Client` | Reuses connections (pooling); use as `with` block. |
| `MockTransport` | Swaps the network for your handler function. Fake API, no account, no cost. |

## 2. How it works

1. Your code calls `client.post(path, json=..., headers=..., timeout=...)`.
2. The client builds the request (joins `base_url` + path, merges headers).
3. Takes a pooled connection (`PoolTimeout` if none free in time).
4. Connects (`ConnectTimeout`), sends (`WriteTimeout`), waits for reply (`ReadTimeout`).
5. You get a normal `Response`, for any status. A 404 or 500 does not raise.
6. `r.raise_for_status()` turns an error status into `HTTPStatusError`.
7. `r.json()` decodes the body.
8. Validate the data against your 1.3 schema (content team advice, not from the docs).

## 3. Syntax and commands

```python
pip install httpx          # inside your venv (Python 3.10+; was wrongly 3.8+)
r = client.post("/tickets", json={"title": "Printer is down"},
                headers={"user-agent": "my-app/0.0.1"}, params={"page": 2})
r.status_code   # int
r.headers       # case-insensitive lookup
r.json()        # decoded body;  r.text = str;  r.elapsed.total_seconds()
r.raise_for_status()   # returns response on 2xx; chainable
```

```python
try:
    r = client.post(path, json=payload)
    r.raise_for_status()
except httpx.TimeoutException:      ...   # most specific first
except httpx.HTTPStatusError as exc: exc.response.status_code
except httpx.RequestError:           ...
```

```python
httpx.Client(timeout=10.0)                           # client default
httpx.Timeout(10.0, connect=60.0)                    # 10s everywhere, 60s connect
httpx.Client(transport=httpx.MockTransport(handler), base_url="http://mock.local")
httpx.Response(429, headers={"Retry-After": "2"}, json={"error": "too many requests"})
raise httpx.ReadTimeout("simulated timeout")         # inside a handler
```

Compare by name: `httpx.codes.OK`. Exception tree: `HTTPError` > `RequestError` > `TransportError` > `TimeoutException` (Connect/Read/Write/PoolTimeout), `NetworkError` (ConnectError...); `HTTPError` > `HTTPStatusError`.

## 4. Decision rules

- Use `raise_for_status()` when you want a bad status to be an exception, not when you only branch on `r.status_code`.
- Use a `Client` (with `with`) for more than one call, not a new client per call.
- Use `timeout=` explicitly, always. Not `timeout=None`, especially in an agent tool (a hung call stalls the agent loop).
- Use narrow `except` blocks, not one `except httpx.HTTPError` (you cannot tell a 404 from a timeout).
- Retry (rule of thumb, not an HTTP rule): 429, 5xx, timeout may retry; other 4xx fix the request. Read the API's docs.
- Use `MockTransport` to practise and test your handling code, not to learn the real server's error bodies, limits or speed.
- Use an official SDK when the API owner ships one; keep this lesson to read its errors.
- This topic only classifies and reports. Retries are topic 2.4.

## 5. Common mistakes

- No status check, `r.json()` straight away → `raise_for_status()` or check `r.status_code`.
- `except HTTPStatusError` but no `raise_for_status()` in the `try` → add it.
- `timeout=None` → set an explicit timeout.
- Reading 5s as "whole call max 5s" → it limits inactivity per phase.
- `RequestError`/`HTTPError` above `TimeoutException` → most specific first.
- One `except httpx.HTTPError` → separate Timeout, Status, Request.
- Retrying a 4xx → fix the request (429 excepted).
- `int(Retry-After)` → handle seconds, date and absent.
- Same credentials after a 403 → 401 = not authenticated; 403 = known but refused.
- Trusting a 2xx body → validate against schema.
- `r.json()` on a 204 → check status first (empty body raised `JSONDecodeError` in the check run); guard with `except ValueError`.
- New or unclosed client per call → one client in a `with` block.
- Expecting redirects to be followed → `follow_redirects` defaults to `False`.
- Logging headers or bodies → log method, path, status, elapsed only.

## 6. Status to action map (lesson section 4; classification only)

| Reply | Meaning | Action |
|---|---|---|
| 4xx except 429 | Your request is wrong. | Do not retry. Fix the request. |
| 429 | You are sending too fast. | May retry later. Read `Retry-After`. |
| 5xx | The server has a problem. | May retry later. |
| Timeout | No reply in time. | May retry later. |

Rule of thumb, not an HTTP rule. Retries with backoff are topic 2.4.

## 7. Numbers and limits

- Default timeout: 5 seconds of network inactivity (httpx timeouts page). Not a total limit; our reading of that page.
- Four timeouts: connect, write, read, pool.
- `follow_redirects` default: `False` (API page).
- `Retry-After`: non-negative integer seconds, or an http-date (MDN).
- `httpx` 0.29.0, Nov 26, 2026 (PyPI); 0.28.1 was Dec 6, 2024. Not 1.0 yet. Python 3.10+.
- `r.json()` on an empty body: `json.decoder.JSONDecodeError` (a `ValueError`) in the 2026-11-27 check run. `raise_for_status()` raised on a 302 there too.
- `r.elapsed` raised `RuntimeError` right after `client.post(...)` on httpx 0.29.0 (check run); read it after the response is closed, or use `time.perf_counter()`.
- Mock timeouts are simulated; nothing waits.

## 6b. Added 2026-11 (deepening)

**Methods.** Safe+idempotent: GET, HEAD, OPTIONS, TRACE. Idempotent only: PUT, DELETE. Not idempotent: POST, PATCH. Retry idempotent methods freely after a timeout or 5xx; POST only with an `Idempotency-Key` the server honours (IETF draft 09, not an RFC). One key per action, same key on every retry, new key for a new payload. Draft server codes: 400 key missing, 422 key reused with different payload, 409 original still running.

**Retry policy to copy (Claude SDK, not HTTP law).** 2 retries by default (`max_retries`, 0 = off). Follows `x-should-retry`. Else retries connection errors, timeouts, 408, 409, 429, 500+. Waits `retry-after`, else backoff 0.5 to 8 s. A spend-cap 429 has no `retry-after` and keeps failing: cap retries. No retry of an `error` event inside a stream.

**Auth headers.** `Authorization: Bearer <token>` or `x-api-key` (legacy fallback) plus `anthropic-version` and `content-type: application/json`. Basic = base64 (not secret, use HTTPS). 401 + `WWW-Authenticate` = authenticate; 403 = refused. httpx: `auth=(user, pw)`, `httpx.BasicAuth`, `DigestAuth`, `NetRCAuth`, or subclass `httpx.Auth` with `auth_flow` (`yield request`). OAuth refresh: POST form `grant_type=refresh_token`, `refresh_token`, optional `scope`. Never log `Authorization`.

**Bodies.** `json=` (sets Content-Type, from 0.28.1 source), `data=` form, `content=` bytes, `files=` multipart. gzip/deflate auto-decoded; Brotli needs `brotlipy`, zstd `zstandard`. Claude size limits: 128 MB Messages, 256 MB Batches, 500 MB Files; over = 413.

**Pagination.** `Link: <url>; rel="next"` -> `r.links` (dict by `rel`). Cursor: `limit`, `page`, `order`; reply `next_page` (null = done). Or `after_id`/`before_id` with `has_more`. Always cap pages.

**Headers to read/log.** `retry-after`, `anthropic-ratelimit-{requests,tokens,input-tokens,output-tokens}-{limit,remaining,reset}`, `request-id` (quote to support), `traceparent: 00-<32hex>-<16hex>-01`. Token-bucket limits: bursts can 429 under the per-minute rate.

**Streaming / SSE.** `with client.stream('GET', url) as r:` then `iter_lines()` (async: `aiter_lines()`). SSE: `text/event-stream`, fields `event`, `data` (multi-line joined), `id`, `retry`; blank line ends a message; `:` line = comment. Claude: `stream: true`; `message_start`, `content_block_*`, `message_delta`, `message_stop`, `ping`; skip unknown events. Error can arrive after a 200: `event: error` (`overloaded_error`). Close streams (`with`, or `aclose()`). Use the SDK or `httpx-sse` in production.

**Async + deadline.** `async with httpx.AsyncClient() as c: await c.get(url)`; one client per process. Per-phase timeouts never bound the whole call (httpx docs silent; `requests` says so). Total: `async with asyncio.timeout(30):` (3.11+; `TimeoutError` caught outside) or `asyncio.wait_for`. Async hooks must be async functions.

**Pool, HTTP/2, TLS, proxies.** `httpx.Limits(max_connections=100, max_keepalive_connections=20, keepalive_expiry=5)`; small pool + high concurrency can `PoolTimeout` (team reading). HTTP/2: `pip install httpx[http2]`, `http2=True`, off by default, check `r.http_version`. TLS verified by default (certifi); custom CA via `ssl` context in `verify=`; honours `SSL_CERT_FILE`/`SSL_CERT_DIR`; never commit `verify=False`. Proxy: `proxy="http://host:8030"`, `mounts={...}`, SOCKS `httpx[socks]`. Proxy env vars: not verified.

**Hooks.** `event_hooks={'request': [f], 'response': [g]}`; response hook runs before the body is read (`response.read()` if needed); a hook calling `raise_for_status()` makes every call raise.

**requests vs httpx.** requests: redirects followed, no default timeout, `RequestException`, `ConnectionError`, `Timeout`, `HTTPError`. httpx: redirects off, 5 s default, `HTTPError` tree. Mock libs: `pytest-httpx` (`httpx_mock`), `RESPX` (`@respx.mock`). A MockTransport tests none of TLS, HTTP/2, pool limits, real timeouts, proxies.

## 8. Interview one-liners

1. **What can go wrong in one HTTP call?** Either no response (timeout or network error, raised by itself) or a response with a bad status (raises only after `raise_for_status()`), plus a 2xx with a bad body. Catch narrow, most specific first.
2. **When retry?** 4xx: no, the request is the problem (429 excepted, waiting helps). 5xx and timeouts: may retry. Honour `Retry-After`. Rule of thumb, not an HTTP rule.
3. **What does the timeout guarantee?** Always set one. In `httpx` it limits inactivity per phase (connect, write, read, pool), not the whole call. Default 5s.
4. **How to test against an API you do not control?** Swap the transport with `MockTransport`; script success, 422, 404, 429, 500 and a raised `ReadTimeout`. A mock proves your handling, not real-network behaviour.
5. **Wrapping an API as an agent tool, 200 returned. What is still wrong?** The body may not be valid JSON or have the fields you need: guard decode and validate. Check 204, 3xx. Log method, path, status, elapsed only.

## 9. Links

- HTTPX Quickstart: https://www.python-httpx.org/quickstart/
- HTTPX Timeouts: https://www.python-httpx.org/advanced/timeouts/
- MDN HTTP response status codes: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status
