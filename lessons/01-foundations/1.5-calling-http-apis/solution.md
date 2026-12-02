Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.5 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the stock client

### A.1 Reference `stock_client.py`

```python
"""Stock client for the mock warehouse API. Learning prototype, not production."""
import json
import time

import httpx
from jsonschema import Draft202012Validator

BASE_URL = "http://warehouse.local"   # made-up host; never contacted with a mock
USER_AGENT = "stock-client/0.1"
DIALECT = "https://json-schema.org/draft/2020-12/schema"
# Python's re: "$" also matches before a trailing newline, so "SKU-BOLT\n" would pass "$".
# "\Z" matches only at the very end of the string. (\Z is a Python re feature.)
SKU_PATTERN = r"^SKU-[A-Z0-9]+\Z"

# --- Schemas for what we send (R5) ---
SKU_SCHEMA = {
    "$schema": DIALECT,
    "type": "string",
    "pattern": SKU_PATTERN,
    "maxLength": 40,
}
RESERVE_INPUT_SCHEMA = {
    "$schema": DIALECT,
    "type": "object",
    "properties": {
        "sku": {"type": "string", "pattern": SKU_PATTERN, "maxLength": 40},
        "quantity": {"type": "integer", "minimum": 1},
    },
    "required": ["sku", "quantity"],
    "additionalProperties": False,
}

# --- Schemas for what we get back (R4) ---
ITEM_SCHEMA = {
    "$schema": DIALECT,
    "type": "object",
    "properties": {
        "sku": {"type": "string"},
        "name": {"type": "string"},
        "quantity": {"type": "integer", "minimum": 0},
    },
    "required": ["sku", "name", "quantity"],
}
RESERVATION_SCHEMA = {
    "$schema": DIALECT,
    "type": "object",
    "properties": {
        "reservation_id": {"type": "string"},
        "sku": {"type": "string"},
        "quantity": {"type": "integer", "minimum": 1},
    },
    "required": ["reservation_id", "sku", "quantity"],
}

for _schema in (SKU_SCHEMA, RESERVE_INPUT_SCHEMA, ITEM_SCHEMA, RESERVATION_SCHEMA):
    Draft202012Validator.check_schema(_schema)

SKU_VALIDATOR = Draft202012Validator(SKU_SCHEMA)
RESERVE_INPUT_VALIDATOR = Draft202012Validator(RESERVE_INPUT_SCHEMA)
ITEM_VALIDATOR = Draft202012Validator(ITEM_SCHEMA)
RESERVATION_VALIDATOR = Draft202012Validator(RESERVATION_SCHEMA)


def build_client(transport):
    """One client for the whole program. The caller closes it with a `with` block."""
    return httpx.Client(
        transport=transport,
        base_url=BASE_URL,
        timeout=httpx.Timeout(5.0, connect=2.0),
        headers={"user-agent": USER_AGENT},
    )


def _trace(method, path, outcome, started=None):
    """One line per call. Method, path, outcome and time only. No headers, no bodies.

    The time is measured with time.perf_counter(), not response.elapsed: on httpx 0.29.0
    reading .elapsed right after the call raised RuntimeError (code-check.md, F1).
    """
    if started is None:
        print(f"{method} {path} -> {outcome}")
    else:
        print(f"{method} {path} -> {outcome} ({time.perf_counter() - started:.3f}s)")


def _input_problem(validator, value):
    errors = sorted(validator.iter_errors(value), key=str)
    if not errors:
        return None
    return {"ok": False, "kind": "invalid_input", "action": "fix request",
            "detail": [f"{e.json_path} [{e.validator}]" for e in errors]}


def _retry_after(response):
    raw = response.headers.get("retry-after")
    seconds = int(raw) if raw is not None and raw.isdigit() else None
    return raw, seconds


def _send(client, method, path, reply_validator, payload=None):
    started = time.perf_counter()
    try:
        if method == "GET":
            r = client.get(path)
        else:
            r = client.post(path, json=payload)
        r.raise_for_status()
    except httpx.TimeoutException:
        _trace(method, path, "timeout")
        return {"ok": False, "kind": "timeout", "action": "may retry"}
    except httpx.HTTPStatusError as exc:
        code = exc.response.status_code
        _trace(method, path, code, started)
        raw, seconds = _retry_after(exc.response)
        action = "may retry" if code == 429 or code >= 500 else "fix request"
        return {"ok": False, "kind": "status", "status": code, "action": action,
                "retry_after_raw": raw, "retry_after_seconds": seconds}
    except httpx.RequestError:
        _trace(method, path, "network")
        return {"ok": False, "kind": "network", "action": "report"}

    _trace(method, path, r.status_code, started)
    try:
        data = json.loads(r.text)
    except json.JSONDecodeError:
        return {"ok": False, "kind": "bad_reply", "action": "report",
                "detail": "body is not JSON"}
    errors = sorted(reply_validator.iter_errors(data), key=str)
    if errors:
        return {"ok": False, "kind": "bad_reply", "action": "report",
                "detail": [f"{e.json_path} [{e.validator}]" for e in errors]}
    return {"ok": True, "status": r.status_code, "data": data}


def get_stock(client, sku):
    problem = _input_problem(SKU_VALIDATOR, sku)
    if problem:
        return problem
    return _send(client, "GET", f"/items/{sku}", ITEM_VALIDATOR)


def reserve(client, sku, quantity):
    payload = {"sku": sku, "quantity": quantity}
    problem = _input_problem(RESERVE_INPUT_VALIDATOR, payload)
    if problem:
        return problem
    return _send(client, "POST", "/reservations", RESERVATION_VALIDATOR, payload)


if __name__ == "__main__":
    from mock_warehouse import MockWarehouse

    mock = MockWarehouse()
    with build_client(httpx.MockTransport(mock.handler)) as client:
        for sku in ["SKU-BOLT", "SKU-BUSY", "SKU-SLOW"]:
            print(get_stock(client, sku))
        print(reserve(client, "SKU-BOLT", 2))
```

### A.2 Reference `test_stock_client.py`

Test 3 has a handler that raises `httpx.ReadTimeout`. Resources.md fact 26 gives the source for this (httpx 0.28.1 code), and lab step 4 is where you saw it work. The 2026-11-27 code-check.md run on httpx 0.29.0 found the `.elapsed` fault in an earlier version of this reference (now replaced by `time.perf_counter()`). Run it yourself to confirm the current version on your httpx.

```python
"""Three tests with their own handlers, plus one for bad input."""
import httpx

import stock_client as stock


def make_client(handler):
    return stock.build_client(httpx.MockTransport(handler))


def test_success_returns_the_decoded_body():
    def handler(request):
        return httpx.Response(200, json={"sku": "SKU-A1", "name": "washer", "quantity": 7})

    with make_client(handler) as client:
        out = stock.get_stock(client, "SKU-A1")

    assert out == {"ok": True, "status": 200,
                   "data": {"sku": "SKU-A1", "name": "washer", "quantity": 7}}


def test_503_is_may_retry_and_reads_retry_after():
    def handler(request):
        return httpx.Response(503, headers={"Retry-After": "120"},
                              json={"error": "maintenance"})

    with make_client(handler) as client:
        out = stock.get_stock(client, "SKU-A1")

    assert out["kind"] == "status"
    assert out["status"] == 503
    assert out["action"] == "may retry"
    assert out["retry_after_seconds"] == 120


def test_timeout_is_reported_not_raised():
    def handler(request):
        raise httpx.ReadTimeout("simulated timeout")

    with make_client(handler) as client:
        out = stock.reserve(client, "SKU-A1", 1)

    assert out == {"ok": False, "kind": "timeout", "action": "may retry"}


def test_bad_input_sends_nothing():
    calls = []

    def handler(request):
        calls.append(request.url.path)
        return httpx.Response(200, json={})

    with make_client(handler) as client:
        out = stock.reserve(client, "SKU-A1", 0)

    assert out["kind"] == "invalid_input"
    assert calls == []
```

### A.3 The reasoning for each decision

**1. One private `_send` function holds the whole `try` / `except`.**
`get_stock` and `reserve` differ only in method, path, payload and reply schema. If each had its own copy of the four `except` blocks, the copies would drift apart. The debug task in Part B shows exactly that: two functions, two different orders, two different answers for the same failure.

**2. The `except` order is `TimeoutException`, `HTTPStatusError`, `RequestError`.**
`TimeoutException` is a child of `RequestError`. Python takes the first block that matches, so the child must come first. `HTTPStatusError` is not under `RequestError`, so its position does not change the result. It sits in the middle to match the order in the lesson.

**3. `raise_for_status()` is inside the `try`.**
An error status is a normal response until this call. Without it, a 500 would reach the JSON and schema code and be reported as a `bad_reply`, or worse, as success.

**4. Classification reads the code from `exc.response`.**
`HTTPStatusError` carries `.response`, so the status code and the headers are still readable inside the `except` block. "429 or 5xx may retry, other 4xx fix request" is the lesson's rule of thumb. It is common practice and team advice, not a rule from the docs. The function reports the action. It does not act on it: no retry, no sleep.

**5. `Retry-After` is returned twice: raw text and seconds.**
Headers are text. The header has two forms, a number of seconds or a date, and it may be absent. `raw.isdigit()` is true only for a non-empty string of digits, which is the non-negative integer form. Every other case gives `None` for seconds. Calling `int(...)` on the header directly crashes on the date form and on `None`. Keeping the raw text means the caller can still handle the date form later.

**6. The body is decoded with `json.loads(r.text)`.**
`r.text` is a confirmed `str`, and `json.loads` raising `json.JSONDecodeError` is a confirmed fact from topic 1.3. The 2026-11-27 check run on httpx 0.29.0 saw `r.json()` raise `json.decoder.JSONDecodeError` (a `ValueError`) on empty bodies, and your lab step 8 confirms it on your version. If it shows that same class, `r.json()` in the `try` is just as good. Say which you chose and why.

**7. Reply schemas leave `additionalProperties` at its default. The input schema sets it to `False`.**
We control what we send, so we can be strict about it. We do not control the server. If it adds a field next month, a strict reply schema would turn every good reply into a `bad_reply`. This is a design choice. The strict choice is also defensible, as long as you can say what it costs.

**8. `detail` holds the location and the failed keyword, never the value.**
`e.message` includes the offending value. For a reply, that would copy part of an untrusted body into a result that will be printed or logged. `e.json_path` and `e.validator` say where and which rule, and that is enough to act on.

**9. Input is checked before the request is built.**
`sku` goes straight into the URL path. A value such as `../admin` would ask for a different path from the one the function claims to call. The anchored pattern (topic 1.3) is meant to allow only the expected form. Anchoring with `^` and `$` is not quite enough: `jsonschema` applies Python's `re`, where `$` also matches just before a trailing newline, so `"SKU-BOLT\n"` would pass and the newline would go into the URL path. The reference uses `\Z` for the end, and check 6 includes trailing-newline cases to prove it. (`\Z` is Python-specific, so the schema is not portable to other JSON Schema tools. Plain Python with `re.fullmatch` is an equally good choice.) `quantity` is checked for the same reason a tool checks its input: a request you already know is wrong costs a round trip and returns a 422 that tells you nothing new.

**10. `build_client` sets the timeout, the base URL and the user-agent once.**
Headers set on the client are merged into every request, so no call can forget the user-agent. `httpx.Timeout(5.0, connect=2.0)` is explicit. It is also a limit on waiting in each phase, not on the whole call. This client has no total time limit, and the lesson gives no way to add one in the blocking style.

**11. The client is passed in and closed by the caller.**
One client means pooled connections. Passing it in also makes every function testable with a mock transport. `build_client` returns an open client, so the caller must use `with`, as the script block and the tests do.

**12. The trace line has four things: method, path, outcome, elapsed time.**
No headers and no bodies, because they may hold secrets or personal data. The time is taken with `time.perf_counter()` before the call and subtracted after it, not read from `response.elapsed`. On httpx 0.29.0 the check run saw `RuntimeError` when `.elapsed` was read right after the call (code-check.md, F1), and a stopwatch of your own works on every version. The timeout and network lines carry no time because no response came back (the exercise only asks for a time when one did).

**13. A 3xx reply is handled either way.**
The 2026-11-27 check run on httpx 0.29.0 saw a 302 raise `HTTPStatusError`, so the reply is reported as `kind: status` with `"fix request"`. If your version did not raise, the empty or unexpected body would fail the JSON or schema check and be reported as `bad_reply`. Neither path crashes. Your lab step 8 notes say which one your version takes.

### A.4 Known limits of this answer

- It never contacts a real server. Timeouts are simulated, so nothing here proves how the client behaves under real slowness.
- It does not parse the date form of `Retry-After`.
- A 204 reply would be reported as `bad_reply`, because both replies in this API always have a body. If an endpoint may answer 204, check the status before decoding, as in lab step 9.
- It has no authentication. A real internal API would need a key in a header, loaded from an environment variable (topic 1.6).
- The trace uses `print`. Structured logs are topic 9.5.

---

## Part B — Debug task: the exchange-rate client

### B.1 The four faults (the fourth was added 2026-11, deepening)

**Fault 1 — `get_rate` never calls `raise_for_status()`.** (Symptom 1. Lesson mistake 2, and mistake 1.)

```python
        r = client.get(f"/rates/{currency}")
        data = r.json()
```

A 404 is a normal response, so nothing is raised. The error body `{"error": "unknown currency"}` is decoded as if it were data. The crash comes later, on `data["rate"]`, outside the `try`. The `except httpx.HTTPStatusError` block is present but can never run, which is what makes the code look finished.

Fix: add the call before the body is used.

```python
        r = client.get(f"/rates/{currency}")
        r.raise_for_status()
        data = r.json()
```

**Fault 2 — the `except` blocks in `get_rate` are in the wrong order.** (Symptom 2. Lesson mistake 5.)

```python
    except httpx.RequestError:
        return {"ok": False, "kind": "network", "action": "report"}
    except httpx.TimeoutException:
        return {"ok": False, "kind": "timeout", "action": "may retry"}
```

`TimeoutException` is a child of `RequestError`. The parent block comes first, so it catches the timeout, and the timeout block is dead code. `convert` has the right order, which is why the two functions disagree.

Fix: put `except httpx.TimeoutException` above `except httpx.RequestError`.

**Fault 3 — `_status_problem` assumes `Retry-After` is always a number.** (Symptom 3. Lesson mistake 8.)

```python
            "wait_seconds": int(exc.response.headers.get("retry-after"))}
```

The header is absent on the 422, so `.get(...)` returns `None` and `int(None)` raises `TypeError`. On the 503 the header is a date, so `int("Wed, 21 Oct ...")` raises `ValueError`. That is the "different last line" in the bug report. Both exceptions are raised inside an `except` block, so nothing catches them. Only the 429 with `Retry-After: 2` worked.

Fix: handle all three cases.

```python
def _wait_seconds(response):
    value = response.headers.get("retry-after")
    if value is not None and value.isdigit():
        return int(value)
    return None


def _status_problem(exc):
    code = exc.response.status_code
    action = "may retry" if code == 429 or code >= 500 else "fix request"
    return {"ok": False, "kind": "status", "status": code, "action": action,
            "wait_seconds": _wait_seconds(exc.response)}
```

**Fault 4 (added 2026-11, deepening) — `book_trade` makes a new `Idempotency-Key` on every attempt.** (Symptom 4. Lesson mistake 16, and mistake 15 is the reason the key matters.)

```python
    for attempt in range(1, max_attempts + 1):
        key = str(uuid.uuid4())
```

The first attempt created the trade on the server and then lost its reply. The client could not know that: a timeout says nothing about whether the work was done. It retried, but with a **new** key, so the server saw a new action and created a second trade. The result looked like a success (`'attempts': 2`), which is why nobody noticed until the ledger was checked. The server was doing its job: it never makes a second entry for a key it has already seen.

Fix: make the key once per logical action, before the loop, and send the same one on every attempt.

```python
def book_trade(client, amount, source, target, max_attempts=3):
    """Book a trade. A lost reply is retried, up to max_attempts times."""
    key = str(uuid.uuid4())      # ONCE per booking, reused by every retry
    for attempt in range(1, max_attempts + 1):
        try:
            r = client.post("/trades",
                            json={"amount": amount, "from": source, "to": target},
                            headers={"Idempotency-Key": key})
            r.raise_for_status()
        except httpx.TimeoutException:
            if attempt == max_attempts:
                return {"ok": False, "kind": "timeout", "action": "may retry"}
            continue
        except httpx.HTTPStatusError as exc:
            return _status_problem(exc)
        except httpx.RequestError:
            return {"ok": False, "kind": "network", "action": "report"}
        return {"ok": True, "trade": r.json(), "attempts": attempt}
```

Why this order of events gives one trade: attempt 1 stores key A and its trade, then loses the reply. Attempt 2 sends key A again. The server finds A in its ledger, adds nothing, and returns the stored trade with `id` 1. That is why the expected output shows `'id': 1` and `trades in ledger: 1`.

What the fix does **not** do: retrying is only safe because the server honours the key. `Idempotency-Key` is still an IETF Internet-Draft (version 09), so for a real API you must read its docs. Without a key, the right rule is not to retry a `POST` after a read timeout at all. Also note that `book_trade` still has no wait between attempts (that is topic 2.4) and retries only timeouts, not 429 or 5xx. That is a narrower policy than the Claude SDK's, and it is a choice, not a rule.

### B.2 Why the faults hide each other

Fix fault 1 alone, and scenario 1 still ends in a traceback, now a `TypeError`. The 404 finally reaches `_status_problem`, and the 404 has no `Retry-After` header. Fault 1 was hiding fault 3 inside `get_rate`. This is why the task says to run all four scenarios after every change.

### B.3 The fixed `get_rate`

```python
def get_rate(client, currency):
    """Fetch the rate of one currency against the base currency."""
    try:
        r = client.get(f"/rates/{currency}")
        r.raise_for_status()
        data = r.json()
    except httpx.TimeoutException:
        return {"ok": False, "kind": "timeout", "action": "may retry"}
    except httpx.HTTPStatusError as exc:
        return _status_problem(exc)
    except httpx.RequestError:
        return {"ok": False, "kind": "network", "action": "report"}
    return {"ok": True, "currency": currency, "rate": data["rate"]}
```

`convert` needs no change. `book_trade` needs only the move of the key line, shown under fault 4.

### B.4 Decisions

- **Smallest change.** One added line, two blocks swapped, one helper, and one line moved (the key). `convert`, the mock and the result shapes are untouched.
- **`wait_seconds` is `None`, not `0`, when there is no usable number.** Zero would tell the caller "retry at once", which is the opposite of what a 503 with a date means.
- **Why not `try: int(...) except ValueError`?** It would work for the date form but not for `None`, which raises `TypeError`. Checking the value first covers both and reads more plainly.
- **Left alone on purpose.** Neither function validates the reply body, and `r.json()` is not guarded. `debug.md` states this is a known simplification. In your own client, do what Part A does.
- **A design note.** After the fix, the two functions still each carry their own copy of the `except` chain. That duplication is how fault 2 got in. Moving the chain into one shared function, as `_send` does in Part A, removes the chance of it happening again. It is a larger change than the task asked for.

### B.5 Mapping to the lesson

| Fault | Symptom | Lesson section 8 |
|---|---|---|
| No `raise_for_status()` | 1 | Mistake 2 (expecting a 404 to raise by itself), and mistake 1 (never checking the status code) |
| `RequestError` caught before `TimeoutException` | 2 | Mistake 5 |
| `int(...)` on `Retry-After` | 3 | Mistake 8 |
| `uuid.uuid4()` inside the retry loop (added 2026-11) | 4 | Mistake 16 (and mistake 15 explains why a retried POST needs a key) |

With all four fixed, scenario 4 prints `{'ok': True, 'trade': {'amount': 100, 'id': 1}, 'attempts': 2}` and `trades in ledger: 1`. Before the fix it printed `'id': 2` and `trades in ledger: 2`.

---

## Part C (added 2026-11, deepening) — Exercise Part B: the async feed client

Try Part B of the exercise first. The 2026-11-27 deepening run (code-check.md) ran `feed_client.py` with `test_feed_client.py` (3 passed) and the exercise's `check_feed.py` (29 of 29 checks passed) on httpx 0.29.0, including an `async def` handler on `httpx.MockTransport` used by an `AsyncClient`. Your own run, and lab step 17, confirm it on your version. Code quality: learning prototype, not production. Needs Python 3.11 or later.

### C.1 Reference `feed_client.py`

```python
"""Async feed client for the mock feed API. Learning prototype, not production."""
import asyncio
import json
import uuid

import httpx

BASE_URL = "http://feed.local"      # made-up host; never contacted with a mock


def _retry_after_seconds(response):
    raw = response.headers.get("retry-after")
    return int(raw) if raw is not None and raw.isdigit() else None


def _problem_for(exc):
    """The ONE place that turns an httpx exception into a result. Order matters:
    TimeoutException and ConnectError are both under RequestError."""
    if isinstance(exc, httpx.TimeoutException):
        return {"ok": False, "kind": "timeout", "action": "may retry"}
    if isinstance(exc, httpx.HTTPStatusError):
        code = exc.response.status_code
        action = "may retry" if code == 429 or code >= 500 else "fix request"
        return {"ok": False, "kind": "status", "status": code, "action": action,
                "retry_after_seconds": _retry_after_seconds(exc.response)}
    if isinstance(exc, httpx.ConnectError):
        return {"ok": False, "kind": "network", "action": "may retry"}
    return {"ok": False, "kind": "network", "action": "report"}


def build_client(transport, log):
    async def log_response(response):          # async def: required on an AsyncClient
        log.append({"method": response.request.method,
                    "path": response.request.url.path,
                    "status": response.status_code,
                    "request_id": response.headers.get("request-id")})

    return httpx.AsyncClient(
        transport=transport,
        base_url=BASE_URL,
        timeout=httpx.Timeout(5.0, connect=2.0),
        limits=httpx.Limits(max_connections=10, max_keepalive_connections=5),
        event_hooks={"response": [log_response]},
    )


async def _request(client, method, url, **kwargs):
    """Send one request. Returns (response, None) or (None, problem)."""
    try:
        r = await client.request(method, url, **kwargs)
        r.raise_for_status()
    except httpx.HTTPError as exc:
        return None, _problem_for(exc)
    return r, None


async def collect(client, path, max_pages=5):
    items, url, pages = [], path, 0
    while url:
        if pages == max_pages:                  # a further page is announced: stop
            return {"ok": False, "kind": "too_many_pages", "pages": pages}
        r, problem = await _request(client, "GET", url)
        if problem:
            return {**problem, "pages": pages}
        pages += 1
        try:
            data = r.json()
        except ValueError:
            data = None
        if not isinstance(data, list):
            return {"ok": False, "kind": "bad_reply", "action": "report", "pages": pages}
        items.extend(data)
        url = r.links.get("next", {}).get("url")
    return {"ok": True, "items": items, "pages": pages}


async def place_order(client, sku, quantity, max_attempts=3):
    # A timeout does not tell us whether the server did the work. Retrying a POST is only
    # safe because every attempt carries the same Idempotency-Key.
    key = str(uuid.uuid4())                     # ONCE, before the loop
    payload = {"sku": sku, "quantity": quantity}
    problem, attempt = None, 0
    for attempt in range(1, max_attempts + 1):
        r, problem = await _request(client, "POST", "/orders", json=payload,
                                    headers={"Idempotency-Key": key})
        if problem is None:
            try:
                data = r.json()
            except ValueError:
                return {"ok": False, "kind": "bad_reply", "action": "report",
                        "attempts": attempt}
            return {"ok": True, "status": r.status_code, "data": data, "attempts": attempt}
        if problem["action"] != "may retry":
            break
    return {**problem, "attempts": attempt}


async def _events(lines):
    event, data = None, []
    async for line in lines:
        line = line.rstrip("\r\n")
        if line == "":                          # a blank line ends one message
            if data:
                yield event, "\n".join(data)
            event, data = None, []
        elif line.startswith(":"):              # a comment
            continue
        else:
            field, _, value = line.partition(":")
            value = value.removeprefix(" ")
            if field == "event":
                event = value
            elif field == "data":
                data.append(value)


async def _read_stream(client, path):
    parts = []
    try:
        async with client.stream("GET", path) as response:
            response.raise_for_status()         # sees only the status line
            async for name, data in _events(response.aiter_lines()):
                if name == "content_block_delta":
                    parts.append(json.loads(data)["text"])
                elif name == "error":           # a 200 can still end in an error event
                    return {"ok": False, "kind": "stream_error",
                            "error_type": json.loads(data)["error"]["type"],
                            "partial": "".join(parts)}
                elif name == "message_stop":
                    return {"ok": True, "text": "".join(parts)}
                # message_start, ping and unknown event names are skipped
    except httpx.HTTPError as exc:
        return _problem_for(exc)
    return {"ok": False, "kind": "truncated", "partial": "".join(parts)}


async def read_answer(client, path, deadline=2.0):
    try:
        async with asyncio.timeout(deadline):   # total deadline, outside httpx
            return await _read_stream(client, path)
    except TimeoutError:                        # caught OUTSIDE the async with
        return {"ok": False, "kind": "deadline"}
```

### C.2 Reference `test_feed_client.py`

```python
"""Tests with their own handlers. Part B of the exercise."""
import asyncio

import httpx

import feed_client as feed


def run(handler, function, *args, **kwargs):
    async def go():
        async with feed.build_client(httpx.MockTransport(handler), []) as client:
            return await function(client, *args, **kwargs)
    return asyncio.run(go())


def test_retry_reuses_one_key_after_a_lost_reply():
    keys = []

    async def handler(request):
        keys.append(request.headers.get("idempotency-key"))
        if len(keys) == 1:
            raise httpx.ReadTimeout("simulated lost reply")
        return httpx.Response(201, json={"order_id": 1, "sku": "A1"})

    out = run(handler, feed.place_order, "A1", 1)
    assert out["ok"] is True and out["attempts"] == 2
    assert len(keys) == 2 and keys[0] and keys[0] == keys[1]


def test_paging_stops_at_the_cap():
    async def handler(request):
        return httpx.Response(200, json=[{"id": 1}],
                              headers={"Link": '<http://feed.local/loop>; rel="next"'})

    out = run(handler, feed.collect, "/loop", max_pages=2)
    assert out == {"ok": False, "kind": "too_many_pages", "pages": 2}


def test_error_event_after_a_200_is_reported():
    async def handler(request):
        body = (b"event: content_block_delta\ndata: {\"text\": \"Hi\"}\n\n"
                b"event: error\n"
                b"data: {\"type\": \"error\", \"error\": {\"type\": \"overloaded_error\"}}\n\n")
        return httpx.Response(200, headers={"content-type": "text/event-stream"}, content=body)

    out = run(handler, feed.read_answer, "/s")
    assert out == {"ok": False, "kind": "stream_error",
                   "error_type": "overloaded_error", "partial": "Hi"}
```

### C.3 The reasoning for each decision

**1. One classifier, `_problem_for`, and one sender, `_request`.** `collect` and `place_order` need the same failure shapes, and the stream reader needs them too. Three copies of an `except` chain would drift apart, which is exactly what fault 2 in the debug task showed. `except httpx.HTTPError` is acceptable here only because it hands the exception to one function that tests `TimeoutException`, then `HTTPStatusError`, then `ConnectError`, then everything else. A bare `except httpx.HTTPError` that returned one fixed answer would break the rubric rule about narrow handling.

**2. The key is made once, before the loop.** A timeout leaves you not knowing if the server did the work (MDN idempotency). For a `POST`, the same key on every attempt is what lets the server turn the retry into a repeat instead of a second order. The check kit's `2e` and `2f` fail if the key moves into the loop, and so does fault 4 in the debug task.

**3. Retry the cases where nothing is lost.** Timeout and 5xx are safe to retry for a `POST` only because of the key. `ConnectError` is usually safe because the request was probably not sent (team advice; the mock for `OFFLINE-ONCE` creates nothing on the failed call). 429 is retried because waiting helps. Any other 4xx and any `bad_reply` stop at once: the same request gets the same answer. This follows the lesson's decision flow and the Claude SDK's documented policy in spirit; it is not a standard.

**4. A cap on attempts, no sleep.** `max_attempts` bounds the loop. A spend-cap 429 keeps failing until access resumes, so an unbounded loop would never end. The result carries `retry_after_seconds` so the caller (topic 2.4) can wait. No `sleep` in the client keeps the policy in the caller's hands.

**5. `collect` stops on a missing `next` link, and on a cap.** The cap test sits at the top of the loop: if `pages` already equals `max_pages` and a URL is still pending, the server is announcing more than we are willing to read. A cap equal to the real page count therefore still succeeds (check `1f`). The URL comes from `r.links`; lab step 15 is where you confirmed the shape of the entry.

**6. The deadline wraps the whole stream read, and `TimeoutError` is caught outside.** The per-phase timeouts live in the client. Neither `httpx` nor `requests` bounds the whole call, so `asyncio.timeout` goes around it. `asyncio.timeout` turns the cancellation into `TimeoutError` at the edge of the `async with`, so the `except` must be outside. `httpx.TimeoutException` is a different class, so a slow server and a missed deadline give different results (`timeout` against `deadline`).

**7. Every event is looked at.** `raise_for_status()` sees only the status line. An `error` event arrives after a 200, so your code raises it. Unknown event names, `ping` and comment lines are skipped because the Claude docs say new event types may appear. A stream that ends without `message_stop` is reported as `truncated` (the team's reading of the event flow, not a documented guarantee).

**8. `async with client.stream(...)`.** The response is always closed, even when the function returns early on an `error` event. In manual mode you would have to call `aclose()` yourself, or connections stay open.

**9. The hook records four values.** Method, path, status, `request-id`. The `request-id` is what the Claude API asks for when you contact support. Never the headers dict, because `Authorization` or `x-api-key` could be in it. The hook is `async def` because the httpx event-hooks page says hooks on an `AsyncClient` MUST be async functions. What happens with a plain function was not checked.

**10. One shared client with explicit settings.** Timeout, limits and hook are set once. `Limits(max_connections=10)` sits above the example's concurrency of 5. If you ran 50 calls at once through it, the extra calls would wait for a free connection and could end in `httpx.PoolTimeout`. That is the team's reading of two docs pages, and a mock cannot show it.

### C.4 Known limits of this answer

- **The mock is not a network.** No TLS, no HTTP/2, no pool limits, no proxy, and real timeouts are not tested (resources.md section 7, team advice; whether a mock applies the per-phase timeouts was not tested). The deadline test works because the mock sleeps inside the handler. A server that trickles bytes is not simulated. Keep one optional smoke test against a real endpoint.
- `json.loads(data)["text"]` raises on a malformed event. A production reader would guard it and report `bad_reply`.
- `Idempotency-Key` is a draft. The mock honours it because we wrote it to. A real API may not.
- The SSE parser is for learning. Use the SDK or a maintained parser such as `httpx-sse` in production.
- No authentication. A real feed would need a key from an environment variable (topic 1.6), set on the client and never logged.
- A 429 from a spend cap would be retried up to `max_attempts` times and then reported. That is the cap doing its job, but a real client should read the error type and stop early.
