Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`mock_warehouse.py`, `check_client.py`, and for Part B `mock_feed.py`, `check_feed.py`) and the outputs stated for it. Update: the 2026-11-27 deepening run (code-check.md) ran Part B's `mock_feed.py` and `check_feed.py` (29 of 29 checks passed) on httpx 0.29.0, including the `async def` handler on a `MockTransport` used by an `AsyncClient`. Your own run, and lab step 17, confirm it on your version.

# 1.5 Solo exercise — a stock client for a mock warehouse API

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost:** none. No account, no API key, no network. Everything runs against an in-process mock.

**Two behaviours are read from the httpx source, not from a run.** The mock raises `httpx.ReadTimeout` and `httpx.ConnectError` from inside a handler (resources.md, fact 26), and check 2e expects `json=` to set `Content-Type: application/json` (fact 25). Lab steps 2 and 4 run both. If either did not behave as the lab said, fix that first. Do not start this exercise on a result you did not see.

**Before you start.** Finish the lab first. Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). It already has `httpx` and `jsonschema`. Install `pytest` if it is not there (`pip install pytest`, topic 1.1).

---

## Goal

A warehouse has an internal HTTP API. You will write the client that an agent's tool would later call. It looks up the stock level of an item and reserves stock.

The client has one job beyond sending requests: **whatever happens, it returns a small dictionary that says what happened and what to do next. It never raises, and it never retries.** The caller decides about retries (topic 2.4).

All data is synthetic. The warehouse is a mock. The host name `warehouse.local` is made up and is never contacted.

---

## The mock API

You are given the mock as a file (below). This is how it behaves.

| Request | Reply |
|---|---|
| `GET /items/<sku>` for a known item | `200` with `{"sku": "...", "name": "...", "quantity": <integer>}` |
| `GET /items/<sku>` for an unknown item | `404` with `{"error": "..."}` |
| `POST /reservations` with JSON body `{"sku": "...", "quantity": <integer, 1 or more>}` | `201` with `{"reservation_id": "r-1", "sku": "...", "quantity": <integer>}` |
| `POST /reservations` asking for more than is in stock, or with a bad body | `422` with `{"error": "..."}` |

Known items: `SKU-BOLT` (40 in stock) and `SKU-NUT` (0 in stock).

Some SKUs are wired to fail on purpose, for both `GET` and `POST`:

| SKU | What the mock does |
|---|---|
| `SKU-LOCKED` | `403` |
| `SKU-BUSY` | `429` with `Retry-After: 3` |
| `SKU-DOWN` | `503` with `Retry-After: Wed, 21 Oct 2026 07:28:00 GMT` |
| `SKU-BROKEN` | `500`, no `Retry-After` |
| `SKU-SLOW` | raises `httpx.ReadTimeout` |
| `SKU-OFFLINE` | raises `httpx.ConnectError` |
| `SKU-EMPTY` | `200` with an empty body |
| `SKU-ODD` | `200` with JSON of the wrong shape |

---

## Requirements

### R1. Module layout

Create `stock_client.py`. It must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `build_client(transport)` | Returns one `httpx.Client` that uses the given transport, a `base_url` of `http://warehouse.local`, and an explicit timeout. |
| `get_stock(client, sku)` | Sends `GET /items/<sku>`. Returns a result dictionary (R3). |
| `reserve(client, sku, quantity)` | Sends `POST /reservations` with a JSON body of `{"sku": sku, "quantity": quantity}`. Returns a result dictionary (R3). |

`client` is passed in. Do not create a client inside `get_stock` or `reserve`.

When the file is run as a script, it builds one client on a `MockWarehouse` (from the check kit), uses it inside a `with` block, and prints the result of `get_stock` for `SKU-BOLT`, `SKU-BUSY` and `SKU-SLOW`, and of one `reserve` call.

### R2. What every request carries

- A `user-agent` header whose value starts with `stock-client/`, for example `stock-client/0.1`.
- For `reserve`: the body sent with `json=`.
- An explicit timeout, set once on the client. Use 5 seconds, with 2 seconds to connect. Never `timeout=None`.

### R3. The result dictionary

Every call returns exactly one of these shapes. The check script reads the keys shown.

| Outcome | Returned dictionary |
|---|---|
| 2xx, body is JSON and has the right shape | `{"ok": True, "status": <code>, "data": <decoded body>}` |
| An error status came back | `{"ok": False, "kind": "status", "status": <code>, "action": ..., "retry_after_raw": ..., "retry_after_seconds": ...}` |
| Any timeout | `{"ok": False, "kind": "timeout", "action": "may retry"}` |
| Any other failure where no response came back | `{"ok": False, "kind": "network", "action": "report"}` |
| 2xx, but the body is not JSON or has the wrong shape | `{"ok": False, "kind": "bad_reply", "action": "report", "detail": ...}` |
| The input was rejected before sending (R5) | `{"ok": False, "kind": "invalid_input", "action": "fix request", "detail": ...}` |

For `kind` `status`:

- `action` is `"may retry"` for 429 and for any 5xx. It is `"fix request"` for every other error status.
- `retry_after_raw` is the text of the `Retry-After` header, or `None` when the header is absent.
- `retry_after_seconds` is an `int` when the header is a whole number of seconds. It is `None` when the header is a date or is absent. You do not have to parse the date form. You do have to survive it.

### R4. Do not trust a 2xx reply

- Write two JSON schemas by hand (topic 1.3), one for the item reply and one for the reservation reply. Use draft 2020-12. Each lists its three properties with a `type`, and marks all three as `required`. A quantity is an integer: 0 or more for an item, 1 or more for a reservation.
- Check each schema and build each validator once, when the module loads. Not inside the functions.
- A 2xx reply is returned as `ok` only if its body parses as JSON and passes the matching schema.
- `detail` for a `bad_reply` says where the problem is. It must not contain the reply body.

### R5. Do not send a request you know is wrong

Before sending anything:

- `sku` must be a string that matches `SKU-` followed by one or more upper-case letters or digits, and nothing else. A value with a trailing newline, such as `"SKU-BOLT\n"`, must be rejected too. (Hint: in Python's `re`, `$` also matches just before a trailing newline. Check how your pattern or your code treats that case.)
- `quantity` (for `reserve`) must be an integer of 1 or more.

If a check fails, return the `invalid_input` shape and send **no** request. How you check is your choice. A JSON schema with an anchored `pattern` works, and so does plain Python.

### R6. One trace line per call

Print one line per call that reached the mock: the method, the path, and the outcome (the status code, or `timeout`, or `network`), plus the elapsed seconds when a response came back. Never print headers or bodies.

Measure the elapsed time yourself with `time.perf_counter()` (take it before the call and subtract). Do **not** read `response.elapsed`: on httpx 0.29.0 the content team's check run saw `RuntimeError: '.elapsed' may only be accessed after the response has been read or closed.` straight after `client.post(...)` (code-check.md, failure F1). You will have seen this in lab step 1.

### R7. Three tests of your own

Create `test_stock_client.py` with at least three `pytest` tests. Each test builds its **own** small handler function and its own `httpx.MockTransport`. Do not import `MockWarehouse` in the tests. Cover at least: one success, one error status, one timeout.

---

## Constraints

- Only the Python standard library, `httpx`, `jsonschema` and `pytest`.
- The blocking style of `httpx` only. No async code.
- No retries, no `time.sleep`, no loops around a request.
- No `except Exception` and no bare `except` in `stock_client.py`. Catch the narrow `httpx` classes.
- No secrets. This API needs none. If you ever add a key to a client like this, it comes from an environment variable (topic 1.6), never from a file.
- No real network calls.

---

## How to check it works

### Check kit, part 1 — `mock_warehouse.py`

This is test scaffolding, not part of your answer. Copy it into the same folder as `stock_client.py`.

It reads request attributes that the httpx API page documents (https://www.python-httpx.org/api/, resources.md fact 27): `request.method`, `request.url.path`, `request.headers` and `request.content`. You also checked them in lab step 2. If your lab run showed that one of them does not exist, re-read the API page and adjust the `handler` method.

```python
"""Mock warehouse API. Synthetic data. Test scaffolding only."""
import json

import httpx

STOCK = {
    "SKU-BOLT": {"name": "M6 bolt", "quantity": 40},
    "SKU-NUT": {"name": "M6 nut", "quantity": 0},
}


class MockWarehouse:
    def __init__(self):
        self.requests = []      # one record per request received
        self.reservations = 0   # counter used to number reservations

    def handler(self, request):
        path = request.url.path
        body = None
        if request.content:
            try:
                body = json.loads(request.content)
            except json.JSONDecodeError:
                body = "<not JSON>"
        self.requests.append({
            "method": request.method,
            "path": path,
            "user_agent": request.headers.get("user-agent"),
            "content_type": request.headers.get("content-type"),
            "body": body,
        })
        if request.method == "GET" and path.startswith("/items/"):
            return self._item(path[len("/items/"):])
        if request.method == "POST" and path == "/reservations":
            return self._reserve(body)
        return httpx.Response(404, json={"error": "no such path"})

    def _fault(self, sku):
        """SKUs that are wired to fail. Returns a response, raises, or returns None."""
        if sku == "SKU-LOCKED":
            return httpx.Response(403, json={"error": "access denied"})
        if sku == "SKU-BUSY":
            return httpx.Response(429, headers={"Retry-After": "3"},
                                  json={"error": "too many requests"})
        if sku == "SKU-DOWN":
            return httpx.Response(
                503, headers={"Retry-After": "Wed, 21 Oct 2026 07:28:00 GMT"},
                json={"error": "maintenance"})
        if sku == "SKU-BROKEN":
            return httpx.Response(500, json={"error": "server fault"})
        if sku == "SKU-SLOW":
            raise httpx.ReadTimeout("simulated timeout")
        if sku == "SKU-OFFLINE":
            raise httpx.ConnectError("simulated connection failure")
        if sku == "SKU-EMPTY":
            return httpx.Response(200)
        if sku == "SKU-ODD":
            return httpx.Response(200, json={"sku": "SKU-ODD", "qty": "many"})
        return None

    def _item(self, sku):
        fault = self._fault(sku)
        if fault is not None:
            return fault
        if sku not in STOCK:
            return httpx.Response(404, json={"error": f"no item {sku}"})
        item = STOCK[sku]
        return httpx.Response(200, json={"sku": sku, "name": item["name"],
                                         "quantity": item["quantity"]})

    def _reserve(self, body):
        if not isinstance(body, dict):
            return httpx.Response(400, json={"error": "body must be a JSON object"})
        sku = body.get("sku")
        quantity = body.get("quantity")
        if (not isinstance(sku, str) or not isinstance(quantity, int)
                or isinstance(quantity, bool) or quantity < 1):
            return httpx.Response(422, json={
                "error": "sku must be a string and quantity a whole number of 1 or more"})
        fault = self._fault(sku)
        if fault is not None:
            return fault
        if sku not in STOCK:
            return httpx.Response(404, json={"error": f"no item {sku}"})
        if quantity > STOCK[sku]["quantity"]:
            return httpx.Response(422, json={
                "error": f"only {STOCK[sku]['quantity']} in stock"})
        self.reservations += 1
        return httpx.Response(201, json={
            "reservation_id": f"r-{self.reservations}", "sku": sku, "quantity": quantity})
```

A known simplification: the mock does not reduce the stock when you reserve.

### Check kit, part 2 — `check_client.py`

Copy this into the same folder too.

```python
"""Offline checks for stock_client.py. No network, no cost. Test scaffolding only."""
import httpx

import stock_client as stock
from mock_warehouse import MockWarehouse

results = []


def check(label, condition):
    results.append(bool(condition))
    print(("PASS  " if condition else "FAIL  ") + label)


def call(label, function, *args):
    """Run one client call. A client function must never raise."""
    try:
        out = function(*args)
    except Exception as exc:
        check(f"{label}: raised {type(exc).__name__}: {exc}", False)
        return {}
    if not isinstance(out, dict):
        check(f"{label}: returned {type(out).__name__}, not a dict", False)
        return {}
    return out


mock = MockWarehouse()
client = stock.build_client(httpx.MockTransport(mock.handler))

with client:
    # --- Check 1: a successful GET ---
    out = call("1 get_stock SKU-BOLT", stock.get_stock, client, "SKU-BOLT")
    seen = mock.requests[-1] if mock.requests else {}
    check("1a ok with status 200", out.get("ok") is True and out.get("status") == 200)
    check("1b data is the decoded body",
          out.get("data") == {"sku": "SKU-BOLT", "name": "M6 bolt", "quantity": 40})
    check("1c the mock saw GET /items/SKU-BOLT",
          (seen.get("method"), seen.get("path")) == ("GET", "/items/SKU-BOLT"))
    check("1d user-agent starts with stock-client/",
          str(seen.get("user_agent")).startswith("stock-client/"))

    # --- Check 2: a successful POST with a JSON body ---
    out = call("2 reserve SKU-BOLT 2", stock.reserve, client, "SKU-BOLT", 2)
    seen = mock.requests[-1] if mock.requests else {}
    check("2a ok with status 201", out.get("ok") is True and out.get("status") == 201)
    check("2b data is the reservation",
          out.get("data") == {"reservation_id": "r-1", "sku": "SKU-BOLT", "quantity": 2})
    check("2c the mock saw POST /reservations",
          (seen.get("method"), seen.get("path")) == ("POST", "/reservations"))
    check("2d the body arrived as JSON",
          seen.get("body") == {"sku": "SKU-BOLT", "quantity": 2})
    check("2e content-type says JSON",
          "application/json" in str(seen.get("content_type")))

    # --- Check 3: error statuses are classified, and never retried ---
    cases = [
        ("SKU-NOPE", 404, "fix request", None, None),
        ("SKU-LOCKED", 403, "fix request", None, None),
        ("SKU-BUSY", 429, "may retry", "3", 3),
        ("SKU-DOWN", 503, "may retry", "Wed, 21 Oct 2026 07:28:00 GMT", None),
        ("SKU-BROKEN", 500, "may retry", None, None),
    ]
    for sku, code, action, raw, seconds in cases:
        before = len(mock.requests)
        out = call(f"3 get_stock {sku}", stock.get_stock, client, sku)
        check(f"3 {sku}: kind status, status {code}, action '{action}'",
              out.get("ok") is False and out.get("kind") == "status"
              and out.get("status") == code and out.get("action") == action)
        check(f"3 {sku}: retry_after_raw is {raw!r}",
              "retry_after_raw" in out and out["retry_after_raw"] == raw)
        check(f"3 {sku}: retry_after_seconds is {seconds!r}",
              "retry_after_seconds" in out and out["retry_after_seconds"] == seconds
              and not isinstance(out["retry_after_seconds"], str))
        check(f"3 {sku}: exactly one request, no retry",
              len(mock.requests) == before + 1)

    out = call("3 reserve too many", stock.reserve, client, "SKU-BOLT", 999)
    check("3 reserve 999: status 422, action 'fix request'",
          out.get("kind") == "status" and out.get("status") == 422
          and out.get("action") == "fix request")

    # --- Check 4: no response came back ---
    before = len(mock.requests)
    out = call("4 get_stock SKU-SLOW", stock.get_stock, client, "SKU-SLOW")
    check("4a timeout: kind timeout, action 'may retry'",
          out.get("ok") is False and out.get("kind") == "timeout"
          and out.get("action") == "may retry")
    check("4b timeout: exactly one request, no retry", len(mock.requests) == before + 1)
    out = call("4 reserve SKU-OFFLINE", stock.reserve, client, "SKU-OFFLINE", 1)
    check("4c connection failure: kind network, action 'report'",
          out.get("ok") is False and out.get("kind") == "network"
          and out.get("action") == "report")

    # --- Check 5: a 2xx reply that cannot be trusted ---
    out = call("5 get_stock SKU-EMPTY", stock.get_stock, client, "SKU-EMPTY")
    check("5a empty 200 body: kind bad_reply",
          out.get("ok") is False and out.get("kind") == "bad_reply")
    out = call("5 get_stock SKU-ODD", stock.get_stock, client, "SKU-ODD")
    check("5b wrong-shaped 200 body: kind bad_reply",
          out.get("ok") is False and out.get("kind") == "bad_reply")
    check("5c the detail does not contain the reply body",
          "many" not in str(out.get("detail")))

    # --- Check 6: bad input is stopped before any request is sent ---
    before = len(mock.requests)
    bad_calls = [
        ("get_stock('../admin')", stock.get_stock, ("../admin",)),
        ("get_stock('')", stock.get_stock, ("",)),
        ("get_stock('sku-bolt')", stock.get_stock, ("sku-bolt",)),
        ("get_stock('SKU-BOLT\\n')", stock.get_stock, ("SKU-BOLT\n",)),
        ("reserve('SKU-BOLT\\n', 1)", stock.reserve, ("SKU-BOLT\n", 1)),
        ("reserve('SKU-BOLT', 0)", stock.reserve, ("SKU-BOLT", 0)),
        ("reserve('SKU-BOLT', '2')", stock.reserve, ("SKU-BOLT", "2")),
        ("reserve('SKU BOLT', 1)", stock.reserve, ("SKU BOLT", 1)),
    ]
    for label, function, args in bad_calls:
        out = call(f"6 {label}", function, client, *args)
        check(f"6 {label}: kind invalid_input, action 'fix request'",
              out.get("ok") is False and out.get("kind") == "invalid_input"
              and out.get("action") == "fix request")
    check("6 no request was sent for bad input", len(mock.requests) == before)

print()
print(f"{sum(results)} of {len(results)} checks passed")
```

Run it:

```bash
python check_client.py
```

Your own trace lines (R6) will be mixed in with the `PASS` and `FAIL` lines. That is expected.

**Pass mark:** the last line says every check passed, and no line starts with `FAIL`. Reading a failure:

- `raised ...` in a label means an exception escaped your function. The label names it.
- `2e` failing while `2d` passes means the body arrived but the `Content-Type` did not say JSON. Compare with what you wrote down in lab step 2. If lab step 2 showed that `json=` does not set that header, your httpx differs from the 0.28.1 source: treat 2e as informational and note it.
- `exactly one request` failing means your code sent the request more than once.
- `no request was sent for bad input` failing means a bad value reached the mock.

### Check 2 — your own tests

```bash
pytest -q
```

Expected: at least three tests, all passing.

### Check 3 — read the script output

```bash
python stock_client.py
```

Expected: one trace line per call and four printed result dictionaries. `SKU-BOLT` is `ok`. `SKU-BUSY` has `status` 429 and `retry_after_seconds` 3. `SKU-SLOW` is a timeout. The reservation is `ok` with status 201. No headers and no bodies in the trace lines.

---

## Part B (added 2026-11, deepening) — an async feed client: paging, safe retries, streaming and a deadline

Part A is blocking, never retries and never streams. Part B is a **second, separate file**. It needs **Python 3.11 or later** (`asyncio.timeout`) and the async material from topic 1.4. Do Part A first. Part B uses ideas from lab steps 11 to 17.

**Time:** about 90 minutes. **Cost:** none. Everything runs against an in-process mock. No account, no key, no network. All data is synthetic, and the host `feed.local` is made up.

### Goal

Write `feed_client.py`: the client an agent tool would use for three jobs against a feed service. It reads a long list in pages, places an order without ever creating it twice, and reads an answer that arrives as a stream. Every function returns a small dictionary and never raises. This time the client **may retry**, but only where the rules in lesson 3.12 say it is safe, and never with `time.sleep` (waiting and backoff are topic 2.4).

### The mock API (Part B) (added 2026-11, deepening)

| Request | Reply |
|---|---|
| `GET /items` (and `?page=2`, `?page=3`) | `200` with a JSON list. Pages 1 and 2 carry a `Link` header with `rel="next"`. Page 3 has none. Pages hold items `1-2`, `3-4` and `5`. |
| `GET /loop` | `200` with a one-item list and a `Link` header that points at `/loop` again, for ever |
| `GET /items-down` | `503` with `Retry-After: 1` |
| `POST /orders` with JSON `{"sku": ..., "quantity": ...}` and an `Idempotency-Key` header | `201` with `{"order_id": <int>, "sku": "..."}`. A repeat of a known key never creates a second order. No key gives `400`. |
| `GET /stream/ok` | `200`, `text/event-stream`: a comment line, `message_start`, `ping`, two `content_block_delta` events (`"Hel"`, `"lo"`), one event name the client has never heard of, then `message_stop` |
| `GET /stream/error` | `200`, then `message_start`, one delta (`"Hel"`), then an `error` event of type `overloaded_error` |
| `GET /stream/cut` | `200`, then `message_start`, one delta (`"Hel"`), and the stream ends with no `message_stop` |
| `GET /stream/slow` | waits ten seconds, then behaves like `/stream/ok` |
| `GET /stream/denied` | `401` |

Order SKUs wired to misbehave:

| SKU | What the mock does |
|---|---|
| `A1`, `B2` or any other | creates the order, replies `201` |
| `LOST-REPLY`, `LOST-REPLY-2` | on the **first** call for that SKU: creates the order, then raises `httpx.ReadTimeout`. Later calls succeed. |
| `OFFLINE-ONCE` | on the first call: raises `httpx.ConnectError` and creates **nothing**. Later calls succeed. |
| `BUSY-ONCE` | on the first call: `429` with `Retry-After: 2`, nothing created. Later calls succeed. |
| `BADREQ` | `422` always |
| `DOWN` | `503` with `Retry-After: 1` always, nothing created |

The stream data payloads are invented and simpler than the real Claude ones. Only the event names copy the real API's (lesson 3.17).

### Requirements

**B1. Names.** `feed_client.py` must expose these, because the check script imports them.

| Name | What it is |
|---|---|
| `build_client(transport, log)` | Returns one `httpx.AsyncClient` on that transport, with `base_url` `http://feed.local`, `timeout=httpx.Timeout(5.0, connect=2.0)`, an explicit `httpx.Limits(max_connections=10, max_keepalive_connections=5)`, and one response event hook (B6). `log` is a list the hook appends to. |
| `async collect(client, path, max_pages=5)` | Follows `Link rel="next"` from `path` and returns every item. |
| `async place_order(client, sku, quantity, max_attempts=3)` | Posts the order with an `Idempotency-Key`, retrying where safe. |
| `async read_answer(client, path, deadline=2.0)` | Reads an event stream and returns the joined text. |

`client` is passed in. Do not create a client inside the functions.

**B2. Results.** Each call returns exactly one of these shapes.

`collect`:

| Outcome | Dictionary |
|---|---|
| all pages read | `{"ok": True, "items": [...], "pages": n}` |
| another page still announced after `max_pages` pages | `{"ok": False, "kind": "too_many_pages", "pages": max_pages}` |
| a failure | the failure shapes below, plus `"pages": <pages read so far>` |
| a 2xx whose body is not a JSON list | `{"ok": False, "kind": "bad_reply", "action": "report", "pages": <n>}` |

Failure shapes (used by `collect` and `place_order`; `place_order` adds `"attempts"`):

| Outcome | Dictionary |
|---|---|
| error status | `{"ok": False, "kind": "status", "status": code, "action": ..., "retry_after_seconds": <int or None>}` with `action` `"may retry"` for 429 and 5xx and `"fix request"` otherwise |
| timeout | `{"ok": False, "kind": "timeout", "action": "may retry"}` |
| `httpx.ConnectError` | `{"ok": False, "kind": "network", "action": "may retry"}` |
| any other request failure | `{"ok": False, "kind": "network", "action": "report"}` |

`place_order` success: `{"ok": True, "status": 201, "data": <body>, "attempts": n}`.

`read_answer`:

| Outcome | Dictionary |
|---|---|
| `message_stop` reached | `{"ok": True, "text": "<all delta texts joined>"}` |
| an `error` event arrives | `{"ok": False, "kind": "stream_error", "error_type": "<the error's type>", "partial": "<text so far>"}` |
| the stream ends without `message_stop` | `{"ok": False, "kind": "truncated", "partial": "<text so far>"}` |
| the total deadline passes | `{"ok": False, "kind": "deadline"}` |
| an error status before the stream | the `status` failure shape above |

**B3. Retry rules for `place_order`.**

- Make **one** key (`uuid.uuid4()` as a string) per call, **before** the attempts loop. Send it as `Idempotency-Key` on every attempt.
- Retry (up to `max_attempts` attempts in total) after a timeout, a `ConnectError`, a 429 or a 5xx. Do not retry any other 4xx. Do not retry a `bad_reply`.
- No `time.sleep`. Return `retry_after_seconds` in the failure so the caller could wait.
- `attempts` in the result is the number of requests actually sent.
- Why a key is needed before you may retry a `POST` after a timeout: write it in one sentence as a comment above the loop.

**B4. Paging rules for `collect`.** Stop when there is no `next` link, or when `max_pages` pages were read and a further page is still announced. The URL comes from the `Link` header (`r.links`). A cap is part of the design (lesson mistake 24).

**B5. Stream rules for `read_answer`.**

- Parse the lines yourself in a small helper (learning only; lesson 3.17). Skip comment lines, `ping`, `message_start` and any event name you do not know. A blank line ends a message.
- Call `raise_for_status()` before reading, and handle every event: `error` is raised by **you**, because the status was 200.
- The whole read, from opening the stream to the last line, sits inside `asyncio.timeout(deadline)`. Catch `TimeoutError` **outside** that block. An `httpx` timeout and the deadline are different exceptions and must give different results.
- Use `async with client.stream(...)`, so the response is always closed.

**B6. The hook.** A response hook appends `{"method": ..., "path": ..., "status": ..., "request_id": ...}` to `log` for every reply. The `request_id` is the value of the `request-id` response header. The hook is an `async def` (lesson mistake 27). It records nothing else: no headers dict, no body.

**B7. Two tests of your own.** Create `test_feed_client.py` with at least two `pytest` tests. Each builds its **own** handler and `httpx.MockTransport` and runs the async code with `asyncio.run(...)`. Do not import `MockFeed`. Cover at least: a retry that reuses one key, and one of `too_many_pages`, `stream_error` or `truncated`.

### Constraints

- Standard library, `httpx`, `pytest`. (No `httpx-sse`, no `pytest-asyncio`.)
- No `time.sleep`, no `asyncio.sleep` in `feed_client.py`.
- A retry loop is allowed **only** inside `place_order`. `collect` and `read_answer` never retry.
- No `except Exception`, no bare `except`. If you use `except httpx.HTTPError`, pass the exception to **one** classifier that tests the narrow classes in the right order.
- No secrets, no real network. Python 3.11 or later.

### How to check Part B

**Check kit, part 1 — `mock_feed.py`.** Test scaffolding. Copy it next to `feed_client.py`.

```python
"""Mock feed API. Synthetic data. Test scaffolding only."""
import asyncio
import json
from urllib.parse import parse_qs, urlsplit

import httpx

PAGES = {"1": [{"id": 1}, {"id": 2}], "2": [{"id": 3}, {"id": 4}], "3": [{"id": 5}]}


def sse(*events):
    return "".join(f"event: {n}\ndata: {json.dumps(d)}\n\n" for n, d in events).encode()


START = ("message_start", {"n": 0})
STOP = ("message_stop", {})
ERROR = ("error", {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}})


def delta(text):
    return ("content_block_delta", {"text": text})


STREAMS = {
    "ok": b": keep-alive\n\n" + sse(START, ("ping", {}), delta("Hel"),
                                     ("brand_new_event", {"x": 1}), delta("lo"), STOP),
    "error": sse(START, delta("Hel"), ERROR),
    "cut": sse(START, delta("Hel")),
}
STREAMS["slow"] = STREAMS["ok"]


class MockFeed:
    def __init__(self):
        self.requests = []      # one record per request received
        self.orders = {}        # idempotency key -> order: one entry per real order
        self.order_calls = {}   # sku -> number of POST /orders calls so far

    async def handler(self, request):
        path = request.url.path
        body = None
        if request.content:
            try:
                body = json.loads(request.content)
            except json.JSONDecodeError:
                body = "<not JSON>"
        self.requests.append({"method": request.method, "path": path,
                              "key": request.headers.get("idempotency-key"), "body": body})
        number = len(self.requests)
        response = await self._route(request, path, body)
        response.headers["request-id"] = f"req_{number}"
        return response

    async def _route(self, request, path, body):
        if request.method == "GET" and path == "/items":
            query = parse_qs(urlsplit(str(request.url)).query)
            page = query.get("page", ["1"])[0]
            if page not in PAGES:
                return httpx.Response(404, json={"error": "no such page"})
            headers = {}
            following = str(int(page) + 1)
            if following in PAGES:
                headers["Link"] = f'<http://feed.local/items?page={following}>; rel="next"'
            return httpx.Response(200, json=PAGES[page], headers=headers)
        if request.method == "GET" and path == "/loop":
            return httpx.Response(200, json=[{"id": 0}],
                                  headers={"Link": '<http://feed.local/loop>; rel="next"'})
        if request.method == "GET" and path == "/items-down":
            return httpx.Response(503, headers={"Retry-After": "1"},
                                  json={"error": "maintenance"})
        if request.method == "POST" and path == "/orders":
            return self._order(request, body)
        if request.method == "GET" and path.startswith("/stream/"):
            return await self._stream(path[len("/stream/"):])
        return httpx.Response(404, json={"error": "no such path"})

    def _order(self, request, body):
        key = request.headers.get("idempotency-key")
        if key is None:
            return httpx.Response(400, json={"error": "Idempotency-Key required"})
        sku = body.get("sku") if isinstance(body, dict) else None
        n = self.order_calls[sku] = self.order_calls.get(sku, 0) + 1
        if sku == "OFFLINE-ONCE" and n == 1:
            raise httpx.ConnectError("simulated connection failure")
        if sku == "BADREQ":
            return httpx.Response(422, json={"error": "bad order"})
        if sku == "DOWN":
            return httpx.Response(503, headers={"Retry-After": "1"},
                                  json={"error": "maintenance"})
        if sku == "BUSY-ONCE" and n == 1:
            return httpx.Response(429, headers={"Retry-After": "2"},
                                  json={"error": "slow down"})
        if key not in self.orders:            # a known key never creates a second order
            self.orders[key] = {"order_id": len(self.orders) + 1, "sku": sku}
        if str(sku).startswith("LOST-REPLY") and n == 1:
            raise httpx.ReadTimeout("simulated lost reply")   # the work is done, the reply is lost
        return httpx.Response(201, json=self.orders[key])

    async def _stream(self, name):
        if name == "denied":
            return httpx.Response(401, headers={"WWW-Authenticate": "Bearer"},
                                  json={"error": "unauthenticated"})
        if name == "slow":
            await asyncio.sleep(10)
        if name not in STREAMS:
            return httpx.Response(404, json={"error": "no such stream"})
        return httpx.Response(200, headers={"content-type": "text/event-stream"},
                              content=STREAMS[name])
```

**Check kit, part 2 — `check_feed.py`.**

```python
"""Offline checks for feed_client.py (Part B). No network, no cost. Test scaffolding only."""
import asyncio
import time

import httpx

import feed_client as feed
from mock_feed import MockFeed

results = []


def check(label, condition):
    results.append(bool(condition))
    print(("PASS  " if condition else "FAIL  ") + label)


async def call(label, function, *args, **kwargs):
    """Run one client call. A client function must never raise."""
    try:
        out = await function(*args, **kwargs)
    except Exception as exc:
        check(f"{label}: raised {type(exc).__name__}: {exc}", False)
        return {}
    if not isinstance(out, dict):
        check(f"{label}: returned {type(out).__name__}, not a dict", False)
        return {}
    return out


def posts(mock, sku):
    return [r for r in mock.requests if r["method"] == "POST" and r["path"] == "/orders"
            and isinstance(r["body"], dict) and r["body"].get("sku") == sku]


def orders_for(mock, sku):
    return [o for o in mock.orders.values() if o["sku"] == sku]


def same_key(mock, sku):
    keys = [r["key"] for r in posts(mock, sku)]
    return len(keys) > 0 and all(isinstance(k, str) and k for k in keys) and len(set(keys)) == 1


async def main():
    mock = MockFeed()
    log = []
    async with feed.build_client(httpx.MockTransport(mock.handler), log) as client:
        # --- Check 0: the client is set up on purpose ---
        check("0a timeout is 5 s with 2 s to connect",
              client.timeout.read == 5.0 and client.timeout.connect == 2.0)
        hooks = client.event_hooks.get("response", [])
        check("0b one response hook, and it is an async function",
              len(hooks) == 1 and asyncio.iscoroutinefunction(hooks[0]))

        # --- Check 1: paging ---
        out = await call("1 collect /items", feed.collect, client, "/items")
        check("1a all five items, in order",
              out.get("ok") is True and out.get("items") == [{"id": i} for i in range(1, 6)])
        check("1b pages is 3 and exactly 3 requests were sent",
              out.get("pages") == 3 and len(mock.requests) == 3)
        check("1c the hook logged method, path, status and request id and nothing else",
              [e.get("request_id") for e in log] == ["req_1", "req_2", "req_3"]
              and all(set(e) == {"method", "path", "status", "request_id"} for e in log)
              and all(e["method"] == "GET" and e["path"] == "/items" and e["status"] == 200
                      for e in log))

        before = len(mock.requests)
        out = await call("1 collect /loop", feed.collect, client, "/loop", 3)
        check("1d a server that never stops: kind too_many_pages after 3 pages",
              out.get("ok") is False and out.get("kind") == "too_many_pages"
              and out.get("pages") == 3)
        check("1e exactly 3 requests were sent for /loop", len(mock.requests) == before + 3)

        out = await call("1 collect /items cap 3", feed.collect, client, "/items", 3)
        check("1f a cap equal to the real page count is still ok",
              out.get("ok") is True and out.get("pages") == 3)

        before = len(mock.requests)
        out = await call("1 collect /items-down", feed.collect, client, "/items-down")
        check("1g 503: kind status, may retry, retry_after_seconds 1, pages 0",
              out.get("kind") == "status" and out.get("status") == 503
              and out.get("action") == "may retry" and out.get("retry_after_seconds") == 1
              and out.get("pages") == 0)
        check("1h collect does not retry: exactly one request", len(mock.requests) == before + 1)

        # --- Check 2: orders and idempotency ---
        out = await call("2 place_order A1", feed.place_order, client, "A1", 1)
        check("2a plain success: ok, 201, one attempt",
              out.get("ok") is True and out.get("status") == 201 and out.get("attempts") == 1
              and isinstance(out.get("data"), dict) and out["data"].get("sku") == "A1")
        check("2b the request carried an Idempotency-Key", same_key(mock, "A1"))
        out = await call("2 place_order A1 again", feed.place_order, client, "A1", 1)
        check("2c a second logical order gets a different key and is a second order",
              len({r["key"] for r in posts(mock, "A1")}) == 2 and len(orders_for(mock, "A1")) == 2)

        out = await call("2 place_order LOST-REPLY", feed.place_order, client, "LOST-REPLY", 1)
        check("2d lost reply: retried, ok on attempt 2",
              out.get("ok") is True and out.get("attempts") == 2)
        check("2e the retry reused the same key and made exactly one order",
              len(posts(mock, "LOST-REPLY")) == 2 and same_key(mock, "LOST-REPLY")
              and len(orders_for(mock, "LOST-REPLY")) == 1)

        out = await call("2 place_order OFFLINE-ONCE", feed.place_order, client, "OFFLINE-ONCE", 1)
        check("2f connection error: retried, ok on attempt 2, same key, one order",
              out.get("ok") is True and out.get("attempts") == 2
              and same_key(mock, "OFFLINE-ONCE") and len(orders_for(mock, "OFFLINE-ONCE")) == 1)

        out = await call("2 place_order BUSY-ONCE", feed.place_order, client, "BUSY-ONCE", 1)
        check("2g 429 then success: ok on attempt 2",
              out.get("ok") is True and out.get("attempts") == 2
              and len(orders_for(mock, "BUSY-ONCE")) == 1)

        out = await call("2 place_order BADREQ", feed.place_order, client, "BADREQ", 1)
        check("2h 422: kind status, fix request, one attempt, not retried",
              out.get("ok") is False and out.get("kind") == "status"
              and out.get("status") == 422 and out.get("action") == "fix request"
              and out.get("attempts") == 1 and len(posts(mock, "BADREQ")) == 1)

        out = await call("2 place_order DOWN", feed.place_order, client, "DOWN", 1)
        check("2i always 503: gives up after 3 attempts with the last failure",
              out.get("ok") is False and out.get("kind") == "status"
              and out.get("status") == 503 and out.get("action") == "may retry"
              and out.get("attempts") == 3 and out.get("retry_after_seconds") == 1)
        check("2j all 3 attempts used one key, and nothing was created",
              len(posts(mock, "DOWN")) == 3 and same_key(mock, "DOWN")
              and len(orders_for(mock, "DOWN")) == 0)

        out = await call("2 place_order LOST-REPLY-2 once", feed.place_order, client,
                         "LOST-REPLY-2", 1, max_attempts=1)
        check("2k max_attempts=1: the timeout is reported, kind timeout, one attempt",
              out.get("ok") is False and out.get("kind") == "timeout"
              and out.get("attempts") == 1 and len(posts(mock, "LOST-REPLY-2")) == 1)

        # --- Check 3: five orders at once on one shared client ---
        replies = await asyncio.gather(*(feed.place_order(client, "B2", 1) for _ in range(5)))
        check("3a five concurrent orders all ok",
              all(isinstance(x, dict) and x.get("ok") is True for x in replies))
        check("3b five different keys and five orders",
              len({r["key"] for r in posts(mock, "B2")}) == 5 and len(orders_for(mock, "B2")) == 5)

        # --- Check 4: streams ---
        out = await call("4 /stream/ok", feed.read_answer, client, "/stream/ok")
        check("4a comment, ping and an unknown event are skipped: text Hello",
              out == {"ok": True, "text": "Hello"})
        out = await call("4 /stream/error", feed.read_answer, client, "/stream/error")
        check("4b an error event after a 200 is reported, with the partial text",
              out == {"ok": False, "kind": "stream_error",
                      "error_type": "overloaded_error", "partial": "Hel"})
        out = await call("4 /stream/cut", feed.read_answer, client, "/stream/cut")
        check("4c a stream with no message_stop is truncated",
              out == {"ok": False, "kind": "truncated", "partial": "Hel"})
        out = await call("4 /stream/denied", feed.read_answer, client, "/stream/denied")
        check("4d 401 before the stream: kind status, fix request",
              out.get("ok") is False and out.get("kind") == "status"
              and out.get("status") == 401 and out.get("action") == "fix request")
        started = time.perf_counter()
        out = await call("4 /stream/slow", feed.read_answer, client, "/stream/slow", 0.3)
        took = time.perf_counter() - started
        check("4e the total deadline fires: kind deadline", out == {"ok": False, "kind": "deadline"})
        check("4f ... in well under the mock's 10 seconds", took < 3.0)


asyncio.run(main())
print()
print(f"{sum(results)} of {len(results)} checks passed")
```

Run it:

```bash
python check_feed.py
```

**Pass mark:** the last line says every check passed, and no line starts with `FAIL`. Reading a failure:

- `raised ...` means an exception escaped. The label names it. A `TimeoutError` here means the deadline leaked out of `read_answer`.
- `2e` or `2f` failing while the attempt counts pass means a new key was made per attempt (lesson mistake 16).
- `1d` or `1e` failing means the page cap is missing or off by one.
- `4a` failing with a `KeyError` or `JSONDecodeError` often means an unknown or empty event crashed your parser (lesson mistake 22).
- `0b` failing means the hook is a plain function. On an `AsyncClient` it must be `async def`.
- `4e` hanging for ten seconds means the deadline does not wrap the whole stream read.

Then run your own tests:

```bash
pytest -q
```

Expected: Part A's tests and at least two Part B tests, all passing.

**What this check kit cannot show.** The mock has no real pool, no TLS, no HTTP/2, no proxy, and it does not apply `httpx`'s per-phase timeouts (observed in the content team's check run, not documented). The deadline works here because the mock sleeps inside the handler. A real server that trickles bytes is not simulated. Say so in your notes.

### Then grade yourself

Open `rubric.md` and grade both parts. After that, read `solution.md` and compare.

Keep `stock_client.py` and `feed_client.py`. Topic 2.4 adds retries with waits on top of exactly this kind of classification.
