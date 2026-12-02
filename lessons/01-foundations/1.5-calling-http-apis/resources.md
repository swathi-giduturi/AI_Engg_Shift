# Resource brief: 1.5 Calling HTTP APIs: requests, responses, status codes, headers, timeouts

Outcome: write a small client for a mock API that sends JSON, reads the reply and handles error codes and timeouts. Prerequisite: 1.3 (JSON and JSON schemas). Lesson 1.3 (lessons/01-foundations/1.3-json-and-json-schemas/lesson.md) was read in the fix pass: it uses Draft202012Validator, check_schema, iter_errors, e.json_path, e.validator and json.JSONDecodeError, names jsonschema 4.26.0 and needs Python 3.10 or later. The names used in the 1.5 files match these. JD: R1, R2. Brief built 2026-11-25.

Reading note: pages were read through the WebFetch tool, which returns a processed version, not the raw page. Where a source gives only a summary (not verbatim text), the fact is worded as a paraphrase.

Library choice: this brief uses `httpx` (sync API) because its docs cover timeouts, exceptions and an offline mock transport on one site. See section 7 for why this is a team choice. Notes for the content team in TOPICS.md name no special rule for 1.5.

## 1. Key facts

1. HTTP status codes fall into five classes: 100-199 Informational, 200-299 Successful, 300-399 Redirection, 400-499 Client error, 500-599 Server error. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status
2. 200 OK: the request succeeded. 201 Created: succeeded and a new resource was created. 204 No Content: no content to send, but the headers are useful. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status
3. 400 Bad Request: the server cannot or will not process the request due to something perceived to be a client error. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status
4. 401 Unauthorized: semantically "unauthenticated"; the client must authenticate to get the response. 403 Forbidden: the client does not have access rights, so the server refuses. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status
5. 404 Not Found: the server cannot find the requested resource. 422 Unprocessable Content: request well-formed but could not be followed due to semantic errors. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status
6. 429 Too Many Requests: the user has sent too many requests in a given time (rate limiting). https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status
7. 500 Internal Server Error: the server hit a situation it does not know how to handle. 502 Bad Gateway: a gateway got an invalid response. 503 Service Unavailable: not ready to handle the request, commonly maintenance or overload. 504 Gateway Timeout: a gateway could not get a response in time. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status
8. `Retry-After` is a response header telling the client how long to wait before a follow-up request. Two forms: `Retry-After: <http-date>` or `Retry-After: <delay-seconds>` (a non-negative integer, e.g. `120`). It goes with 503 (how long the service is expected to be down), 429 (how long to wait before a new request) and redirects. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After
9. `Content-Type` says the media type of the body. In responses it tells the client what kind of data is returned; in POST/PUT requests it tells the server what the client is sending. A strict server may answer `415 Unsupported Media Type`. The MDN JSON example uses `Content-Type: application/json`. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Type
10. Send a JSON body with the `json=` argument: `r = httpx.post("https://httpbin.org/post", json=data)` where `data` is a dict. https://www.python-httpx.org/quickstart/
11. Send custom request headers with `headers=` (a dict), e.g. `{'user-agent': 'my-app/0.0.1'}`. Send query parameters with `params=`. https://www.python-httpx.org/quickstart/
12. Read the reply: `r.status_code` (int), `r.json()` (decoded body), `r.headers` (case-insensitive: `r.headers['Content-Type']` and `r.headers.get('content-type')` both work). Compare codes by name with `httpx.codes.OK`. https://www.python-httpx.org/quickstart/
13. Other `Response` members listed on the API page: `.reason_phrase` (str), `.text` (str), `.elapsed` (timedelta; time between sending the request and closing the response; use `total_seconds()`). `.is_success` and `.is_error` are NOT listed on the API page I read. https://www.python-httpx.org/api/
14. `response.raise_for_status()` raises `httpx.HTTPStatusError` for non-2xx responses and returns the response for 2xx, so it can be chained: `httpx.get('...').raise_for_status().json()`. Example message (first line only): `404 Client Error: Not Found for url: https://httpbin.org/status/404`. A second "For more information check: ..." line is unconfirmed (not seen in the fetched quickstart text), so do not rely on it. The quickstart wording is "any responses which are not a 2xx success code"; see fact 28 for the source check on 3xx. https://www.python-httpx.org/quickstart/
15. Redirects are not followed by default: the `follow_redirects` parameter defaults to `False` in the `httpx.post` signature. https://www.python-httpx.org/api/
16. Exception tree (indented = subclass): `HTTPError` > `RequestError` > `TransportError` > `TimeoutException` (`ConnectTimeout`, `ReadTimeout`, `WriteTimeout`, `PoolTimeout`), `NetworkError` (`ConnectError`, `ReadError`, `WriteError`, `CloseError`), `ProtocolError`, `ProxyError`, `UnsupportedProtocol`; also under `RequestError`: `DecodingError`, `TooManyRedirects`. `HTTPStatusError` is a direct child of `HTTPError`. https://www.python-httpx.org/exceptions/
17. `HTTPStatusError`: "The response had an error HTTP status of 4xx or 5xx." It has `.request` and `.response`. `RequestError` has `.request`. Catching `httpx.HTTPError` catches both failed requests and 4xx/5xx statuses. https://www.python-httpx.org/quickstart/ and https://www.python-httpx.org/exceptions/
18. Default timeout: the page says "The default behavior is to raise a TimeoutException after 5 seconds of network inactivity." Of the four types, the page describes read as the maximum duration to wait for a chunk of data to be received and write as the maximum duration to wait for a chunk of data to be sent. (That the limits are per phase and not a whole-request limit is the team's reading, not stated by the page; see section 7.) https://www.python-httpx.org/advanced/timeouts/
19. The four timeouts: connect (wait to establish a socket connection, raises `httpx.ConnectTimeout`), read (wait to receive a chunk of data, `httpx.ReadTimeout`), write (wait to send a chunk of data, `httpx.WriteTimeout`), pool (wait to get a connection from the pool, `httpx.PoolTimeout`). https://www.python-httpx.org/advanced/timeouts/
20. Set a timeout per request with `timeout=10.0`, or as a client default with `httpx.Client(timeout=10.0)`. `timeout=None` disables timeouts. Fine-tune with `httpx.Timeout(10.0, connect=60.0)` (10 s everywhere except 60 s to connect). https://www.python-httpx.org/advanced/timeouts/
21. A `Client` uses connection pooling, so repeated requests to one host reuse the connection. Use it as a context manager (`with httpx.Client() as client:`) so connections are cleaned up, or call `.close()` in `finally`. https://www.python-httpx.org/advanced/clients/
22. `httpx.Client(base_url='http://httpbin.org')` prepends the URL to every request (`client.get('/headers')`). Client-level and request-level headers and params are merged; for other parameters the request-level value wins. https://www.python-httpx.org/advanced/clients/
23. `httpx.MockTransport(handler)` replaces real network calls: the handler receives the request and returns an `httpx.Response`, and `httpx.Client(transport=transport)` uses it. No network, server or account is needed. https://www.python-httpx.org/advanced/transports/ and https://raw.githubusercontent.com/encode/httpx/master/docs/advanced/transports.md
24. `httpx.Response(200, json={...})` builds a fake response (shown in the MockTransport sample). `httpx.Response(status, headers={...})` is shown in the same page's custom-transport redirect example: `return httpx.Response(303, headers={"Location": str(url)})`. Other mocking libraries named by the docs: RESPX and pytest-httpx (not opened beyond that mention). https://www.python-httpx.org/advanced/transports/
25. `json=` sets the request `Content-Type` header. Source: httpx 0.28.1 source, `encode_json` in `httpx/_content.py`, which returns headers `{"Content-Length": content_length, "Content-Type": content_type}` with content type `"application/json"`. The user docs (quickstart) do not say this; the source code does. Not run by me (no code execution in this run). https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_content.py
26. A MockTransport handler may raise an exception and it reaches the caller. Source: httpx 0.28.1 source. `MockTransport.handle_request` calls `self.handler(request)` with no try/except (only raises `TypeError` "Cannot use an async handler in a sync Client" if the result is not a `Response`). `Client._send_single_request` runs `transport.handle_request(request)` inside `with request_context(request=request):`, which, for a `RequestError` (this includes `ReadTimeout` and `ConnectError`), sets `exc.request = request` and re-raises; other exception types pass through. So `raise httpx.ReadTimeout("slow")` inside a handler surfaces from `client.get(...)` as `httpx.ReadTimeout` with `.request` set. This is read from source, not an observed run. https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_transports/mock.py , https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_client.py , https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_exceptions.py

27. A mock handler receives an `httpx.Request`. The API page documents `Request.method` (str), `Request.url` (URL), `Request.headers` (Headers), `Request.content` (byte, byte iterator, or byte async iterator), and `URL.path` (str). So a handler can branch on `request.method` and `request.url.path`. https://www.python-httpx.org/api/
28. `Response.raise_for_status()` in httpx 0.28.1 source (`httpx/_models.py`; read through WebFetch, so a paraphrase): docstring "Raise the `HTTPStatusError` if one occurred."; if `self.is_success` it returns `self`; otherwise it raises `HTTPStatusError(message, request=request, response=self)`. The message builder labels status class 1 "Informational response", 3 "Redirect response", 4 "Client error", 5 "Server error", so a 3xx response (when redirects are not followed) also raises. It raises `RuntimeError` if the response has no request instance set. The exact 2xx range behind `is_success` was not shown in the text I read. Keep the lab probe as confirmation. https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py

## 1b. Key facts: async client (added 2026-11, deepening)

29. `httpx.AsyncClient` makes async requests: `async with httpx.AsyncClient() as client: r = await client.get('https://www.example.com/')`. The request methods (`get`, `post`, `request`, `send` and others) are coroutines, so call them with `await`. https://www.python-httpx.org/async/
30. Close an async client with the `async with` block or `await client.aclose()`. The page warns: "In order to get the most benefit from connection pooling, make sure you're not instantiating multiple client instances." (so: one client, reused, not one per call or per loop turn). https://www.python-httpx.org/async/
31. Event hooks registered on an `AsyncClient` "MUST be async functions, rather than plain functions". https://www.python-httpx.org/advanced/event-hooks/
32. The async page says HTTPX supports either `asyncio` or `trio`, auto-detected; `trio` must be installed separately for the Trio backend. The page does not cover timeouts or cancellation and only points to the Timeouts page. `httpx.AsyncHTTPTransport(retries=1)` is shown for a direct transport (the async page shows it only as a constructor example; what `retries` covers is stated on the transports page, see facts 76 and 77). https://www.python-httpx.org/async/

## 1c. Key facts: streaming responses and Server-Sent Events (added 2026-11, deepening)

33. Stream a sync response with `with httpx.stream("GET", url) as r:` then `for data in r.iter_bytes():`; also `iter_text()` and `iter_lines()`; `iter_raw()` gives bytes "without applying content decoding". https://www.python-httpx.org/quickstart/
34. Async equivalent: `async with client.stream('GET', url) as response:` then `async for chunk in response.aiter_bytes():`. Async methods listed: `aread()`, `aiter_bytes()`, `aiter_text()`, `aiter_lines()`, `aiter_raw()`, `aclose()`. https://www.python-httpx.org/async/
35. In a stream block the body is not read until you ask. Conditional read: `if int(r.headers['Content-Length']) < TOO_LONG: r.read()` then `r.text`. In manual (non-`with`) mode the page warns "it is your duty as a developer to make sure that `Response.aclose()` is called eventually", otherwise connections can stay open (resource leak). https://www.python-httpx.org/quickstart/ and https://www.python-httpx.org/async/
36. `Response.iter_lines` in 0.28.1 source builds a `LineDecoder()`, iterates `self.iter_text()`, yields each decoded line, then flushes the remainder (paraphrase from WebFetch). https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py
37. SSE wire format (MDN): the server must respond with MIME type `text/event-stream`; the stream is UTF-8 text; messages are "separated by a pair of newline characters". Fields: `event` (event type name), `data` (consecutive `data:` lines are joined with a newline, trailing newlines removed), `id` (sets the last event ID), `retry` (reconnect time in integer milliseconds, ignored if not an integer). "All other field names are ignored." A line starting with a colon is a comment and is ignored; a server can send comments periodically to keep the connection alive. https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
38. Raw SSE example from MDN: `event: userconnect` / `data: {"username": "bobby", "time": "02:33:48"}` followed by a blank line, then the next event. https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
39. Claude API streaming: set `"stream": true` on the Messages request; the response is SSE. Event flow: `message_start`, then per content block `content_block_start`, any number of `content_block_delta`, `content_block_stop` (each with an `index`), then one or more `message_delta`, then `message_stop`. `ping` events may appear any number of times. New event types may be added, so "your code should handle unknown event types gracefully". Token counts in `message_delta` `usage` are cumulative. https://platform.claude.com/docs/en/build-with-claude/streaming
40. Errors can arrive mid-stream after a 200: `event: error` / `data: {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}` (normally HTTP 529 when not streaming). The errors page says the SDK does not retry an error in a stream. With the SDK, the stream ends and your reading code gets an error instead of the event. https://platform.claude.com/docs/en/build-with-claude/streaming and https://platform.claude.com/docs/en/api/errors
41. Response internals from httpx 0.28.1 source (via WebFetch, so paraphrase): `Response.json()` is `return jsonlib.loads(self.content, **kwargs)`; `is_success` docstring "True for 2xx status codes, False otherwise."; `is_error` docstring "True for 4xx and 5xx status codes, False otherwise."; `Response.links` reads the `link` header and returns a dict keyed by `rel` (or `url` when there is no `rel`). https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py
42. httpx has no built-in SSE parser in the pages opened. The separate `httpx-sse` package (README: "Consume Server-Sent Event (SSE) messages with HTTPX", marked beta) offers `connect_sse` / `aconnect_sse` and `EventSource.iter_sse()` / `aiter_sse()`; each event exposes `.event`, `.data`, `.id`, `.retry`. https://github.com/florimondmanca/httpx-sse
43. Compression: httpx decodes gzip and deflate automatically; Brotli needs `brotlipy` installed and zstd needs `zstandard` (per the quickstart); `iter_raw()` returns undecoded bytes. https://www.python-httpx.org/quickstart/

## 1d. Key facts: HTTP methods, safety, idempotency, retries (added 2026-11, deepening)

44. Method meanings (MDN): GET retrieves a representation, should not carry request content; HEAD is GET without a response body; POST submits an entity, often causing state change or side effects; PUT replaces all current representations of the target with the request content; DELETE deletes the resource; PATCH applies partial modifications; OPTIONS describes communication options; TRACE does a loop-back test; CONNECT establishes a tunnel. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods
45. MDN table (Safe / Idempotent / Cacheable): GET yes/yes/yes; HEAD yes/yes/yes; OPTIONS yes/yes/no; TRACE yes/yes/no; PUT no/yes/no; DELETE no/yes/no; POST no/no/conditional; PATCH no/no/conditional; CONNECT no/no/no. (A QUERY method row is also in the table; not needed here.) https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods
46. Definition (MDN): "An HTTP method is idempotent if the intended effect on the server of making a single request is the same as the effect of making several identical requests." Idempotent: all safe methods, PUT, DELETE. POST and PATCH are "not guaranteed to be idempotent". "A client can safely retry a request that uses an idempotent method, for example, in cases where there is doubt as to whether the request reached the server." The page's non-idempotent illustration: repeated `POST /add_row` adds a 2nd, 3rd row. https://developer.mozilla.org/en-US/docs/Glossary/Idempotent
47. `Idempotency-Key` is a request header from an IETF Internet-Draft, NOT an RFC: `draft-ietf-httpapi-idempotency-key-header-09`, dated 21 November 2026, expires 25 May 2027, status "I-D Exists". Its purpose: make non-idempotent methods such as POST or PATCH fault-tolerant. The value MUST be a String (Structured Field), a UUID or similar random identifier is recommended, e.g. `"8e03978e-40d5-43e8-bc93-6894a57f9324"`. Server behaviours (all SHOULD): 400 when a required key is missing; 422 when the key is reused with a different payload; 409 when a retry arrives while the original is still being processed. https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
48. A documented retry policy to copy (Claude SDK): default is up to two retries (three attempts); set `max_retries` on the client, `0` turns retries off. If the response has an `x-should-retry` header (`true`/`false`) the SDK follows it; otherwise it retries "connection errors, timeouts, and the statuses 408, 409, 429, and 500 and above". Wait time: the `retry-after` header if present, else exponential backoff from 0.5 to 8 seconds. "Without the SDK, follow `x-should-retry` and `retry-after` in your own code and use backoff and a retry limit." This is Anthropic's SDK behaviour, not an HTTP standard. https://platform.claude.com/docs/en/api/errors
49. A Claude API 429 from reaching the monthly spend cap has no `retry-after` header and keeps failing until access resumes (error type `rate_limit_error`, `error.details.error_code` is `enforced_spend_limit_reached`); a ramp-limit 429 has `error_code` `ramp_limit_exceeded`. "A spend-cap 429 keeps failing until access resumes, so limit your retries after a 429." If an error code is unknown, "handle it by its `type` or HTTP status". https://platform.claude.com/docs/en/api/rate-limits and https://platform.claude.com/docs/en/api/errors

## 1e. Key facts: authentication in headers (added 2026-11, deepening)

50. Syntax: `Authorization: <auth-scheme> <authorization-parameters>`. Basic: join `username:password` with a colon, base64-encode (example `Authorization: Basic YWxhZGRpbjpvcGVuc2VzYW1l`). MDN warns base64 "can easily be reversed", so Basic gives no cryptographic security and HTTPS is always recommended. Flow: an unauthenticated request gets `401 Unauthorized` with at least one `WWW-Authenticate` header naming the schemes; the client then re-requests with `Authorization`. The MDN page does not cover Bearer. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Authorization
51. Claude API request headers (overview page): `Authorization: Bearer <token>` (API key or short-lived access token) required unless `x-api-key` is set; `x-api-key` (Console API key) is a "Legacy fallback for `Authorization`, still supported"; `anthropic-version` required (example `2026-10-21`); `content-type: application/json` required; `anthropic-workspace-id` required with an API key not scoped to a workspace. The SDK sends authentication, version and content-type headers automatically. Base URL `https://api.anthropic.com`. Messages endpoint: `POST /v1/messages`. https://platform.claude.com/docs/en/api/overview
52. httpx auth: `auth=` takes a two-tuple (basic auth), `httpx.BasicAuth(username=..., password=...)`, `httpx.DigestAuth`, or `httpx.NetRCAuth()`; set per request or on the client. Custom auth: subclass `httpx.Auth`, implement `auth_flow(self, request)` and `yield request` (example sets `request.headers['X-Authentication'] = self.token`). For multi-request flows read the response from each `yield` (the page's example retries after a 401). Set `requires_response_body = True` to read `response.content`/`.text`/`.json()` inside the flow; the page's token example, on a 401, does `yield self.build_refresh_request()`, updates tokens and retries. `requires_request_body` gives access to `request.content`. For I/O inside the flow override `sync_auth_flow()` / `async_auth_flow()`. The page notes Basic sends credentials unencrypted, so use HTTPS. https://www.python-httpx.org/advanced/authentication/
53. OAuth 2.0 token refresh (RFC 6749 section 6): POST to the token endpoint, body encoded `application/x-www-form-urlencoded` (UTF-8), with required `grant_type` set to `refresh_token`, required `refresh_token`, optional `scope` (cannot exceed the originally granted scope). Confidential clients must authenticate to the authorization server. https://www.rfc-editor.org/rfc/rfc6749#section-6 (the page was long; I read section 6 on a second fetch with offset 100000; paraphrase from WebFetch).
54. `requests`: custom `Authorization` headers set with `headers=` are overridden by `.netrc` credentials, which are overridden by `auth=`; "Authorization headers will be removed if you get redirected off-host." (that last sentence is from the requests quickstart; the httpx pages opened do not say what httpx does on a cross-host redirect). https://requests.readthedocs.io/en/latest/user/quickstart/

## 1f. Key facts: pagination (added 2026-11, deepening)

55. Link header pagination (MDN): `Link: <https://api.example.com/issues?page=2>; rel="prev", <https://api.example.com/issues?page=4>; rel="next", <...?page=10>; rel="last", <...?page=1>; rel="first"`. The `<uri-reference>` must be in `<` `>` and percent-encoded. MDN says the `Link` header "can provide pagination information to a client". In httpx, `response.links` returns these parsed as a dict keyed by `rel` (fact 41). https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Link
56. Claude API cursor pagination: query params `limit`, `page` (opaque cursor), `order` (`asc`/`desc`); response fields `next_page` (cursor, `null` when no more) and `prev_page` (only `GET /v1/sessions`). Some endpoints (Message Batches, Models, several Admin API endpoints) use `after_id` / `before_id` query params and return `has_more`, `first_id`, `last_id`. The SDK offers an auto-paginating iterator. A `page` cursor is only valid with the `order` it was made with. https://platform.claude.com/docs/en/api/overview

## 1g. Key facts: connection pool, HTTP/2, TLS, proxies, hooks, upload (added 2026-11, deepening)

57. `httpx.Limits`: `max_connections` (default 100; `None` = no limit), `max_keepalive_connections` (default 20; `None` = always allow), `keepalive_expiry` (default 5 seconds idle; `None` = no limit). Use: `limits = httpx.Limits(max_keepalive_connections=5, max_connections=10)`; `client = httpx.Client(limits=limits)`. The Timeouts page says the pool timeout is the wait to acquire a connection from the pool, so a small `max_connections` plus many concurrent calls can raise `httpx.PoolTimeout`. (That last causal link is my reading of the two pages; see section 7.) https://www.python-httpx.org/advanced/resource-limits/ and https://www.python-httpx.org/advanced/timeouts/
58. HTTP/2: `pip install httpx[http2]`, then `httpx.Client(http2=True)` or `httpx.AsyncClient(http2=True)`. Off by default (HTTP/1.1 "more battle-tested"). The server must also support it, else HTTP/1.1 is used. Check `response.http_version` ("HTTP/1.0", "HTTP/1.1" or "HTTP/2"). Most useful in async code with many concurrent requests. https://www.python-httpx.org/http2/
59. TLS: httpx verifies HTTPS by default and raises an error for invalid SSL cases; `verify=False` disables verification (page shows `httpx.get("https://expired.badssl.com/", verify=False)`; it gives no explicit security warning). Default CA bundle is certifi. Custom CA: `ctx = ssl.create_default_context(cafile=certifi.where())` (or your own `cafile`/`capath`) then `httpx.Client(verify=ctx)`. System store: `truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)` passed as `verify`. httpx "does respect the SSL_CERT_FILE and SSL_CERT_DIR environment variables by default". Client cert: `ctx.load_cert_chain(certfile="path/to/client.pem")` then `verify=ctx`. https://www.python-httpx.org/advanced/ssl/ (changelog: `cert=` and string `verify` were deprecated in 0.28.0).
60. Proxies: `httpx.Client(proxy="http://localhost:8030")`; credentials in the URL `http://username:password@localhost:8030`; different proxies per scheme via `mounts={"http://": httpx.HTTPTransport(proxy=...), "https://": httpx.HTTPTransport(proxy=...)}`; SOCKS: `pip install httpx[socks]` and `proxy='socks5://user:pass@host:port'`. The proxy URL for the `https://` key "_should_ use the `http://` scheme". The proxies page does not mention `HTTP_PROXY`/`HTTPS_PROXY`/`ALL_PROXY`/`NO_PROXY`/`trust_env` (not verified from the pages opened). https://www.python-httpx.org/advanced/proxies/
61. Event hooks: `httpx.Client(event_hooks={'request': [log_request], 'response': [log_response]})`. `request` hook: "Called after a request is fully prepared, but before it is sent to the network. Passed the `request` instance." `response` hook: "Called after the response has been fetched from the network, but before it is returned to the caller." Hooks are lists, may modify the objects, and can be changed later via `client.event_hooks['request'] = [...]`. "Response event hooks are called before determining if the response body should be read or not", so call `response.read()` (or `aread()`) inside a hook to read the body. `def raise_on_4xx_5xx(response): response.raise_for_status()` as a response hook makes every call raise `httpx.HTTPStatusError`. https://www.python-httpx.org/advanced/event-hooks/
62. Request bodies: `data=` sends form-encoded fields (`data={'key1': ['value1', 'value2']}` for several values per key); `content=b'Hello, world'` sends raw bytes (set your own `Content-Type` for binary); `files={'upload-file': ('report.xls', report_file, 'application/vnd.ms-excel')}` sends multipart, with extra non-file fields via `data=` alongside. https://www.python-httpx.org/quickstart/
63. `requests` multipart: `files = {'file': open('report.xls', 'rb')}`; open files in binary mode because `requests` may set `Content-Length` to the byte count; "By default, `requests` does not support" streaming a very large multipart upload (the separate `requests-toolbelt` does). `json=` is "ignored if either `data` or `files` is passed". Passing `data=json.dumps(payload)` does NOT add `Content-Type: application/json`. https://requests.readthedocs.io/en/latest/user/quickstart/
64. Request size limits on the first-party Claude API: Messages and Token Counting 128 MB, Message Batches 256 MB, Files API 500 MB; exceeding gives 413 `request_too_large` (Cloudflare returns it before the API servers). https://platform.claude.com/docs/en/api/errors

## 1h. Key facts: total deadline, rate-limit and correlation headers (added 2026-11, deepening)

65. A whole-call deadline in asyncio: `async with asyncio.timeout(10): await long_running_task()`. On expiry it cancels the current task and turns the `CancelledError` into `TimeoutError`, which "can only be caught outside of the context manager". `asyncio.timeout_at(when)` takes an absolute loop time (`loop.time() + 20`). `asyncio.wait_for(aw, timeout)` cancels `aw` and raises `TimeoutError`. `delay=None` means no limit. `asyncio.timeout()` was added in Python 3.11. https://docs.python.org/3/library/asyncio-task.html
66. httpx timeouts are described per phase (connect, read, write, pool); the Timeouts page never says there is a total-request limit. `requests` says it outright: "`timeout` is not a time limit on the entire response download; rather, an exception is raised if the server has not issued a response for `timeout` seconds (more precisely, if no bytes have been received on the underlying socket for `timeout` seconds). If no timeout is specified explicitly, requests do not time out." So a hard deadline needs something outside the library, such as fact 65. https://requests.readthedocs.io/en/latest/user/quickstart/ and https://www.python-httpx.org/advanced/timeouts/
67. Claude API rate-limit response headers: `retry-after` (seconds to wait; "Not every 429 carries it"), `anthropic-ratelimit-requests-limit` / `-remaining` / `-reset`, `anthropic-ratelimit-tokens-limit` / `-remaining` / `-reset`, `anthropic-ratelimit-input-tokens-limit` / `-remaining` / `-reset`, `anthropic-ratelimit-output-tokens-limit` / `-remaining` / `-reset`. Reset values are RFC 3339 timestamps; token remaining is "rounded to the nearest thousand". Priority Tier has `anthropic-priority-input-tokens-*` and `anthropic-priority-output-tokens-*`. The tokens headers show the most restrictive limit in effect. https://platform.claude.com/docs/en/api/rate-limits
68. Rate limiting model on that page: the API "uses the token bucket algorithm", so capacity "is continuously replenished up to your maximum limit, rather than being reset at fixed intervals"; "a rate of 60 requests per minute (RPM) might be enforced as 1 request per second", so short bursts can trigger 429. Limits are RPM, ITPM, OTPM. https://platform.claude.com/docs/en/api/rate-limits
69. Request-id correlation: Claude API responses carry a `request-id` header (a globally unique identifier such as `req_018EeWyXxfu5pfWkrYcMdjWG`; include it when contacting support), plus `anthropic-organization-id` and `anthropic-workspace-id`. Error bodies carry the same id: top-level `type: "error"`, `error` object with `type` and `message`, and a `request_id` field. https://platform.claude.com/docs/en/api/overview and https://platform.claude.com/docs/en/api/errors
70. Claude API error types and statuses: 400 `invalid_request_error`; 401 `authentication_error`; 402 `billing_error`; 403 `permission_error`; 404 `not_found_error`; 409 `conflict_error`; 413 `request_too_large`; 429 `rate_limit_error`; 500 `api_error` (retry only if `x-should-retry` is not `false`); 504 `timeout_error`; 529 `overloaded_error`. `timeout_error` can also come with other statuses such as 500. For long Messages requests the page advises the streaming API. https://platform.claude.com/docs/en/api/errors
71. W3C Trace Context for propagating a trace across services: `traceparent: 00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01` = version (2 hex) - trace-id (32 hex) - parent-id (16 hex) - trace-flags (2 hex; only the "sampled" bit defined). `tracestate` carries vendor-specific trace information as comma-separated key/value entries. https://www.w3.org/TR/trace-context/

71b. (added 2026-11-27, fix pass) `asyncio.wait_for` version notes, quoted from the docs: "Changed in version 3.11: Raises `TimeoutError` instead of `asyncio.TimeoutError`." and "Changed in version 3.7: When aw is cancelled due to a timeout, `wait_for` waits for aw to be cancelled." The page does not say `asyncio.TimeoutError` is an alias of the built-in `TimeoutError` (that is on the asyncio exceptions page, not opened), so for Python 3.10 the lesson should say only that `wait_for` raises a timeout error and that the class is documented as changing in 3.11. https://docs.python.org/3/library/asyncio-task.html

## 1i. Key facts: requests vs httpx, mock libraries (added 2026-11, deepening)

72. `requests` quickstart: exceptions all inherit `requests.exceptions.RequestException`; network problems (DNS failure, refused connection) raise `ConnectionError`; a timeout raises `Timeout`; `raise_for_status()` raises `HTTPError` (the quickstart's printed message is `requests.exceptions.HTTPError: 404 Client Error`); too many redirects raise `TooManyRedirects`. `r.json()` raises `requests.exceptions.JSONDecodeError` for invalid JSON or a 204 No Content; a successful `r.json()` "does not indicate the success of the response" (a 500 may carry JSON error details). https://requests.readthedocs.io/en/latest/user/quickstart/
73. Differences seen across the two quickstarts: `requests` follows redirects by default for all verbs except HEAD (`allow_redirects=False` to stop), httpx does not (`follow_redirects=True` to follow; fact 15). `requests` has no default timeout, httpx defaults to 5 seconds of network inactivity. `requests` says "Nearly all production code should use" the `timeout` parameter. `requests.get(...).headers` is case-insensitive in both. https://requests.readthedocs.io/en/latest/user/quickstart/ and https://www.python-httpx.org/quickstart/
74. pytest-httpx: the `httpx_mock` fixture replies to every HTTPX request with responses you register; `httpx_mock.add_response()` (default HTTP/1.1 200, no body); `httpx_mock.add_exception(httpx.ReadTimeout("Unable to read within timeout"))` then `pytest.raises(httpx.ReadTimeout)`. If a registered response is never requested the test fails at teardown (turn off with `assert_all_responses_were_requested` or mark `is_optional=True`). https://colin-b.github.io/pytest_httpx/
75. RESPX: `pip install respx`; decorate a test with `@respx.mock`; `my_route = respx.get("https://foo.bar/").mock(return_value=Response(204))`; a `respx_mock` pytest fixture also exists. https://lundberg.github.io/respx/

## 1j. Key facts: transport retries and custom transports (added 2026-11-27, fix pass)

76. Built-in transport retries (transports page, quoted): "Requests will be retried the given number of times in case an `httpx.ConnectError` or an `httpx.ConnectTimeout` occurs" (page example: `retries=1`). So `retries=` covers connection failures only. For other retry behaviour the page says: "If you need other forms of retry behaviors, such as handling read/write errors or reacting to `503 Service Unavailable`" ... "consider general-purpose tools such as tenacity". The transports page text read in this fix pass mentions `HTTPTransport`; `AsyncHTTPTransport(retries=1)` appears as a constructor example on the async page (fact 32). https://www.python-httpx.org/advanced/transports/
77. Custom transports (transports page, quoted): "You should either subclass `httpx.BaseTransport` to implement a transport to use with `Client`" or "subclass `httpx.AsyncBaseTransport` to implement a transport to use with `AsyncClient`." The page points to the `handle_request` and `handle_async_request` docstrings for the Transport API specifics ("See the `handle_request` and `handle_async_request` docstrings"), so the sync method is `handle_request` and the async method is `handle_async_request`. The page has no prose about `close()`; its `DebuggingTransport` example defines `close()` as `self._wrapper.close()` and its `ProxyRoundRobin` example closes each wrapped transport in `close()`. Whether a wrapping transport must forward `close()`, and how redirects pass through a wrapper, are not stated in prose. https://www.python-httpx.org/advanced/transports/
78. The Claude errors page, Python SDK error table row: "A connection that drops or stalls in mid-stream" is caught as `httpx2.TransportError` with the note "`httpx2` is the SDK's HTTP library". The page does not say whether `httpx2` is the same package as `httpx`. https://platform.claude.com/docs/en/api/errors

## 2. Setup facts

- Install: `pip install httpx` (inside the virtual environment from topic 1.1). https://pypi.org/project/httpx/
- CORRECTED 2026-11-27: the earlier line said "Python >= 3.8". The PyPI page now shows "Python >=3.10" in its Requires section (its description text also says "3.9+", which conflicts), and the httpx changelog says for 0.29.0: "Minimum supported Python version is now 3.10". https://pypi.org/project/httpx/ and https://raw.githubusercontent.com/encode/httpx/master/CHANGELOG.md
- No account, API key, environment variable or cost is needed when the mock API is an in-process `httpx.MockTransport`. (Conclusion from fact 23; no source says "no cost" in those words.)
- Optional: a real test server such as https://httpbin.org is used in the httpx docs samples; I did not open it, so it is not required here.
- For a test with pytest, `pytest` comes from topic 1.1 (not re-verified here).

### Setup additions (added 2026-11, deepening)

- Python 3.11 or later is needed for `asyncio.timeout()` (docs: "Added in version 3.11."). The course's earlier lessons name Python 3.10 as the minimum (lesson 1.3), so a 3.10 learner cannot use it; `asyncio.wait_for` predates 3.11. https://docs.python.org/3/library/asyncio-task.html
- Optional extras, each a separate install: `pip install httpx[http2]` (HTTP/2), `pip install httpx[socks]` (SOCKS proxy), `pip install "httpx-sse==0.4.*"` (SSE parsing), `pip install respx`, `pip install pytest-httpx` (the pytest-httpx page showed no install command, only a PyPI link; the package name is from its page title, not an opened install line). Sources: https://www.python-httpx.org/http2/ , https://www.python-httpx.org/advanced/proxies/ , https://github.com/florimondmanca/httpx-sse , https://lundberg.github.io/respx/ , https://colin-b.github.io/pytest_httpx/
- Brotli decoding needs `brotlipy` and zstd needs `zstandard` (httpx quickstart); for `requests`, Brotli needs `brotli` or `brotlicffi`. https://www.python-httpx.org/quickstart/ , https://requests.readthedocs.io/en/latest/user/quickstart/
- Trio backend needs `trio` installed. https://www.python-httpx.org/async/
- Calling the real Claude API needs a Claude Console account and an API key (headers in fact 51); this lesson does not need it because the mock API is in-process. Cost of real calls is not covered here. https://platform.claude.com/docs/en/api/overview
- The `ant` CLI example on the streaming page and current model IDs were not needed for this topic. Model IDs seen on the streaming page's supported list include `claude-sonnet-5-5` and `claude-haiku-4-5-20251001`; I did not verify which to use for the course. https://platform.claude.com/docs/en/build-with-claude/streaming

## 3. Reference code

### A. MockTransport handler and client
Source: https://raw.githubusercontent.com/encode/httpx/master/docs/advanced/transports.md (same content as https://www.python-httpx.org/advanced/transports/)

```python
def handler(request):
    return httpx.Response(200, json={"text": "Hello, world!"})


# Switch to a mock transport, if the TESTING environment variable is set.
if os.environ.get('TESTING', '').upper() == "TRUE":
    transport = httpx.MockTransport(handler)
else:
    transport = httpx.HTTPTransport()

client = httpx.Client(transport=transport)
```
Changes: Unchanged (the sample omits `import os` and `import httpx`; the learner must add them).

### B. Timeouts
Source: https://www.python-httpx.org/advanced/timeouts/

```python
# Using the top-level API:
httpx.get('http://example.com/api/v1/example', timeout=10.0)

# A client with a 60s timeout for connecting, and a 10s timeout elsewhere.
timeout = httpx.Timeout(10.0, connect=60.0)
client = httpx.Client(timeout=timeout)

response = client.get('http://example.com/')
```
Changes: two separate snippets from the page joined into one block (the client-instance `with` example was left out). Code lines unchanged.

### C. Catching errors
Source: https://www.python-httpx.org/quickstart/

```python
try:
    response = httpx.get("https://www.example.com/")
    response.raise_for_status()
except httpx.HTTPError as exc:
    print(f"Error while requesting {exc.request.url!r}.")
```
Changes: Unchanged.

### D. Async client and streaming (added 2026-11, deepening)
Source: https://www.python-httpx.org/async/

```python
async with httpx.AsyncClient() as client:
    r = await client.get('https://www.example.com/')

async with client.stream('GET', 'https://www.example.com/') as response:
    async for chunk in response.aiter_bytes():
        ...
```
Changes: two snippets from the page joined; `...` added as the loop body (the page's snippet ended at the `async for` line); `client` in the second block assumes a client already exists. Not run.

### E. Connection limits and event hook (added 2026-11, deepening)
Sources: https://www.python-httpx.org/advanced/resource-limits/ and https://www.python-httpx.org/advanced/event-hooks/

```python
limits = httpx.Limits(max_keepalive_connections=5, max_connections=10)
client = httpx.Client(limits=limits)

def raise_on_4xx_5xx(response):
    response.raise_for_status()

client = httpx.Client(event_hooks={'response': [raise_on_4xx_5xx]})
```
Changes: two page snippets joined; the second `client =` reuses the name (on the pages they are separate samples). Not run.

### F. Raw SSE stream (added 2026-11, deepening)
Source: https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events (data-only example) and https://platform.claude.com/docs/en/build-with-claude/streaming (error example)

```
: this is a test stream

data: some text

data: another message
data: with two lines

event: error
data: {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}
```
Changes: the first three blocks are the MDN data-only example; the last two lines are the Claude error event, appended after a blank line to show a named event. Combined for teaching; not one real stream.

## 4. Versions

Checked 2026-11-25; re-checked 2026-11-27.
- CORRECTED 2026-11-27: httpx latest stable is now 0.29.0, released Nov 26, 2026 (the earlier line said 0.28.1, Dec 6, 2024, which is now the previous release). The pre-release `1.0.dev6` (Aug 31, 2026) is still listed; do not use it. https://pypi.org/project/httpx/
- httpx CHANGELOG 0.29.0 (dated "26 November, 2026" in the file): "Minimum supported Python version is now 3.10"; Added: "Expose `FunctionAuth` from the public API. (#3699)". The changelog lists no change to timeouts, `raise_for_status`, or `MockTransport` in 0.29.0. Key facts 25, 26 and 28 were read from the 0.28.1 source and were NOT re-read against 0.29.0 source; the changelog shows no relevant change, but the lab run is the confirmation. https://raw.githubusercontent.com/encode/httpx/master/CHANGELOG.md
- httpx 0.28.0 deprecated passing `verify` as a string and the `cert` argument (warnings); `verify=True`, `verify=False` and `verify=<ssl_context>` are unaffected. Same changelog.
- Docs site https://www.python-httpx.org/ shows no version in the pages I read (not confirmed beyond PyPI).
- `requests` latest: 2.34.2, released May 14, 2026, requires Python >=3.10. https://pypi.org/project/requests/
- Anthropic API: the overview page shows the `anthropic-version` header with example value `2026-10-21`. https://platform.claude.com/docs/en/api/overview (the old docs.anthropic.com URLs return a 301 redirect to platform.claude.com).
- Python `asyncio.timeout()` was "Added in version 3.11." https://docs.python.org/3/library/asyncio-task.html
- httpx-sse: README says "This is beta software. Please be sure to pin your dependencies." Install shown: `pip install "httpx-sse==0.4.*"`. https://github.com/florimondmanca/httpx-sse
- RESPX: `pip install respx`; requires Python 3.8+ and HTTPX 0.25+ per its docs. https://lundberg.github.io/respx/

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| HTTPX Quickstart | https://www.python-httpx.org/quickstart/ | json=, headers=, params=, status_code, json(), headers, raise_for_status, exceptions, basic timeout | 1.1, 1.3 | 20 min | Essential |
| HTTPX Timeouts | https://www.python-httpx.org/advanced/timeouts/ | default, four timeout types, Timeout object | Quickstart | 10 min | Essential |
| HTTPX Exceptions | https://www.python-httpx.org/exceptions/ | full exception tree | Quickstart | 10 min | Essential |
| MDN HTTP response status codes | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status | meaning of every status code | none | 15 min | Essential |
| HTTPX Transports (MockTransport) | https://www.python-httpx.org/advanced/transports/ | fake API for tests | Quickstart | 10 min | Essential |
| HTTPX Clients | https://www.python-httpx.org/advanced/clients/ | Client, connection pooling, context manager, base_url, merging headers/params | Quickstart | 10 min | Essential |
| HTTPX API reference | https://www.python-httpx.org/api/ | Request, Response, URL members, follow_redirects default | Quickstart | 10 min | Essential |
| MDN Content-Type | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Type | media type of the body, application/json, 415 | none | 5 min | Essential |
| PyPI httpx | https://pypi.org/project/httpx/ | install command, latest version, Python requirement | none | 3 min | Essential |
| MDN Retry-After | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After | header for 429 and 503 | status codes | 5 min | Optional |

### Resources added 2026-11, deepening

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| HTTPX Async Support | https://www.python-httpx.org/async/ | AsyncClient, streaming, backends | Quickstart | 10 min | Essential |
| HTTPX Resource Limits / HTTP/2 / SSL / Proxies / Event Hooks / Authentication | https://www.python-httpx.org/advanced/resource-limits/ (siblings: /http2/, /advanced/ssl/, /advanced/proxies/, /advanced/event-hooks/, /advanced/authentication/) | Limits, HTTP/2, TLS, proxies, hooks, auth classes | Clients page | 40 min total | Optional |
| MDN Using server-sent events | https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events | SSE wire format | none | 10 min | Essential |
| MDN HTTP request methods and Idempotent glossary | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods and https://developer.mozilla.org/en-US/docs/Glossary/Idempotent | method semantics, safe/idempotent table, retry safety | status codes | 15 min | Essential |
| Claude API errors and rate limits | https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/api/rate-limits | error types, request-id, retry policy, rate-limit headers | status codes | 25 min | Essential |
| Claude API overview | https://platform.claude.com/docs/en/api/overview | auth headers, response headers, pagination, size limits | none | 10 min | Optional |
| Python asyncio-task (timeout section) | https://docs.python.org/3/library/asyncio-task.html | asyncio.timeout, wait_for | 1.4 | 10 min | Essential |
| Requests Quickstart | https://requests.readthedocs.io/en/latest/user/quickstart/ | comparison library | none | 20 min | Optional |
| IETF Idempotency-Key draft | https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/ | header, status codes (still a draft) | idempotency | 10 min | Optional |

## 6. Maturity

Established. HTTP status codes and headers are long-standing web standards documented by MDN, and httpx is a widely used library with a stable 0.29.0 release (previous: 0.28.1). Caveat: httpx has not reached 1.0 (a 1.0 pre-release exists), so details could change at 1.0.

Additions 2026-11 (deepening): HTTP semantics, SSE, Link header, Authorization and traceparent are Established standards. `Idempotency-Key` is Emerging: it is still an IETF Internet-Draft (version 09), not an RFC. `httpx-sse` is Emerging (self-described beta). httpx HTTP/2 is opt-in and the docs call HTTP/1.1 the more battle-tested option. httpx itself is still pre-1.0 (0.29.0).

## 7. Team advice, not from the docs

Additions 2026-11 (deepening), also not from the docs:
- Use one long-lived `AsyncClient` per process (or per agent), not one per call, and make sure it is closed; the docs support the pooling point, the "per agent" scoping is our choice.
- Total deadline: wrap the whole call (including a streamed read) in `asyncio.timeout(...)`, because per-phase timeouts do not bound a stream that keeps trickling bytes. Needs Python 3.11; on 3.10 use `asyncio.wait_for`. Whether httpx's read timeout resets on each received chunk is our reading of "network inactivity", not a documented guarantee.
- Retry rule of thumb: retry GET/PUT/DELETE after a timeout or 5xx; retry POST only with an `Idempotency-Key` the server honours (check the provider docs, since the header is only a draft); never retry blindly after a read timeout on a POST, because the request may have been processed. A `ConnectError` (connection never made) is usually safe to retry because the request was probably not sent; the pages opened do not state this, and the Claude SDK policy (fact 48) retries connection errors.
- Never put `verify=False` in committed code; for a corporate proxy with its own CA use a custom `ssl` context (fact 59).
- Log `request-id`, status, method, path and `elapsed` for every call, and log the `retry-after` and `anthropic-ratelimit-*-remaining` values on 429; never log `Authorization` or `x-api-key`.
- A mock transport tests none of: TLS, HTTP/2, pool limits, real timeouts, proxies. Say so in the lesson, and keep one optional smoke test against a real endpoint.
- A bounded `max_connections` below your concurrency can cause `PoolTimeout` rather than slower calls; test it with a small `Limits` in the lab (the docs do not demonstrate this).
- Do not parse SSE by hand in production; use the SDK or a maintained parser, but teach the raw format first so errors after a 200 make sense.

- Library choice: `requests` is more widely seen in older code and interviews, and the Claude errors page names `httpx2` as the Python SDK's HTTP library (fact 78; it does not say `httpx2` is the same package as `httpx`). Pick one for the course and mention the other. Here httpx is chosen for its built-in `MockTransport`, so tests need no server or account.
- Mock plan for the exercise: a handler that branches on `request.url.path` and a counter, returning 200 with JSON, 400/422 for bad input, 404, 429 with a `Retry-After` header, 500, and one that raises `httpx.ReadTimeout` (a handler can raise an exception; see key fact 26, read from httpx source, not from a run or the user docs; the lab's first run is the live confirmation). Timeouts with a mock transport are simulated, not real waiting.
- Timeouts: the team reads the timeouts page as describing per-phase inactivity limits, not a cap on total request time. The page does not say this. Do not depend on it for a hard overall deadline.
- Always set an explicit `timeout`; never use `timeout=None` in an agent tool, because a hung call stalls the whole loop.
- Treat 4xx as "fix your request, do not retry" (except 429) and 5xx/timeouts as "may retry". This is common practice, not stated in the pages opened. Full retries with backoff belong to topic 2.4; here only classify and report.
- Catch narrow exceptions (`httpx.TimeoutException`, then `httpx.HTTPStatusError`, then `httpx.RequestError`) in that order, because they are subclasses; and wrap `r.json()` in a check, since a 200 reply may not contain valid JSON.
- Validate the reply with the JSON schema or typed model from 1.2/1.3 before using it.
- Do not log full headers or request bodies; they may hold secrets (links to 1.6).
- Learning prototype only; mark it so.

## 8. Could not verify

- Note: this run had no code-execution tool, so nothing was run in a venv. The `json=` Content-Type and handler-raises behaviours (key facts 25 and 26) and `Response(headers=)` (fact 24) are backed by httpx 0.28.1 source and the transports page, not by an observed run.
- UPDATE 2026-11-27: `response.json()` in httpx 0.28.1 source is `return jsonlib.loads(self.content, **kwargs)` (fact 41), so the stdlib `json.JSONDecodeError` is the expected error; read from source via WebFetch, not an observed run. Whether it is exactly `json.JSONDecodeError` (and not wrapped) rests on `jsonlib` being the stdlib `json` module, which the fetched text did not state.
- UPDATE 2026-11-27: the `requests` quickstart was opened (facts 54, 63, 66, 72, 73). Only the quickstart; the `requests` Advanced page, Session and adapters were not opened.
- UPDATE 2026-11-27: `.is_success` ("True for 2xx status codes, False otherwise.") and `.is_error` ("True for 4xx and 5xx status codes, False otherwise.") are confirmed in the 0.28.1 source docstrings (fact 41), still not on the API page.
- The second "For more information check:" line of the 404 message (fact 14).

Additions 2026-11-27 (deepening), not verified:
- httpx 0.29.0 source was not re-read; facts 25, 26, 28, 36, 41 come from 0.28.1 source. The 0.29.0 changelog date is written "26 November, 2026" and the fetch tool flagged it as possibly a typo; PyPI also shows Nov 26, 2026.
- PyPI's httpx page contradicts itself on the minimum Python (">=3.10" Requires vs "3.9+" in the description); the changelog says 3.10.
- httpx proxy environment variables (`HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, `NO_PROXY`, `trust_env`): not on the proxies page; the environment variables page was not opened.
- RESOLVED 2026-11-27: what `retries=` covers is now sourced (fact 76, connect errors only). Still not stated on the transports page: whether the async transport behaves identically (the page text read does not mention `AsyncHTTPTransport`).
- Transports (fix pass): whether a wrapping custom transport must forward `close()`, and how redirects behave through a wrapper, are not stated in prose on the transports page (fact 77). The exact signatures of `handle_request` / `handle_async_request` were not read (the page points to docstrings only).
- Large uploads: streamed `content=<generator>` uploads, whether httpx sends `Content-Length` or `Transfer-Encoding: chunked` for them, and `files=` memory use were not confirmed on any page opened; no probe was run.
- Whether httpx's read timeout resets per chunk and how a stalled stream is bounded: not stated on the pages read; no code was run.
- Whether `Retry-After` / `retry-after` should be honoured for 503 by httpx: httpx does no automatic retry on status codes (not stated on any page; my reading of the pages is that there is none).
- Redirect behaviour for `Authorization` on cross-host redirects in httpx: not on pages read.
- RFC 9110 (HTTP semantics) and RFC 8288 (Link) were not opened; MDN was used instead.
- OAuth refresh: only RFC 6749 section 6 was read (second fetch, offset 100000); no provider-specific refresh flow (for example Anthropic's `POST /v1/oauth/token`) was read beyond its one-line mention on the overview page.
- Claude API `anthropic-ratelimit-*` header values were not observed in a live call.
- `pytest-httpx` install line and current version, `respx` current version: not shown on the pages opened.
- `Idempotency-Key` support by Anthropic or any specific API: not found on the pages opened.
- `X-Request-Id` / `traceparent` handling by any particular API: only the W3C format was verified.
- No code was run in this session.
- Whether timeouts are per phase and not total: not stated by the timeouts page (team reading, section 7).
