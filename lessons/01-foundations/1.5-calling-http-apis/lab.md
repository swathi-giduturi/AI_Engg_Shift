Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.5 Guided lab — the ticket client, one step at a time

**What you build:** the lesson's ticket client, grown from one request into a client that tells six outcomes apart. Then you break it on purpose, and you answer the questions the lesson left open by running the code yourself.

**Time:** about 60 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost:** none. No account, no API key, no network. The "API" is a function inside your own Python process (`httpx.MockTransport`).

**Keep a notes file.** Several steps say "write down what you see". The lesson could not confirm those facts from the docs, so your own run is the evidence. Create `notes.md` in your work folder and copy the findings table from the Finish section into it now.

---

## Step 0 — Setup

**Do this**

1. Check your Python version.

   ```bash
   python3 --version
   ```

   `httpx` needs Python 3.10 or later (corrected 2026-11-27: the lesson's setup note says the 0.29.0 changelog raised the minimum to 3.10). Step 9 uses `jsonschema` from topic 1.3, which also needs 3.10 or later. **Step 17 and exercise Part B use `asyncio.timeout()`, which needs Python 3.11 or later.** If you have 3.10, do steps 1 to 16 and 18 to 20 and read step 17 only.

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the two packages.

   ```bash
   pip install httpx jsonschema
   pip show httpx
   ```

4. Environment variables: **none are needed for steps 1 to 9 or 11 to 20.** Step 10 (optional) sets one harmless variable named `TESTING` for a single command. There is no secret anywhere in this lab. The tokens in steps 13 and 14 (`old-token`, `new-token`, `test-token`) are fake strings that only the mock understands.

**You should see:** an install that finishes without errors. `pip show httpx` should report 0.28.1 or 0.29.0, the stable releases recorded in resources.md. Write the number in your notes: the content team's check run used 0.29.0, and some behaviour (step 1, `.elapsed`) differs from what the lesson first expected. If it shows a `1.0.dev` pre-release, uninstall it and install again without any `--pre` flag.

**Why:** `httpx` is below version 1.0 and a 1.0 pre-release exists. This lab was written against the stable line.

**Added 2026-11 (deepening).** Steps 11 to 20 cover the deepening material in lesson sections 3.11 to 3.21. **Cost: none.** Every one of them runs against an in-process mock, with no network, no account and no API key. Steps 11 to 18 each use their own small file, so they do not disturb `ticket_client.py`. Two things a mock cannot show are said out loud where they matter: real timeouts and real pool limits.

---

## Step 1 — One request, and the three parts of the response

**Do this.** Create `ticket_client.py` with this content.

```python
import time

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

# ---- experiment area: each step replaces everything below this line ----

with httpx.Client(transport=transport, base_url="http://mock.local",
                  timeout=5.0) as client:
    started = time.perf_counter()
    r = client.post("/tickets", json={"title": "Printer is down"})
    took = time.perf_counter() - started
    print("status_code:", r.status_code, type(r.status_code))
    print("reason_phrase:", r.reason_phrase)
    print("is it 200 OK?", r.status_code == httpx.codes.OK)
    print("headers:", r.headers)
    print("Content-Type:", r.headers.get("Content-Type"))
    print("content-type:", r.headers.get("content-type"))
    print("text:", repr(r.text))
    print("json():", r.json(), type(r.json()))
    print("took under one second (timed by us):", took < 1.0)
    try:
        print("r.elapsed:", r.elapsed.total_seconds())
    except RuntimeError as exc:
        print("r.elapsed raised RuntimeError:", exc)
```

Run it:

```bash
python ticket_client.py
```

**You should see**

- `status_code: 201 <class 'int'>`.
- A reason phrase. Write it in your notes.
- `is it 200 OK? False`. The request succeeded, but 201 is not 200.
- The two `Content-Type` lines print the same value, whatever that value is. Write the value in your notes.
- `text:` shows the body as a string. `json():` shows the same data as a Python `dict`.
- `took under one second (timed by us): True`. This number comes from `time.perf_counter()`, plain Python, so it works on every httpx version.
- The last line depends on your httpx version, and **writing down which one you got is the point of the step.** On 0.29.0 the content team's check run saw `r.elapsed raised RuntimeError: '.elapsed' may only be accessed after the response has been read or closed.` (code-check.md, failure F1). On 0.28.1 the lesson expected a small number of seconds, but that was not tested. Either result is fine. If you get the `RuntimeError`, do not read `r.elapsed` straight after a call in later steps or in the exercise: time the call yourself.

**Why**

- A response has three parts: status code, headers, body. `r.status_code`, `r.headers` and `r.json()` read them.
- Header lookup ignores upper and lower case, so both spellings work.
- `r.text` is a `str`. `r.json()` decodes that text into Python data (topic 1.3: JSON is text until you parse it).
- 201 is in the 200-299 class, so it is a success. Comparing against one exact code misses the other success codes.
- Nothing left your machine. `base_url` uses a made-up host, and the mock transport called `handler` directly.
- `.elapsed` is "the time between sending the request and closing the response" (API page). On some versions it is only available once the response has been read or closed, so a stopwatch of your own is the portable way to measure a call.

**If it fails:** `httpx.Response(status, headers={...})` appears in the transports page's redirect example (resources.md, fact 24), so `headers=` should work. If you still get a `TypeError` that mentions `headers`, check your httpx version with `pip show httpx`.

---

## Step 2 — See what the server receives

**Do this.** Add these lines at the very top of `handler`, above `path = ...`.

```python
    print("  [server] method:", request.method)
    print("  [server] url:", request.url)
    print("  [server] user-agent:", request.headers.get("user-agent"))
    print("  [server] content-type:", request.headers.get("content-type"))
    print("  [server] body:", request.content)
```

The httpx API page (https://www.python-httpx.org/api/, resources.md fact 27) documents `Request.method`, `Request.url`, `Request.headers`, `Request.content` and `URL.path`. So these lines should work. Your run is a check of that, not the only evidence. If one raises `AttributeError`, your httpx version differs from the page: delete that line, note it, and re-read the API page.

Replace the experiment area with:

```python
with httpx.Client(transport=transport, base_url="http://mock.local",
                  timeout=5.0) as client:
    r = client.post("/tickets", json={"title": "Printer is down"},
                    headers={"user-agent": "ticket-client/0.1"},
                    params={"page": 2})
    print(r.status_code)
```

Run it.

**You should see:** five `[server]` lines, then `201`. The method is `POST`. The URL starts with `http://mock.local/tickets` and carries the query parameter. The user-agent is `ticket-client/0.1`. The body is your dict written out as JSON.

**Write down** the `[server] content-type:` value. The user docs do not say whether `json=` sets the `Content-Type` request header. The httpx 0.28.1 source says it does, with `application/json` (resources.md, fact 25), but the content team did not run it. Your output is the first real run. The exercise's check 2e depends on this result.

**Why:** a request is a method, a URL (with optional query parameters), headers and a body. `json=` turned your dict into the body. `headers=` added one header. `params=` added to the URL. `base_url` was prepended to the path.

**Then remove** the five `print` lines from `handler`.

---

## Step 3 — An error status is not an exception, until you ask

**Do this.** Replace the experiment area with:

```python
with httpx.Client(transport=transport, base_url="http://mock.local",
                  timeout=5.0) as client:
    r = client.post("/broken", json={"title": "Printer is down"})
    print("no exception so far. status:", r.status_code, "body:", r.json())

    try:
        r.raise_for_status()
    except httpx.HTTPStatusError as exc:
        print("raised:", exc)
        print("status from the exception:", exc.response.status_code)
        print("url from the exception:", exc.request.url)

    data = client.post("/tickets", json={"title": "x"}).raise_for_status().json()
    print("chained:", data)
```

Run it.

**You should see**

- `no exception so far. status: 500 body: {'error': 'server fault'}`.
- A `raised:` line with a message that names the status and the URL. The lesson shows one example wording for a 404. Yours may be worded differently.
- `status from the exception: 500` and the URL.
- `chained: {'id': 1, 'title': 'Printer is down'}`.

**Why:** when a server answers 500, the HTTP exchange itself worked, so `httpx` hands you a normal response. Only `raise_for_status()` turns the bad status into `httpx.HTTPStatusError`. That exception carries `.response` and `.request`, so nothing is lost. For a 2xx reply `raise_for_status()` returns the response, which is why the chain works.

---

## Step 4 — The full client: six outcomes in one run

**Do this.** Replace the experiment area with the lesson's client.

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

Run it.

**You should see** six lines. This is the intended output:

```text
/tickets {'ok': True, 'status': 201, 'data': {'id': 1, 'title': 'Printer is down'}}
/invalid {'ok': False, 'kind': 'status', 'status': 422, 'action': 'fix request', 'retry_after': None}
/busy {'ok': False, 'kind': 'status', 'status': 429, 'action': 'may retry', 'retry_after': '2'}
/broken {'ok': False, 'kind': 'status', 'status': 500, 'action': 'may retry', 'retry_after': None}
/slow {'ok': False, 'kind': 'timeout', 'action': 'may retry'}
/nowhere {'ok': False, 'kind': 'status', 'status': 404, 'action': 'fix request', 'retry_after': None}
```

**Write down** whether the `/slow` line appeared as shown. A handler that raises `httpx.ReadTimeout` is read from the httpx 0.28.1 source (resources.md, fact 26), not from a run. Your output is the first real run. The exercise and the debug task depend on this result, so if `/slow` does not behave as shown, stop and check the docs before you go on. If the run stops with a `TypeError` on the `raise` line, read the message: it tells you which argument is missing. Note it, fix the line, and run again.

**Why**

- 422 and 404 are client errors: the request is the problem, so "fix request".
- 429 is a client error too, but waiting helps, so "may retry". The `Retry-After` value is `'2'`, a string, because headers are text.
- 500 is a server error, so "may retry".
- `/slow` never produced a response. `httpx` raised by itself and the first `except` caught it.
- `retry_after` is `None` when the header is absent, because `.get(...)` returns `None`.
- The client only classifies and reports. It does not retry. Retries are topic 2.4.

---

## Step 5 — Break the `except` order

**Do this.** Cut the two-line `except httpx.RequestError:` block and paste it above `except httpx.TimeoutException:`. Run it.

**You should see:** the `/slow` line changes to `{'ok': False, 'kind': 'network', 'action': 'report'}`. The other five lines stay the same.

**Why:** `TimeoutException` is a child of `TransportError`, which is a child of `RequestError`. Python uses the first `except` that matches, so the parent class caught the timeout and the timeout branch never ran. A caller would now report a timeout as a network fault and not consider a retry. `HTTPStatusError` is not under `RequestError`, so the status lines did not change.

**Then restore** the original order: `TimeoutException`, `HTTPStatusError`, `RequestError`.

---

## Step 6 — Remove `raise_for_status()`

**Do this.** Put a `#` in front of the `r.raise_for_status()` line. Run it.

**You should see:** every line except `/slow` now starts with `{'ok': True, ...`. For example:

```text
/broken {'ok': True, 'status': 500, 'data': {'error': 'server fault'}}
```

**Why:** without the call, an error reply is a normal response and flows on as data. The `except httpx.HTTPStatusError` block is still in the file, but nothing raises that exception, so it never runs. In a larger program this shows up later as a `KeyError` on a field that an error body does not have. `/slow` is unchanged because a timeout raises by itself.

**Then restore** the line and run once more to confirm the six lines from step 4.

---

## Step 7 — The timeout family, and how a timeout is set

**Do this**

1. Change the timeout branch of `create_ticket` so that it reports the exact class:

   ```python
       except httpx.TimeoutException as exc:
           return {"ok": False, "kind": "timeout", "action": "may retry",
                   "type": type(exc).__name__}
   ```

2. Run it. Then, in `handler`, change the `/slow` line three times, running after each change:

   ```python
           raise httpx.ConnectTimeout("simulated timeout")
   ```

   ```python
           raise httpx.PoolTimeout("simulated timeout")
   ```

   ```python
           raise httpx.ConnectError("simulated connection failure")
   ```

3. Add these two lines at the end of the file and run once more:

   ```python
   print(httpx.Timeout(10.0, connect=60.0))
   print(httpx.Timeout(5.0))
   ```

**You should see**

- With `ReadTimeout`, `ConnectTimeout` and `PoolTimeout`: `kind` stays `timeout`, and `type` names the exact class.
- With `ConnectError`: `{'ok': False, 'kind': 'network', 'action': 'report'}`.
- Two printed timeout objects. The first should show four values, with connect different from the other three. Write down what is printed.

**Why**

- One `except httpx.TimeoutException` catches all four timeout types, because they are its children. `ConnectError` is under `NetworkError`, a different branch, so it falls through to `except httpx.RequestError`.
- There are four timeouts, one per phase: connect, write, read, pool. `httpx.Timeout(10.0, connect=60.0)` means 10 seconds everywhere except 60 seconds to connect.
- Each one is a limit on waiting in that phase, not on the whole request.
- Your client sets `timeout=5.0` on the `Client`. A request can override it with its own `timeout=` argument. Never use `timeout=None`: that switches timeouts off.

**What this step cannot show:** real waiting. With a mock transport the timeout is simulated. Nothing waits 5 seconds. You have proved your code handles the exception, not that it behaves well against a slow real server.

**Then restore** `raise httpx.ReadTimeout("simulated timeout")` and delete the two `print(httpx.Timeout(...))` lines.

---

## Step 8 — Answer three open questions by running code

The lesson left three things unconfirmed. Find them out now.

**Do this.** Add three paths to `handler`, above the final `return httpx.Response(404, ...)` line:

```python
    if path == "/moved":
        return httpx.Response(302, headers={"Location": "/tickets"})
    if path == "/empty":
        return httpx.Response(204)
    if path == "/blank":
        return httpx.Response(200)
```

Add this to the end of the file:

```python
def probe(client, path):
    r = client.get(path)
    print(path, "-> status:", r.status_code, "text:", repr(r.text))
    try:
        r.raise_for_status()
        print("   raise_for_status(): no exception")
    except Exception as exc:
        print("   raise_for_status() raised:", type(exc).__name__)
    try:
        print("   json():", r.json())
    except Exception as exc:
        print("   json() raised:", type(exc).__module__, type(exc).__name__,
              "| is a ValueError:", isinstance(exc, ValueError))


with httpx.Client(transport=transport, base_url="http://mock.local",
                  timeout=5.0) as client:
    for path in ["/moved", "/empty", "/blank"]:
        probe(client, path)
```

`except Exception` is used here only because the purpose is to discover which exception arrives. Do not write it in a real client.

Run it.

**You should see**

- `/moved -> status: 302`. This part is certain: `httpx` does not follow redirects by default (`follow_redirects` defaults to `False`), so you get the 302 itself, not the 201 from `/tickets`.
- For `/moved`, a named exception from `raise_for_status()`. The content team's check run on httpx 0.29.0 (2026-11-27, code-check.md row 11) saw `HTTPStatusError` for the 302. Your run confirms this on your own version. Write down what you see.
- `/empty -> status: 204` and `/blank -> status: 200`, both with `text: ''`.
- For both, a line saying what `json()` did. The same check run saw `json.decoder.JSONDecodeError` (a `ValueError`) for the empty bodies. Your run confirms this on your own version. Write down the module, the class name and whether it is a `ValueError`.

**Why**

- A 3xx reply is neither a success nor a 4xx or 5xx. Your code must not assume which way `raise_for_status()` treats it.
- 204 means "no content to send". There is nothing to decode. Check the status before you call `r.json()`.
- A 200 does not promise a JSON body. `/blank` is a success with an empty body.

---

## Step 9 — Guard the body and validate it

Now make the success path safe, using topic 1.3.

**Do this**

1. Add these imports at the top of the file:

   ```python
   import json

   from jsonschema import Draft202012Validator
   ```

2. Add one more path to `handler`, above the final 404 line:

   ```python
       if path == "/odd":
           return httpx.Response(200, json={"id": "one"})
   ```

3. Add the schema and validator just below `transport = httpx.MockTransport(handler)`:

   ```python
   TICKET_SCHEMA = {
       "$schema": "https://json-schema.org/draft/2020-12/schema",
       "type": "object",
       "properties": {
           "id": {"type": "integer"},
           "title": {"type": "string", "minLength": 1},
       },
       "required": ["id", "title"],
   }
   Draft202012Validator.check_schema(TICKET_SCHEMA)
   ticket_validator = Draft202012Validator(TICKET_SCHEMA)
   ```

4. Replace the last line of `create_ticket` (`return {"ok": True, ...}`) with:

   ```python
       if r.status_code == 204:
           return {"ok": True, "status": 204, "data": None}
       try:
           data = json.loads(r.text)
       except json.JSONDecodeError:
           return {"ok": False, "kind": "bad_reply", "action": "report",
                   "detail": "body is not JSON"}
       errors = sorted(ticket_validator.iter_errors(data), key=str)
       if errors:
           return {"ok": False, "kind": "bad_reply", "action": "report",
                   "detail": [f"{e.json_path} [{e.validator}]" for e in errors]}
       return {"ok": True, "status": r.status_code, "data": data}
   ```

5. Delete the `probe` function and its `with` block. Change `PATHS` to:

   ```python
   PATHS = ["/tickets", "/empty", "/blank", "/odd"]
   ```

Run it.

**You should see**

```text
/tickets {'ok': True, 'status': 201, 'data': {'id': 1, 'title': 'Printer is down'}}
/empty {'ok': True, 'status': 204, 'data': None}
/blank {'ok': False, 'kind': 'bad_reply', 'action': 'report', 'detail': 'body is not JSON'}
/odd {'ok': False, 'kind': 'bad_reply', 'action': 'report', 'detail': [...]}
```

The `/odd` detail list should hold two entries: one for `id` failing `type`, one for the root failing `required` (`title` is missing). Write down the exact strings.

**Why**

- These are the two layers from topic 1.3. Layer 1: is the text JSON at all? Layer 2: is it the shape you need? A status code answers neither.
- The guard uses `json.loads(r.text)`, not `r.json()`. Both `r.text` and `json.JSONDecodeError` are confirmed facts (the lesson, and topic 1.3). The check run on httpx 0.29.0 saw `r.json()` raise `json.decoder.JSONDecodeError` (a `ValueError`) on empty bodies, and your step 8 run confirms this on your version. If step 8 showed the same class, `r.json()` inside the same `try` is equally good.
- The detail holds the location and the failed keyword, not the reply body. A reply is untrusted input, and bodies should stay out of logs and reports.
- The schema leaves `additionalProperties` at its default. That is a choice: if the server adds a new field tomorrow, this client keeps working.

---

## Step 10 (optional) — Choose the transport from an environment variable

**Do this.** Create a second file, `switch_demo.py`. The middle part is the docs sample, unchanged, with the two missing imports added.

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

print("transport:", type(transport).__name__)
if isinstance(transport, httpx.MockTransport):
    print(client.get("http://mock.local/hello").json())
else:
    print("Real transport chosen. This lab sends nothing over the network.")
client.close()
```

Run it twice. The first form sets the variable for that one command only (macOS and Linux shells). On another shell, set `TESTING` the way that shell does it.

```bash
TESTING=TRUE python switch_demo.py
python switch_demo.py
```

**You should see:** first `transport: MockTransport` and `{'text': 'Hello, world!'}`. Then `transport: HTTPTransport` and the "Real transport chosen" line.

**Why:** the same client code can run against a mock in tests and against the network in production. Only the transport changes. `TESTING` holds no secret. Environment variables are taught properly in topic 1.6. The file calls `client.close()` because it does not use a `with` block. A client must be closed one way or the other.

---

## Steps 11 to 20 (added 2026-11, deepening)

These steps go with lesson sections 3.11 to 3.21 and example Parts 3 to 7. Each step is its own file. Run each file with `python <name>.py`. All of it is offline and free.

---

## Step 11 (added 2026-11, deepening) — HTTP methods, and which ones you may retry

**Do this.** Create `methods_lab.py`.

```python
import httpx

calls = []


def handler(request):
    calls.append(request.method)
    return httpx.Response(200, json={"method": request.method, "count": len(calls)})


with httpx.Client(transport=httpx.MockTransport(handler),
                  base_url="http://mock.local", timeout=5.0) as client:
    for method in ["GET", "PUT", "DELETE", "POST", "PATCH"]:
        body = {"qty": 3} if method in {"PUT", "PATCH", "POST"} else None
        r = client.request(method, "/items/1", json=body)
        print(method, r.status_code, r.json())

    print()
    for name in ["get", "head", "put", "patch", "delete", "options"]:
        print(name, "exists on Client:", hasattr(client, name))

    print()
    IDEMPOTENT = {"GET", "HEAD", "OPTIONS", "TRACE", "PUT", "DELETE"}
    for method in ["GET", "PUT", "DELETE", "POST", "PATCH"]:
        print(method, "may be retried after a ReadTimeout with no key:", method in IDEMPOTENT)
```

**You should see**

```text
GET 200 {'method': 'GET', 'count': 1}
PUT 200 {'method': 'PUT', 'count': 2}
DELETE 200 {'method': 'DELETE', 'count': 3}
POST 200 {'method': 'POST', 'count': 4}
PATCH 200 {'method': 'PATCH', 'count': 5}
```

Then six `exists on Client:` lines. **The pages the lesson read do not show the exact call for `PUT`, `PATCH` or `DELETE`** (lesson 3.11). They do list `request` as a method, which is why this step uses `client.request(method, ...)`. Write down whether each shortcut name exists on your version. Last, five lines: `True` for `GET`, `PUT` and `DELETE`, `False` for `POST` and `PATCH`.

**Why**

- `client.request(method, url, ...)` takes the method as a word, so one loop sends any method. The mock sees `request.method` exactly as you sent it.
- "Idempotent" (MDN): the effect of one request equals the effect of many identical ones. All safe methods, `PUT` and `DELETE` are idempotent. `POST` and `PATCH` are "not guaranteed to be idempotent".
- A `ReadTimeout` leaves you not knowing if the server did the work. Repeating an idempotent request is harmless. Repeating a `POST` may do the work twice. The next step shows how to make it safe.

---

## Step 12 (added 2026-11, deepening) — Retry a POST with one `Idempotency-Key`

**Do this.** Create `idem_lab.py`. The mock plays a server that honours the header. On its first call it creates the order and then "loses the reply" (raises `ReadTimeout`).

```python
import json
import uuid

import httpx

orders = {}        # idempotency key -> order: one entry per real order
seen_keys = []     # the key received on each call
lost = {"done": False}


def handler(request):
    key = request.headers.get("idempotency-key")
    seen_keys.append(key)
    body = json.loads(request.content)
    if key not in orders:                    # a known key never creates a second order
        orders[key] = {"order_id": len(orders) + 1, "sku": body["sku"]}
    if not lost["done"]:                     # the work is done, but the reply is lost
        lost["done"] = True
        raise httpx.ReadTimeout("simulated lost reply")
    return httpx.Response(201, json=orders[key])


with httpx.Client(transport=httpx.MockTransport(handler),
                  base_url="http://mock.local", timeout=5.0) as client:
    key = str(uuid.uuid4())                  # made ONCE, before the loop
    for attempt in (1, 2, 3):
        try:
            r = client.post("/orders", json={"sku": "A1"},
                            headers={"Idempotency-Key": key})
        except httpx.TimeoutException as exc:
            print("attempt", attempt, "->", type(exc).__name__)
            continue
        print("attempt", attempt, "->", r.status_code, r.json())
        break

print("orders on the server:", len(orders))
print("same key on every attempt:", len(set(seen_keys)) == 1)
```

Run it. **You should see**

```text
attempt 1 -> ReadTimeout
attempt 2 -> 201 {'order_id': 1, 'sku': 'A1'}
orders on the server: 1
same key on every attempt: True
```

**Now break it.** Move the line `key = str(uuid.uuid4())` **inside** the `for` loop, as its first line. Run again.

**You should see**

```text
attempt 1 -> ReadTimeout
attempt 2 -> 201 {'order_id': 2, 'sku': 'A1'}
orders on the server: 2
same key on every attempt: False
```

**Then restore** the key above the loop.

**Why**

- The timeout told your client nothing about whether the order existed. It did exist. Without a key, the retry would create a second order. With the same key, the server recognises the repeat and returns the first order.
- A new key per attempt makes every attempt look like a new action. That is lesson mistake 16.
- Rules for the client: one key per logical action, the same key on every retry, never one key for two different payloads.
- **How sure are we?** `Idempotency-Key` comes from an IETF Internet-Draft (version 09), not an RFC. This mock *plays* a server that honours it. Whether a real API honours it is for that API's docs to say, and the lesson found no named API that does.

---

## Step 13 (added 2026-11, deepening) — Authorization header, the 401 challenge and a refreshing `httpx.Auth`

**Do this.** Create `auth_lab.py`. The tokens are fake strings that only this mock knows.

```python
from urllib.parse import parse_qs

import httpx

paths = []


def handler(request):
    paths.append(request.url.path)
    if request.url.path == "/oauth/token":
        form = parse_qs(request.content.decode())
        if form.get("grant_type") == ["refresh_token"] and form.get("refresh_token") == ["r-1"]:
            return httpx.Response(200, json={"access_token": "new-token"})
        return httpx.Response(400, json={"error": "invalid_grant"})
    if request.headers.get("authorization") != "Bearer new-token":
        return httpx.Response(401, headers={"WWW-Authenticate": "Bearer"},
                              json={"error": "unauthenticated"})
    return httpx.Response(200, json={"ok": True})


class RefreshingBearer(httpx.Auth):
    requires_response_body = True            # lets us call .json() inside the flow

    def __init__(self, token, refresh_token):
        self.token = token
        self.refresh_token = refresh_token
        self.refreshes = 0

    def auth_flow(self, request):
        request.headers["Authorization"] = f"Bearer {self.token}"
        response = yield request
        if response.status_code == 401:
            refresh = httpx.Request(
                "POST", "http://mock.local/oauth/token",
                data={"grant_type": "refresh_token", "refresh_token": self.refresh_token})
            refresh_response = yield refresh
            self.token = refresh_response.json()["access_token"]
            self.refreshes += 1
            request.headers["Authorization"] = f"Bearer {self.token}"
            yield request


# Part 1: no auth at all, to see the challenge
with httpx.Client(transport=httpx.MockTransport(handler),
                  base_url="http://mock.local") as plain:
    r = plain.get("/me")
    print("no header:", r.status_code, r.headers.get("www-authenticate"))

# Part 2: the refreshing auth object, started with an expired token
auth = RefreshingBearer("old-token", "r-1")
with httpx.Client(transport=httpx.MockTransport(handler),
                  base_url="http://mock.local", auth=auth) as client:
    paths.clear()
    r = client.get("/me")
    print(r.status_code, r.json())
    print("refreshes:", auth.refreshes, "token:", auth.token)
    print("paths:", paths)
    r = client.get("/me")
    print("second call:", r.status_code, "paths now:", paths)
```

Run it. **You should see**

```text
no header: 401 Bearer
200 {'ok': True}
refreshes: 1 token: new-token
paths: ['/me', '/oauth/token', '/me']
second call: 200 paths now: ['/me', '/oauth/token', '/me', '/me']
```

**Why**

- With no `Authorization` header the mock answers `401` with a `WWW-Authenticate` header that names the scheme. That is the challenge flow in lesson 3.13: 401 means "unauthenticated", while 403 would mean "known but refused".
- A subclass of `httpx.Auth` implements `auth_flow(self, request)` and does `yield request`. Reading the response from the `yield` lets the flow react. On a 401 it yields a refresh request, stores the new token and yields the original request again. That is the shape the httpx authentication page describes.
- The refresh request sends `data={"grant_type": "refresh_token", "refresh_token": ...}`, which `httpx` encodes as `application/x-www-form-urlencoded`. That is what RFC 6749 section 6 asks for. Real refresh flows differ by provider, and the lesson did not read any provider's.
- The second call goes out with the new token at once: the object remembers it.
- `requires_response_body = True` is what allows `.json()` inside the flow.
- **If your run differs:** the order of requests inside the flow is read from the docs' description, not run by the content team. Print `paths` as shown and compare. Write down anything that differs.
- Never log the `Authorization` header. A real token comes from the environment (topic 1.6).

---

## Step 14 (added 2026-11, deepening) — Event hooks, request ids and rate-limit headers

**Do this.** Create `hooks_lab.py`. The header names are the Claude API's (lesson 3.16); the values are made up.

```python
import httpx


def handler(request):
    if request.url.path == "/limits":
        return httpx.Response(429, json={"error": "rate limited"}, headers={
            "retry-after": "2",
            "request-id": "req_demo1",
            "anthropic-ratelimit-requests-remaining": "0",
            "anthropic-ratelimit-requests-reset": "2026-11-27T10:00:00Z"})
    return httpx.Response(200, json={"ok": True}, headers={
        "request-id": "req_demo2",
        "anthropic-ratelimit-requests-remaining": "41"})


def log_response(response):
    # method, path, status and ids only. Never the Authorization header or a body.
    h = response.headers
    print("log:", response.request.method, response.request.url.path,
          response.status_code,
          "request-id=" + str(h.get("request-id")),
          "retry-after=" + str(h.get("retry-after")),
          "requests-remaining=" + str(h.get("anthropic-ratelimit-requests-remaining")))


def raise_on_4xx_5xx(response):
    response.raise_for_status()


with httpx.Client(transport=httpx.MockTransport(handler), base_url="http://mock.local",
                  event_hooks={"response": [log_response]}) as client:
    for path in ["/limits", "/ok"]:
        r = client.get(path)
        print("status seen by the caller:", r.status_code)

    client.event_hooks["response"] = [raise_on_4xx_5xx]
    try:
        client.get("/limits")
    except httpx.HTTPStatusError as exc:
        print("raised:", exc.response.status_code, exc.response.headers.get("request-id"))
```

Run it. **You should see**

```text
log: GET /limits 429 request-id=req_demo1 retry-after=2 requests-remaining=0
status seen by the caller: 429
log: GET /ok 200 request-id=req_demo2 retry-after=None requests-remaining=41
status seen by the caller: 200
raised: 429 req_demo1
```

**Why**

- A `response` hook runs for every reply before it reaches your code, so no call can skip the logging. One spot covers them all.
- The hook logs the request id and the rate-limit values and nothing secret. On a real 429 these three numbers tell you how close to the limit you are and what to quote to support.
- Swapping the hook list for `raise_on_4xx_5xx` makes every call raise `HTTPStatusError`. This is the docs' own example. The exception still holds the response, so the header is readable after the raise.
- On an `AsyncClient` the hooks must be `async def` functions (lesson mistake 27). The exercise's Part B checks that.
- What the lab cannot show: whether a real server sends these headers. Only the format is from the docs.

---

## Step 15 (added 2026-11, deepening) — Pagination with a `Link` header and a cursor

**Do this.** Create `paging_lab.py`.

```python
import httpx


def handler(request):
    url = str(request.url)
    if request.url.path == "/loop":
        return httpx.Response(200, json=[{"id": 0}],
                              headers={"Link": '<http://mock.local/loop>; rel="next"'})
    if request.url.path == "/cursor":
        if "page=c2" in url:
            return httpx.Response(200, json={"items": [3], "next_page": None})
        return httpx.Response(200, json={"items": [1, 2], "next_page": "c2"})
    if "page=2" in url:
        return httpx.Response(200, json=[{"id": 3}])
    return httpx.Response(200, json=[{"id": 1}, {"id": 2}],
                          headers={"Link": '<http://mock.local/items?page=2>; rel="next"'})


def follow(client, url, cap):
    items, pages = [], 0
    while url and pages < cap:
        r = client.get(url)
        r.raise_for_status()
        pages += 1
        items.extend(r.json())
        url = r.links.get("next", {}).get("url")
    return items, pages, bool(url)       # the last value: stopped by the cap?


def follow_cursor(client, cap):
    items, cursor, pages = [], None, 0
    while pages < cap:
        r = client.get("/cursor", params={"page": cursor} if cursor else None)
        r.raise_for_status()
        pages += 1
        items.extend(r.json()["items"])
        cursor = r.json()["next_page"]
        if cursor is None:               # null means: no more pages
            break
    return items


with httpx.Client(transport=httpx.MockTransport(handler),
                  base_url="http://mock.local") as client:
    first = client.get("/items?page=1")
    print("r.links:", first.links)
    items, pages, capped = follow(client, "/items?page=1", cap=10)
    print("items:", items, "pages:", pages, "stopped by cap:", capped)
    items, pages, capped = follow(client, "/loop", cap=5)
    print("loop trap:", len(items), "items, pages:", pages, "stopped by cap:", capped)
    print("cursor items:", follow_cursor(client, cap=10))
```

Run it. **You should see**

```text
r.links: {'next': {'url': 'http://mock.local/items?page=2', 'rel': 'next'}}
items: [{'id': 1}, {'id': 2}, {'id': 3}] pages: 2 stopped by cap: False
loop trap: 5 items, pages: 5 stopped by cap: True
cursor items: [1, 2, 3]
```

**Write down** the exact shape that `r.links` printed. The lesson read it as "a dict keyed by `rel`" and used the `"url"` key inside each entry. Your print is the check. If the shape differs, fix the `.get("url")` in `follow`.

**Why**

- The `Link` header names the next page. `r.links` parses it. The loop ends when there is no `next` link.
- `/loop` is a server that never stops. Without the `cap`, `follow` would run for ever (lesson mistake 24). With it, the loop ends after 5 pages and tells you the cap did it.
- A cursor is an opaque token you hand back unread. Here the body says `next_page: "c2"`, and `null` ends the loop. This is the Claude API's pattern (lesson 3.15), faked offline.
- The first URL is relative and the later ones absolute. An absolute URL is used as it is.

---

## Step 16 (added 2026-11, deepening) — Read a Server-Sent Events stream, and meet an error after a 200

**Do this.** Create `sse_lab.py`.

```python
import json

import httpx


def sse(*events):
    return "".join(f"event: {n}\ndata: {json.dumps(d)}\n\n" for n, d in events).encode()


START = ("message_start", {"n": 0})
STOP = ("message_stop", {})
ERROR = ("error", {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}})


def delta(text):
    return ("content_block_delta", {"text": text})


STREAMS = {
    "/ok": b": keep-alive\n\n" + sse(START, ("ping", {}), delta("Hel"),
                                      ("brand_new_event", {"x": 1}), delta("lo"), STOP),
    "/error": sse(START, delta("Hel"), ERROR),
    "/cut": sse(START, delta("Hel")),
}


def handler(request):
    return httpx.Response(200, headers={"content-type": "text/event-stream"},
                          content=STREAMS[request.url.path])


def events(lines):
    event, data = None, []
    for line in lines:
        line = line.rstrip("\r\n")
        if line == "":                        # a blank line ends one message
            if data:
                yield event, "\n".join(data)
            event, data = None, []
        elif line.startswith(":"):            # a comment: ignored
            continue
        else:
            field, _, value = line.partition(":")
            value = value.removeprefix(" ")
            if field == "event":
                event = value
            elif field == "data":
                data.append(value)


def read_answer(client, path):
    parts = []
    with client.stream("GET", path) as response:
        response.raise_for_status()           # sees only the status line
        for name, data in events(response.iter_lines()):
            if name == "content_block_delta":
                parts.append(json.loads(data)["text"])
            elif name == "error":
                return {"ok": False, "kind": "stream_error",
                        "error_type": json.loads(data)["error"]["type"],
                        "partial": "".join(parts)}
            elif name == "message_stop":
                return {"ok": True, "text": "".join(parts)}
            # message_start, ping and unknown names fall through: skipped
    return {"ok": False, "kind": "truncated", "partial": "".join(parts)}


with httpx.Client(transport=httpx.MockTransport(handler),
                  base_url="http://mock.local") as client:
    with client.stream("GET", "/ok") as response:
        print("status:", response.status_code, response.headers["content-type"])
        for i, line in enumerate(response.iter_lines()):
            print("raw line", i, repr(line))
            if i == 3:
                break
    with client.stream("GET", "/ok") as response:
        print("event names:", [name for name, _ in events(response.iter_lines())])
    for path in ["/ok", "/error", "/cut"]:
        print(path, read_answer(client, path))
```

Run it. **You should see**

```text
status: 200 text/event-stream
raw line 0 ': keep-alive'
raw line 1 ''
raw line 2 'event: message_start'
raw line 3 'data: {"n": 0}'
event names: ['message_start', 'ping', 'content_block_delta', 'brand_new_event', 'content_block_delta', 'message_stop']
/ok {'ok': True, 'text': 'Hello'}
/error {'ok': False, 'kind': 'stream_error', 'error_type': 'overloaded_error', 'partial': 'Hel'}
/cut {'ok': False, 'kind': 'truncated', 'partial': 'Hel'}
```

**Write down** two things the lesson could not confirm: do the raw lines end with `\n` (look at the `repr`), and did `raise_for_status()` work inside the `stream` block before the body was read? The parser strips line endings either way, so the result lines do not change.

**Why**

- Every response here has status 200, yet `/error` and `/cut` failed. `raise_for_status()` sees only the status line. You must look at every event and raise the failure yourself (lesson 3.17, mistake 21).
- A blank line ends a message. A line starting with `:` is a comment and is skipped. Two `data:` lines would be joined with a newline.
- `ping` and `brand_new_event` are skipped, not treated as failures. The Claude docs say new event types may be added and code "should handle unknown event types gracefully".
- `message_stop` is the normal end. A stream that ends without it, such as `/cut`, was cut short. That rule is the team's reading of the Claude event flow.
- This parser is for learning. In production use the SDK or a maintained parser such as `httpx-sse` (an **Emerging**, beta package).
- The event names copy the Claude API's. The data payloads here are invented and simpler than the real ones.

---

## Step 17 (added 2026-11, deepening) — AsyncClient, concurrency and a total deadline (Python 3.11+)

**Do this.** Create `async_lab.py`. The mock handler is an `async def` so it can really wait.

```python
import asyncio
import time

import httpx


async def handler(request):
    if request.url.path == "/hang":
        await asyncio.sleep(10)                  # a server that never answers in time
    return httpx.Response(200, json={"path": request.url.path})


async def main():
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler),
                                 base_url="http://mock.local", timeout=5.0) as client:
        replies = await asyncio.gather(*(client.get(f"/n/{i}") for i in range(3)))
        print("gathered:", [r.status_code for r in replies],
              [r.json()["path"] for r in replies])

        started = time.perf_counter()
        try:
            async with asyncio.timeout(0.3):     # the total deadline, outside httpx
                await client.get("/hang")
        except TimeoutError:                     # caught OUTSIDE the async with
            took = time.perf_counter() - started
            print("deadline hit, under two seconds:", took < 2.0)

    print("httpx.TimeoutException is a TimeoutError:",
          issubclass(httpx.TimeoutException, TimeoutError))


asyncio.run(main())
```

Run it. **You should see**

```text
gathered: [200, 200, 200] ['/n/0', '/n/1', '/n/2']
deadline hit, under two seconds: True
httpx.TimeoutException is a TimeoutError: False
```

**Why**

- The request methods of an `AsyncClient` are coroutines, so you `await` them. `asyncio.gather` runs three calls together on **one** client. One long-lived client, closed by `async with`, is the pattern (lesson 3.18).
- `/hang` sleeps ten seconds inside the mock. The client's own `timeout=5.0` cannot be seen in this run: the 0.3 second deadline ends the call long before any 5 second per-phase timeout could fire. (Whether a mock applies `httpx`'s per-phase timeouts at all was not tested here. The content team's advice in resources.md section 7 is that a mock transport tests none of: real timeouts. That is team advice, not a documented guarantee.) The total deadline did the job: `asyncio.timeout(0.3)` cancelled the call and turned the cancellation into `TimeoutError`, caught outside the `async with asyncio.timeout(...)` block as the Python docs require.
- The last line shows these are two different exceptions. A `except httpx.TimeoutException` would not catch the deadline, so a client with a deadline needs both. (That `httpx.TimeoutException` is not a `TimeoutError` follows from the exception tree in lesson 3.7, and your run checks it.)
- **What this step cannot show:** a real server that trickles bytes so that the per-phase timeouts never fire. A mock cannot do that for you. The lesson's reason for the outside deadline is that per-phase timeouts "do not bound a stream that keeps trickling" (a team reading of the page, not a documented guarantee).
- **On Python 3.10** `asyncio.timeout` does not exist. Use `asyncio.wait_for(coro, timeout)`, which raises a timeout error when the time runs out (resources.md). The lesson does not say which exception class that is on 3.10, so check the asyncio docs for your version before you write the `except`.

---

## Step 18 (added 2026-11, deepening) — Body types, compression and what each one sends

**Do this.** Create `bodies_lab.py`.

```python
import gzip

import httpx


def handler(request):
    if request.url.path == "/gz":
        return httpx.Response(200, headers={"content-encoding": "gzip"},
                              content=gzip.compress(b'{"a": 1}'))
    return httpx.Response(200, json={"content_type": request.headers.get("content-type")})


def kind(r):
    return str(r.json()["content_type"]).split(";")[0]


with httpx.Client(transport=httpx.MockTransport(handler),
                  base_url="http://mock.local") as client:
    print("json=    ->", kind(client.post("/echo", json={"a": 1})))
    print("data=    ->", kind(client.post("/echo", data={"a": "1"})))
    print("content= ->", kind(client.post("/echo", content=b"raw bytes")))
    print("files=   ->", kind(client.post(
        "/echo", files={"f": ("r.txt", b"hello", "text/plain")})))
    r = client.get("/gz")
    print("gzip:", r.headers["content-encoding"], r.json())
```

Run it. **You should see**

```text
json=    -> application/json
data=    -> application/x-www-form-urlencoded
content= -> None
files=   -> multipart/form-data
gzip: gzip {'a': 1}
```

**Why**

- `json=` sets `Content-Type: application/json` (you saw this in step 2). `data=` sends form-encoded fields. `files=` sends a multipart upload. `content=` sends raw bytes and sets no type for you, so for binary data **you** set the `Content-Type` header. Write down the `content=` line you got: the lesson says to set your own header, and the `None` is why.
- `httpx` decoded the gzip reply without being asked. `iter_raw()` would have given the undecoded bytes. Brotli and zstd need extra packages (`brotlipy`, `zstandard`).
- The `requests` library behaves differently here: `data=json.dumps(payload)` there does **not** add the JSON header (lesson mistake 28). This lab does not install `requests`, so that point stays unrun.
- Size limits are a server matter. On the Claude API a request over the limit gets `413` with error type `request_too_large`. A mock does not enforce size.

---

## Step 19 (added 2026-11, deepening) — Pool limits, TLS, proxy and HTTP/2 settings: build them, and see what a mock cannot test

**Do this.** Create `config_lab.py`. Nothing here sends a request.

```python
import ssl

import httpx

limits = httpx.Limits(max_keepalive_connections=5, max_connections=10)
print("limits:", limits)
print("defaults:", httpx.Limits())

ctx = ssl.create_default_context()           # verifies certificates, uses the system defaults
c1 = httpx.Client(limits=limits, verify=ctx)
c2 = httpx.Client(proxy="http://localhost:8030")
print("built two clients, nothing was sent")
c1.close()
c2.close()

try:
    httpx.Client(http2=True)
    print("http2=True accepted: the extra is installed")
except ImportError as exc:
    print("http2=True without the extra:", type(exc).__name__, exc)
```

Run it. **You should see**

- Two `limits:` lines. **Write down what is printed.** The lesson's table says the defaults are `max_connections` 100, `max_keepalive_connections` 20 and `keepalive_expiry` 5 seconds, so look for those numbers in the second line.
- `built two clients, nothing was sent`.
- Either `http2=True accepted: the extra is installed` or an `ImportError` line. The lesson says HTTP/2 needs `pip install httpx[http2]`. Write down the message. If you want to see it accepted, install the extra (`pip install "httpx[http2]"`) and run again. That is optional.

**Why**

- `Limits` bounds the pool. If you run more calls at once than `max_connections` allows, the extra calls wait, and waiting too long ends in `httpx.PoolTimeout`. That link between the two docs pages is the team's reading, and **a mock cannot show it**: a `MockTransport` has no real pool. Keep one optional smoke test against a real endpoint.
- Passing `verify=ctx` is how you would give a custom CA. Never write `verify=False` into committed code (lesson mistake 23).
- A proxy is one setting on the client. How `httpx` treats `HTTP_PROXY`-style environment variables was not verified by the lesson, so do not assume it.
- Real TLS, real HTTP/2, real pool limits, real timeouts and real proxies are exactly what a mock test proves nothing about (lesson 6). This step makes the list concrete.

---

## Step 20 (added 2026-11, deepening) — `requests` next to `httpx`, on paper

This step runs no code. The lesson compared the two libraries from their quickstarts only (lesson 3.21).

**Do this.** In `notes.md`, rewrite the six-outcome `create_ticket` from step 4 in `requests` terms. Do not run it. Fill in this table from memory first, then check it against lesson 3.21.

| Topic | `requests` | `httpx` |
|---|---|---|
| Redirects by default | | |
| Default timeout | | |
| Base exception class | | |
| Exception for "could not connect" | | |
| Exception for a timeout | | |
| Exception from `raise_for_status()` | | |
| What `r.json()` does on a 204 | | |

**You should see (in lesson 3.21):** `requests` follows redirects and has no default timeout. `httpx` does not follow redirects and defaults to 5 seconds of inactivity. The exception names are `RequestException`, `ConnectionError`, `Timeout` and `HTTPError` against `HTTPError`, `ConnectError`, `TimeoutException` and `HTTPStatusError`. In `requests`, `r.json()` raises `requests.exceptions.JSONDecodeError` on a 204.

**Why:** a team that moves between the two libraries meets the same ideas under different names. The two behaviours that bite are the redirect default and the missing default timeout. Only the `requests` quickstart was opened, not its Advanced page, Session or adapters, so do not extend this table past what lesson 3.21 says.

---

## Step 21 (added 2026-11, deepening) — Two probes the lesson sent you here for: a generator upload and a wrapping transport

Lesson 3.14 says to check streamed uploads "in the lab with a probe". Lesson 3.20 and Part 8 say to check the wrapping transport "in the lab". This step does both. Nothing is sent over a network, and it costs nothing.

**Do this, part A.** Create `upload_probe.py`.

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

Run it. **You should see** two lines, one for `content-length:` and one for `transfer-encoding:`. **The lesson does not say what the values are, and resources.md section 8 lists this as not verified, so your run is the evidence.** Write down both values exactly, including `None`. If the call raises an error instead, write down the exception name and message: that tells you whether `content=` accepts a generator in your version.

**Why:** the lesson could not confirm whether `httpx` sends a `Content-Length` header or switches to chunked transfer (a way to send a body in pieces without knowing its total size) when the body is a generator. The handler prints only what it received, so it answers the question without guessing. A mock does not enforce size limits, and this probe says nothing about memory use by `files=`, which stays unverified.

**Do this, part B.** Create `tracing_lab.py`. This is lesson Part 8, plus a second run where the handler raises.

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
    if request.url.path == "/slow":
        raise httpx.ReadTimeout("simulated timeout")
    return httpx.Response(200, json={"ok": True})


transport = TracingTransport(httpx.MockTransport(handler))
with httpx.Client(transport=transport, base_url="http://mock.local") as client:
    print(client.get("/ping").status_code)
    try:
        client.get("/slow")
    except httpx.ReadTimeout as exc:
        print("caller still got:", type(exc).__name__)
```

Run it. **You should see**, in this order (the id and the times are random, so only the shape matters):

```text
server saw: 00-<32 hex digits>-<16 hex digits>-01
GET /ping <number> ms
200
server saw: 00-<32 hex digits>-<16 hex digits>-01
GET /slow <number> ms
caller still got: ReadTimeout
```

**Why**

- The `httpx` transports page says to subclass `httpx.BaseTransport` and implement `handle_request(self, request)`. For an `AsyncClient` it says to subclass `httpx.AsyncBaseTransport` and implement `handle_async_request` (resources.md fact 77). The page points to the docstrings for the exact signatures, so this lab only checks that the sync version works as written. If the client refuses the class, check the transports page first.
- The `traceparent` line shows the wrapper changed the request before the mock saw it. The format is version, trace-id (32 hex), parent-id (16 hex), flags (2 hex).
- `try` / `finally` printed the timing line for `/slow` even though the inner call raised. That is the difference from a response hook, which runs only when a response was fetched (a team reading in lesson 3.20, which this run tests).
- **Still unverified, do not assume:** whether a wrapper must forward `close()` to the inner transport, and whether a redirect passes through your wrapper once per hop (resources.md section 8). This probe does not test either. The async variant was not run in this lab either.

---

## Finish

1. Keep `ticket_client.py` and `notes.md`.
2. Leave the virtual environment with `deactivate` when you stop for the day. The exercise and the debug task use the same environment.
3. Answer the eight "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`. Questions 4 to 8 go with steps 11 to 19 and 21.

**Findings table — copy into `notes.md` and fill in**

| Question the lesson left open | Step | What you saw |
|---|---|---|
| Does `httpx.Response(...)` accept `headers=`? | 1, 4 | |
| What is the reason phrase for 201? | 1 | |
| Does `json=` set the `Content-Type` request header? To what? | 2 | |
| Do `request.method`, `request.headers`, `request.content` exist? | 2 | |
| May a handler raise `httpx.ReadTimeout`? With which arguments? | 4 | |
| What does `print(httpx.Timeout(10.0, connect=60.0))` show? | 7 | |
| Does `raise_for_status()` raise on a 302? Which exception? | 8 | |
| What does `r.json()` raise on a 204? Is it a `ValueError`? | 8 | |
| What does `r.json()` raise on an empty 200 body? | 8 | |
| Which httpx version is installed? Does `r.elapsed` work right after `client.post(...)`? (added 2026-11) | 0, 1 | |
| Do `client.put`, `client.patch`, `client.delete`, `client.head`, `client.options` exist? (added 2026-11) | 11 | |
| What is the exact shape of `r.links`? (added 2026-11) | 15 | |
| Do `iter_lines()` lines end with a newline? Does `raise_for_status()` work inside a `stream` block? (added 2026-11) | 16 | |
| What does `httpx.Limits(...)` print? What happens with `http2=True` and no extra? (added 2026-11) | 19 | |
| What did the `content=` upload send as `Content-Type`? (added 2026-11) | 18 | |
| With `content=<generator>`, what `content-length` / `transfer-encoding` did the handler see? Did the call raise? (added 2026-11) | 21 | |
| Did a `BaseTransport` subclass with `handle_request` work? Did the timing line print when the handler raised `ReadTimeout`? (added 2026-11) | 21 | |

**Checklist — you have seen each of these with your own eyes**

- [ ] A response read as status code, headers and body.
- [ ] The request as the server sees it: method, URL, headers, body.
- [ ] A 500 that raised nothing until `raise_for_status()` was called.
- [ ] Six outcomes classified in one run.
- [ ] A timeout reported as "network" because the `except` blocks were in the wrong order.
- [ ] An error reply treated as success because `raise_for_status()` was missing.
- [ ] Three timeout classes caught by one `except`, and a `ConnectError` that was not.
- [ ] A 302 that was not followed.
- [ ] A 2xx reply rejected because its body was not JSON, and another because it had the wrong shape.
- [ ] (added 2026-11) A POST retried after a lost reply with one key (1 order), and with a new key each time (2 orders).
- [ ] (added 2026-11) A 401 with `WWW-Authenticate`, and an `httpx.Auth` object that refreshed a token and retried.
- [ ] (added 2026-11) A response hook that logged status and request id and never a secret.
- [ ] (added 2026-11) A paging loop stopped by a missing `next` link, and another stopped by its cap.
- [ ] (added 2026-11) A stream with status 200 that failed through an `error` event, and one that ended without `message_stop`.
- [ ] (added 2026-11) A total deadline (0.3 s) that ended a call to a server that would have hung for 10 s.
- [ ] (added 2026-11) A list of what a mock cannot test: TLS, HTTP/2, pool limits, real timeouts, proxies.
- [ ] (added 2026-11) The headers a generator upload carried, and a wrapping transport that timed a call that raised.
