# 1.5 Rubric — grade your own exercise

Use this on your `stock_client.py` and `test_stock_client.py` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_client.py` runs to the end, reports every check passed, and no line starts with `FAIL` | Run it |
| M2 | `reserve` sends its body with `json=`, and the mock received the same data | Checks 2d, 2e |
| M3 | A 2xx reply comes back as `ok` with the status code and the decoded body | Checks 1a, 1b, 2a, 2b |
| M4 | `raise_for_status()` is called (or `status_code` is checked) before the body is used | Read the `try` block; checks 3 |
| M5 | Timeout, error status and other request failure are caught as three separate cases | Checks 3, 4a, 4c |
| M6 | `except httpx.TimeoutException` comes before `except httpx.RequestError` | Read the order; check 4a |
| M7 | 429 and 5xx give `"may retry"`. Every other error status gives `"fix request"` | Checks 3 |
| M8 | `Retry-After` is handled as seconds, as a date and when absent, with no crash | Checks 3 for `SKU-BUSY`, `SKU-DOWN`, `SKU-BROKEN` |
| M9 | No function raises, for any SKU in the mock | No `raised ...` line in the check output |
| M10 | No retry: each call sends at most one request | Checks 3 "exactly one request", 4b |
| M11 | An explicit timeout is set. `timeout=None` appears nowhere | Search your file for `timeout` |
| M12 | A 2xx body that is not JSON, or has the wrong shape, is reported as `bad_reply` | Checks 5a, 5b |
| M13 | At least three `pytest` tests of your own pass, each with its own handler | `pytest -q` |
| M14 | No secret in any file. No real network call | Read your imports and your `base_url` |

**Part B must-haves (added 2026-11, deepening).** These grade `feed_client.py` and `test_feed_client.py`.

| # | Item | How to prove it |
|---|---|---|
| M15 | `check_feed.py` runs to the end, reports every check passed, and no line starts with `FAIL` | Run it |
| M16 | `place_order` makes **one** `Idempotency-Key` before the loop and sends the same key on every attempt | Checks 2b, 2e, 2f, 2j; read where `uuid` is called |
| M17 | Retries happen only in `place_order`, only for a timeout, `ConnectError`, 429 or 5xx, never for another 4xx, and never exceed `max_attempts` | Checks 2h, 2i, 2k, 1h |
| M18 | No `sleep` anywhere in `feed_client.py`, and `retry_after_seconds` is returned for the caller | Search your file; checks 1g, 2i |
| M19 | `collect` follows the `Link` header, stops when there is none, and has a page cap | Checks 1a, 1d, 1e, 1f |
| M20 | `read_answer` handles an `error` event after a 200, skips comment, `ping` and unknown events, and reports a stream without `message_stop` as truncated | Checks 4a, 4b, 4c |
| M21 | The whole stream read sits inside `asyncio.timeout`, and `TimeoutError` is caught outside the block and reported as `deadline` | Checks 4e, 4f |
| M22 | One shared `AsyncClient` with an explicit timeout and `Limits`, and an `async def` response hook that logs only method, path, status and request id | Checks 0a, 0b, 1c |
| M23 | At least two async tests of your own pass, each with its own handler. No secret, no real network | `pytest -q` |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | One client, closed properly | The client is created once, passed in, and used in a `with` block by the script and by the tests |
| Q2 | Client-level settings | `base_url`, timeout and the user-agent are set once on the client, not repeated per call |
| Q3 | One place for error handling | The `try` / `except` chain exists once and both functions use it |
| Q4 | Narrow exceptions | No `except Exception`, no bare `except`, no single `except httpx.HTTPError` that treats every failure the same |
| Q5 | Reply schemas | Hand-written, draft 2020-12, every property typed, all three `required`, checked and built once at module load |
| Q6 | Input checks | `sku` is checked with a fully anchored pattern (a trailing newline is rejected) and `quantity` as an integer of 1 or more, before any request (checks 6) |
| Q7 | Safe detail | `detail` gives a location or rule. It never contains the reply body (check 5c) |
| Q8 | Trace line | One line per call with method, path, outcome and elapsed time. No headers, no bodies |
| Q9 | Tests | Tests assert on the returned dictionary, cover success, an error status and a timeout, and at least one checks that nothing was sent for bad input |
| Q10 | Readability | Building the client, sending, classifying and validating are separate, and each fits on one screen |

**Part B quality items (added 2026-11, deepening).** Same 0, 1 or 2 scale. Maximum 10 more.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | One classifier for failures | One function turns an `httpx` exception into a result, testing `TimeoutException`, `HTTPStatusError`, `ConnectError` in the right order. Not three copies of an `except` chain |
| Q12 | A comment that explains the retry | A sentence above the loop says why a retried `POST` needs a key (a timeout does not say whether the work was done) |
| Q13 | Safe stream handling | `async with client.stream(...)`, `raise_for_status()` before reading, no crash on an empty or odd event, and `partial` text kept in the failure |
| Q14 | Honest limits | Your notes say what the mock cannot test: TLS, HTTP/2, pool limits, real timeouts, proxies, a server that trickles bytes. And that `Idempotency-Key` is a draft the mock merely honours |
| Q15 | Async tests | Tests assert on the returned dictionary and on what the mock received (key, number of calls). They use `asyncio.run`, not an extra plugin |

**Reading your score:** for Part A alone, 16 to 20 with all Part A must-haves is a strong answer; 11 to 15: fix the zeros and re-run the checks; 10 or below: redo the lesson sections that match your zeros. With Part B the maximum is 30: 24 to 30 with all must-haves (M1 to M23) is strong, 17 to 23 means fix the zeros, 16 or below means redo the matching lesson sections (3.11 to 3.20) before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is a client created inside `get_stock` or `reserve`? Then each call opens its own connections, and the function cannot be tested without changing it.
- Does `build_client` return a client that nobody closes? Look for a `with` block or a `.close()` in a `finally` at every place a client is built.
- Is the `except` chain copied into both functions? Two copies drift apart. The debug task shows what that looks like.
- Can a caller tell the six outcomes apart from the dictionary alone, without reading wording? Is the set of `kind` values fixed and small?
- Does the client decide to retry, wait or give up? It should only classify and report. Deciding is the caller's job (topic 2.4).
- Is the transport hard-coded? A client that can only ever use the mock, or only ever the network, cannot be both tested and used.
- Is the handling of the reply (decode, validate) separate from the handling of the failure (classify)? Mixing them makes both harder to read.
- (Part B, added 2026-11) Does the retry policy live in one function, and only for the call that needs it? A retry loop inside `collect` or `read_answer` would repeat work or restart a stream.
- (Part B) Is the total deadline outside the library's per-phase timeouts, and outside the code that talks to the stream? A deadline buried inside the reader cannot cancel a read that is stuck in it.
- (Part B) Is there one long-lived `AsyncClient`, closed by `async with`? A client per call loses pooling, and a client that is never closed leaks connections.
- (Part B) Does the design depend on a server honouring `Idempotency-Key` without saying so? It is an Internet-Draft. A client that retries a `POST` against an API that ignores the header will create duplicates.

### Code

- `r.json()` or `r.text` used before `raise_for_status()`. An error body is then read as data.
- A `try` block that catches `httpx.HTTPStatusError` but never calls `raise_for_status()`. The block is dead code.
- `except httpx.RequestError` or `except httpx.HTTPError` above `except httpx.TimeoutException`. Timeouts are then reported as network errors.
- `int(...)` called straight on the `Retry-After` header. It crashes on the date form and on `None`.
- `headers["Retry-After"]` with square brackets where `.get(...)` is needed for an absent header.
- Comparing only against 200, for example `if r.status_code == 200`. A 201 is then treated as a failure.
- `code >= 400` used to mean "fix request". That puts 429 and every 5xx in the wrong group.
- The success path trusts the body: `data["quantity"]` with no schema check, which gives a `KeyError` on `SKU-ODD`.
- Schemas checked or validators built inside the function, on every call.
- A test that only checks "no exception was raised" and asserts nothing about the result.
- Tests that import `MockWarehouse`. They then test the check kit's mock, not your understanding of `MockTransport`.
- (Part B, added 2026-11) `uuid.uuid4()` called inside the retry loop. Every attempt looks like a new action, and the server makes a duplicate.
- (Part B) A timeout caught as `except TimeoutError` where an `httpx` timeout is meant, or `except httpx.TimeoutException` where the `asyncio.timeout` deadline is meant. They are different classes.
- (Part B) The `except TimeoutError` placed **inside** the `async with asyncio.timeout(...)` block. The Python docs say it can only be caught outside.
- (Part B) `raise_for_status()` taken as proof that a stream succeeded. The status line is read first, and an `error` event can still follow.
- (Part B) A parser that raises on an unknown event name, a comment line or a `ping`.
- (Part B) A paging loop with no cap, or a cursor reused with a different order.
- (Part B) A plain function used as a hook on an `AsyncClient`.
- (Part B) An unguarded `json.loads(data)["text"]` or `r.json()` on a reply you do not control.

### Security

- `sku` placed into the URL path with no check. A value such as `../admin` asks for a path the function does not claim to call.
- The pattern is not anchored with `^` and `$`. An unanchored pattern matches anywhere in the string, so `xxSKU-1/../y` passes.
- The pattern ends with `$` only. In Python's `re`, `$` also matches before a trailing newline, so `"SKU-BOLT\n"` passes and the newline goes into the URL path. Use `\Z` or `re.fullmatch`, and confirm with the trailing-newline cases in check 6.
- The reply is used without validation. A reply is untrusted input, even from an internal system.
- Headers, request bodies or reply bodies printed in the trace line or copied into `detail`. They may hold secrets or personal data.
- Validation messages that echo the bad value back. Here the data is synthetic. Ask what would be echoed if the value were a customer's text.
- Any key, token or password written in a file. This API needs none. A real one would read it from an environment variable (topic 1.6).
- A real host name in `base_url`, or a real transport as the default. A typing mistake would then send synthetic test traffic to a real system.
- This client has no authentication at all. That is a limit of the exercise. Say so, even though you cannot fix it here.
- (Part B, added 2026-11) A hook or log line that prints `request.headers`, or a `verify=False` anywhere. `Authorization` and `x-api-key` must never reach a log, and TLS verification stays on.
- (Part B) The `request-id` is logged but a raw error body or `error.message` is copied into the result. An error body is untrusted text.
- (Part B) A retry with no cap against a 429. A spend-cap 429 keeps failing until access resumes, so the cap protects both your bill and the server.
- (Part B) The same idempotency key reused for a different payload. The draft's server answers 422. One key, one payload.
- (Part B) A key built from something guessable or reused across users, such as a SKU. Use a random UUID per action.

### Performance

- A new `httpx.Client` per call. No connection is ever reused.
- `timeout=None`, or no timeout stated. One hung call then stalls everything that waits on it, including an agent loop.
- Believing the timeout caps the whole call. It limits waiting in each phase. Your client has no total time limit. Write that down as a known gap.
- A request sent for input you could have rejected locally. Each one is a wasted round trip.
- A retry on a 4xx. The same request gets the same answer.
- A retry on a 429 that ignores `Retry-After`. It adds load at the moment the server asked for less. Your client must not retry at all, but check that nothing in it would.
- Validators rebuilt per call (also listed under Code). It is repeated work on every request.
- No elapsed time recorded. Without it you cannot tell a slow API from slow code.
- (Part B, added 2026-11) `max_connections` below the number of calls you run at once. The extra calls wait for a pool slot and can end in `PoolTimeout` (the team's reading of two docs pages; a mock cannot show it).
- (Part B) A stream read with no total deadline. Per-phase timeouts do not bound a server that keeps trickling bytes.
- (Part B) Calls that could run together but run one after another, or a new `AsyncClient` per call, which loses connection reuse.
- (Part B) Retrying a whole paged read or a whole stream from the start after one failure. Read the cost: you pay for every page or token again.
- (Part B) Sleeping inside the client. It blocks the caller's policy choices and, in async code, must be an `await` anyway. Return `retry_after_seconds` instead.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_client.py` and `pytest -q`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
