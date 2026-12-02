# 1.5 Calling HTTP APIs: requests, responses, status codes, headers, timeouts

**Outcome:** you can write a small client for a mock API that sends JSON, reads the reply and handles error codes and timeouts.

**Maturity:** **Established**. HTTP status codes and headers are long-standing web standards documented by MDN. The library used here, `httpx`, has a stable release (0.29.0, released November 26, 2026; the previous release, 0.28.1, came out December 6, 2024). One caveat: `httpx` has not reached version 1.0. A pre-release `1.0.dev6` is listed on PyPI. Do not use it, and expect that some details could change at 1.0. ([PyPI](https://pypi.org/project/httpx/)) Some behaviours below were read from the 0.28.1 source, not the 0.29.0 source. The 0.29.0 changelog lists no change to timeouts, `raise_for_status` or `MockTransport`. ([changelog](https://raw.githubusercontent.com/encode/httpx/master/CHANGELOG.md))

**Maturity of the added topics (added 2026-11, deepening):** HTTP methods, status codes, SSE, the `Link` header, the `Authorization` header and `traceparent` are **Established** standards. The `Idempotency-Key` header is **Emerging**: it is still an IETF Internet-Draft (version 09), not an RFC. The `httpx-sse` package is **Emerging** (its README calls it beta). HTTP/2 in `httpx` is opt-in, and the docs call HTTP/1.1 the more battle-tested option. ([resources.md](resources.md), section 6)

**Cost note:** this topic costs nothing and needs no account or API key. The "API" you call is a fake one that runs inside your own Python process. ([transports](https://www.python-httpx.org/advanced/transports/))

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." The Claude API is an HTTP API. Every call an agent makes to a model is a request that can succeed, fail with an error code, or hang. This topic supports R1; it does not cover it alone.
- **R2** — "Build custom tools ... that connect agents to internal systems, APIs, and data sources." Most custom tools are a thin wrapper around an HTTP call. The tool is only as reliable as the way it handles a bad reply.

**In real systems**

A network call can fail in ways a normal function call cannot. The server may refuse the request, may be overloaded, or may never answer. A client that does not plan for these cases will crash or wait forever.

Later topics build directly on this one:

- **1.6** loads the API key that goes into a request header.
- **2.1** sends your first real request to the Claude API.
- **2.4** adds retries and rate-limit handling on top of the error classes you learn here.
- **5.6** runs a server over the network and refuses unauthenticated calls with a status code.

An earlier topic, not a later one: **1.4** (async Python) is where `asyncio.timeout` and the `await` style come from. Section 3.18 and example Part 6 below use them with `httpx.AsyncClient`. They are optional until you have done 1.4 (section 2).

**Added 2026-11 (deepening): what else an agent builder meets.** Real model calls stream their answer as Server-Sent Events, can fail after a 200 status, need retries that do not duplicate work, carry rate-limit headers, and run many calls at once. Sections 3.11 to 3.21 cover these. They support R1 (the Claude API is an HTTP API with streaming, rate limits and request ids) and R2 (a custom tool often pages through results, authenticates with a header and must not hang).

---

## 2. Prerequisites

You need one earlier topic.

- **1.3 JSON and JSON schemas.** You must know what JSON is, how a Python dict maps to a JSON object, and how to validate data against a JSON schema. In this lesson the request body and the reply body are both JSON.

Through 1.3 you also have what 1.1 and 1.2 teach: a virtual environment, `pip install`, running a script, and a first `pytest` test.

Nothing else is assumed beyond basic Python. Sections 3.1 to 3.10, 4 and the first two code parts use only the ordinary, blocking style of `httpx`, so you do not need async code for them.

**Added 2026-11 (deepening):** the async material (section 3.18, example Part 6, explain-it-back prompt 6) assumes you have done **1.4 Async Python**: `async def`, `await`, `asyncio.run`. The curriculum table lists only 1.3 as a prerequisite for this topic, so treat that async material as **optional until 1.4 is done**. Everything else in this lesson works without it. The lab steps 16 and 17 and exercise Part B also use async code; they carry the same condition. The `asyncio.timeout()` call needs **Python 3.11 or later**, while the course minimum is 3.10. On 3.10 use `asyncio.wait_for`. ([asyncio docs](https://docs.python.org/3/library/asyncio-task.html))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 API, HTTP, client and server

An **API** (application programming interface) is a way for one program to ask another program to do something. An **HTTP API** is an API you reach over the network using **HTTP**, the same protocol web browsers use.

Two programs take part.

- The **client** sends a **request**. In this lesson the client is your Python code.
- The **server** receives the request and sends back a **response** (also called the reply).

One request gets one response. The server never speaks first.

### 3.2 What is in a request

A request has these parts.

| Part | What it is | Example |
|---|---|---|
| **Method** | A word saying what kind of action you want. This lesson uses `POST` (send data) and `GET` (fetch data). | `POST` |
| **URL** | The address of the thing you are asking about. The part after the host name is the **path**. | `http://mock.local/tickets` (path: `/tickets`) |
| **Query parameters** | Optional extra values attached to the URL. In `httpx` you pass them with `params=`. | `params={"page": 2}` |
| **Headers** | Named values that describe the request. In `httpx` you pass a dict with `headers=`. | `{'user-agent': 'my-app/0.0.1'}` |
| **Body** | The data you send. Here it is JSON. | `{"title": "Printer is down"}` |

Source for `params=` and `headers=`: [quickstart](https://www.python-httpx.org/quickstart/).

To send a JSON body with `httpx`, pass a Python dict to the `json=` argument: `r = httpx.post("https://httpbin.org/post", json=data)`. ([quickstart](https://www.python-httpx.org/quickstart/))

### 3.3 What is in a response

A response has three parts.

- A **status code**: a three-digit number that says how the request went.
- **Headers**: named values that describe the response.
- A **body**: the data sent back.

In `httpx` you read them like this. ([quickstart](https://www.python-httpx.org/quickstart/))

| You write | You get |
|---|---|
| `r.status_code` | The status code as an `int`. |
| `r.headers` | The headers. Lookup ignores upper and lower case: `r.headers['Content-Type']` and `r.headers.get('content-type')` both work. |
| `r.json()` | The body decoded from JSON into Python data. |

Three more members are listed on the API page: `r.text` (the body as a `str`), `r.reason_phrase` (a `str`) and `r.elapsed` (a `timedelta`: the time between sending the request and closing the response; call `total_seconds()` on it). ([API](https://www.python-httpx.org/api/))

**Added 2026-11 (deepening): more `Response` members.**

- `r.is_success` is `True` for 2xx codes and `False` otherwise. `r.is_error` is `True` for 4xx and 5xx codes and `False` otherwise. These come from the docstrings in the 0.28.1 source. They are not on the API page. ([_models.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py))
- `r.json()` is `jsonlib.loads(self.content, **kwargs)` in the 0.28.1 source. So it decodes the raw body bytes with a JSON library. The source text read did not say that `jsonlib` is the standard `json` module. ([_models.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py)) In the content team's check run on 2026-11-27 (httpx 0.29.0, Python 3.12), calling `r.json()` on an empty body raised `json.decoder.JSONDecodeError`, which is a `ValueError`. ([code-check.md](code-check.md), row 11) So guard it with `except ValueError`, or `except json.JSONDecodeError` after `import json`. The 1.3 lesson already uses `json.JSONDecodeError`.
- A successful `r.json()` says nothing about whether the request succeeded. A 500 reply can carry a JSON error body. (This point is from the `requests` quickstart, and it holds for `httpx` too because the status is a separate field.) ([requests quickstart](https://requests.readthedocs.io/en/latest/user/quickstart/))
- `r.links` reads the `Link` header and returns a dict keyed by `rel` (section 3.15). `r.http_version` tells you `"HTTP/1.0"`, `"HTTP/1.1"` or `"HTTP/2"` (section 3.19). ([_models.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py), [HTTP/2](https://www.python-httpx.org/http2/))
- **A warning about `r.elapsed`.** In the 2026-11-27 check run on httpx 0.29.0, reading `r.elapsed` straight after `client.post(...)` on a `MockTransport` reply raised `RuntimeError: '.elapsed' may only be accessed after the response has been read or closed.` ([code-check.md](code-check.md), failure F1) The API page's wording ("time between sending the request and closing the response") fits that message. Whether 0.28.1 behaves differently was not checked. If you need timing and `.elapsed` fails for you, measure it yourself: take `time.perf_counter()` before and after the call. That is plain Python, not an `httpx` feature.

### 3.4 Status codes

Status codes fall into five classes. The first digit tells you the class. ([MDN status](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status))

| Range | Class | In plain words |
|---|---|---|
| 100-199 | Informational | Rare in everyday client code. |
| 200-299 | Successful | It worked. |
| 300-399 | Redirection | The thing is somewhere else. |
| 400-499 | Client error | Your request was the problem. |
| 500-599 | Server error | The server was the problem. |

These are the codes you will meet most. All meanings are from [MDN status](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status).

| Code | Name | Meaning |
|---|---|---|
| 200 | OK | The request succeeded. |
| 201 | Created | It succeeded and a new resource was created. |
| 204 | No Content | There is no content to send, but the headers are useful. |
| 400 | Bad Request | The server cannot or will not process the request because of something it sees as a client error. |
| 401 | Unauthorized | Really means "unauthenticated". The client must authenticate to get the response. |
| 403 | Forbidden | The client does not have access rights, so the server refuses. |
| 404 | Not Found | The server cannot find the requested resource. |
| 422 | Unprocessable Content | The request was well-formed but could not be followed because of semantic errors. |
| 429 | Too Many Requests | The user has sent too many requests in a given time. This is **rate limiting**. |
| 500 | Internal Server Error | The server hit a situation it does not know how to handle. |
| 502 | Bad Gateway | A gateway got an invalid response. |
| 503 | Service Unavailable | Not ready to handle the request, commonly because of maintenance or overload. |
| 504 | Gateway Timeout | A gateway could not get a response in time. |

A **gateway** here is a server that sits in front of another server and passes requests on to it.

You can compare codes by name instead of by number: `httpx.codes.OK`. ([quickstart](https://www.python-httpx.org/quickstart/))

### 3.5 Two headers worth knowing now

**`Content-Type`** says the media type of the body. In a response it tells the client what kind of data came back. In a POST or PUT request it tells the server what the client is sending. For JSON the value is `application/json`. A strict server may answer `415 Unsupported Media Type` when it does not accept the type. ([MDN Content-Type](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Type))

**`Retry-After`** is a response header that tells the client how long to wait before a follow-up request. It has two forms: a date (`Retry-After: <http-date>`) or a number of seconds (`Retry-After: 120`, a non-negative integer). It goes with 503 (how long the service is expected to be down), 429 (how long to wait before a new request) and redirects. ([MDN Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After))

### 3.6 An error code is not an exception, until you ask

This is the idea beginners miss most often.

When a server answers 404 or 500, the HTTP exchange itself worked. A response came back. So `httpx` gives you a normal response object, and your code carries on. Nothing is raised.

To turn a bad status into a Python exception, call `response.raise_for_status()`. ([quickstart](https://www.python-httpx.org/quickstart/))

- For a 2xx response it returns the response. So you can chain it: `httpx.get('...').raise_for_status().json()`.
- For an error status it raises `httpx.HTTPStatusError`. The message looks like `404 Client Error: Not Found for url: https://httpbin.org/status/404`.

`HTTPStatusError` carries two attributes: `.request` and `.response`. So inside the `except` block you can still read the status code and the headers. ([exceptions](https://www.python-httpx.org/exceptions/))

**What about a 3xx reply?** The quickstart's rule is "not a 2xx success code". The exceptions page describes `HTTPStatusError` as "The response had an error HTTP status of 4xx or 5xx." The httpx 0.28.1 source settles it: `raise_for_status()` returns the response if it is a success, and otherwise raises `HTTPStatusError`. Its message builder labels class 3 "Redirect response", so a 3xx reply (redirects are not followed by default) also raises. ([_models.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py)) This was read through a summarising tool. The content team's check run on 2026-11-27 then confirmed it: a 302 reply made `raise_for_status()` raise `HTTPStatusError`, while 204 and 200 replies did not. ([code-check.md](code-check.md), row 11) The lab probe in step 8 repeats it.

### 3.7 Failures where no response comes back

Sometimes there is no response at all. The network is down, or the server never answers. Then `httpx` raises an exception by itself. You do not need to ask.

All `httpx` exceptions form a family tree. A child class is a more specific kind of its parent. ([exceptions](https://www.python-httpx.org/exceptions/))

```text
HTTPError
├── RequestError                 (the request itself failed; has .request)
│   ├── TransportError
│   │   ├── TimeoutException
│   │   │   ├── ConnectTimeout
│   │   │   ├── ReadTimeout
│   │   │   ├── WriteTimeout
│   │   │   └── PoolTimeout
│   │   ├── NetworkError
│   │   │   ├── ConnectError
│   │   │   ├── ReadError
│   │   │   ├── WriteError
│   │   │   └── CloseError
│   │   ├── ProtocolError
│   │   ├── ProxyError
│   │   └── UnsupportedProtocol
│   ├── DecodingError
│   └── TooManyRedirects
└── HTTPStatusError              (a response came back with an error status;
                                  has .request and .response)
```

Why the tree matters: `except SomeClass` also catches every class below it. So `except httpx.HTTPError` catches both failed requests and error statuses. ([quickstart](https://www.python-httpx.org/quickstart/))

### 3.8 Timeouts

A **timeout** is a limit on how long your code will wait. Without one, a server that never answers makes your program wait forever.

`httpx` has a default: it raises a `TimeoutException` after 5 seconds of network inactivity. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))

Read that sentence carefully. The page says "network inactivity". For read and write, it describes the limit as the maximum time to wait for a chunk of data to be received or sent. ([timeouts](https://www.python-httpx.org/advanced/timeouts/)) The page does not say the limits are per phase or that they are not a whole-request limit. That is the content team's reading, as section 7 also says. Do not depend on these timeouts for a hard overall deadline.

There are four timeouts, one per phase. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))

| Timeout | It limits the wait to... | Exception raised |
|---|---|---|
| connect | establish a socket connection (the link to the server) | `httpx.ConnectTimeout` |
| write | send a chunk of data (a chunk is one piece of the data, sent or received in parts) | `httpx.WriteTimeout` |
| read | receive a chunk of data | `httpx.ReadTimeout` |
| pool | get a connection from the pool (section 3.9) | `httpx.PoolTimeout` |

You set a timeout in three ways. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))

- Per request: `timeout=10.0`.
- As the default for a client: `httpx.Client(timeout=10.0)`.
- Fine-tuned: `httpx.Timeout(10.0, connect=60.0)` means 10 seconds everywhere except 60 seconds to connect.

`timeout=None` switches timeouts off. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))

**Added 2026-11 (deepening): the missing piece, a total deadline.** The `httpx` timeouts page describes the four timeouts per phase and never mentions a limit on the whole request. The `requests` library says it outright: "`timeout` is not a time limit on the entire response download; rather, an exception is raised if the server has not issued a response for `timeout` seconds (more precisely, if no bytes have been received on the underlying socket for `timeout` seconds). If no timeout is specified explicitly, requests do not time out." ([requests quickstart](https://requests.readthedocs.io/en/latest/user/quickstart/), [httpx timeouts](https://www.python-httpx.org/advanced/timeouts/)) So a hard deadline needs something outside the library. In async code that is `asyncio.timeout`: `async with asyncio.timeout(10): await long_running_task()`. When the time runs out it cancels the current task and turns the cancellation into a `TimeoutError`, which "can only be caught outside of the context manager". `asyncio.timeout_at(when)` takes an absolute loop time. `asyncio.wait_for(aw, timeout)` cancels `aw` and raises `TimeoutError`. `asyncio.timeout()` was added in Python 3.11. ([asyncio docs](https://docs.python.org/3/library/asyncio-task.html)) Example Part 6 in section 5 shows it.

Whether the `httpx` read timeout restarts each time a chunk arrives is not stated on the pages read. It is the team's reading of "network inactivity". Do not rely on it as a guarantee.

### 3.9 The `Client` object

You can call `httpx.get(...)` and `httpx.post(...)` directly. For more than one call, use a `Client` instead.

A `Client` uses **connection pooling**: it keeps connections open and reuses them, so repeated requests to one host do not reconnect each time. Use it as a context manager (`with httpx.Client() as client:`) so the connections are cleaned up. A **context manager** is an object used with `with`: the `with` block closes the client for you when it ends. The other option is to call `.close()` in a `finally` block. ([clients](https://www.python-httpx.org/advanced/clients/))

A client can also hold settings that apply to every request.

- `httpx.Client(base_url='http://httpbin.org')` prepends that URL to every request, so you write `client.get('/headers')`.
- Headers and params set on the client are merged with the ones set on a request. For other parameters, the request-level value wins.

Source: [clients](https://www.python-httpx.org/advanced/clients/).

### 3.10 A mock API

A **mock** is a fake stand-in for a real thing. A mock API answers requests with replies you choose, so you can practise without a server, a network or an account.

`httpx.MockTransport(handler)` replaces real network calls. The **handler** is a function you write. It receives the request and returns an `httpx.Response`. You pass the transport to the client: `httpx.Client(transport=transport)`. You build a fake reply with `httpx.Response(200, json={...})`. ([transports](https://www.python-httpx.org/advanced/transports/))

A **transport** is the part of `httpx` that actually moves bytes to and from the server. Swapping it is what makes the mock possible.

### 3.11 HTTP methods, "safe" and "idempotent" (added 2026-11, deepening)

Up to now we used `GET` and `POST`. There are more. Each method is a word that says what you want done. ([MDN methods](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods))

| Method | Meaning |
|---|---|
| `GET` | Retrieves a representation of the resource. It should not carry request content. |
| `HEAD` | Like `GET`, but the reply has no body. |
| `POST` | Submits an entity. It often causes a state change or side effects. |
| `PUT` | Replaces all current representations of the target with the request content. |
| `DELETE` | Deletes the resource. |
| `PATCH` | Applies a partial modification. |
| `OPTIONS` | Describes the communication options. |
| `TRACE` | A loop-back test. |
| `CONNECT` | Establishes a tunnel. |

Two properties decide how you may treat a method. MDN's table lists them with a third one, "cacheable". ([MDN methods](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods))

| Method | Safe | Idempotent | Cacheable |
|---|---|---|---|
| GET, HEAD | yes | yes | yes |
| OPTIONS, TRACE | yes | yes | no |
| PUT, DELETE | no | yes | no |
| POST, PATCH | no | no | conditional |
| CONNECT | no | no | no |

**Idempotent** (MDN): a method is idempotent "if the intended effect on the server of making a single request is the same as the effect of making several identical requests." All safe methods are idempotent, and so are `PUT` and `DELETE`. `POST` and `PATCH` are "not guaranteed to be idempotent". MDN's picture of the problem: repeating `POST /add_row` adds a second row, then a third. ([MDN Idempotent](https://developer.mozilla.org/en-US/docs/Glossary/Idempotent))

Why you care: "A client can safely retry a request that uses an idempotent method, for example, in cases where there is doubt as to whether the request reached the server." ([MDN Idempotent](https://developer.mozilla.org/en-US/docs/Glossary/Idempotent)) The doubt is exactly what a `ReadTimeout` gives you. You do not know if the server did the work.

The pages read show the `client.get(...)` and `client.post(...)` calls. They also say the request methods include `request`, `send` and "others". They do not show the exact call for `PUT`, `PATCH` or `DELETE`. Check the call in your lab before you use it. ([async page](https://www.python-httpx.org/async/))

### 3.12 Retrying safely: the `Idempotency-Key` header (added 2026-11, deepening)

How do you retry a `POST` without doing the work twice? One answer is a request header, `Idempotency-Key`. The server stores the key and the result, and if the same key comes again it does not repeat the work.

Be careful: this header comes from an **IETF Internet-Draft**, not an RFC. The draft is `draft-ietf-httpapi-idempotency-key-header-09`, dated 21 November 2026, expires 25 May 2027, status "I-D Exists". That makes it **Emerging**. ([IETF draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/))

What the draft says:

- Purpose: make non-idempotent methods such as `POST` or `PATCH` fault-tolerant.
- The value must be a String (a Structured Field). A UUID or similar random identifier is recommended, for example `"8e03978e-40d5-43e8-bc93-6894a57f9324"`.
- Server behaviours (all SHOULD): answer `400` when a required key is missing; `422` when the key is reused with a different payload; `409` when a retry arrives while the original request is still being processed.

So the rules for the client are: make **one key per logical action**, send the **same key on every retry** of that action, and never reuse a key for a different payload. Example Part 3 shows it.

Whether a given API honours the header is for that API's docs to say. The pages read did not show support by Anthropic or any other named API. ([resources.md](resources.md), section 8)

**A real retry policy to copy.** The Claude SDK's documented behaviour (Anthropic's SDK, not an HTTP standard):

- Default: up to two retries (three attempts). `max_retries` on the client changes it; `0` turns retries off.
- If the response has an `x-should-retry` header (`true` or `false`), the SDK follows it. Otherwise it retries "connection errors, timeouts, and the statuses 408, 409, 429, and 500 and above".
- Wait time: the `retry-after` header if present, else exponential backoff from 0.5 to 8 seconds.
- "Without the SDK, follow `x-should-retry` and `retry-after` in your own code and use backoff and a retry limit."

([Claude errors](https://platform.claude.com/docs/en/api/errors))

Two cautions from the Claude docs. A 429 caused by reaching the monthly spend cap has no `retry-after` header and keeps failing until access resumes (error type `rate_limit_error`, `error.details.error_code` is `enforced_spend_limit_reached`). A ramp-limit 429 has `error_code` `ramp_limit_exceeded`. "A spend-cap 429 keeps failing until access resumes, so limit your retries after a 429." And if an error code is unknown, "handle it by its `type` or HTTP status". ([rate limits](https://platform.claude.com/docs/en/api/rate-limits), [errors](https://platform.claude.com/docs/en/api/errors))

Team rule of thumb (not from the docs): retry `GET`, `PUT` and `DELETE` after a timeout or a 5xx. Retry a `POST` only with an `Idempotency-Key` that the server honours. Never retry a `POST` blindly after a read timeout, because the request may already have been processed. A `ConnectError` (the connection was never made) is usually safe to retry because the request was probably not sent. The pages read do not state that last point, but the Claude SDK policy above retries connection errors too. The full retry loop with backoff is topic 2.4.

### 3.13 Authentication in headers (added 2026-11, deepening)

Most real APIs want proof of who you are. You send it in the `Authorization` request header. Syntax: `Authorization: <auth-scheme> <authorization-parameters>`. ([MDN Authorization](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Authorization))

- **Basic.** Join `username:password` with a colon and base64-encode it. Example: `Authorization: Basic YWxhZGRpbjpvcGVuc2VzYW1l`. MDN warns that base64 "can easily be reversed", so Basic gives no cryptographic security. HTTPS is always recommended. ([MDN Authorization](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Authorization))
- **The challenge flow.** An unauthenticated request gets `401 Unauthorized` with at least one `WWW-Authenticate` header that names the schemes the server accepts. The client then asks again with an `Authorization` header. ([MDN Authorization](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Authorization)) This is why 401 means "not authenticated" and 403 means "known but refused".
- **Bearer and `x-api-key` (the Claude API).** `Authorization: Bearer <token>` carries an API key or a short-lived access token, and is required unless `x-api-key` is set. `x-api-key` (a Console API key) is a "Legacy fallback for `Authorization`, still supported". Other required headers: `anthropic-version` (the example value is `2026-10-21`), `content-type: application/json`, and `anthropic-workspace-id` when the API key is not scoped to a workspace. The base URL is `https://api.anthropic.com` and the Messages endpoint is `POST /v1/messages`. The official SDK sends authentication, version and content-type headers for you. ([Claude overview](https://platform.claude.com/docs/en/api/overview)) The MDN Authorization page does not cover Bearer.
- **`httpx` helpers.** `auth=` takes a two-tuple (Basic), `httpx.BasicAuth(username=..., password=...)`, `httpx.DigestAuth` or `httpx.NetRCAuth()`. You can set it per request or on the client. ([httpx auth](https://www.python-httpx.org/advanced/authentication/))
- **Custom auth class.** Subclass `httpx.Auth` and implement `auth_flow(self, request)`, which does `yield request`. The docs' example sets `request.headers['X-Authentication'] = self.token`. For a flow with several requests, read the response from each `yield`: the docs' example retries after a 401. Set `requires_response_body = True` to read `response.content`, `.text` or `.json()` inside the flow. The docs' token example, on a 401, does `yield self.build_refresh_request()`, updates its tokens and retries. `requires_request_body` gives access to `request.content`. For I/O inside the flow, override `sync_auth_flow()` or `async_auth_flow()`. ([httpx auth](https://www.python-httpx.org/advanced/authentication/))
- **OAuth 2.0 token refresh** (RFC 6749 section 6). POST to the token endpoint with a body encoded as `application/x-www-form-urlencoded` (UTF-8). Required fields: `grant_type` set to `refresh_token`, and `refresh_token`. Optional: `scope`, which cannot exceed the scope first granted. Confidential clients must authenticate to the authorization server. ([RFC 6749 section 6](https://www.rfc-editor.org/rfc/rfc6749#section-6)) In `httpx` that is `data={...}` (section 3.14). Provider-specific refresh flows were not read.
- **Precedence in `requests`.** A custom `Authorization` header set with `headers=` is overridden by `.netrc` credentials, which are overridden by `auth=`. And "Authorization headers will be removed if you get redirected off-host." What `httpx` does for a cross-host redirect was not found on the pages read. Since `httpx` does not follow redirects by default, you only meet this if you turn `follow_redirects` on. ([requests quickstart](https://requests.readthedocs.io/en/latest/user/quickstart/))

Never put a real key in code. Topic 1.6 shows how to load it. Never log `Authorization` or `x-api-key` (team advice).

### 3.14 Request bodies, compression and size limits (added 2026-11, deepening)

You have used `json=`. It sets the request `Content-Type` to `application/json`. That is read from `encode_json` in the 0.28.1 source, not stated in the user docs. ([_content.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_content.py)) Three other ways to send a body in `httpx`:

- `data=` sends form-encoded fields. Several values for one key: `data={'key1': ['value1', 'value2']}`.
- `content=b'Hello, world'` sends raw bytes. Set your own `Content-Type` for binary data.
- `files={'upload-file': ('report.xls', report_file, 'application/vnd.ms-excel')}` sends a multipart upload. Extra non-file fields go in `data=` alongside.

([httpx quickstart](https://www.python-httpx.org/quickstart/))

In `requests`: open upload files in binary mode, because `requests` may set `Content-Length` to the byte count. "By default, `requests` does not support" streaming a very large multipart upload (the separate `requests-toolbelt` does). `json=` is "ignored if either `data` or `files` is passed". And `data=json.dumps(payload)` does **not** add `Content-Type: application/json`. ([requests quickstart](https://requests.readthedocs.io/en/latest/user/quickstart/))

**Compression.** `httpx` decodes gzip and deflate replies automatically. Brotli needs `brotlipy` installed and zstd needs `zstandard`. `iter_raw()` gives the bytes without decoding. ([httpx quickstart](https://www.python-httpx.org/quickstart/))

**Size limits.** Servers refuse very large requests. On the first-party Claude API the limits are 128 MB for Messages and Token Counting, 256 MB for Message Batches and 500 MB for the Files API. Going over gives `413` with error type `request_too_large`, and Cloudflare returns it before the request reaches the API servers. ([Claude errors](https://platform.claude.com/docs/en/api/errors))

**Large uploads and `Content-Length` (added 2026-11, deepening).** `Content-Length` is a header that gives the size of the body in bytes. What the pages read let us say:

- When the body is already in memory, the length is known. For `json=`, the 0.28.1 source of `encode_json` returns both a `Content-Length` and a `Content-Type` header, so `httpx` sets the length for you. ([_content.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_content.py)) `requests` may set `Content-Length` to the byte count for a file. ([requests quickstart](https://requests.readthedocs.io/en/latest/user/quickstart/))
- The API page lists `Request.content` as "byte, byte iterator, or byte async iterator". So a request object can hold an iterator of bytes instead of one block of bytes. ([API](https://www.python-httpx.org/api/))
- `content=b'Hello, world'` is the documented raw-bytes form, and `files=` takes an open file object in the multipart sample. ([httpx quickstart](https://www.python-httpx.org/quickstart/))

What could **not** be verified, so this lesson does not claim it: whether you can pass a generator or file object to `content=` to stream a big upload; whether `httpx` then sends a `Content-Length` or switches to chunked transfer (a way to send a body in pieces without knowing its total size); whether `files=` reads the whole file into memory first; and the exact size at which a server refuses. The pages that would settle this (the httpx request-content docs) are not in resources.md. Do not guess. Check it in the lab with a probe like this one, which only prints what the handler received:

```python
import httpx


def handler(request):
    print("content-length:", request.headers.get("content-length"))
    print("transfer-encoding:", request.headers.get("transfer-encoding"))
    return httpx.Response(200)


def chunks():
    yield b"part one, "
    yield b"part two"


with httpx.Client(transport=httpx.MockTransport(handler)) as client:
    client.post("http://mock.local/upload", content=chunks())
```

Label: learning prototype. A probe, not a lesson in how to upload. Whether `content=` accepts a generator is exactly what it tests.

Not run by the content team — you will run and verify it in the lab.

Safe rule until you have the answer: for a big file, check the server's size limit first (for the Claude API see the table above), and expect a `413` if you go over.

### 3.15 Pagination (added 2026-11, deepening)

A server rarely returns a million items at once. It returns a **page** and tells you how to get the next one. Two patterns appear in the sources.

1. **The `Link` header.** MDN's example: `Link: <https://api.example.com/issues?page=2>; rel="prev", <https://api.example.com/issues?page=4>; rel="next", <...?page=10>; rel="last", <...?page=1>; rel="first"`. Each URL sits between `<` and `>` and must be percent-encoded. MDN says the header "can provide pagination information to a client". In `httpx`, `response.links` gives these parsed as a dict keyed by `rel` (or by `url` when there is no `rel`). ([MDN Link](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Link), [_models.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py))
2. **A cursor in the body** (the Claude API). A **cursor** is an opaque token that marks your place; you hand it back and do not interpret it. Query params: `limit`, `page` (the cursor) and `order` (`asc` or `desc`). Reply fields: `next_page` (the cursor, `null` when there are no more) and `prev_page` (only on `GET /v1/sessions`). Some endpoints (Message Batches, Models, several Admin API endpoints) use `after_id` and `before_id` query params and return `has_more`, `first_id` and `last_id`. A `page` cursor is only valid with the `order` it was made with. The SDK offers an auto-paginating iterator. ([Claude overview](https://platform.claude.com/docs/en/api/overview))

Offset pagination (`page=3` or `offset=40`) appears in the Link example, but the pages read do not compare offset and cursor styles. Example Part 5 loops over a `Link` header.

### 3.16 Rate-limit headers and request ids (added 2026-11, deepening)

**Rate-limit headers.** The Claude API tells you where you stand on every reply. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

- `retry-after`: seconds to wait. "Not every 429 carries it."
- `anthropic-ratelimit-requests-limit`, `-remaining`, `-reset`, and the same three suffixes for `anthropic-ratelimit-tokens-*`, `anthropic-ratelimit-input-tokens-*` and `anthropic-ratelimit-output-tokens-*`.
- Reset values are RFC 3339 timestamps. The remaining token count is "rounded to the nearest thousand". Priority Tier adds `anthropic-priority-input-tokens-*` and `anthropic-priority-output-tokens-*`. The tokens headers show the most restrictive limit in effect.

**The model behind it.** The API "uses the token bucket algorithm". Capacity "is continuously replenished up to your maximum limit, rather than being reset at fixed intervals". "A rate of 60 requests per minute (RPM) might be enforced as 1 request per second", so a short burst can trigger a 429 even when you are under the per-minute number. The limits are RPM (requests), ITPM (input tokens) and OTPM (output tokens). ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**Request ids.** Claude API replies carry a `request-id` header, a globally unique identifier such as `req_018EeWyXxfu5pfWkrYcMdjWG`. Include it when you contact support. Replies also carry `anthropic-organization-id` and `anthropic-workspace-id`. Error bodies repeat the id: top-level `type: "error"`, an `error` object with `type` and `message`, and a `request_id` field. ([Claude overview](https://platform.claude.com/docs/en/api/overview), [errors](https://platform.claude.com/docs/en/api/errors))

**Error types and statuses (Claude API).** 400 `invalid_request_error`; 401 `authentication_error`; 402 `billing_error`; 403 `permission_error`; 404 `not_found_error`; 409 `conflict_error`; 413 `request_too_large`; 429 `rate_limit_error`; 500 `api_error` (retry only if `x-should-retry` is not `false`); 504 `timeout_error`; 529 `overloaded_error`. A `timeout_error` can also come with other statuses such as 500. For long Messages requests the page advises the streaming API. ([Claude errors](https://platform.claude.com/docs/en/api/errors))

**Passing a trace across services.** The W3C Trace Context standard defines a `traceparent` header: `traceparent: 00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01`. The parts are version (2 hex digits), trace-id (32 hex), parent-id (16 hex) and trace-flags (2 hex; only the "sampled" bit is defined). A `tracestate` header carries vendor-specific trace information as comma-separated key/value entries. ([W3C](https://www.w3.org/TR/trace-context/)) You can send these with `headers=`. How any particular API handles `traceparent` or `X-Request-Id` was not verified.

### 3.17 Streaming responses and Server-Sent Events (added 2026-11, deepening)

Normally the client waits for the whole body. A long model answer can take a while, so the Claude API can **stream** it: it sends the answer in pieces as they are made.

**Streaming in `httpx`.** The body is not read until you ask. ([httpx quickstart](https://www.python-httpx.org/quickstart/))

- Sync: `with httpx.stream("GET", url) as r:` then `for data in r.iter_bytes():`. Also `iter_text()` and `iter_lines()`. `iter_raw()` gives bytes "without applying content decoding".
- Read conditionally: `if int(r.headers['Content-Length']) < TOO_LONG: r.read()` and then use `r.text`.
- `iter_lines` (0.28.1 source) builds a `LineDecoder()`, goes through `iter_text()`, yields each decoded line, then flushes what is left. ([_models.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py))
- Async: `async with client.stream('GET', url) as response:` then `async for chunk in response.aiter_bytes():`. Async methods: `aread()`, `aiter_bytes()`, `aiter_text()`, `aiter_lines()`, `aiter_raw()`, `aclose()`. ([async page](https://www.python-httpx.org/async/))
- In manual mode (no `with` block) the page warns: "it is your duty as a developer to make sure that `Response.aclose()` is called eventually". Otherwise connections can stay open, which is a resource leak. ([httpx quickstart](https://www.python-httpx.org/quickstart/), [async page](https://www.python-httpx.org/async/))

**What is on the wire: Server-Sent Events (SSE).** The format (MDN): the server answers with MIME type `text/event-stream`. The stream is UTF-8 text. Messages are "separated by a pair of newline characters" (a blank line). Fields:

| Field | Meaning |
|---|---|
| `event` | The event type name. |
| `data` | The payload. Consecutive `data:` lines are joined with a newline, and trailing newlines are removed. |
| `id` | Sets the last event ID. |
| `retry` | Reconnect time in integer milliseconds. Ignored if not an integer. |

"All other field names are ignored." A line that starts with a colon is a comment and is ignored. A server can send comments now and then to keep the connection alive. ([MDN SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events))

A raw example (the first three blocks are MDN's data-only example, the last block is the Claude error event; joined here for teaching, not one real stream):

```text
: this is a test stream

data: some text

data: another message
data: with two lines

event: error
data: {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}
```

Another MDN example: `event: userconnect` then `data: {"username": "bobby", "time": "02:33:48"}` and a blank line. ([MDN SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events), [Claude streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**The Claude API stream.** Set `"stream": true` on the Messages request. The reply is SSE. The event flow is: `message_start`; then for each content block `content_block_start`, any number of `content_block_delta` and `content_block_stop` (each with an `index`); then one or more `message_delta`; then `message_stop`. `ping` events may appear any number of times. New event types may be added, so "your code should handle unknown event types gracefully". Token counts in `message_delta` `usage` are cumulative. ([Claude streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**An error can arrive after a 200.** The status line is sent first. If the model is overloaded later, the error comes as an event inside the stream: `event: error` and `data: {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}`. Outside a stream this is HTTP 529. The errors page says the SDK does not retry an error in a stream. With the SDK, the stream ends and your reading code gets an error instead of the event. So `raise_for_status()` is not enough for a stream: you must also check each event. ([Claude streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [errors](https://platform.claude.com/docs/en/api/errors))

**Parsing.** `httpx` has no built-in SSE parser on the pages read. The separate `httpx-sse` package ("Consume Server-Sent Event (SSE) messages with HTTPX", marked beta, **Emerging**) offers `connect_sse` / `aconnect_sse` and `EventSource.iter_sse()` / `aiter_sse()`. Each event exposes `.event`, `.data`, `.id` and `.retry`. ([httpx-sse](https://github.com/florimondmanca/httpx-sse)) Team advice: do not parse SSE by hand in production. Use the SDK or a maintained parser. We teach the raw format first so that "an error after a 200" makes sense. Example Part 4 is a small hand-made parser for learning only.

### 3.18 The async client (added 2026-11, deepening) (optional until 1.4 is done)

`httpx.AsyncClient` makes requests without blocking, so many calls can run together. The request methods (`get`, `post`, `request`, `send` and others) are coroutines, so you call them with `await`:

`async with httpx.AsyncClient() as client: r = await client.get('https://www.example.com/')`

Close it with the `async with` block or `await client.aclose()`. The page warns: "In order to get the most benefit from connection pooling, make sure you're not instantiating multiple client instances." So: one client, reused, not one per call. Event hooks on an `AsyncClient` "MUST be async functions, rather than plain functions". `httpx` supports `asyncio` or `trio` (auto-detected; `trio` must be installed separately). The async page does not cover timeouts or cancellation and points to the Timeouts page. It shows `httpx.AsyncHTTPTransport(retries=1)` only as a constructor example. What `retries` covers is on the transports page: "Requests will be retried the given number of times in case an `httpx.ConnectError` or an `httpx.ConnectTimeout` occurs." So `retries=` covers connection failures only. It does not retry a read or write error or a 503. For those, the page suggests a general-purpose tool such as tenacity. One line: `client = httpx.Client(transport=httpx.HTTPTransport(retries=1))`. The transports page text read for this lesson mentions `HTTPTransport`, not `AsyncHTTPTransport`, so do not assume the async class behaves differently without checking. ([async page](https://www.python-httpx.org/async/), [event hooks](https://www.python-httpx.org/advanced/event-hooks/), [transports](https://www.python-httpx.org/advanced/transports/))

This matches the retry advice in section 3.12: a `ConnectError` is usually safe to retry (team advice), because the request never reached the server. `retries=` will not help with a `ReadTimeout` or a 5xx.

Team advice: use one long-lived `AsyncClient` per process (or per agent), make sure it is closed, and wrap the whole call, including a streamed read, in `asyncio.timeout(...)`.

### 3.19 Connection pool, HTTP/2, TLS and proxies (added 2026-11, deepening)

**Pool limits.** `httpx.Limits` has three settings. ([resource limits](https://www.python-httpx.org/advanced/resource-limits/))

| Setting | Default | Meaning |
|---|---|---|
| `max_connections` | 100 | Most connections at once. `None` means no limit. |
| `max_keepalive_connections` | 20 | Idle connections kept open for reuse. `None` means always allow. |
| `keepalive_expiry` | 5 seconds | How long an idle connection is kept. `None` means no limit. |

Use: `limits = httpx.Limits(max_keepalive_connections=5, max_connections=10)` and `client = httpx.Client(limits=limits)`. The Timeouts page says the pool timeout is the wait to get a connection from the pool. So a small `max_connections` and many concurrent calls can raise `httpx.PoolTimeout`. That link between the two pages is the team's reading, not a demonstrated result. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))

**HTTP/2.** `pip install httpx[http2]`, then `httpx.Client(http2=True)` or `httpx.AsyncClient(http2=True)`. It is off by default, because HTTP/1.1 is "more battle-tested". The server must support it too, or HTTP/1.1 is used. `response.http_version` says which one you got. It helps most in async code with many concurrent requests. ([HTTP/2](https://www.python-httpx.org/http2/))

**TLS** (the encryption behind `https://`). `httpx` verifies HTTPS certificates by default and raises an error for invalid cases. ([SSL](https://www.python-httpx.org/advanced/ssl/))

- `verify=False` turns verification off. The docs page shows `httpx.get("https://expired.badssl.com/", verify=False)` and gives no explicit security warning. Do not commit this (team advice).
- The default CA bundle (the list of trusted certificate issuers) is certifi. A custom CA: `ctx = ssl.create_default_context(cafile=certifi.where())`, or your own `cafile` or `capath`, then `httpx.Client(verify=ctx)`.
- The system store: pass `truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)` as `verify`.
- `httpx` "does respect the SSL_CERT_FILE and SSL_CERT_DIR environment variables by default".
- A client certificate: `ctx.load_cert_chain(certfile="path/to/client.pem")`, then `verify=ctx`.
- Since 0.28.0, the `cert=` argument and a string `verify` are deprecated. `verify=True`, `verify=False` and `verify=<ssl_context>` are unaffected. ([changelog](https://raw.githubusercontent.com/encode/httpx/master/CHANGELOG.md))

**Proxies.** `httpx.Client(proxy="http://localhost:8030")`. Credentials go in the URL: `http://username:password@localhost:8030`. Different proxies per scheme: `mounts={"http://": httpx.HTTPTransport(proxy=...), "https://": httpx.HTTPTransport(proxy=...)}`. The proxy URL for the `https://` key "_should_ use the `http://` scheme". SOCKS: `pip install httpx[socks]` and `proxy='socks5://user:pass@host:port'`. The proxies page does not mention `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, `NO_PROXY` or `trust_env`, so how `httpx` reads them is not verified here. ([proxies](https://www.python-httpx.org/advanced/proxies/))

### 3.20 Event hooks (added 2026-11, deepening)

An **event hook** is a function `httpx` calls at a fixed point in every request. Register them as lists: `httpx.Client(event_hooks={'request': [log_request], 'response': [log_response]})`. ([event hooks](https://www.python-httpx.org/advanced/event-hooks/))

- `request` hook: "Called after a request is fully prepared, but before it is sent to the network. Passed the `request` instance."
- `response` hook: "Called after the response has been fetched from the network, but before it is returned to the caller."
- Hooks may modify the objects. You can change them later with `client.event_hooks['request'] = [...]`.
- "Response event hooks are called before determining if the response body should be read or not", so call `response.read()` (or `aread()`) inside a hook if you need the body there.
- A response hook such as `def raise_on_4xx_5xx(response): response.raise_for_status()` makes every call raise `httpx.HTTPStatusError`.
- On an `AsyncClient`, hooks must be async functions.

Hooks are the right place for logging, tracing headers and metrics, because they cover every call from one spot. Example Part 7 uses one.

**A wrapping transport, the other place to log, time and trace (added 2026-11, deepening).** Section 3.10 said a transport is the part that moves bytes. The client calls `transport.handle_request(request)` and gets back a `Response`; a `MockTransport` does exactly this and calls your handler with no `try/except` (0.28.1 source). ([mock.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_transports/mock.py), [_client.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_client.py)) So you can write your own transport that holds another transport, adds a header, starts a timer, calls the inner transport and logs the result. Part 8 does this. Request headers can be set by item (`request.headers['X-Authentication'] = ...` is in the docs' auth example), and `traceparent` has the format given in section 3.16. ([httpx auth](https://www.python-httpx.org/advanced/authentication/), [W3C](https://www.w3.org/TR/trace-context/))

How it differs from hooks (team reading, built from the documented hook points; not tested):

| | Event hooks | Wrapping transport |
|---|---|---|
| Where it runs | Two separate functions: one after the request is prepared, one after the response is fetched. | One function around the single call that goes to the network. |
| Timing a call | You must share state between the two hooks. | Take `time.perf_counter()` before and after, in one place, and use `try` / `finally` so a failure is timed too. |
| Sees an exception | No: a response hook runs only when a response was fetched. | Yes: the `finally` or an `except` in `handle_request` sees it. |
| Setup | A dict on the client. | A class, passed as `transport=`. It replaces the transport, so you wrap the real one and pass it in. |

**Which class to subclass.** The transports page says to "subclass `httpx.BaseTransport` to implement a transport to use with `Client`", or to "subclass `httpx.AsyncBaseTransport` to implement a transport to use with `AsyncClient`". It points to the `handle_request` and `handle_async_request` docstrings for the details. So the sync method is `handle_request` and the async method is `handle_async_request`. For an `AsyncClient`, write the async variant: subclass `httpx.AsyncBaseTransport` and define `async def handle_async_request(self, request)`. ([transports](https://www.python-httpx.org/advanced/transports/))

Not verified on the pages read: whether the inner transport needs `close()` forwarded (the page's examples forward it, but it has no prose rule), and whether each redirect passes through your transport once. Check these in the lab.

### 3.21 `requests` and `httpx` side by side (added 2026-11, deepening)

`requests` is the older, widely seen library. Differences from the two quickstarts: ([requests quickstart](https://requests.readthedocs.io/en/latest/user/quickstart/), [httpx quickstart](https://www.python-httpx.org/quickstart/))

| Topic | `requests` | `httpx` |
|---|---|---|
| Redirects | Followed by default for all verbs except HEAD. `allow_redirects=False` stops it. | Not followed. `follow_redirects=True` follows. |
| Default timeout | None. "Nearly all production code should use" `timeout`. | 5 seconds of network inactivity. |
| Exception base | `requests.exceptions.RequestException` | `httpx.HTTPError` |
| Network failure | `ConnectionError` | `httpx.ConnectError` (under `NetworkError`) |
| Timeout | `Timeout` | `httpx.TimeoutException` and four children |
| `raise_for_status()` | raises `HTTPError` | raises `httpx.HTTPStatusError` |
| Too many redirects | `TooManyRedirects` | `httpx.TooManyRedirects` |
| Bad JSON in `r.json()` | `requests.exceptions.JSONDecodeError` (also on a 204 No Content) | the JSON library's error (section 3.3) |
| Header lookup | case-insensitive | case-insensitive |

`requests` latest is 2.34.2 (May 14, 2026) and needs Python 3.10 or later. ([PyPI requests](https://pypi.org/project/requests/)) Only the `requests` quickstart was opened, not its Advanced page, Session or adapters.

**Mock libraries.** Both are named by the `httpx` docs.

- `pytest-httpx`: the `httpx_mock` fixture replies to every `httpx` request with responses you register. `httpx_mock.add_response()` (default HTTP/1.1 200, no body). `httpx_mock.add_exception(httpx.ReadTimeout("Unable to read within timeout"))` then `pytest.raises(httpx.ReadTimeout)`. If a registered response is never requested, the test fails at teardown (turn that off with `assert_all_responses_were_requested`, or mark `is_optional=True`). ([pytest-httpx](https://colin-b.github.io/pytest_httpx/))
- `RESPX`: `pip install respx`; decorate a test with `@respx.mock`; `my_route = respx.get("https://foo.bar/").mock(return_value=Response(204))`. A `respx_mock` pytest fixture also exists. ([RESPX](https://lundberg.github.io/respx/))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant C as Your code
    participant H as httpx Client
    participant T as Transport (real network, or MockTransport)
    participant S as Server (or your handler function)

    C->>H: client.post(path, json=payload, headers=..., timeout=...)
    Note over H: build the request: method, URL, headers, JSON body
    H->>T: get a connection (pool timeout applies)
    T->>S: connect (connect timeout applies)
    T->>S: send the request (write timeout applies)
    S-->>T: status code + headers + body (read timeout applies)
    T-->>H: response
    H-->>C: Response object (no exception yet, even for 404 or 500)
    Note over C: r.raise_for_status() turns an error status into HTTPStatusError
    Note over C: r.json() decodes the body
    Note over C: validate the data with your 1.3 schema
```

With `MockTransport`, the two right-hand boxes collapse into one function call. Your handler receives the request and returns the response. Nothing touches the network. ([transports](https://www.python-httpx.org/advanced/transports/))

### Where each failure shows up

```text
Phase                     What can go wrong            What your code sees
------------------------  ---------------------------  ------------------------------------
get a pooled connection   none free in time            httpx.PoolTimeout
connect                   server unreachable or slow   httpx.ConnectError / ConnectTimeout
send                      sending stalls               httpx.WriteTimeout
receive                   no data arrives in time      httpx.ReadTimeout
response arrived          status is 4xx or 5xx         a normal Response; HTTPStatusError
                                                       only after raise_for_status()
response arrived, 2xx     body is not what you expect  nothing, unless you check it
```

Sources: [timeouts](https://www.python-httpx.org/advanced/timeouts/), [exceptions](https://www.python-httpx.org/exceptions/), [quickstart](https://www.python-httpx.org/quickstart/). The last row is the content team's own reasoning: no source page says it in those words.

### Step by step

1. **Your code calls the client.** You give a path, a dict for the JSON body, optional headers and a timeout. ([quickstart](https://www.python-httpx.org/quickstart/))
2. **The client builds the request.** It joins `base_url` and your path, and merges client-level headers with request-level headers. ([clients](https://www.python-httpx.org/advanced/clients/))
3. **The client takes a connection from its pool.** If none is free within the pool timeout, `httpx.PoolTimeout` is raised. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))
4. **The transport connects to the server.** Too slow, and `httpx.ConnectTimeout` is raised. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))
5. **The transport sends the request.** If sending a chunk stalls, `httpx.WriteTimeout` is raised. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))
6. **The server does its work and replies.** If no chunk of the reply arrives in time, `httpx.ReadTimeout` is raised. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))
7. **You get a `Response` object.** This is true for any status code. A 500 does not raise by itself. ([quickstart](https://www.python-httpx.org/quickstart/))
8. **You call `raise_for_status()`.** An error status becomes `httpx.HTTPStatusError`. A 2xx passes through. ([quickstart](https://www.python-httpx.org/quickstart/))
9. **You decode the body** with `r.json()`. ([quickstart](https://www.python-httpx.org/quickstart/))
10. **You validate the decoded data** against your JSON schema from topic 1.3 before using it. This step is content team advice, not a statement from the docs.

Redirects are a side note for step 7. `httpx` does not follow redirects by default: the `follow_redirects` parameter defaults to `False`. So a 3xx reply comes back to you as it is. ([API](https://www.python-httpx.org/api/))

### Deeper internals (added 2026-11, deepening)

**What happens inside a mock call.** With `MockTransport`, `handle_request` calls your handler with no `try/except`. If the handler raises, the client re-raises it. For a `RequestError` (this includes `ReadTimeout` and `ConnectError`) it first sets `exc.request = request`. Other exception types pass straight through. If the handler's result is not a `Response`, it raises `TypeError` with the message "Cannot use an async handler in a sync Client". All of this is read from the 0.28.1 source. ([mock.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_transports/mock.py), [_client.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_client.py), [_exceptions.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_exceptions.py))

**What `raise_for_status()` does inside.** If `self.is_success` it returns `self`. Otherwise it raises `HTTPStatusError(message, request=request, response=self)`. The message builder labels class 1 "Informational response", 3 "Redirect response", 4 "Client error" and 5 "Server error". It raises `RuntimeError` if the response has no request instance set. ([_models.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py))

**Retry decision flow.** Where each outcome from section 3.12 leads. This is team advice built on the MDN idempotency rule and the Claude SDK policy.

```mermaid
flowchart TD
    A[Call finished] --> B{Got a response?}
    B -- no: ConnectError --> R1[Usually safe to retry: request probably not sent]
    B -- no: timeout --> C{Idempotent method, or an Idempotency-Key the server honours?}
    C -- yes --> R2[May retry, same key]
    C -- no --> X1[Do not retry blindly: it may have been processed]
    B -- yes --> D{Status}
    D -- 2xx --> OK[Decode and validate]
    D -- 429 --> E{retry-after present?}
    E -- yes --> R3[Wait that long, then retry within a retry limit]
    E -- no --> R4[Backoff, small limit: a spend-cap 429 never recovers by itself]
    D -- 5xx --> C
    D -- other 4xx --> X2[Fix the request]
```

**Streaming flow.** Why a 200 does not mean the stream will finish well.

```mermaid
sequenceDiagram
    participant C as Your code
    participant S as Server
    C->>S: POST (stream true)
    S-->>C: 200 + headers (text/event-stream)
    Note over C: raise_for_status() passes here
    S-->>C: event: message_start
    S-->>C: event: content_block_delta (many)
    S-->>C: event: ping (any time)
    S-->>C: event: error (overloaded_error)
    Note over C: still HTTP 200, so check every event
```

Walk through it:

1. You send the request and ask for a stream.
2. The server sends the status line and headers first. `raise_for_status()` sees only these.
3. The body arrives as events. Each message ends at a blank line.
4. Your loop reads a line at a time (`iter_lines()` or `aiter_lines()`), builds events and handles each by its `event` name.
5. Unknown event names are skipped, not treated as failures. `ping` is skipped too.
6. An `error` event ends the stream with a failure you must raise yourself, because the status was 200.
7. A `message_stop` event is the normal end. A stream that stops without it was cut short.

(Step 7 is the team's reading of the Claude event flow, in which `message_stop` ends a message.) ([Claude streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**Where the deadline sits.** Per-phase timeouts live inside the client. The total deadline wraps outside it:

```text
asyncio.timeout(30)                 <- total deadline, outside the library
  async with AsyncClient(timeout=5) <- per-phase limits
    client.stream(...)              <- each chunk wait is limited, the sum is not
```

### What to do with each outcome

This table is **content team advice and common practice**. The source pages do not state these rules.

| Outcome | What it usually means | What the client does |
|---|---|---|
| 2xx | It worked. | Decode, validate, use. |
| 4xx except 429 | Your request is wrong. | Do not retry. Fix the request. |
| 429 | You are sending too fast. | May retry later. Read `Retry-After`. |
| 5xx | The server has a problem. | May retry later. |
| Timeout | No answer in time. | May retry later. For a `POST`, only with an `Idempotency-Key` (section 3.12). |
| `ConnectError` (added 2026-11) | The connection was never made. | Usually safe to retry: the request was probably not sent. The Claude SDK retries connection errors. Team advice. The lesson's sample client only reports it. |
| 200 with an `error` event in a stream (added 2026-11) | The failure came after the status line. | Raise it yourself. The SDK does not retry an error inside a stream. |

In this topic you only **classify and report**. Actual retries, with waits that grow each time, are topic 2.4.

---

## 5. Small working example

Parts 1 and 2 are one script; Parts 3 to 8 (added 2026-11) are separate files. Put Part 2 directly below Part 1 in the same file.

**Setup.** Inside your virtual environment from topic 1.1, run `pip install httpx`. It requires Python 3.10 or later. (Corrected 2026-11-27: an earlier version of this lesson said 3.8. The PyPI "Requires" field now shows 3.10, and the 0.29.0 changelog says "Minimum supported Python version is now 3.10". The PyPI description text still says "3.9+", which conflicts.) ([PyPI](https://pypi.org/project/httpx/), [changelog](https://raw.githubusercontent.com/encode/httpx/master/CHANGELOG.md))

The mock is a tiny "ticket" API. Each path gives one kind of reply, so you can see every case in one run.

### Part 1 — the mock API (learning prototype)

```python
import httpx


def handler(request):
    path = request.url.path
    if path == "/tickets":
        return httpx.Response(201, json={"id": 1, "title": "Printer is down"})
    if path == "/invalid":
        return httpx.Response(422, json={"error": "title is required"})
    if path == "/busy":
        return httpx.Response(429, headers={"Retry-After": "2"},
                              json={"error": "too many requests"})
    if path == "/broken":
        return httpx.Response(500, json={"error": "server fault"})
    if path == "/slow":
        raise httpx.ReadTimeout("simulated timeout")
    return httpx.Response(404, json={"error": "not found"})


transport = httpx.MockTransport(handler)
```

Not run by the content team — you will run and verify it in the lab.

Based on resources.md section 3, sample A (the `MockTransport` sample). What we changed: the docs handler returns one fixed 200 reply; ours branches on the path. We also removed the switch on the `TESTING` environment variable (it comes back in section 6). Source: [transports](https://www.python-httpx.org/advanced/transports/)

**What each important part does**

- `handler(request)` is the fake server. `httpx` calls it once per request and uses whatever it returns as the reply. ([transports](https://www.python-httpx.org/advanced/transports/))
- `request` is an `httpx.Request`. The API page documents `Request.method` (str), `Request.url` (URL), `Request.headers` and `Request.content`, and `URL.path` (str). So `request.url.path` is the path part of the URL. ([API](https://www.python-httpx.org/api/)) Branching on it is the team's mock plan. The lab run is a second check.
- `httpx.Response(201, json={...})` builds a fake reply: a status code and a JSON body. ([transports](https://www.python-httpx.org/advanced/transports/))
- `/busy` returns 429 with a `Retry-After` header of 2 seconds, the integer-seconds form. ([MDN Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After))
- The last line of the handler returns 404 for any path it does not know.
- `httpx.MockTransport(handler)` wraps the handler so a client can use it. ([transports](https://www.python-httpx.org/advanced/transports/))

**Where these behaviours come from.**

1. `httpx.Response(status, headers={...})` is shown in the transports page, in its custom-transport redirect example: `httpx.Response(303, headers={"Location": str(url)})`. ([transports](https://www.python-httpx.org/advanced/transports/))
2. A handler may `raise httpx.ReadTimeout(...)`, and the exception reaches your code. This is read from the httpx 0.28.1 source: `MockTransport.handle_request` calls the handler with no `try/except`, and the client re-raises a `RequestError` with `.request` set. ([mock.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_transports/mock.py), [_client.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_client.py)) The user docs do not say it, and the content team has not run it. Your first lab run is the live confirmation.
3. `json=` also sets the request `Content-Type` header to `application/json`. This is read from `encode_json` in the 0.28.1 source. ([_content.py](https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_content.py)) The quickstart does not state it.

**Known simplifications**

- The handler never looks at the body you send. A real server would read it and answer 422 when a field is missing. Here `/invalid` plays that role.
- The timeout is simulated. Nothing actually waits.

### Part 2 — the client (learning prototype)

```python
def create_ticket(client, path, payload):
    try:
        r = client.post(path, json=payload,
                        headers={"user-agent": "ticket-client/0.1"})
        r.raise_for_status()
    except httpx.TimeoutException:
        return {"ok": False, "kind": "timeout", "action": "may retry"}
    except httpx.HTTPStatusError as exc:
        code = exc.response.status_code
        action = "may retry" if code == 429 or code >= 500 else "fix request"
        return {"ok": False, "kind": "status", "status": code, "action": action,
                "retry_after": exc.response.headers.get("retry-after")}
    except httpx.RequestError:
        return {"ok": False, "kind": "network", "action": "report"}
    return {"ok": True, "status": r.status_code, "data": r.json()}


PATHS = ["/tickets", "/invalid", "/busy", "/broken", "/slow", "/nowhere"]

with httpx.Client(transport=transport, base_url="http://mock.local",
                  timeout=5.0) as client:
    for path in PATHS:
        print(path, create_ticket(client, path, {"title": "Printer is down"}))
```

Not run by the content team — you will run and verify it in the lab.

Based on resources.md section 3, sample C (the `try` / `raise_for_status()` / `except httpx.HTTPError` sample) and sample B (timeouts). What we changed: the docs catch the single parent class `httpx.HTTPError`; ours catches three narrower classes so it can tell the cases apart. We use a `Client` with `post` instead of the top-level `httpx.get`. Sources: [quickstart](https://www.python-httpx.org/quickstart/), [timeouts](https://www.python-httpx.org/advanced/timeouts/)

**What each important part does**

- `client.post(path, json=payload, ...)` sends the dict as a JSON body. ([quickstart](https://www.python-httpx.org/quickstart/))
- `headers={"user-agent": ...}` sends one custom request header. ([quickstart](https://www.python-httpx.org/quickstart/))
- `r.raise_for_status()` raises `httpx.HTTPStatusError` when the status is an error. Without this line, a 500 would flow on as if it were a success. ([quickstart](https://www.python-httpx.org/quickstart/))
- `except httpx.TimeoutException` catches all four timeout types, because they are its children in the tree. ([exceptions](https://www.python-httpx.org/exceptions/))
- `except httpx.HTTPStatusError as exc` handles a reply that came back with an error status. `exc.response` is the response, so the code can read `status_code` and the headers. ([exceptions](https://www.python-httpx.org/exceptions/))
- `exc.response.headers.get("retry-after")` reads the `Retry-After` header. Lower case works because header lookup ignores case. It is `None` when the header is absent. ([quickstart](https://www.python-httpx.org/quickstart/))
- `"may retry"` for 429 and 5xx, `"fix request"` for other 4xx: this is the classification table from section 4. It is common practice and team advice, not a rule from the docs.
- `except httpx.RequestError` catches every other failure where the request itself failed, such as a connection error. ([exceptions](https://www.python-httpx.org/exceptions/)) Section 4 now treats a `ConnectError` as usually safe to retry (team advice). This sample only classifies and reports; retries are topic 2.4.
- **The order of the `except` blocks matters in one place.** `TimeoutException` is a child of `RequestError`. Python uses the first `except` that matches. If `RequestError` came first, a timeout would be reported as `"network"`. `HTTPStatusError` is not under `RequestError`, so its position does not change the result. ([exceptions](https://www.python-httpx.org/exceptions/))
- The last line of the function runs only for a 2xx reply. It returns the status code and the decoded body. ([quickstart](https://www.python-httpx.org/quickstart/))
- `httpx.Client(transport=transport, ...)` makes the client use the mock instead of the network. ([transports](https://www.python-httpx.org/advanced/transports/))
- `base_url="http://mock.local"` is prepended to every path. The host name is made up; with a mock transport nothing is contacted. ([clients](https://www.python-httpx.org/advanced/clients/))
- `timeout=5.0` sets the timeout explicitly, even though 5 seconds is also the default. Stating it makes the choice visible to the next reader. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))
- `with ... as client:` closes the client's connections when the block ends. ([clients](https://www.python-httpx.org/advanced/clients/))

**What you should expect to see**

Six printed lines, one per path. In order: a success with status 201, a 422 with `"fix request"`, a 429 with `"may retry"` and a `retry_after` value, a 500 with `"may retry"`, a timeout, and a 404 with `"fix request"`. This is the intended result. It has not been run. If your output differs, that is a finding to investigate in the lab, not a reason to assume you made a mistake.

**What this prototype does not do**

- **It does not guard `r.json()`.** A 200 reply may not contain valid JSON. The check run on 2026-11-27 saw `json.decoder.JSONDecodeError` (a `ValueError`) for an empty body (section 3.3), so a guard is `except ValueError`. The sample leaves it out to stay short. Confirm it in the lab.
- **It does not validate the reply.** Before using `data`, check it against your JSON schema from topic 1.3.
- **It does not retry.** It only classifies. Retries are topic 2.4.
- **It does not send a secret.** A real API usually needs a key in a header. Topic 1.6 covers that.
- **It does not parse `Retry-After`.** The value is returned as text. It may be a number of seconds or a date. ([MDN Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)) Part 3 below parses the seconds form.

### Part 3 — retry rules and an idempotency key (added 2026-11, deepening) (learning prototype)

This part shows section 3.12 in code. It is offline: the mock fails once with 503, then succeeds. There is no `sleep`, because waiting and backoff are topic 2.4.

```python
import uuid
import httpx

IDEMPOTENT = {"GET", "HEAD", "OPTIONS", "TRACE", "PUT", "DELETE"}


def retry_after_seconds(response):
    value = response.headers.get("retry-after")
    if value is not None and value.isdigit():
        return int(value)
    return None  # absent, or the http-date form (not handled here)


def may_retry(method, outcome, has_key=False):
    # outcome: an int status, or "timeout" / "connect_error"
    if outcome == "connect_error" or outcome == 429:
        return True
    if outcome == "timeout" or (isinstance(outcome, int) and outcome >= 500):
        return method.upper() in IDEMPOTENT or has_key
    return False


assert may_retry("GET", "timeout")
assert not may_retry("POST", "timeout")
assert may_retry("POST", "timeout", has_key=True)
assert not may_retry("POST", 422)
assert may_retry("PUT", 503)
```

Run by the content team on 2026-11-27 (httpx 0.29.0, Python 3.12); output matched (code-check.md, deepening run).

Now the loop. Put it directly below, in the same file.

```python
seen = []


def handler(request):
    seen.append(request.headers.get("idempotency-key"))
    if len(seen) == 1:
        return httpx.Response(503, headers={"Retry-After": "1"}, json={"error": "busy"})
    return httpx.Response(201, json={"id": 7})


with httpx.Client(transport=httpx.MockTransport(handler),
                  base_url="http://mock.local") as client:
    key = str(uuid.uuid4())  # made ONCE, reused on every attempt
    for attempt in range(1, 4):
        r = client.post("/orders", json={"sku": "A1"},
                        headers={"Idempotency-Key": key})
        if not may_retry("POST", r.status_code, has_key=True):
            break
        print("attempt", attempt, "got", r.status_code, "wait", retry_after_seconds(r))
    print(r.status_code, r.json())
    print("same key every time:", len(set(seen)) == 1, "calls:", len(seen))
```

Run by the content team on 2026-11-27 (httpx 0.29.0, Python 3.12); output matched (code-check.md, deepening run).

Based on the transports page (the `MockTransport` sample) and the draft's advice to use a UUID. Intended output:

```text
attempt 1 got 503 wait 1
201 {'id': 7}
same key every time: True calls: 2
```

- `may_retry(...)` encodes the rules in section 3.12. They are team advice, not an HTTP standard. The first branch treats 429 as retryable for any method, which matches the Claude SDK policy (it retries 429, 409, 408 and 5xx and above). It does not look at `retry-after` and it has no cap on a spend-cap 429. Your loop's attempt limit is the cap.
- `retry_after_seconds` handles the seconds form only. The date form of `Retry-After` (MDN) is returned as `None`. Handling it is left to you; this lesson's sources do not show a date parser.
- `uuid.uuid4()` makes a random identifier, the kind the draft recommends. The key is created **before** the loop. Creating it inside the loop would defeat the purpose.
- `seen` records the key the mock received on each call, so you can check that both attempts carried the same key.

### Part 4 — reading a Server-Sent Events stream (added 2026-11, deepening) (learning prototype)

A small parser for the format in section 3.17. It takes any iterable of lines. In real use you would give it `response.iter_lines()` inside `with client.stream(...) as response:`. Here it reads a list, so no network is needed.

```python
import json


def parse_sse(lines):
    event, data = None, []
    for line in lines:
        if line == "":                      # a blank line ends one message
            if data:
                yield {"event": event, "data": "\n".join(data)}
            event, data = None, []
        elif line.startswith(":"):          # a comment: ignored
            continue
        else:
            field, _, value = line.partition(":")
            value = value.removeprefix(" ")
            if field == "event":
                event = value
            elif field == "data":
                data.append(value)          # several data lines are joined
            # id, retry and unknown field names are ignored in this sketch


LINES = [": this is a test stream", "", "data: some text", "",
         "data: another message", "data: with two lines", "",
         "event: error",
         'data: {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}',
         ""]

for ev in parse_sse(LINES):
    if ev["event"] == "error":
        print("stream error:", json.loads(ev["data"])["error"]["type"])
    else:
        print("event:", ev)
```

Run by the content team on 2026-11-27 (httpx 0.29.0, Python 3.12); output matched (code-check.md, deepening run).

Based on resources.md section 3, sample F (the MDN data-only example plus the Claude error event). Intended output:

```text
event: {'event': None, 'data': 'some text'}
event: {'event': None, 'data': 'another message\nwith two lines'}
stream error: overloaded_error
```

- A blank line ends a message and fires it. The list ends with an extra `""` so the last message is fired. The raw example above has no trailing blank line; the added one is our choice.
- A line that starts with `:` is a comment (MDN), so the first line is skipped.
- Two `data:` lines become one `data` joined by a newline (MDN).
- The `error` event is raised by your code, not by `httpx`. The status was still 200.
- Removing one space after the colon is our simplification. The pages read do not state that rule. Also, whether `iter_lines()` yields lines without the trailing newline is not stated on the pages read. Check both in the lab before you rely on the parser.
- For production use `httpx-sse` or the SDK (section 3.17).

### Part 5 — paging with the `Link` header (added 2026-11, deepening) (learning prototype)

```python
import httpx


def handler(request):
    if "page=2" in str(request.url):
        return httpx.Response(200, json=[{"id": 3}])
    return httpx.Response(
        200, json=[{"id": 1}, {"id": 2}],
        headers={"Link": '<http://mock.local/items?page=2>; rel="next"'})


with httpx.Client(transport=httpx.MockTransport(handler)) as client:
    items, url = [], "http://mock.local/items?page=1"
    for _ in range(50):                      # a hard cap on pages
        r = client.get(url)
        r.raise_for_status()
        items.extend(r.json())
        url = r.links.get("next", {}).get("url")
        if not url:
            break
    print(items)
```

Run by the content team on 2026-11-27 (httpx 0.29.0, Python 3.12): it exited with 0, but its output was not compared with the intended output (code-check.md, deepening run: "Exit 0. No expected text."). Compare it yourself in the lab.

Intended output: `[{'id': 1}, {'id': 2}, {'id': 3}]`.

- `r.links` is a dict keyed by `rel` (section 3.3). Taking the URL from the key `"url"` inside each entry is our reading of that description. Print `r.links` in the lab to confirm the shape.
- The loop stops when there is no `next` link. The `range(50)` cap protects you from a server that never stops (see mistake 24).
- The handler branches on `str(request.url)`. The docs use `str(url)` in their own handler sample.
- A cursor API works the same way: send `page=<cursor>` and stop when `next_page` is `null`.

### Part 6 — async client with a total deadline (added 2026-11, deepening) (optional until 1.4 is done) (learning prototype)

This part touches the real network (the docs' example URL), so it is not offline. It needs Python 3.11 or later and topic 1.4.

```python
import asyncio
import httpx


async def read_stream(url):
    async with httpx.AsyncClient(timeout=httpx.Timeout(5.0)) as client:
        async with client.stream("GET", url) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                print(line)


async def main():
    try:
        async with asyncio.timeout(30):       # total deadline, outside httpx
            await read_stream("https://www.example.com/")
    except TimeoutError:
        print("deadline hit")
    except httpx.HTTPError as exc:
        print("http error:", type(exc).__name__)


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Based on resources.md section 3, sample D (async client and stream) and the `asyncio.timeout` example in the Python docs.

- `AsyncClient` is created once and closed by `async with`.
- `client.stream('GET', url)` does not read the body up front. `aiter_lines()` yields lines as they arrive.
- `asyncio.timeout(30)` is the total limit. When it fires, the `CancelledError` becomes `TimeoutError`, which is caught **outside** the `async with asyncio.timeout` block, as the docs require.
- `httpx.Timeout(5.0)` is the per-phase limit. An `httpx` timeout raises `httpx.TimeoutException`, which falls under `httpx.HTTPError`, so it goes to the second `except`.
- Calling `raise_for_status()` before the loop checks the status line. It does not see an `error` event inside the stream (Part 4).
- That `raise_for_status()` works before the body is read inside a stream block is our expectation, not something the pages show. Confirm it in the lab.

### Part 7 — a bearer header and a logging hook (added 2026-11, deepening) (learning prototype)

```python
import httpx


def handler(request):
    if request.headers.get("authorization") != "Bearer test-token":
        return httpx.Response(401, headers={"WWW-Authenticate": "Bearer"},
                              json={"error": "unauthenticated"})
    return httpx.Response(200, json={"ok": True}, headers={"request-id": "req_demo"})


def log_response(response):
    # log the status and request id only; never the Authorization header
    print("log:", response.status_code, response.headers.get("request-id"))


client = httpx.Client(transport=httpx.MockTransport(handler),
                      base_url="http://mock.local",
                      event_hooks={"response": [log_response]})
with client:
    for headers in ({}, {"Authorization": "Bearer test-token"}):
        r = client.get("/me", headers=headers)
        print(r.status_code, r.headers.get("www-authenticate"))
```

Run by the content team on 2026-11-27 (httpx 0.29.0, Python 3.12); output matched (code-check.md, deepening run).

Intended output:

```text
log: 401 None
401 Bearer
log: 200 req_demo
200 None
```

- The mock answers 401 with a `WWW-Authenticate` header when the `Authorization` header is missing or wrong. That is the challenge flow in section 3.13.
- `"Bearer test-token"` is a fake value for the mock. A real key comes from the environment (topic 1.6), never from source code.
- `event_hooks={"response": [log_response]}` runs `log_response` on every reply, before the reply reaches your code (section 3.20). The hook is a plain function because this is a sync `Client`.
- `r.headers.get("www-authenticate")` works in lower case because header lookup ignores case.

### Part 8 — a wrapping transport that times each call and adds `traceparent` (added 2026-11, deepening) (learning prototype)

Section 3.20 explains the idea. This is offline.

```python
import secrets
import time
import httpx


class TracingTransport(httpx.BaseTransport):
    def __init__(self, inner):
        self.inner = inner

    def handle_request(self, request):
        trace = f"00-{secrets.token_hex(16)}-{secrets.token_hex(8)}-01"
        request.headers["traceparent"] = trace
        start = time.perf_counter()
        try:
            return self.inner.handle_request(request)
        finally:
            ms = (time.perf_counter() - start) * 1000
            print(f"{request.method} {request.url.path} {ms:.1f} ms")


def handler(request):
    print("server saw:", request.headers.get("traceparent"))
    return httpx.Response(200, json={"ok": True})


transport = TracingTransport(httpx.MockTransport(handler))
with httpx.Client(transport=transport, base_url="http://mock.local") as client:
    print(client.get("/ping").status_code)
```

Not run by the content team — you will run and verify it in the lab.

Based on the `MockTransport` sample (resources.md section 3, sample A) and the `handle_request` call described in section 3.20. Expected shape, not exact text, because the id and the time are random: a `server saw: 00-<32 hex>-<16 hex>-01` line, then `GET /ping <number> ms`, then `200`.

- `TracingTransport(httpx.BaseTransport)` and the method name `handle_request` follow the transports page (section 3.20). For an `AsyncClient`, subclass `httpx.AsyncBaseTransport` and use `handle_async_request`. ([transports](https://www.python-httpx.org/advanced/transports/))
- `f"00-{32 hex}-{16 hex}-01"` follows the `traceparent` layout: version, trace-id, parent-id, trace-flags. `secrets.token_hex(16)` gives 32 hex digits and `token_hex(8)` gives 16. ([W3C](https://www.w3.org/TR/trace-context/))
- A real service would reuse the trace-id of the incoming request and make a new parent-id per call. This sample makes both new, so it starts a fresh trace. That is a simplification.
- `try` / `finally` means the timing line prints even if the inner call raises, for example a `ReadTimeout` from a handler. The exception then continues to your code.
- It prints the method and path only. Do not print headers (mistake 25).
- `time.perf_counter()` is plain Python timing, the same fallback section 3.3 gives for `.elapsed`.

---

## 6. Real-world use

A production client keeps the same skeleton. The differences are in what surrounds it.

**One shared client, with explicit settings**

A service creates one `Client` and reuses it, so that connections are pooled. It sets `base_url` and a timeout once. ([clients](https://www.python-httpx.org/advanced/clients/)) The timeout is often fine-tuned per phase. This sample is from the docs:

```python
# Using the top-level API:
httpx.get('http://example.com/api/v1/example', timeout=10.0)

# A client with a 60s timeout for connecting, and a 10s timeout elsewhere.
timeout = httpx.Timeout(10.0, connect=60.0)
client = httpx.Client(timeout=timeout)

response = client.get('http://example.com/')
```

Label: learning prototype (a docs snippet, with no error handling and no `with` block).

Not run by the content team — you will run and verify it in the lab.

Source: [timeouts](https://www.python-httpx.org/advanced/timeouts/). resources.md joined two snippets from that page into one block; the code lines are unchanged.

**The same code against a mock or the real thing**

The docs show how to pick the transport from an environment variable, so tests use the mock and production uses the network:

```python
import os

import httpx


def handler(request):
    return httpx.Response(200, json={"text": "Hello, world!"})


# Switch to a mock transport, if the TESTING environment variable is set.
if os.environ.get('TESTING', '').upper() == "TRUE":
    transport = httpx.MockTransport(handler)
else:
    transport = httpx.HTTPTransport()

client = httpx.Client(transport=transport)
```

Label: learning prototype.

Not run by the content team — you will run and verify it in the lab.

Source: [transports](https://www.python-httpx.org/advanced/transports/). The code is the docs sample. The docs sample omits `import os` and `import httpx`; this lesson's first version printed it that way, and the content team's check run failed with `NameError: name 'os' is not defined` ([code-check.md](code-check.md), row 15). The two import lines above are the fix. With them it ran with exit 0 and no network call. Environment variables are topic 1.6.

**Agent tools**

When an agent's tool wraps an HTTP call, a hung call stalls the whole agent loop. So the timeout is always explicit, and `timeout=None` is never used in a tool. This is content team advice, not a statement from the docs.

**Rate limits and outages**

A production client reads `Retry-After` on a 429 or 503 and waits that long before the next attempt. ([MDN Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)) You build this in topic 2.4.

**Observability**

`r.elapsed.total_seconds()` gives the time between sending the request and closing the response. Services record it, with the status code, for each call. ([API](https://www.python-httpx.org/api/)) Recording it per call is content team advice. See the warning in section 3.3: on httpx 0.29.0 the check run saw `RuntimeError` when `.elapsed` was read right after `client.post(...)` on a mock reply. Read it only after the response is read or closed, or time the call yourself with `time.perf_counter()`.

**Correlation and tracing (added 2026-11, deepening)**

Log the `request-id` header of every reply, together with the method, path, status and elapsed time. It is the id the Claude API asks for when you contact support, and the error body repeats it in `request_id`. ([Claude overview](https://platform.claude.com/docs/en/api/overview), [errors](https://platform.claude.com/docs/en/api/errors)) On a 429, also log `retry-after` and the `anthropic-ratelimit-*-remaining` values so you can see how close to the limit you are. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits)) To follow one request across your own services, forward a W3C `traceparent` header (section 3.16). Do all of this in an event hook (section 3.20, example Part 7) so no call can skip it. A wrapping transport (section 3.20, example Part 8) is the other place to do it: it can time a call and add `traceparent` in one function. The transports page names `httpx.BaseTransport` and `handle_request` for a sync client. ([transports](https://www.python-httpx.org/advanced/transports/)) Never log `Authorization` or `x-api-key` (team advice).

**Retries, auth and rate limits in a production client (added 2026-11, deepening)**

- Copy a documented policy rather than invent one: the Claude SDK retries connection errors, timeouts and statuses 408, 409, 429 and 500 and above, follows `x-should-retry`, waits for `retry-after` or uses backoff from 0.5 to 8 seconds, and stops after two retries by default. ([Claude errors](https://platform.claude.com/docs/en/api/errors))
- For `POST`, send one `Idempotency-Key` per action and reuse it on retries, if the API honours it (Emerging draft, section 3.12).
- Limit retries after a 429: a spend-cap 429 keeps failing until access resumes. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- Short bursts can trigger 429 even under the per-minute rate, because the limit is a token bucket. Spread calls out. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- For a token that expires, use an `httpx.Auth` subclass that refreshes on 401 (section 3.13).

**Concurrency and connections (added 2026-11, deepening)**

- One long-lived `AsyncClient` per process, closed on shutdown, with a total `asyncio.timeout` around each logical call (sections 3.18, 3.8).
- Set `httpx.Limits` on purpose. Keep `max_connections` at or above the number of calls you run at once, or `PoolTimeout` can appear (team reading, section 3.19).
- Use HTTP/2 only when many concurrent calls go to a server that supports it. Check `response.http_version`.
- Behind a corporate proxy with its own certificate authority, pass a custom `ssl` context as `verify=`. Never commit `verify=False`. ([SSL](https://www.python-httpx.org/advanced/ssl/))
- For long answers, stream and check each event (section 3.17).

**What a mock does not test (added 2026-11, deepening)**

A `MockTransport` tests none of: TLS, HTTP/2, pool limits, real timeouts or proxies. Keep one optional smoke test against a real endpoint for those. For test suites you may prefer `pytest-httpx` or RESPX (section 3.21). This is team advice.

**Security**

Do not log full headers or request bodies. They may hold secrets such as API keys. This is content team advice; topic 1.6 covers it in depth.

**Validation**

Treat a reply as untrusted input. Validate it with the JSON schema or typed model from topics 1.2 and 1.3 before using it. This is content team advice.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **The default timeout is not a total time limit.** It fires after 5 seconds of inactivity in a phase. A server that keeps sending small chunks may hold a request open far longer. ([timeouts](https://www.python-httpx.org/advanced/timeouts/)) The second sentence is our reading of that page, not a quote from it.
- **Redirects are not followed by default.** `follow_redirects` defaults to `False`. ([API](https://www.python-httpx.org/api/))
- **A mock is not a network.** With `MockTransport`, timeouts are simulated and nothing really waits. A client that passes against the mock has not been proven against a slow or flaky real server. This is content team judgement.
- **`httpx` is below version 1.0.** Details could change at 1.0. ([PyPI](https://pypi.org/project/httpx/))
- **Async is now covered, but only in outline (added 2026-11).** Section 3.18 and Part 6 show `AsyncClient`, streaming and a total deadline. The async page does not cover timeouts or cancellation. `HTTPTransport(retries=...)` retries only `ConnectError` and `ConnectTimeout`; for anything else the transports page suggests tenacity. ([transports](https://www.python-httpx.org/advanced/transports/)) Whether the read timeout restarts per chunk is not stated either.
- **A total deadline is not built in (added 2026-11).** Neither `httpx` nor `requests` bounds the whole call. You add `asyncio.timeout` (3.11+) or `asyncio.wait_for` yourself. ([asyncio docs](https://docs.python.org/3/library/asyncio-task.html))
- **`Idempotency-Key` is a draft (added 2026-11).** It may change before it becomes a standard, and a given API may ignore it. ([IETF draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/))
- **Retries have limits (added 2026-11).** A spend-cap 429 keeps failing. An error event inside a stream is not retried by the SDK. A retried `POST` without a key can do the work twice.
- **HTTP/2 is opt-in (added 2026-11).** The docs call HTTP/1.1 the more battle-tested option, and the server must support HTTP/2 too. ([HTTP/2](https://www.python-httpx.org/http2/))
- **Version drift (added 2026-11).** The 0.28.1 source facts were not re-read on 0.29.0. The check run saw a changed `.elapsed` behaviour on 0.29.0 (section 3.3), so run the lab on the version you install.
- **Not covered by the pages read (added 2026-11):** `HTTP_PROXY`-style environment variables and `trust_env`, `Authorization` handling on cross-host redirects in `httpx`, whether `AsyncHTTPTransport(retries=...)` behaves like `HTTPTransport` (the transports page text read mentions only `HTTPTransport`), RFC 9110 and RFC 8288 themselves (MDN was used), provider-specific OAuth refresh flows, and whether any named API honours `Idempotency-Key`. Also not covered (section 3.14): streaming a large request body with `content=` (generator or file), whether `httpx` then uses `Content-Length` or chunked transfer, and whether `files=` loads the file into memory. Also not covered (section 3.20): whether a wrapping transport must forward `close()`, and whether redirects pass through it once each.
- **Classifying by status code is a rule of thumb.** "4xx means do not retry, 5xx means may retry" is common practice. A particular API may behave differently, so read its documentation.

**Alternatives**

| Alternative | What it is | Trade-off | Status in resources.md |
|---|---|---|---|
| `requests` | Another Python HTTP library. resources.md section 7 (team advice) says it is more widely seen in older code and in interviews. | This course picked `httpx` because its `MockTransport` needs no server or account. `requests` has no default timeout and follows redirects by default (section 3.21). | Quickstart opened (added 2026-11); latest 2.34.2, Python 3.10+. Advanced page, Session and adapters not opened. |
| RESPX, pytest-httpx | Mocking libraries named by the `httpx` docs. ([transports](https://www.python-httpx.org/advanced/transports/)) | An extra dependency. They give fixtures and route matching (section 3.21). | Home pages opened (added 2026-11). Current versions and the pytest-httpx install line were not shown. |
| `httpx-sse` | A separate package that parses SSE for `httpx`. | Beta, so pin the version. Less to write than Part 4. | **Emerging.** README read. |
| A real test server such as httpbin.org | Used in the `httpx` docs samples. | Needs a network connection, and you do not control its replies. | Not opened; not required here. |
| An official SDK for the API | A library the API's owner provides, such as the `anthropic` package used from topic 2.1. | Less control over each request. | Team judgement. The Claude errors page says the Python SDK's error table names `httpx2` as "the SDK's HTTP library". It does not say whether `httpx2` is the same package as `httpx`. ([errors](https://platform.claude.com/docs/en/api/errors)) |

**When not to use a hand-written HTTP client**

- When the API's owner ships an SDK that already handles requests, errors and retries. Use the SDK and keep this lesson's knowledge for reading its errors. This is content team judgement.
- When you would use `timeout=None` to "make it work". That is not a fix. Find out why the call is slow.

**When not to use a mock**

When the thing you need to learn is how the real server behaves: its real error bodies, its real rate limits, its real speed. A mock only returns what you told it to.

---

## 8. Common mistakes

**1. Never checking the status code**

- *How to spot it:* the code calls `r.json()` straight after the request, with no `raise_for_status()` and no look at `r.status_code`. An error reply is then treated as data, and the failure appears later as a missing key.
- *How to fix it:* call `r.raise_for_status()` before using the body, or branch on `r.status_code`. ([quickstart](https://www.python-httpx.org/quickstart/))

**2. Expecting a 404 or 500 to raise by itself**

- *How to spot it:* a `try` / `except httpx.HTTPStatusError` block whose `try` never calls `raise_for_status()`. The `except` never runs.
- *How to fix it:* add `r.raise_for_status()` inside the `try`. ([quickstart](https://www.python-httpx.org/quickstart/))

**3. Switching the timeout off**

- *How to spot it:* `timeout=None` in the code. The program hangs with no error when a server stops answering.
- *How to fix it:* set an explicit timeout, per request or on the client. ([timeouts](https://www.python-httpx.org/advanced/timeouts/))

**4. Reading the default timeout as "the whole call takes at most 5 seconds"**

- *How to spot it:* a call runs much longer than the timeout value and no exception is raised.
- *How to fix it:* remember it limits inactivity in each phase. ([timeouts](https://www.python-httpx.org/advanced/timeouts/)) The timeouts page does not describe a limit on the whole operation. So the client in this lesson sets only per-phase limits. This gap is listed in the exercise's known limits. For a hard deadline, wrap the call in `asyncio.timeout` (section 3.8, Part 6).

**5. `except` blocks in the wrong order**

- *How to spot it:* `except httpx.RequestError` (or `except httpx.HTTPError`) appears above `except httpx.TimeoutException`. Timeouts are reported as generic network errors, and the timeout branch never runs.
- *How to fix it:* put the most specific class first. `TimeoutException` is a child of `RequestError`, which is a child of `HTTPError`. ([exceptions](https://www.python-httpx.org/exceptions/))

**6. Catching only `httpx.HTTPError` and treating every failure the same**

- *How to spot it:* one `except httpx.HTTPError` block that prints "request failed". You cannot tell a 404 from a timeout.
- *How to fix it:* catch `TimeoutException`, `HTTPStatusError` and `RequestError` separately, and read `exc.response.status_code` in the status branch. ([exceptions](https://www.python-httpx.org/exceptions/))

**7. Retrying a 4xx**

- *How to spot it:* the same 400, 404 or 422 comes back on every attempt.
- *How to fix it:* a 4xx says the request is the problem. Fix the request. The exception is 429, where waiting helps. ([MDN status](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)) The "do not retry" rule is common practice and team advice.

**8. Ignoring `Retry-After`, or assuming it is always a number**

- *How to spot it:* after a 429 the client asks again at once and gets another 429. Or the code calls `int(...)` on the header and crashes.
- *How to fix it:* read the header and wait. Handle both forms: seconds and a date. Handle it being absent. ([MDN Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After))

**9. Mixing up 401 and 403**

- *How to spot it:* the code reacts to a 403 by sending the same credentials again.
- *How to fix it:* 401 means you have not proved who you are. 403 means the server knows who you are and still refuses. ([MDN status](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status))

**10. Assuming a 2xx body is the JSON you expect**

- *How to spot it:* a crash inside `r.json()`, or a `KeyError` a few lines later.
- *How to fix it:* check the decoded data against your 1.3 schema before using it. Guard `r.json()` with `except ValueError`: the 2026-11-27 check run saw `json.decoder.JSONDecodeError`, a `ValueError`, for an empty body. ([code-check.md](code-check.md), row 11)

**11. Calling `r.json()` on a 204**

- *How to spot it:* a decode error on a reply whose status is 204.
- *How to fix it:* 204 means there is no content to send. ([MDN status](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)) Check the status before decoding. That decoding fails on an empty body is now observed: the check run's 204 probe raised `json.decoder.JSONDecodeError`. ([code-check.md](code-check.md), row 11) The `requests` quickstart says the same about its own `r.json()` on a 204. ([requests quickstart](https://requests.readthedocs.io/en/latest/user/quickstart/))

**12. A new client for every call, or a client that is never closed**

- *How to spot it:* `httpx.Client()` is created inside a loop or inside the function that makes the call, with no `with` block and no `.close()`.
- *How to fix it:* create one client, reuse it, and use `with httpx.Client() as client:`. ([clients](https://www.python-httpx.org/advanced/clients/))

**13. Expecting redirects to be followed**

- *How to spot it:* `r.status_code` is a 3xx and the body is not what you expected.
- *How to fix it:* know that `follow_redirects` defaults to `False`. ([API](https://www.python-httpx.org/api/))

**14. Logging the whole request**

- *How to spot it:* log lines that contain headers or full bodies.
- *How to fix it:* log the method, path, status code and elapsed time only. This is content team advice; see topic 1.6.

### Mistakes added 2026-11 (deepening)

**15. Retrying a `POST` blindly after a read timeout**

- *How to spot it:* a retry loop that catches `TimeoutException` and calls `client.post` again with no key. Duplicate rows, orders or tickets appear on the server.
- *How to fix it:* a timeout means you do not know whether the server did the work. Retry only idempotent methods, or send an `Idempotency-Key` the server honours. ([MDN Idempotent](https://developer.mozilla.org/en-US/docs/Glossary/Idempotent), [IETF draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/))

**16. A new idempotency key on every retry**

- *How to spot it:* `uuid.uuid4()` is called inside the retry loop. The server sees each attempt as a new action.
- *How to fix it:* make the key once per logical action, before the loop, and reuse it (Part 3).

**17. Reusing one key for a different payload**

- *How to spot it:* the server answers `422` (the draft's behaviour for a key reused with a different payload) or `409` (the original is still being processed).
- *How to fix it:* one key, one payload. For a changed request, make a new key. On `409`, wait and retry the same request. ([IETF draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/))

**18. Retrying a spend-cap 429 forever**

- *How to spot it:* 429 replies with no `retry-after` header, and the loop never succeeds.
- *How to fix it:* cap the retries. A spend-cap 429 (`enforced_spend_limit_reached`) keeps failing until access resumes. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**19. Believing per-phase timeouts bound the whole call, especially a stream**

- *How to spot it:* a streamed call keeps running long after `timeout=5.0` because bytes keep trickling in.
- *How to fix it:* add `asyncio.timeout(...)` around the whole call. ([asyncio docs](https://docs.python.org/3/library/asyncio-task.html), [requests quickstart](https://requests.readthedocs.io/en/latest/user/quickstart/))

**20. Leaving a streamed response open**

- *How to spot it:* a streamed response used outside a `with` block, with no `close()` or `aclose()` call. Connections stay open and the pool fills up.
- *How to fix it:* use `with` / `async with`. In manual mode call `Response.aclose()`. ([async page](https://www.python-httpx.org/async/))

**21. Treating a 200 stream as success**

- *How to spot it:* `raise_for_status()` passes, but the answer stops short, and the last event was `event: error`.
- *How to fix it:* check each event's name. Raise on `error`. The SDK does not retry an error inside a stream. ([Claude streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [errors](https://platform.claude.com/docs/en/api/errors))

**22. Crashing on an unknown event type**

- *How to spot it:* a parser that raises on any event name it does not know, after the API adds a new one.
- *How to fix it:* skip unknown events and `ping`. The docs say "your code should handle unknown event types gracefully". ([Claude streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**23. `verify=False` left in the code**

- *How to spot it:* `verify=False` in a client or a call. TLS errors vanish, and so does the protection.
- *How to fix it:* find the real cause. For a private certificate authority pass a custom `ssl` context. ([SSL](https://www.python-httpx.org/advanced/ssl/))

**24. Paging with no stop**

- *How to spot it:* a `while url:` loop that runs for ever, or the same page again and again. Also a cursor reused with a different `order`.
- *How to fix it:* stop on a missing `next` link or a `null` `next_page`, and keep a hard page cap (Part 5). A `page` cursor is only valid with the `order` it was made with. ([Claude overview](https://platform.claude.com/docs/en/api/overview))

**25. Logging secrets or headers**

- *How to spot it:* a hook or log line that prints `request.headers`. `Authorization` or `x-api-key` ends up in the logs.
- *How to fix it:* log method, path, status, `request-id` and elapsed only (Part 7).

**26. A new `AsyncClient` per call, or a pool too small for your concurrency**

- *How to spot it:* `httpx.AsyncClient()` created inside the function you call in a loop, or `httpx.PoolTimeout` under load with a small `Limits(max_connections=...)`.
- *How to fix it:* one shared client. Set `max_connections` at or above your concurrency. ([async page](https://www.python-httpx.org/async/), [resource limits](https://www.python-httpx.org/advanced/resource-limits/)) The `PoolTimeout` link is the team's reading, so test it in the lab.

**27. A plain function as a hook on an `AsyncClient`**

- *How to spot it:* a hook that is a plain `def` on an `AsyncClient`. What happens when it runs was not checked, so do not rely on a particular error message.
- *How to fix it:* the docs say hooks on an `AsyncClient` "MUST be async functions"; what happens with a plain function was not checked. Write the hook as `async def`. ([event hooks](https://www.python-httpx.org/advanced/event-hooks/))

**28. Sending `data=json.dumps(...)` and expecting a JSON header (`requests`)**

- *How to spot it:* the server answers 415 or cannot read the body.
- *How to fix it:* use `json=payload`. `data=json.dumps(payload)` does not add `Content-Type: application/json`. ([requests quickstart](https://requests.readthedocs.io/en/latest/user/quickstart/))

**29. Reading `r.elapsed` too early**

- *How to spot it:* `RuntimeError: '.elapsed' may only be accessed after the response has been read or closed.`
- *How to fix it:* read it after the response is read or closed, or time the call with `time.perf_counter()`. ([code-check.md](code-check.md), failure F1)

**30. Treating a passing mock test as proof the client works on the network**

- *How to spot it:* every test uses `MockTransport`, and production sees TLS errors, pool timeouts or proxy failures.
- *How to fix it:* keep one smoke test against a real endpoint. A mock tests none of TLS, HTTP/2, pool limits, real timeouts or proxies.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A server replies with status 500. Does your Python code get an exception? Explain exactly what your code receives, what one call changes that, and what you can still read after the exception is raised.
2. Someone says "the timeout is 5 seconds, so no call can take longer than 5 seconds". Explain why that is wrong. Name the four timeouts and say which phase of a request each one covers.
3. Your client gets a 422, a 429, a 503 and a `ReadTimeout` on four different calls. For each one, say what it means and what the client should do next. Then explain why `except httpx.TimeoutException` must come before `except httpx.RequestError`.

**Added 2026-11 (deepening)**

4. A `POST /orders` call ends in a `ReadTimeout`. Explain why you cannot tell if the order was created. Say what "idempotent" means, which methods have it, and how an `Idempotency-Key` changes what you may do. Say how sure we are of that header (what is its status?).
5. A streamed answer returns HTTP 200 and then stops early. Describe what you would find in the stream, why `raise_for_status()` did not catch it, and what your reading loop must do with `error`, `ping` and unknown events.
6. (Optional until 1.4 is done.) You set `timeout=5.0` and a streamed call still runs for two minutes. Explain why, and show how you would bound the whole call. Name the Python version you need and the other function you would use on an older one.
7. Your agent tool pages through a list API. Explain two ways the next page can be announced (header and body), what stops the loop, and which header of every reply you would log so support can find the call.
8. Explain what `Authorization: Bearer ...`, `401` with `WWW-Authenticate`, and `403` each tell you. Then say what a `MockTransport` test cannot prove about your client.

---

## 10. Sources

All taken from this topic's `resources.md`.

- HTTPX Quickstart — https://www.python-httpx.org/quickstart/
- HTTPX Timeouts — https://www.python-httpx.org/advanced/timeouts/
- HTTPX Exceptions — https://www.python-httpx.org/exceptions/
- HTTPX Clients — https://www.python-httpx.org/advanced/clients/
- HTTPX Transports (MockTransport) — https://www.python-httpx.org/advanced/transports/ (same content as https://raw.githubusercontent.com/encode/httpx/master/docs/advanced/transports.md)
- HTTPX API reference — https://www.python-httpx.org/api/
- httpx on PyPI — https://pypi.org/project/httpx/
- MDN HTTP response status codes — https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status
- MDN Retry-After — https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After
- MDN Content-Type — https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Type
- httpx 0.28.1 source (read, not run): https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_content.py , https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_transports/mock.py , https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_client.py , https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_exceptions.py , https://raw.githubusercontent.com/encode/httpx/0.28.1/httpx/_models.py

**Added sources (2026-11, deepening)**

- HTTPX Async Support — https://www.python-httpx.org/async/
- HTTPX Resource Limits — https://www.python-httpx.org/advanced/resource-limits/
- HTTPX HTTP/2 — https://www.python-httpx.org/http2/
- HTTPX SSL — https://www.python-httpx.org/advanced/ssl/
- HTTPX Proxies — https://www.python-httpx.org/advanced/proxies/
- HTTPX Event Hooks — https://www.python-httpx.org/advanced/event-hooks/
- HTTPX Authentication — https://www.python-httpx.org/advanced/authentication/
- httpx changelog — https://raw.githubusercontent.com/encode/httpx/master/CHANGELOG.md
- MDN Using server-sent events — https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
- MDN HTTP request methods — https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods
- MDN Idempotent — https://developer.mozilla.org/en-US/docs/Glossary/Idempotent
- MDN Authorization — https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Authorization
- MDN Link — https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Link
- IETF Idempotency-Key draft — https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
- RFC 6749 section 6 (token refresh) — https://www.rfc-editor.org/rfc/rfc6749#section-6
- W3C Trace Context — https://www.w3.org/TR/trace-context/
- Claude API errors — https://platform.claude.com/docs/en/api/errors
- Claude API rate limits — https://platform.claude.com/docs/en/api/rate-limits
- Claude API overview — https://platform.claude.com/docs/en/api/overview
- Claude API streaming — https://platform.claude.com/docs/en/build-with-claude/streaming
- Python asyncio tasks (timeout) — https://docs.python.org/3/library/asyncio-task.html
- requests quickstart — https://requests.readthedocs.io/en/latest/user/quickstart/
- requests on PyPI — https://pypi.org/project/requests/
- httpx-sse — https://github.com/florimondmanca/httpx-sse
- pytest-httpx — https://colin-b.github.io/pytest_httpx/
- RESPX — https://lundberg.github.io/respx/
- Content team check run — [code-check.md](code-check.md) (2026-11-27; httpx 0.29.0, Python 3.12)

**Not verified — check in the lab before relying on it**

- The example code was adapted from the docs. The check run of 2026-11-27 ran the section 5 Part 1 and 2 samples (six lines as stated) and the 2026-11-27 deepening run (code-check.md) ran Parts 3, 4 and 7 (output matched), Part 5 (exit 0, output not compared), exercise Part B (`check_feed.py`, 29 of 29 checks passed) and solution Part C (`test_feed_client.py`, 3 passed) on httpx 0.29.0. Part 6 uses the live network and was only syntax-checked. The handler-raises and `json=` Content-Type behaviours rest on reading the httpx 0.28.1 source.
- `r.json()` on an empty body raised `json.decoder.JSONDecodeError` in the check run. Whether it is exactly the standard `json` error rests on that run, not on the source text.
- `raise_for_status()` raising on a 302 was observed in the check run (httpx 0.29.0).
- `.is_success` and `.is_error` are in the 0.28.1 source docstrings, not on the API page.
- The `r.elapsed` `RuntimeError` was seen on httpx 0.29.0 only; 0.28.1 was not tested.
- The shape of `r.links` entries (the `"url"` key), what `iter_lines()` yields at line ends, and whether `raise_for_status()` works inside a `stream` block before the body is read: not stated on the pages read.
- Proxy environment variables, `Authorization` on cross-host redirects in `httpx`, and whether `AsyncHTTPTransport(retries=...)` behaves like `HTTPTransport(retries=...)` (the transports page text read covers `HTTPTransport`): not on the pages read.
- Whether any named API honours `Idempotency-Key`; Claude `anthropic-ratelimit-*` values in a live call; `traceparent` handling by any API.
- The exact call form for `PUT`, `PATCH` and `DELETE` in `httpx` was not on the pages read.
- Large uploads in `httpx` (a streamed `content=` body, `Content-Length` versus chunked transfer, memory use of `files=`) and, for a wrapping transport (Part 8), whether it must forward `close()` and how redirects pass through it: not on the pages read. Both are marked as unverified in sections 3.14 and 3.20, and listed in resources.md section 8. The class and method names (`httpx.BaseTransport`, `handle_request`, `httpx.AsyncBaseTransport`, `handle_async_request`) are on the transports page. Part 8 itself was not run.
- The plain definitions of "API", "client", "server", "method" and "path" in section 3 are basic vocabulary. resources.md has no source page for them.
- The docs site shows no version number on the pages read; the version comes from PyPI only.
