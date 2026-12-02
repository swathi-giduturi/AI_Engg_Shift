Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.4 Guided lab — make the calendar agent survive failures

**What you build:** the calendar agent from topic 2.2, with the lesson's retry policy and three hard stops added. Then you feed it scripted failures, one kind at a time, and watch what your code does with each.

**Time:** about 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Most of this lab is free. Steps 3 to 8 and 10 to 13 use a fake client and send nothing to the API. Four steps touch the real API:

| Step | What it sends | Expected cost |
|---|---|---|
| 1 | One request with an invalid key, which is rejected | None expected. The request is refused before any model output |
| 2 | One real run of the agent: 2 to 4 short requests | Very small |
| 9 | Requests with a 1-millisecond timeout, which give up before a reply | None expected. If one does get through, it is one tiny reply |
| 14 | One short request (20 output tokens at most) | Very small |

**Steps 15 to 23 (added 2026-11, deepening)** use only the fake client, local files and the standard library. They send nothing to the API and cost nothing. They add about 90 more minutes. They need no API key, but they import `resilient_agent.py` from step 2, which builds a client object without sending anything.

For prices: resources.md records Sonnet 5.5 batch prices of $1 input and $5 output per million tokens (MTok), described there as 50 percent of standard. The standard price per MTok is not recorded with its source in resources.md section 2, so we do not state it here. Look at the pricing page linked from the official docs and watch the usage page of your account. Step 0 also suggests a low spend limit as a safety net.

**Prerequisites for steps 18 and 21:** topic 1.4 (async code). The two steps use coroutines, `await` and task cancellation. The other steps do not need it. If you want to spend nothing at all, skip steps 2 and 14. You still learn the main points.

**Do not try to trigger a real rate limit on purpose.** It wastes money and can disturb other people who share your account. The fake client shows you the same behaviour for free.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. The `anthropic` package needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the two packages. `jsonschema` is the validation library from topic 1.3. You need it from step 11.

   ```bash
   pip install anthropic jsonschema
   ```

   `resources.md` (section 2 and section 4) records `anthropic` 2.14.0 and `jsonschema` 4.26.0, both needing Python 3.10 or later, with the PyPI and jsonschema documentation links.

4. Set the environment variable `ANTHROPIC_API_KEY` in your shell, the way you learned in topic 1.6. Do not write the key into any file in this folder, and do not paste it into code.

5. Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

6. Confirm that two exception names from the lesson exist in your installed SDK. The lesson lists them as not verified.

   ```bash
   python -c "import anthropic; print(anthropic.EnforcedSpendLimitReachedError.__name__, anthropic.OverloadedError.__name__)"
   ```

7. **Tip: set a low monthly spend limit in the Console.** The rate-limits page ("Setting your own spend limit") documents that you can set your own limit. Pick a small amount you would not mind spending. When the limit is hit, the API returns a 400, not a 429, so it is not a rate limit and retrying cannot help. This is common mistake 9. Do not confuse it with the `enforced_spend_limit_reached` 429 in step 8.

**You should see:** a Python version of 3.10 or higher, an install that finishes without errors, `key set`, and the line `EnforcedSpendLimitReachedError OverloadedError`.

**Why:** `anthropic.Anthropic()` reads `ANTHROPIC_API_KEY` from the environment, so the key never needs to be in a file. The name check matters because `is_retryable` in the lesson uses `anthropic.EnforcedSpendLimitReachedError`. If that name is missing, the function fails with `AttributeError` the first time it runs.

**If item 6 fails with `AttributeError`:** your SDK version does not have that name. In step 2, replace the first check in `is_retryable` with the other test the lesson gives in mistake 3:

```python
    if getattr(exc, "error_code", None) == "enforced_spend_limit_reached":
        return False                      # spend cap: retrying cannot work
```

Then check the errors page in `resources.md` for the current class names.

**Model ID.** The lab uses `claude-sonnet-5-5`, the same as topic 2.2. `claude-sonnet-5-5` was confirmed on the models overview page on 2026-11-26 (resources.md section 2). If the API says the model is unknown, check that page and change the `MODEL` line.

---

## Step 1 — Cause a real error and read its fields

**Do this.** Create `see_error.py`. This is the docs' own sample from the lesson, section 3.4, with the `import` line added and the model taken from a constant.

```python
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"

try:
    client.messages.create(
        model=MODEL,
        max_tokens=1024,
        messages=[{"role": "user", "content": "Hello, Claude"}],
    )
except anthropic.EnforcedSpendLimitReachedError as e:
    # One error code: enforced_spend_limit_reached
    print("Monthly spend cap reached:", e.api_message)
except anthropic.RateLimitError as e:
    # One HTTP status: any other 429
    print("Rate limited. Request ID:", e.request_id)
except anthropic.APIConnectionError:
    # An error with no response, such as a network failure or a timeout
    print("Connection failed")
except anthropic.APIStatusError as e:
    # Every other error response
    print(e.status_code)  # HTTP status
    print(e.type)  # error.type
    print(e.api_message)  # error.message
    print(e.error_code)  # error.details.error_code if any
    print(e.details)  # error.details if any
    print(e.request_id)  # request_id
```

Run it with a made-up key, for this one command only:

```bash
ANTHROPIC_API_KEY=not-a-real-key python see_error.py
```

Writing the variable in front of the command sets it for that command alone. Your real key in the shell is not changed, and `not-a-real-key` is not a secret.

**You should see:** six lines, close to this. The message wording and the ID will differ.

```text
401
authentication_error
<a message about the API key>
None
None
req_...
```

The command returns almost at once.

**Why:** a 401 means a problem with the API key. The API answered, so the error is an `APIStatusError`, and none of the three narrower `except` lines above it matched. The last line is the request ID, the value you would give to support. The command was fast because a 401 is a permanent error: the SDK's default policy retries only connection errors, timeouts, 408, 409, 429 and 5xx, so it did not retry this one.

If you see `Connection failed` instead, your network did not reach the API. Fix that before step 2.

---

## Step 2 — Build the agent with the retry policy and the hard stops

**Do this.** Create `resilient_agent.py` with the content below. The top part is the calendar agent from topic 2.2, given here in full so that you do not depend on your old file. The rest is Parts 1, 2 and 3 from the lesson, section 5.

One thing differs from the lesson. The loop sits inside a function, `run_loop`, and the script calls it only when the file is run directly. This lets the later steps import the file without starting the agent.

```python
"""Calendar agent that survives failures. Learning prototype, not production."""
import json
import random
import time

import anthropic

MODEL = "claude-sonnet-5-5"
TASK = ("Today is 2026-11-25. Add a 15-minute standup at 9am tomorrow "
        "unless I have a clash.")

tools = [
    {
        "name": "create_calendar_event",
        "description": "Create a calendar event with a title, a start and an end.",
        "input_schema": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "start": {"type": "string", "format": "date-time"},
                "end": {"type": "string", "format": "date-time"},
            },
            "required": ["title", "start", "end"],
        },
    },
    {
        "name": "list_calendar_events",
        "description": "List existing calendar events.",
        "input_schema": {"type": "object", "properties": {}},
    },
]


def run_tool(name, tool_input):
    if name == "create_calendar_event":
        return {"event_id": "evt_123", "status": "created", "title": tool_input["title"]}
    if name == "list_calendar_events":
        return {"events": [{"title": "Existing meeting", "start": "14:00", "end": "15:00"}]}
    raise ValueError(f"Unknown tool: {name}")


# ---- Part 1: the retry policy ----
client = anthropic.Anthropic(max_retries=0, timeout=60.0)  # we own the retries
MAX_ATTEMPTS = 4     # hard stop 1: attempts per call
BASE_DELAY = 0.5     # seconds
MAX_DELAY = 8.0      # seconds: the cap


class RetriesExhausted(Exception):
    """A retryable error kept happening until attempts ran out."""


def is_retryable(exc):
    if isinstance(exc, anthropic.EnforcedSpendLimitReachedError):
        return False                      # spend cap: retrying cannot work
    if isinstance(exc, anthropic.APIConnectionError):
        return True                       # no response: network or timeout
    if isinstance(exc, anthropic.APIStatusError):
        if exc.response.headers.get("x-should-retry") == "false":
            return False
        status = exc.status_code
        if status is None:                # e.g. a stream error event
            return False
        return status in (408, 409, 429) or status >= 500
    return False


def wait_seconds(exc, attempt):
    response = getattr(exc, "response", None)
    if response is not None and response.headers.get("retry-after"):
        try:
            return float(response.headers["retry-after"])
        except (TypeError, ValueError):
            pass                          # unreadable value: use backoff
    return min(MAX_DELAY, BASE_DELAY * 2 ** attempt) + random.uniform(0, 0.25)


# ---- Part 2: the retrying call ----
def call_with_retry(sleep=time.sleep, **request):
    for attempt in range(MAX_ATTEMPTS):
        try:
            return client.messages.create(**request)
        except anthropic.APIError as exc:
            if not is_retryable(exc):
                raise
            if attempt == MAX_ATTEMPTS - 1:
                raise RetriesExhausted(
                    f"Gave up after {MAX_ATTEMPTS} attempts") from exc
            delay = wait_seconds(exc, attempt)
            print(f"attempt={attempt + 1} "
                  f"status={getattr(exc, 'status_code', None)} "
                  f"request_id={getattr(exc, 'request_id', None)} "
                  f"wait={delay:.2f}s")
            sleep(delay)


# ---- Part 3: the loop with three hard stops ----
MAX_TURNS, MAX_TOOL_FAILURES, MAX_SECONDS = 10, 3, 120


class LoopBudgetExceeded(Exception):
    """The loop hit a hard stop before a final answer."""


def check_input(name, tool_input):
    tool = next((t for t in tools if t["name"] == name), None)
    if tool is None:
        raise ValueError(f"Unknown tool: {name}")
    needed = tool["input_schema"].get("required", [])
    missing = [key for key in needed if key not in tool_input]
    if missing:
        raise ValueError(f"Missing input {missing}. {name} needs {needed}.")


def run_loop(task):
    messages = [{"role": "user", "content": task}]
    started, failures = time.monotonic(), 0
    for _ in range(MAX_TURNS):
        if time.monotonic() - started > MAX_SECONDS:
            raise LoopBudgetExceeded(f"Over {MAX_SECONDS} seconds")
        response = call_with_retry(model=MODEL, max_tokens=1024,
                                   tools=tools, messages=messages)
        if response.stop_reason != "tool_use":
            break
        tool_results = []
        for block in response.content:
            if block.type == "tool_use":
                try:
                    check_input(block.name, block.input)
                    content, is_error = json.dumps(run_tool(block.name, block.input)), False
                    failures = 0
                except Exception as exc:
                    content, is_error = str(exc), True
                    failures += 1
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": content, "is_error": is_error})
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})
        if failures >= MAX_TOOL_FAILURES:
            raise LoopBudgetExceeded(f"{failures} tool failures in a row")
    if response.stop_reason == "tool_use":
        raise LoopBudgetExceeded(f"No final answer after {MAX_TURNS} turns")
    print(next((b.text for b in response.content if b.type == "text"), ""))
    return messages


if __name__ == "__main__":
    run_loop(TASK)
```

Run it once for real (small cost):

```bash
python resilient_agent.py
```

**You should see:** one or two sentences that say the standup was added for tomorrow at 9am. Most likely there is nothing else. If a line starting `attempt=1 status=` appears first, a real transient error happened and your code retried it. That is the lesson working.

**Why:** on a good day the new code is invisible. `call_with_retry` returns on the first success. `check_input` passes. No hard stop trips. The client was built with `max_retries=0`, so one call to `messages.create` is exactly one request, and every failure reaches your code. To see the new code act, you need failures. The next step gives you a free supply.

---

## Step 3 — Build a fake client that fails on command

**Do this.** Create `fake_api.py` with this content. It is test scaffolding, not part of the agent. The exercise and the debug task reuse this file, so keep it.

```python
"""Scripted stand-in for the Anthropic client and its errors.
Costs nothing. Test scaffolding only."""
from types import SimpleNamespace

import anthropic


def text(value):
    return SimpleNamespace(type="text", text=value)


def call(call_id, name, **tool_input):
    return SimpleNamespace(type="tool_use", id=call_id, name=name, input=tool_input)


def reply(stop_reason, *blocks):
    return SimpleNamespace(stop_reason=stop_reason, content=list(blocks))


_NAMES = {400: "BadRequestError", 401: "AuthenticationError",
          403: "PermissionDeniedError", 404: "NotFoundError",
          409: "ConflictError", 413: "ContentTooLargeError",
          429: "RateLimitError", 504: "GatewayTimeoutError",
          529: "OverloadedError"}


def _base_class(status, error_code):
    if status == 429:
        fallback = anthropic.RateLimitError
    elif status >= 500:
        fallback = anthropic.InternalServerError
    else:
        fallback = anthropic.APIStatusError
    if error_code == "enforced_spend_limit_reached":
        return getattr(anthropic, "EnforcedSpendLimitReachedError", fallback)
    return getattr(anthropic, _NAMES.get(status, ""), fallback)


def status_error(status, headers=None, error_code=None, request_id="req_fake_0001"):
    """A stand-in for 'the API answered with this HTTP error status'."""
    base = _base_class(status, error_code)

    class FakeError(base):
        def __init__(self):
            Exception.__init__(self, f"fake HTTP {status}")

    FakeError.__name__ = FakeError.__qualname__ = "Fake" + base.__name__
    FakeError.status_code = status
    FakeError.response = SimpleNamespace(headers=dict(headers or {}))
    FakeError.request_id = request_id
    FakeError.error_code = error_code
    FakeError.api_message = f"fake HTTP {status}"
    return FakeError()


def connection_error():
    """A stand-in for 'no response arrived at all'."""

    class FakeAPIConnectionError(anthropic.APIConnectionError):
        def __init__(self):
            Exception.__init__(self, "fake connection failure: no response arrived")

    return FakeAPIConnectionError()


def timeout_error():
    """A stand-in for a client timeout."""

    class FakeAPITimeoutError(anthropic.APITimeoutError):
        def __init__(self):
            Exception.__init__(self, "fake timeout: no response arrived in time")

    return FakeAPITimeoutError()


class FakeMessages:
    def __init__(self, script, repeat_last):
        self.script = list(script)
        self.repeat_last = repeat_last
        self.calls = 0
        self.last_messages = None

    def create(self, **kwargs):
        if self.calls >= 50:
            raise SystemExit(
                "Simulated runaway: 50 requests in one run. "
                "With the real API this would still be spending money."
            )
        messages = kwargs.get("messages", [])
        self._check_tool_results(messages)
        self.last_messages = list(messages)  # a snapshot, so later appends do not change it
        index = self.calls
        if self.repeat_last:
            index = min(index, len(self.script) - 1)
        self.calls += 1
        if index >= len(self.script):
            raise SystemExit("The script ran out: your code made more requests than expected.")
        item = self.script[index]
        if isinstance(item, BaseException):
            raise item
        return item

    def _check_tool_results(self, messages):
        for position, message in enumerate(messages):
            if message["role"] != "assistant" or isinstance(message["content"], str):
                continue
            wanted = [b.id for b in message["content"]
                      if getattr(b, "type", None) == "tool_use"]
            answered = []
            if position + 1 < len(messages):
                following = messages[position + 1]["content"]
                if not isinstance(following, str):
                    answered = [b.get("tool_use_id") for b in following
                                if isinstance(b, dict) and b.get("type") == "tool_result"]
            missing = [i for i in wanted if i not in answered]
            if missing:
                raise SystemExit(
                    "Simulated 400: tool_use ids were found without tool_result "
                    "blocks immediately after: " + ", ".join(missing)
                )


class FakeClient:
    def __init__(self, script, repeat_last=False):
        self.messages = FakeMessages(script, repeat_last)
```

Check that it loads:

```bash
python -c "import fake_api; print(type(fake_api.status_error(529)).__name__, fake_api.status_error(529).status_code)"
```

**You should see:** `FakeOverloadedError 529`.

**Why:** the lesson says that building a real SDK exception by hand needs an HTTP response object, and that a simple stand-in class is easier. This file follows that advice. You do not need to follow every line. You need to know four things about it.

- You give `FakeClient` a list, the script. Each call to `client.messages.create` uses the next item. If the item is an exception, the fake raises it. If it is a reply, the fake returns it.
- `status_error(529)` makes an exception that is a subclass of the real SDK class for that status. So `isinstance(exc, anthropic.APIStatusError)` in your code is true, exactly as with a real error. It carries `status_code`, `request_id`, `error_code` and `response.headers`, the fields your code reads.
- `connection_error()` and `timeout_error()` make exceptions with no response, like a real dropped connection.
- The fake stops the program after 50 requests, so a runaway loop ends.

**Limit of the fake:** it copies the fields the lesson reads and nothing more. A real error has more in it. If your code behaves differently against the real API, the real API is right.

---

## Step 4 — A transient error: watch the retry and the growing wait

**Do this.** Create `try_it.py`. You add one line to the end of this file in each of the next steps.

```python
"""Lab scratch file: drive call_with_retry with scripted failures. No API calls."""
import resilient_agent as ra
from fake_api import FakeClient, connection_error, reply, status_error, text

OK = reply("end_turn", text("Hello."))


def attempt(label, script, repeat_last=False):
    print(f"--- {label} ---")
    waits = []
    ra.client = FakeClient(script, repeat_last=repeat_last)
    try:
        response = ra.call_with_retry(
            sleep=waits.append, model=ra.MODEL, max_tokens=50,
            messages=[{"role": "user", "content": "Say hello."}])
        print("outcome: answer =", response.content[0].text)
    except Exception as exc:
        print("outcome:", type(exc).__name__, "-", exc)
        if exc.__cause__ is not None:
            print("caused by: status", getattr(exc.__cause__, "status_code", None))
    print("requests:", ra.client.messages.calls)
    print("waits:", [round(w, 2) for w in waits])


attempt("step 4: two 529s, then success", [status_error(529), status_error(529), OK])
```

Run it:

```bash
python try_it.py
```

**You should see:** this, with small differences in the decimals.

```text
--- step 4: two 529s, then success ---
attempt=1 status=529 request_id=req_fake_0001 wait=0.61s
attempt=2 status=529 request_id=req_fake_0001 wait=1.13s
outcome: answer = Hello.
requests: 3
waits: [0.61, 1.13]
```

The first wait is between 0.50 and 0.75. The second is between 1.00 and 1.25. The script finishes at once, with no real waiting.

**Why:** three things happened.

- `ra.client = FakeClient(...)` replaced the real client inside your module, so nothing was sent to the API.
- A 529 means the API is overloaded. That is transient, so `is_retryable` said yes. Your code logged the attempt number, the status, the request ID and the delay, then waited, then sent the same request again.
- The wait doubled: 0.5 then 1.0, plus a random jitter of up to 0.25 seconds each. That is the backoff formula.

The script did not really wait because you passed `sleep=waits.append`. The "sleep" only wrote the delay into a list. This is why `call_with_retry` takes `sleep` as an argument.

Run it two more times and look at the decimals. They change. That is the jitter.

---

## Step 5 — A permanent error: no retry

**Do this.** Add this line to the end of `try_it.py` and run it again.

```python
attempt("step 5: a 401", [status_error(401), OK])
```

**You should see**, after the step 4 output:

```text
--- step 5: a 401 ---
outcome: FakeAuthenticationError - fake HTTP 401
requests: 1
waits: []
```

**Why:** a 401 is a bad key. Sending the same request again cannot fix a bad key. `is_retryable` returned `False`, and the bare `raise` passed the original exception straight to the caller: one request, no log line, no wait. The script had a success waiting as its second item, and your code never asked for it. That is correct.

---

## Step 6 — Hard stop 1: the retries run out

**Do this.** Add these two lines and run again.

```python
attempt("step 6a: 529 every time", [status_error(529)], repeat_last=True)
attempt("step 6b: the connection drops once", [connection_error(), OK])
```

**You should see:**

```text
--- step 6a: 529 every time ---
attempt=1 status=529 request_id=req_fake_0001 wait=0.58s
attempt=2 status=529 request_id=req_fake_0001 wait=1.21s
attempt=3 status=529 request_id=req_fake_0001 wait=2.07s
outcome: RetriesExhausted - Gave up after 4 attempts
caused by: status 529
requests: 4
waits: [0.58, 1.21, 2.07]
--- step 6b: the connection drops once ---
attempt=1 status=None request_id=None wait=0.66s
outcome: answer = Hello.
requests: 2
waits: [0.66]
```

**Why:**

- **6a.** The error is retryable, but it never goes away. After the fourth failed attempt there is no wait. Your code raises `RetriesExhausted`. Four requests and three waits match the table in the lesson, section 4. `caused by: status 529` comes from `raise ... from exc`: the last real error stays attached to the named exception, so you can still read its status and request ID.
- **6b.** A dropped connection has no response, so there is no status and no request ID to log. That is why the code uses `getattr(exc, "status_code", None)`. It is still retryable, and the second attempt worked.

Add up the waits in 6a. Before giving up, one call spent about 3.5 to 4.25 seconds waiting. The lesson's limits section warns about this: retries add delay.

---

## Step 7 — The API tells you what to do: `retry-after` and `x-should-retry`

**Do this.** Add these two lines and run again.

```python
attempt("step 7a: a 429 with retry-after",
        [status_error(429, headers={"retry-after": "20"}), OK])
attempt("step 7b: a 500 with x-should-retry false",
        [status_error(500, headers={"x-should-retry": "false"}), OK])
```

**You should see:**

```text
--- step 7a: a 429 with retry-after ---
attempt=1 status=429 request_id=req_fake_0001 wait=20.00s
outcome: answer = Hello.
requests: 2
waits: [20.0]
--- step 7b: a 500 with x-should-retry false ---
outcome: FakeInternalServerError - fake HTTP 500
requests: 1
waits: []
```

**Why:**

- **7a.** The response carried a `retry-after` header, so `wait_seconds` used it and did not compute a backoff. There is no jitter, and the value is exactly 20. Notice that 20 is larger than `MAX_DELAY`, which is 8. The cap applies only to the computed backoff. When the API says how long to wait, the code waits that long.
- **7b.** A 500 is normally retryable. This one said `x-should-retry: false`, and `is_retryable` checks that header before it checks the status. The docs say to retry a 500 only if that header is not `false`.

The fake sends `"20"` because the code converts it with `float(...)`. The SDK's own source reads three forms (`retry-after-ms`, then `retry-after` as float seconds, then an HTTP date; lesson section 3.10), and this lab's code reads only the plain-seconds form. Step 17 shows what that means. You cannot check a real header in this lab without hitting a real limit, so that item stays open.

---

## Step 8 — The spend cap, and why the order of checks matters

**Do this.** Add this line and run again.

```python
attempt("step 8: the monthly spend cap",
        [status_error(429, error_code="enforced_spend_limit_reached")], repeat_last=True)
```

**You should see:**

```text
--- step 8: the monthly spend cap ---
outcome: FakeEnforcedSpendLimitReachedError - fake HTTP 429
requests: 1
waits: []
```

**Now break it on purpose.** In `resilient_agent.py`, comment out the first check in `is_retryable`:

```python
    # if isinstance(exc, anthropic.EnforcedSpendLimitReachedError):
    #     return False                      # spend cap: retrying cannot work
```

Run `python try_it.py` again and look at the step 8 block.

**You should see:**

```text
--- step 8: the monthly spend cap ---
attempt=1 status=429 request_id=req_fake_0001 wait=0.55s
attempt=2 status=429 request_id=req_fake_0001 wait=1.19s
attempt=3 status=429 request_id=req_fake_0001 wait=2.11s
outcome: RetriesExhausted - Gave up after 4 attempts
caused by: status 429
requests: 4
waits: [0.55, 1.19, 2.11]
```

**Why:** a spend-cap error is a kind of `RateLimitError` with status 429. Without the first check it reaches the status test, 429 is on the retry list, and the code retries. Every retry fails, because the docs say a spend-cap 429 "fails until access resumes". You made four requests where one was enough, and the final error now says "retries exhausted", which hides the real cause. Note also that there is no `retry-after` on this error, so the waits fell back to the backoff formula.

**Then restore** the two lines, and run again to confirm one request.

---

## Step 9 — Why the client has `max_retries=0` (real network, no cost expected)

**Do this.** Create `try_double.py`.

```python
"""Compare one retry policy with two stacked ones. Uses real waits."""
import time

import anthropic

import resilient_agent as ra


def timed(label, client):
    ra.client = client
    started = time.monotonic()
    try:
        ra.call_with_retry(model=ra.MODEL, max_tokens=20,
                           messages=[{"role": "user", "content": "Hi"}])
    except Exception as exc:
        print(label, "->", type(exc).__name__)
    print(f"{label}: {time.monotonic() - started:.1f} seconds")


timed("one policy (max_retries=0)", anthropic.Anthropic(max_retries=0, timeout=0.001))
timed("stacked (SDK default retries)", anthropic.Anthropic(timeout=0.001))
```

Run it. It takes a quarter of a minute or so, because this time the waits are real.

```bash
python try_double.py
```

**You should see:** for each of the two runs, three lines starting `attempt=` with `status=None request_id=None`, then `-> RetriesExhausted`, then the time. The first time is about 3.5 to 4.5 seconds. The second time is clearly longer, by several seconds.

We give no exact figure for the second run, but you can estimate it from the SDK formula in lesson section 3.10. Inside each of your four attempts the SDK waits twice (raw 0.5 s and 1 s, each shortened by up to 25 percent), so about 1.1 to 1.5 seconds per attempt, or about 4.5 to 6 seconds in all. Add your own three waits (3.5 to 4.25 seconds) and the second run should take roughly 8 to 10.5 seconds. Real connection set-up adds a little. This is our estimate, not a measured figure.

**Why:** a timeout of 0.001 seconds is one millisecond. No request can finish that fast, so every attempt fails with a timeout, which is a connection error and retryable.

- In the first run the client has `max_retries=0`. Your four attempts are four real attempts. The time is your three waits: about 0.5 + 1 + 2 seconds.
- In the second run the client keeps the SDK default of two retries. Each of your four attempts is, inside the SDK, up to three attempts with waits between them. Four times three is up to twelve real attempts for one logical call, and the SDK's waits are added to yours. Your log still shows only three lines. You cannot see the extra attempts from your own code.

This is common mistake 1. To see the hidden attempts, run the script again with the SDK's own logging on:

```bash
ANTHROPIC_LOG=info python try_double.py
```

The content team did not see what these log lines look like. Expect more request lines in the second run than in the first.

---

## Step 10 — Bad tool input is not an API error

**Do this.** Create `try_loop.py`. In this script the "model" first calls `create_calendar_event` without `start` and `end`, then corrects itself.

```python
"""Lab scratch file: drive the whole loop with scripted model replies. No API calls."""
import resilient_agent as ra
from fake_api import FakeClient, call, reply, text

ra.client = FakeClient([
    reply("tool_use", call("toolu_1", "create_calendar_event", title="Standup")),
    reply("tool_use", call("toolu_2", "create_calendar_event", title="Standup",
                           start="2026-11-26T09:00:00", end="2026-11-26T09:15:00")),
    reply("end_turn", text("The standup is booked.")),
])

try:
    messages = ra.run_loop("scripted task")
    for message in messages:
        if isinstance(message["content"], list):
            for block in message["content"]:
                if isinstance(block, dict) and block.get("type") == "tool_result":
                    print(block["is_error"], "|", block["content"])
except ra.LoopBudgetExceeded as exc:
    print("stopped:", exc)
print("requests:", ra.client.messages.calls)
```

Run it:

```bash
python try_loop.py
```

**You should see:**

```text
The standup is booked.
True | Missing input ['start', 'end']. create_calendar_event needs ['title', 'start', 'end'].
False | {"event_id": "evt_123", "status": "created", "title": "Standup"}
requests: 3
```

**Why:** look at what did not happen. No exception came from the SDK, and no `attempt=` line was printed. `call_with_retry` had nothing to do, because all three API calls succeeded. The failure was inside your loop: the model gave the tool input your code could not use.

`check_input` caught it before the tool ran. The loop sent back a `tool_result` with `is_error` set to true and a message that says what is missing and what the tool needs. The "model" read that and called the tool again with all three values. Every `tool_use` still got exactly one `tool_result`, which is why the fake did not report a simulated 400.

Sending the same API request again would not have helped here. The fix had to come from the model, and the error message is how you ask for it.

---

## Step 11 — Replace the hand check with schema validation

The lesson says `check_input` is a small hand-written check, and that in the lab you replace it with the schema validation from topic 1.3.

**Do this.** In `resilient_agent.py`, add this import below `import anthropic`:

```python
from jsonschema import Draft202012Validator
```

Replace the whole `check_input` function with this:

```python
def check_input(name, tool_input):
    tool = next((t for t in tools if t["name"] == name), None)
    if tool is None:
        raise ValueError(f"Unknown tool: {name}")
    validator = Draft202012Validator(tool["input_schema"])
    problems = sorted(error.message for error in validator.iter_errors(tool_input))
    if problems:
        raise ValueError(f"Invalid input for {name}: {'; '.join(problems)}. "
                         "Correct these and call the tool again.")
```

In `try_loop.py`, change the first reply so that the input has all three keys but `title` is a number:

```python
    reply("tool_use", call("toolu_1", "create_calendar_event", title=42,
                           start="2026-11-26T09:00:00", end="2026-11-26T09:15:00")),
```

Run `python try_loop.py`.

**You should see:** the same four lines as step 10, except that the `True |` line now starts `Invalid input for create_calendar_event:` and names the problem. The wording comes from `jsonschema`. Expect something like `42 is not of type 'string'`.

**Why:** the hand check only asked "is every required key present?". A `title` of 42 passed it, and the stub tool would have created an event with a number as its title. The schema check uses the tool's own `input_schema`, the same object you send to the model, so the rule is written once. `iter_errors` reports every problem, not only the first, so the model can fix them all in one try.

Two limits from topic 1.3 still apply. `format` (here `date-time`) is not enforced by default. And a schema describes a shape: it cannot know whether a value is safe or makes sense.

---

## Step 12 — Hard stop on tool failures, then count per tool

**Do this, part 1.** In `try_loop.py`, replace the whole `FakeClient([...])` script with a model that never corrects itself:

```python
ra.client = FakeClient([
    reply("tool_use", call("toolu_1", "create_calendar_event", title="Standup")),
], repeat_last=True)
```

Run it.

**You should see:**

```text
stopped: 3 tool failures in a row
requests: 3
```

**Why:** each turn, the same bad call fails the check and adds 1 to `failures`. On the third, the loop raises `LoopBudgetExceeded`. Without this cap, the run would have gone on to `MAX_TURNS`, paying for a longer request each time.

**Do this, part 2.** Now a model that makes the same bad call and one good call in every turn:

```python
ra.client = FakeClient([
    reply("tool_use",
          call("toolu_1", "create_calendar_event", title="Standup"),
          call("toolu_2", "list_calendar_events")),
], repeat_last=True)
```

Run it.

**You should see:**

```text
stopped: No final answer after 10 turns
requests: 10
```

**Why:** the cap did not trip. The good `list_calendar_events` call reset `failures` to 0 every turn, although `create_calendar_event` failed ten times in a row. The lesson lists this as a known simplification: the count is for any tool, and the team advice is to cap failures of the same tool.

**Do this, part 3.** Fix it in `run_loop`. Change three places.

The starting value:

```python
    started, failures = time.monotonic(), {}   # tool name -> failures in a row
```

The two lines that update the count:

```python
                    failures[block.name] = 0
                except Exception as exc:
                    content, is_error = str(exc), True
                    failures[block.name] = failures.get(block.name, 0) + 1
```

The check after the two `append` lines:

```python
        worst = max(failures.values(), default=0)
        if worst >= MAX_TOOL_FAILURES:
            raise LoopBudgetExceeded(f"{worst} failures in a row for one tool")
```

Run `python try_loop.py` again.

**You should see:**

```text
stopped: 3 failures in a row for one tool
requests: 3
```

**Why:** each tool now has its own count. A success resets only that tool's count. The check still comes after both `append` lines, so `messages` is in a valid state when the exception is raised.

---

## Step 13 — Hard stops 2 and 3: turns and time

You saw hard stop 2 in step 12, part 2: `No final answer after 10 turns`. In topic 2.2 that case printed a message. Here it raises a named exception, so a caller cannot take a capped run for a finished one.

**Do this.** Test hard stop 3. In `try_loop.py`, add this line just above the `try:` line:

```python
ra.MAX_SECONDS = -1   # any elapsed time is now over budget
```

Run it.

**You should see:**

```text
stopped: Over -1 seconds
requests: 0
```

**Why:** the loop checks the time budget at the top of every turn, before it sends anything. With a budget of -1, the first check fails, so no request was made. A negative budget is only a trick to trip the check without waiting two minutes.

Remember the limit the lesson states: the budget is checked between turns only. One call can still take up to the client `timeout`, and the waits inside `call_with_retry` are not checked against it. The exercise asks you to close part of that gap.

**Then remove** the `ra.MAX_SECONDS = -1` line.

---

## Step 14 — Read the request ID and the rate-limit headers (one real request, very small cost)

**Do this.** Create `see_headers.py`.

```python
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"

raw = client.messages.with_raw_response.create(
    model=MODEL, max_tokens=20,
    messages=[{"role": "user", "content": "Say hi."}],
)

for name in ("request-id",
             "anthropic-ratelimit-requests-limit",
             "anthropic-ratelimit-requests-remaining",
             "anthropic-ratelimit-requests-reset",
             "anthropic-ratelimit-input-tokens-remaining",
             "anthropic-ratelimit-output-tokens-remaining",
             "retry-after"):
    print(name, "=", raw.headers.get(name))

message = raw.parse()
print("message._request_id =", message._request_id)
print("stop_reason =", message.stop_reason)
```

Run it:

```bash
python see_headers.py
```

**You should see:** a `request-id` that starts with `req_`. Numbers for the limit and the remaining values. A date and time for the reset value, in RFC 3339 form. `retry-after = None`, because this was not a 429. `message._request_id` with the same value as the `request-id` header. A stop reason.

**Why:** every response carries a request ID, on success as well as on failure. On a success you read `message._request_id`, which is a public property despite the underscore. On an error you read `e.request_id`. The rate-limit headers let you watch a limit before you hit it. `with_raw_response` is how you reach headers on a successful call, and `parse()` gives you the usual message.

Your numbers depend on your account's tier. The lesson gives example limits and says they change.

---

# Added steps 15 to 23 (added 2026-11, deepening)

These steps practise lesson sections 3.10 to 3.19 and Parts 4 to 9. They are all offline. Each is its own small script in your `work/` folder. Run them in order. The outputs below are worked out by hand from the code, not copied from a run, so small differences in spacing are possible. Decimals are avoided on purpose: every line shown is the same on every run.

Steps 15 and 16 need nothing but `resilient_agent.py`. Step 16b (added 2026-11, deepening) needs `fake_api.py` and makes `pairing.py`. Steps 19, 20, 22 and 23 need `fake_api.py`, and step 20 also needs `pairing.py` from step 16b. Step 21 needs Python 3.11 or later for `asyncio.timeout` (resources.md fact 65). If you have 3.10, see the `asyncio.wait_for` route in that step (resources.md fact 66).

## Step 15 — Run each write tool once, keyed on the business fields (added 2026-11, deepening)

**Do this.** Create `try_once.py`. It is lesson Part 4 (`tool_key` and `run_tool_once`) with one change: a list records every real run, so you can count them. A write tool is keyed on the fields that identify the operation (`title` and `start`), not on the `tool_use` id. Lesson 3.11 explains why: when the model re-issues a call it arrives with a NEW `tool_use` id, so an id-only key would let the duplicate through. A `block.id` key alone is only for a replay of the same saved block, or for read-only or harmless tools.

```python
"""Lab scratch file: a write tool must not run twice for the same business key."""
import json
from types import SimpleNamespace

import resilient_agent as ra

WRITE_TOOLS = {"create_calendar_event"}
done = {}       # key -> stored result text
runs = []       # one entry per REAL execution of a tool


def tool_key(block):
    i = block.input
    if block.name in WRITE_TOOLS:
        # business key: every field that makes two writes different
        return f"{block.name}:{i.get('title')}:{i.get('start')}"
    return block.id                     # reads and harmless tools: the id is enough


def run_tool_once(block):
    key = tool_key(block)
    if key in done:
        return done[key]                # a repeat or a re-issue: return the stored result
    runs.append(key)
    result = json.dumps(ra.run_tool(block.name, block.input))
    if block.name in WRITE_TOOLS:
        done[key] = result              # remember only completed writes
    return result


write = SimpleNamespace(id="toolu_1", name="create_calendar_event",
                        input={"title": "Standup", "start": "2026-11-26T09:00:00",
                               "end": "2026-11-26T09:15:00"})
first = run_tool_once(write)
second = run_tool_once(write)                       # the same block replayed
print(first)
print("same result on the replay:", second == first)

reissue = SimpleNamespace(id="toolu_3", name=write.name, input=dict(write.input))
third = run_tool_once(reissue)                      # a NEW id, same title and start
print("same result on a re-issue with a new id:", third == first)
print("real executions:", len(runs))

other = SimpleNamespace(id="toolu_4", name=write.name,
                        input={"title": "Retro", "start": "2026-11-26T16:00:00",
                               "end": "2026-11-26T16:30:00"})
run_tool_once(other)                                # a different event must still run
print("real executions after a different event:", len(runs))

read = SimpleNamespace(id="toolu_2", name="list_calendar_events", input={})
run_tool_once(read)
run_tool_once(read)
print("real executions after two reads:", len(runs))
```

Run it:

```bash
python try_once.py
```

**You should see:**

```text
{"event_id": "evt_123", "status": "created", "title": "Standup"}
same result on the replay: True
same result on a re-issue with a new id: True
real executions: 1
real executions after a different event: 2
real executions after two reads: 4
```

**Why:** the write tool ran once, although it was asked for three times. The replay (`toolu_1` again) and the re-issue (`toolu_3`, a new id) both built the key `create_calendar_event:Standup:2026-11-26T09:00:00`, found it in `done` and returned the stored text. A key built on `block.id` would have caught only the replay. The "Retro" event has a different title and start, so it has a different key and ran: 2 real executions. The read-only tool is not stored, so both reads ran: 2 + 2 = 4. That is the rule from section 3.11. A read can safely run again. A write must not, unless the service itself ignores repeats.

A business key must include every field that makes two writes different. Try it: change `tool_key` to use `i.get('sku')` and `i.get('date')`, which this tool does not have. Every calendar write then gets the key `create_calendar_event:None:None`, "Retro" is silently skipped, and the "Standup" result comes back for it. A key with a missing field (`None`) merges different writes into one.

Now the limit. This protects against a repeat that your code *sees*. It does not protect against a timeout inside the tool: the write may have happened in the service, and `done` has no entry because the tool never returned. That is why the lesson says to also pass the key to the service, and not to retry a write after a timeout unless it is idempotent. Say in one sentence, in your notes, which of the two cases this script covers.

---

## Step 16 — Save a checkpoint and replay from it (added 2026-11, deepening)

**One keying scheme (added 2026-12, fix).** The `done` store in this lab is keyed by `tool_key(block)`, the same function as in step 15: the business key (`name:title:start`) for write tools, and the `tool_use` id for read-only tools. Writes are what `done` protects, so in practice its keys are business keys. The replay check therefore builds `tool_key(block)` for each block it is asked to run and looks THAT up in `done`. It never compares a raw `tool_use` id with `done`. If you look up raw ids in a store that holds business keys, every write looks "still to run" and runs again.

**Do this.** Create `try_checkpoint.py`. This is lesson Part 4's `save_checkpoint(path, messages, turn, done)` and `load_checkpoint`, with the same four arguments as in the lesson and in exercise K5. The transcript here is written by hand as plain dictionaries. SDK content blocks cannot go straight into `json.dump`. Step 16b, right after this step, converts a response to plain data with `to_dict()`.

```python
"""Lab scratch file: atomic checkpoint, then decide what must still run."""
import json
import os
from types import SimpleNamespace

CHECKPOINT = "checkpoint.json"
WRITE_TOOLS = {"create_calendar_event"}


def tool_key(block):                    # the same function as in step 15
    i = block.input
    if block.name in WRITE_TOOLS:
        return f"{block.name}:{i.get('title')}:{i.get('start')}"
    return block.id


def save_checkpoint(path, messages, turn, done):
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump({"messages": messages, "turn": turn, "done": done}, f)
    os.replace(tmp, path)               # temp file, then rename


def load_checkpoint(path):
    if not os.path.exists(path):
        return None
    with open(path) as f:
        return json.load(f)


if os.path.exists(CHECKPOINT):
    os.remove(CHECKPOINT)
print("before:", load_checkpoint(CHECKPOINT))

messages = [
    {"role": "user", "content": "book the standup"},
    {"role": "assistant", "content": [
        {"type": "tool_use", "id": "toolu_1", "name": "create_calendar_event",
         "input": {"title": "Standup", "start": "2026-11-26T09:00:00"}}]},
    {"role": "user", "content": [
        {"type": "tool_result", "tool_use_id": "toolu_1",
         "content": "{\"status\": \"created\"}"}]},
]
standup = SimpleNamespace(id="toolu_1", name="create_calendar_event",
                          input={"title": "Standup", "start": "2026-11-26T09:00:00"})
done = {tool_key(standup): "{\"status\": \"created\"}"}   # keyed by tool_key, not by id
save_checkpoint(CHECKPOINT, messages, 1, done)
print("temp file left behind:", os.path.exists(CHECKPOINT + ".tmp"))

state = load_checkpoint(CHECKPOINT)
print("turn:", state["turn"], "| messages:", len(state["messages"]),
      "| done:", list(state["done"]))

# After a crash the replay meets toolu_1 again, plus a new write toolu_2.
retro = SimpleNamespace(id="toolu_2", name="create_calendar_event",
                        input={"title": "Retro", "start": "2026-11-26T16:00:00"})
asked = [standup, retro]
print("still to run:", [b.id for b in asked if tool_key(b) not in state["done"]])
os.remove(CHECKPOINT)
```

Run it:

```bash
python try_checkpoint.py
```

**You should see:**

```text
before: None
temp file left behind: False
turn: 1 | messages: 3 | done: ['create_calendar_event:Standup:2026-11-26T09:00:00']
still to run: ['toolu_2']
```

**Why:** `os.replace` swaps the finished temporary file over the real one in one step, so a crash during the write leaves the old checkpoint whole, not half a file. After loading, the replayed `toolu_1` builds the key `create_calendar_event:Standup:2026-11-26T09:00:00`, finds it in `done`, and is skipped. Only `toolu_2` (the "Retro" write), whose key has no stored result, is a candidate to run. Try the wrong check, `i not in state["done"]` with raw ids: both calls would be "still to run", because `done` holds business keys. This is the replay rule from section 3.19. A checkpoint is only as good as what you put in it: if a tool had a side effect you did not record in `done`, a replay can repeat it.

---

## Step 16b — Checkpoint a transcript that came from a response, and resume (added 2026-11, deepening)

Step 16 used hand-written dictionaries. A real loop's `messages` holds the assistant turn from `response.content`, which is a list of SDK objects, and `json.dump` fails on them. The Python SDK page says responses are Pydantic models (typed Python objects that the SDK builds for each response, not plain dictionaries), and under "Response models" it shows `message.to_dict()` ("Convert to dictionary") and `message.to_json()`. (resources.md fact 67.) The page shows these on the `message` object only. This step uses a stand-in with a `to_dict()` method, because the lab sends nothing to the API. It does not prove that the real API accepts the converted dictionaries as history. The lesson says to test that before you rely on it (Part 4).

**Do this.** First create `pairing.py`. It is our own check that every `tool_use` has its `tool_result` straight after it, and the reverse. It works on plain dictionaries. The fake client in `fake_api.py` cannot do this for dictionaries, because it looks for attributes, so this check does it.

```python
"""pairing.py: check tool_use / tool_result pairs in a list of plain-dict messages.
Our own test helper, not an SDK feature."""


def pairing_ok(messages):
    for pos, m in enumerate(messages):
        if m["role"] == "assistant" and isinstance(m["content"], list):
            wanted = [b["id"] for b in m["content"] if b.get("type") == "tool_use"]
            nxt = messages[pos + 1]["content"] if pos + 1 < len(messages) else []
            answered = [b.get("tool_use_id") for b in nxt
                        if isinstance(nxt, list) and b.get("type") == "tool_result"]
            if any(i not in answered for i in wanted):
                return False                      # a tool_use with no result
        if m["role"] == "user" and isinstance(m["content"], list):
            ids = [b.get("tool_use_id") for b in m["content"]
                   if b.get("type") == "tool_result"]
            prev = messages[pos - 1]["content"] if pos > 0 else []
            have = [b.get("id") for b in prev
                    if isinstance(prev, list) and b.get("type") == "tool_use"]
            if any(i not in have for i in ids):
                return False                      # a result with no tool_use
    return True
```

Then create `try_checkpoint_real.py`.

```python
"""Lab scratch file: checkpoint a transcript built from a response, then resume."""
import json
import os

from fake_api import FakeClient, call, reply, text
from pairing import pairing_ok

CHECKPOINT = "checkpoint2.json"
WRITE_TOOLS = {"create_calendar_event"}


def tool_key(block):                    # the same function as in steps 15 and 16
    i = block.input
    if block.name in WRITE_TOOLS:
        return f"{block.name}:{i.get('title')}:{i.get('start')}"
    return block.id


class FakeMessage:
    """Stands in for an SDK response. Like the real one it has to_dict()."""
    def __init__(self, stop_reason, *blocks):
        self.stop_reason, self.content = stop_reason, list(blocks)

    def to_dict(self):
        return {"type": "message", "role": "assistant", "stop_reason": self.stop_reason,
                "content": [dict(vars(b)) for b in self.content]}


def assistant_turn(response):
    return {"role": "assistant", "content": response.to_dict()["content"]}


def save_checkpoint(path, messages, turn, done):
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump({"messages": messages, "turn": turn, "done": done}, f)
    os.replace(tmp, path)


def load_checkpoint(path):
    if not os.path.exists(path):
        return None
    with open(path) as f:
        return json.load(f)


response = FakeMessage("tool_use", call("toolu_1", "create_calendar_event",
                                        title="Standup", start="2026-11-26T09:00:00",
                                        end="2026-11-26T09:15:00"))
try:
    json.dumps({"content": response.content})
except TypeError:
    print("json.dump on the raw blocks: TypeError")

messages = [{"role": "user", "content": "book the standup"}]
messages.append(assistant_turn(response))
messages.append({"role": "user", "content": [
    {"type": "tool_result", "tool_use_id": "toolu_1", "content": "{\"status\": \"created\"}"}]})
done = {tool_key(response.content[0]): "{\"status\": \"created\"}"}   # keyed as in step 16
save_checkpoint(CHECKPOINT, messages, 1, done)

state = load_checkpoint(CHECKPOINT)                      # a "restart"
print("turn:", state["turn"], "| messages:", len(state["messages"]),
      "| done:", list(state["done"]))
print("pairs intact after resume:", pairing_ok(state["messages"]))
# the replay meets toolu_1 again, plus a new write toolu_2
asked = [response.content[0],
         call("toolu_2", "create_calendar_event", title="Retro", start="2026-11-26T16:00:00")]
print("still to run:", [b.id for b in asked if tool_key(b) not in state["done"]])

resumed = FakeClient([reply("end_turn", text("Booked."))])
final = resumed.messages.create(model="m", messages=state["messages"])
print("fake accepted the resumed history:", final.content[0].text)
os.remove(CHECKPOINT)
```

Run it:

```bash
python try_checkpoint_real.py
```

**You should see:**

```text
json.dump on the raw blocks: TypeError
turn: 1 | messages: 3 | done: ['create_calendar_event:Standup:2026-11-26T09:00:00']
pairs intact after resume: True
still to run: ['toolu_2']
fake accepted the resumed history: Booked.
```

**Why:**

- The raw blocks are objects, so `json.dump` raises `TypeError`. `assistant_turn` takes `response.to_dict()["content"]`, which is plain data, so the checkpoint writes. In a real loop you append `assistant_turn(response)` in place of `{"role": "assistant", "content": response.content}`.
- After the load, the transcript has the same three messages and the pairing check passes: each `tool_use` still has its `tool_result` straight after it. The key for `toolu_1` (`create_calendar_event:Standup:2026-11-26T09:00:00`) is in `done`, so it does not run again. Only `toolu_2`, whose key is not in `done`, is a candidate to run. The replay check looks up `tool_key(block)`, never the raw id.
- What this does not show: the real `to_dict()` output has more fields than the stand-in, and the docs do not say it can be sent back unchanged as history. To check that against the real API, change the assistant `append` in `run_loop` to `assistant_turn(response)` (copy the helper into `resilient_agent.py`) and run the agent once. That is a small cost, like step 2. If the API rejects a response-only field, strip it. We could not verify this.

---

## Step 17 — What the SDK waits, and what your code does with `retry-after` (added 2026-11, deepening)

**Do this.** Create `try_waits.py`.

```python
"""Lab scratch file: the SDK backoff formula and the limits of wait_seconds."""
import resilient_agent as ra
from fake_api import status_error

print("SDK formula: min(0.5 * 2.0 ** n, 8.0), then times (1 - 0.25 * random())")
for n in range(6):
    raw = min(0.5 * 2.0 ** n, 8.0)
    print(f"n={n} raw={raw:.3f} sdk range {raw * 0.75:.3f} to {raw:.3f}")

long_wait = status_error(429, headers={"retry-after": "300"})
print("our wait with retry-after 300:", ra.wait_seconds(long_wait, 0))


def capped_wait(exc, attempt, cap=20.0):
    return min(ra.wait_seconds(exc, attempt), cap)


print("capped wait:", capped_wait(long_wait, 0))

ms_only = status_error(429, headers={"retry-after-ms": "1500"})
print("retry-after-ms only, so plain backoff:", 0.5 <= ra.wait_seconds(ms_only, 0) <= 0.75)
```

Run it:

```bash
python try_waits.py
```

**You should see:**

```text
SDK formula: min(0.5 * 2.0 ** n, 8.0), then times (1 - 0.25 * random())
n=0 raw=0.500 sdk range 0.375 to 0.500
n=1 raw=1.000 sdk range 0.750 to 1.000
n=2 raw=2.000 sdk range 1.500 to 2.000
n=3 raw=4.000 sdk range 3.000 to 4.000
n=4 raw=8.000 sdk range 6.000 to 8.000
n=5 raw=8.000 sdk range 6.000 to 8.000
our wait with retry-after 300: 300.0
capped wait: 20.0
retry-after-ms only, so plain backoff: True
```

**Why:**

- The first loop prints the formula from lesson section 3.10. The raw waits double and stop at 8. Jitter only shortens each wait, by up to 25 percent. That differs from your own `wait_seconds`, which adds up to 0.25 seconds.
- The next line is the trap. A server that says "wait 300 seconds" gets a 300 second sleep from `wait_seconds`. The SDK has no 60-second cap either. Your total time budget must cover this case (exercise R5 does).
- `capped_wait` is a team-advice fix: take the smaller of the header value and a limit you choose. The 20 is our choice. A better design gives up when the wait would pass the total deadline.
- The last line shows what the plain-seconds reader ignores. The SDK reads `retry-after-ms` first. Your `wait_seconds` does not look at it, so it falls back to backoff. Decide for your own code whether to read it. The lesson says only what the SDK source does, not what the API sends in every case.

---

## Step 18 — A token bucket and a semaphore (added 2026-11, deepening)

**Needs topic 1.4 (async code).** This step uses `async def`, `await`, `async with`, `asyncio.run`, `asyncio.Lock` and `asyncio.Semaphore`. If you have not done 1.4, read it first, or skip steps 18 and 21 and come back.

**Do this.** Create `throttle.py` with lesson Part 6's class, then `try_throttle.py`.

```python
"""throttle.py: a small token bucket. Learning prototype."""
import asyncio
import time


class TokenBucket:
    def __init__(self, capacity, refill_per_sec):
        self.capacity, self.rate = capacity, refill_per_sec
        self.tokens, self.last = capacity, time.monotonic()
        self.lock = asyncio.Lock()

    async def acquire(self, cost=1):
        if cost > self.capacity:
            raise ValueError("cost is larger than the bucket")
        while True:
            async with self.lock:
                now = time.monotonic()
                self.tokens = min(self.capacity,
                                  self.tokens + (now - self.last) * self.rate)
                self.last = now
                if self.tokens >= cost:
                    self.tokens -= cost
                    return
                wait = (cost - self.tokens) / self.rate
            await asyncio.sleep(wait)

    def slow_down(self, factor=0.5):
        self.rate = max(self.rate * factor, 0.01)
```

```python
"""Lab scratch file: rate (bucket) versus concurrency (semaphore)."""
import asyncio
import time

from throttle import TokenBucket


async def main():
    bucket = TokenBucket(capacity=3, refill_per_sec=20.0)
    started = time.monotonic()
    for _ in range(6):
        await bucket.acquire(1)
    elapsed = time.monotonic() - started
    print("six acquires took at least 0.14 s:", elapsed >= 0.14)
    print("and finished within 1 s:", elapsed < 1.0)

    slots = asyncio.Semaphore(2)
    running = peak = 0

    async def job():
        nonlocal running, peak
        async with slots:
            running += 1
            peak = max(peak, running)
            await asyncio.sleep(0.01)
            running -= 1

    await asyncio.gather(*(job() for _ in range(8)))
    print("peak concurrent jobs:", peak)

    bucket.slow_down()
    print("rate after one 429:", bucket.rate)
    for _ in range(10):
        bucket.slow_down()
    print("rate never reaches zero:", bucket.rate)

    try:
        await bucket.acquire(10)
    except ValueError as exc:
        print("ValueError:", exc)


asyncio.run(main())
```

Run it:

```bash
python try_throttle.py
```

**You should see:**

```text
six acquires took at least 0.14 s: True
and finished within 1 s: True
peak concurrent jobs: 2
rate after one 429: 10.0
rate never reaches zero: 0.01
ValueError: cost is larger than the bucket
```

**Why:**

- The bucket holds 3 tokens and refills at 20 per second. The first three acquires are instant. Each of the other three has to wait about 0.05 seconds, so six acquires need about 0.15 seconds. That is a limit on **rate**.
- The semaphore let at most 2 of the 8 jobs run at once. That is a limit on **concurrency**. It says nothing about how fast jobs start. A semaphore of 4 lets four requests start in the same millisecond, even when the API enforces something like 1 request per second. That is common mistake 15.
- `slow_down` halves the rate each time, and the floor of 0.01 stops it from reaching zero. The lesson notes that nothing speeds the rate up again. Exercise Part B asks you to add that.
- A cost bigger than the whole bucket can never be paid, so `acquire` refuses it at once instead of waiting for ever.

---

## Step 19 — A circuit breaker and a fallback model (added 2026-11, deepening)

**Do this.** Create `breaker.py` with lesson Part 7's classes. Then `try_breaker.py`.

```python
"""breaker.py: a small circuit breaker. Learning prototype."""
import time


class CircuitOpen(Exception):
    """The breaker is open: failing fast."""


class CircuitBreaker:
    def __init__(self, threshold=5, reset_after=30.0, clock=time.monotonic):
        self.threshold, self.reset_after, self.clock = threshold, reset_after, clock
        self.failures, self.opened_at, self.state = 0, None, "closed"

    def before_call(self):
        if self.state == "open":
            if self.clock() - self.opened_at < self.reset_after:
                raise CircuitOpen("failing fast")
            self.state = "half_open"            # let a trial call through

    def on_success(self):
        self.failures, self.state = 0, "closed"

    def on_failure(self):
        self.failures += 1
        if self.state == "half_open" or self.failures >= self.threshold:
            self.state, self.opened_at = "open", self.clock()
```

First the state machine, with a clock you control. Add this to a new file `try_states.py`:

```python
from breaker import CircuitBreaker, CircuitOpen

t = [0.0]
b = CircuitBreaker(threshold=2, reset_after=30.0, clock=lambda: t[0])
b.on_failure()
print(b.state)
b.on_failure()
print(b.state)
try:
    b.before_call()
except CircuitOpen as exc:
    print("fast fail:", exc)
t[0] = 31.0
b.before_call()
print(b.state)
b.on_failure()
print(b.state)
t[0] = 62.0
b.before_call()
print(b.state)
b.on_success()
print(b.state, b.failures)
```

Run `python try_states.py`.

**You should see:**

```text
closed
open
fast fail: failing fast
half_open
open
half_open
closed 0
```

**Why:** the first failure leaves it Closed (threshold 2). The second opens it. While open, `before_call` fails fast. At 31 seconds the 30-second timer has run out, so the next call is a trial (Half-Open). That trial fails, so it goes straight back to Open and the timer restarts at 31. At 62 it is Half-Open again, and a success closes it and resets the count. This is the table in section 3.14.

**Now the fallback.** Create `try_breaker.py`. The per-attempt log lines of `call_with_retry` are hidden so that the output is the same every run.

```python
"""Lab scratch file: breaker plus fallback model, all scripted."""
import contextlib
import io

import anthropic

import resilient_agent as ra
from breaker import CircuitBreaker, CircuitOpen
from fake_api import FakeClient, reply, status_error, text

PRIMARY, FALLBACK = "claude-sonnet-5-5", "claude-haiku-5-5"   # FALLBACK is our choice
OK = reply("end_turn", text("Hello."))


class DegradedMode(Exception):
    """Every model is unavailable."""


class Router:
    """Sends each request to the fake client that stands for its model."""
    def __init__(self, by_model):
        self.by_model, self.messages = by_model, self

    def create(self, **kwargs):
        return self.by_model[kwargs["model"]].messages.create(**kwargs)


def call_with_fallback(breakers, **request):
    last = None
    for model in (PRIMARY, FALLBACK):
        try:
            breakers[model].before_call()
            with contextlib.redirect_stdout(io.StringIO()):   # hide attempt log lines
                response = ra.call_with_retry(sleep=lambda s: None,
                                              **{**request, "model": model})
            breakers[model].on_success()
            return model, response
        except CircuitOpen as exc:
            last = exc
        except ra.RetriesExhausted as exc:      # retryable failures only
            breakers[model].on_failure()
            last = exc
    raise DegradedMode("no model available") from last


def fresh_breakers(threshold):
    return {PRIMARY: CircuitBreaker(threshold=threshold),
            FALLBACK: CircuitBreaker(threshold=threshold)}


request = dict(max_tokens=50, messages=[{"role": "user", "content": "Say hello."}])

# Scenario 1: the primary is overloaded all the time.
primary = FakeClient([status_error(529)], repeat_last=True)
ra.client = Router({PRIMARY: primary, FALLBACK: FakeClient([OK], repeat_last=True)})
breakers = fresh_breakers(threshold=2)
for n in (1, 2, 3):
    model, _ = call_with_fallback(breakers, **request)
    print(f"call {n}: served_by={model} | primary requests so far: {primary.messages.calls}")
print("primary breaker:", breakers[PRIMARY].state)

# Scenario 2: a 400 is a request bug, not an outage.
ra.client = Router({PRIMARY: FakeClient([status_error(400)], repeat_last=True),
                    FALLBACK: FakeClient([OK], repeat_last=True)})
breakers = fresh_breakers(threshold=2)
try:
    call_with_fallback(breakers, **request)
except anthropic.BadRequestError as exc:
    print("400 passed through:", type(exc).__name__,
          "| breaker failures:", breakers[PRIMARY].failures)

# Scenario 3: both models are down.
ra.client = Router({PRIMARY: FakeClient([status_error(529)], repeat_last=True),
                    FALLBACK: FakeClient([status_error(503)], repeat_last=True)})
try:
    call_with_fallback(fresh_breakers(threshold=5), **request)
except DegradedMode as exc:
    print("DegradedMode -", exc, "| cause:", type(exc.__cause__).__name__)
```

Run it:

```bash
python try_breaker.py
```

**You should see:**

```text
call 1: served_by=claude-haiku-5-5 | primary requests so far: 4
call 2: served_by=claude-haiku-5-5 | primary requests so far: 8
call 3: served_by=claude-haiku-5-5 | primary requests so far: 8
primary breaker: open
400 passed through: FakeBadRequestError | breaker failures: 0
DegradedMode - no model available | cause: RetriesExhausted
```

**Why:**

- Calls 1 and 2: the primary got the full four attempts each time, ended in `RetriesExhausted`, and counted as one breaker failure each. After the second, the threshold of 2 was reached and the breaker opened. Each call was still answered by the fallback.
- Call 3: the breaker was open, so the primary got **no request at all** (the count stays at 8). That is the point of a breaker: it stops spending four attempts and several seconds on a model that is down.
- Scenario 2: `call_with_retry` re-raises a 400 at once, it is not a `RetriesExhausted`, so it passes through `call_with_fallback` without touching the breaker. A request bug must not open the circuit and block good traffic (mistake 16).
- Scenario 3: both models failed, so the code raises `DegradedMode`, with the last failure as its cause. A real handler would run the degraded path here: a cached answer, a queued job or a human handoff.
- This fallback is **your code**. The server-side `fallbacks` option fires only on a refusal, never on a 529 (mistake 17).

---

## Step 20 — Refusals, truncated tool calls and context overflow (added 2026-11, deepening)

**Do this.** Create `try_stops.py`. It uses the fake replies and the lesson's team-code helpers from Part 8. `stop_details` is built by hand with the three fields the docs name. The lab does not touch the real API, so nothing here shows what a real refusal object looks like.

```python
"""Lab scratch file: branch on stop_reason, detect overflow, shrink a result."""
from types import SimpleNamespace

import anthropic

from fake_api import FakeClient, call, reply, status_error, text


class RefusedError(Exception):
    """The model refused and no fallback was used."""


def check_stop(response):
    if response.stop_reason == "refusal":
        details = getattr(response, "stop_details", None)
        raise RefusedError(f"category={getattr(details, 'category', None)}")
    return response


def is_context_overflow(exc):
    return (isinstance(exc, anthropic.BadRequestError)
            and "prompt is too long" in str(exc.api_message).lower())


def truncate_result(value, limit=200):
    if len(value) <= limit:
        return value
    return value[:limit] + f"... [truncated {len(value) - limit} characters]"


def send_with_room(create, request, bigger=4096):
    response = create(**request)
    if response.stop_reason == "max_tokens" and any(
            b.type == "tool_use" for b in response.content):
        response = create(**{**request, "max_tokens": bigger})   # a cut tool_use is useless
    return check_stop(response)


refused = SimpleNamespace(stop_reason="refusal", content=[],
                          stop_details=SimpleNamespace(type="refusal", category="cyber",
                                                       explanation=None))
bare = SimpleNamespace(stop_reason="refusal", content=[])
for label, response in (("with category", refused), ("without details", bare)):
    try:
        check_stop(response)
    except RefusedError as exc:
        print(f"refusal {label}: RefusedError - {exc}")
print("normal reply passes:", check_stop(reply("end_turn", text("ok"))).stop_reason)

overflow = status_error(400)
overflow.api_message = "prompt is too long: 250000 tokens > 200000 maximum"
print("context overflow detected:", is_context_overflow(overflow))
print("other 400 is not an overflow:", is_context_overflow(status_error(400)))
print("413 is not an overflow:", is_context_overflow(status_error(413)))

shrunk = truncate_result("x" * 1000, 200)
print("tool result shrunk:", len(shrunk) < 1000, shrunk.endswith("[truncated 800 characters]"))

fake = FakeClient([reply("max_tokens", call("toolu_1", "create_calendar_event", title="St")),
                   reply("end_turn", text("Booked."))])
sent = []


def create(**kwargs):
    sent.append(kwargs["max_tokens"])
    return fake.messages.create(**kwargs)


final = send_with_room(create, dict(model="m", max_tokens=256,
                                    messages=[{"role": "user", "content": "hi"}]))
print("max_tokens values sent:", sent)
print("final stop_reason:", final.stop_reason)

broken = [
    {"role": "user", "content": "book it"},
    {"role": "assistant", "content": [call("toolu_1", "create_calendar_event")]},
    {"role": "user", "content": [{"type": "text", "text": "never mind"}]},
]
try:
    FakeClient([reply("end_turn", text("x"))]).messages.create(model="m", messages=broken)
except SystemExit as exc:
    print(exc)

# (added 2026-11, deepening) Trim old turns as pairs: lesson section 3.16, item 4.
from pairing import pairing_ok


def trim_oldest_pair(messages):
    for i in range(1, len(messages) - 1):
        m, nxt = messages[i], messages[i + 1]
        blocks = m["content"] if isinstance(m["content"], list) else []
        uses_tool = any(b.get("type") == "tool_use" for b in blocks)
        if m["role"] == "assistant" and uses_tool and nxt["role"] == "user":
            return messages[:i] + messages[i + 2:]
    return messages                    # nothing safe to drop


def pair(n):
    return [{"role": "assistant", "content": [
                {"type": "tool_use", "id": f"toolu_{n}", "name": "list_calendar_events",
                 "input": {}}]},
            {"role": "user", "content": [
                {"type": "tool_result", "tool_use_id": f"toolu_{n}", "content": "[]"}]}]


history = [{"role": "user", "content": "start"}] + pair(1) + pair(2) + pair(3)
print("before: messages", len(history), "| pairs intact:", pairing_ok(history))
for n in (1, 2, 3):
    history = trim_oldest_pair(history)
    print(f"after trim {n}: messages", len(history), "| pairs intact:", pairing_ok(history))
print("first message kept:", history[0]["content"] == "start")
print("nothing left to drop:", trim_oldest_pair(history) is history)

bad = pair(1) + pair(2)
bad = [{"role": "user", "content": "start"}] + bad[:1] + bad[2:]   # drop only one tool_result
print("dropping a result alone: pairs intact:", pairing_ok(bad))
```

Run it:

```bash
python try_stops.py
```

**You should see:**

```text
refusal with category: RefusedError - category=cyber
refusal without details: RefusedError - category=None
normal reply passes: end_turn
context overflow detected: True
other 400 is not an overflow: False
413 is not an overflow: False
tool result shrunk: True True
max_tokens values sent: [256, 4096]
final stop_reason: end_turn
Simulated 400: tool_use ids were found without tool_result blocks immediately after: toolu_1
before: messages 7 | pairs intact: True
after trim 1: messages 5 | pairs intact: True
after trim 2: messages 3 | pairs intact: True
after trim 3: messages 1 | pairs intact: True
first message kept: True
nothing left to drop: True
dropping a result alone: pairs intact: False
```

The last seven lines are the trim check (added 2026-11, deepening).

**Why:**

- The trim check: `trim_oldest_pair` is lesson section 3.16, item 4. It keeps `messages[0]`, finds the oldest assistant `tool_use` message and removes it together with the user `tool_result` message right after it. Each trim takes out two messages, so 7 becomes 5, then 3, then 1. `pairing_ok` (from step 16b) passes every time, because a pair always leaves together. After the third trim only the first user message is left, and a fourth call returns the same list (`is history`), which is how the lesson's `while` loop knows it cannot shrink more and raises `LoopBudgetExceeded`. The last line removes a `tool_result` on its own: the check fails, which is the situation the real API answers with the formatting 400 (section 3.18). In a real loop you also re-check the size with `count_tokens` after each trim (lesson Part 10). That needs the real API, so the lab leaves it out.
- A refusal is a normal reply, so no exception came from the fake. The loop must read `stop_reason` and branch. `getattr` is used because `category` and `explanation` can be null, and a refusal may carry no details at all in your fake. Display the explanation. Do not parse it (section 3.15).
- The overflow test checks the **class** (`BadRequestError`) and then the text. The text is unstable, so it is a hint. A 400 about something else, and a 413, are not an overflow. A 413 is about bytes, an overflow is about tokens (section 3.16). Neither is fixed by retrying the same messages.
- `truncate_result` shrinks a tool result at the tool, before it enters `messages`. That is the first and cheapest of the shrinking options.
- A reply cut off by `max_tokens` while it held a `tool_use` block is retried with a larger `max_tokens`, so the first request used 256 and the second 4096. The 4096 is our choice.
- The last line is the formatting rule from section 3.18. The fake stands in for the real 400. If you drop a `tool_result` while shrinking history, or keep a `tool_use` without its answer, the next request fails. Shrink pairs together or not at all.

---

## Step 21 — An async retry with a total deadline (added 2026-11, deepening)

**Needs topic 1.4 (async code).** This step uses coroutines, `await`, `asyncio.run`, `asyncio.timeout` and task cancellation. If you have not done 1.4, read it first, or skip steps 18 and 21 and come back.

**Do this.** Create `try_async.py`. The wrapper is lesson Part 5 with two changes so it runs offline: the client and the sleep function are passed in. 

**What the Python docs say** (resources.md facts 65 and 66, from https://docs.python.org/3/library/asyncio-task.html). `asyncio.timeout(delay)` is the total-deadline tool: the page gives "Added in version 3.11" for the `Timeout` class, and the fetch tool showed no separate note for `timeout()` itself, so we take **3.11 as the minimum** (inferred, not stated in one line). On expiry the context manager cancels the current task and turns the `asyncio.CancelledError` into a `TimeoutError`, which "can only be caught *outside* of the context manager". That is why `except TimeoutError` in the script sits in `main()`, outside `acall_with_retry`. The SDK supports Python 3.10, so check your version with `python3 --version` before you start.

**If you have Python 3.10.** Use `asyncio.wait_for(aw, timeout)`. The `timeout` is a number of seconds or `None`. On a timeout it cancels `aw` and raises `TimeoutError`; it waits for the cancellation to finish, so the total wait may be a little over `timeout`. The docs say `wait_for` raises `TimeoutError` from 3.11, and `asyncio.TimeoutError` before that. The page does not say they are the same class on 3.10, so catch both (team advice). Replace the function and the `except` line like this. This lab did not run this route.

```python
async def acall_with_retry(client, deadline=120.0, sleep=asyncio.sleep, **request):
    async def attempts():
        for attempt in range(ra.MAX_ATTEMPTS):
            try:
                return await client.messages.create(**request)
            except anthropic.APIError as exc:
                if not ra.is_retryable(exc):
                    raise
                if attempt == ra.MAX_ATTEMPTS - 1:
                    raise ra.RetriesExhausted("Gave up") from exc
                await sleep(ra.wait_seconds(exc, attempt))
    return await asyncio.wait_for(attempts(), timeout=deadline)


# in main(), line 2:   except (TimeoutError, asyncio.TimeoutError) as exc:
```

**Do this (Python 3.11 or later).**

```python
"""Lab scratch file: async retry, total deadline, cancellation. No API calls."""
import asyncio

import anthropic

import resilient_agent as ra
from fake_api import reply, status_error, text

OK = reply("end_turn", text("Hello."))


class AsyncFake:
    def __init__(self, script, hang=0.0):
        self.script, self.calls, self.hang = list(script), 0, hang
        self.messages = self

    async def create(self, **kwargs):
        self.calls += 1
        if self.hang:
            await asyncio.sleep(self.hang)     # a call that takes a long time
        item = self.script[min(self.calls - 1, len(self.script) - 1)]
        if isinstance(item, BaseException):
            raise item
        return item


async def acall_with_retry(client, deadline=120.0, sleep=asyncio.sleep, **request):
    async with asyncio.timeout(deadline):           # total deadline, not per attempt
        for attempt in range(ra.MAX_ATTEMPTS):
            try:
                return await client.messages.create(**request)
            except anthropic.APIError as exc:       # CancelledError is not caught here
                if not ra.is_retryable(exc):
                    raise
                if attempt == ra.MAX_ATTEMPTS - 1:
                    raise ra.RetriesExhausted("Gave up") from exc
                await sleep(ra.wait_seconds(exc, attempt))


request = dict(model=ra.MODEL, max_tokens=50,
               messages=[{"role": "user", "content": "Say hello."}])


async def main():
    waits = []

    async def no_sleep(seconds):
        waits.append(seconds)

    client = AsyncFake([status_error(529), status_error(529), OK])
    response = await acall_with_retry(client, sleep=no_sleep, **request)
    print(f"1: answer={response.content[0].text} calls={client.calls} waits={len(waits)}")

    slow = AsyncFake([OK], hang=1.0)
    try:
        await acall_with_retry(slow, deadline=0.05, **request)
    except TimeoutError as exc:
        print(f"2: {type(exc).__name__} calls={slow.calls}")

    stuck = AsyncFake([OK], hang=10.0)
    task = asyncio.create_task(acall_with_retry(stuck, **request))
    await asyncio.sleep(0.02)
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        print("3: CancelledError reached the caller:", True)

    denied = AsyncFake([status_error(401)])
    try:
        await acall_with_retry(denied, sleep=no_sleep, **request)
    except anthropic.APIError as exc:
        print(f"4: {type(exc).__name__} calls={denied.calls}")


asyncio.run(main())
```

Run it:

```bash
python try_async.py
```

**You should see:**

```text
1: answer=Hello. calls=3 waits=2
2: TimeoutError calls=1
3: CancelledError reached the caller: True
4: FakeAuthenticationError calls=1
```

**Why:**

- Line 1: two 529s are retried, with two waits, and the third call works. The wait goes through `await sleep(...)`, so other tasks keep running while it waits. A `time.sleep` here would freeze the whole program (mistake 20).
- Line 2: the call hangs for 1 second, but the **total** deadline is 0.05 seconds. `asyncio.timeout` cancels the call and raises `TimeoutError`. Only one call was made. An SDK `timeout` alone is per attempt and would not have stopped a job made of several attempts plus waits (mistake 21).
- Line 3: the `except` names `anthropic.APIError`, so the cancellation passes through. A bare `except Exception` or `except BaseException` that sleeps and retries would swallow it and keep a cancelled job alive.
- Line 4: a 401 is raised at once, because the shared `is_retryable` says it is permanent. The fake raises the same exception classes as the sync fake, so this shows your wrapper's logic. It does **not** show that the real `AsyncAnthropic` client raises the same errors and applies `max_retries` and `timeout` in the same way as the sync client. The Python SDK page says "the exact same interface" only under streaming and file uploads, so that point is team inference (resources.md fact 56). Check the SDK source or test against the real API before you rely on it.
- Line 2 on Python 3.11 or later prints `TimeoutError` because `asyncio.timeout` turns the cancellation into that exception (resources.md fact 65).

---

## Step 22 — One structured log line per attempt, and counters (added 2026-11, deepening)

**Do this.** Create `try_log.py`. It prints one JSON object per line and counts failures by model and status. The SDK middleware version is in lesson Part 9. This lab skips it because the lesson did not read the fields of the middleware's request and response objects.

```python
"""Lab scratch file: structured retry logs and counters."""
import collections
import json

import anthropic

import resilient_agent as ra
from fake_api import FakeClient, reply, status_error, text

counters = collections.Counter()


def log_attempt(**fields):
    print(json.dumps(fields, sort_keys=True))     # one JSON object per line


def call_logged(client, sleep, **request):
    for attempt in range(ra.MAX_ATTEMPTS):
        try:
            return client.messages.create(**request)
        except anthropic.APIError as exc:
            status = getattr(exc, "status_code", None)
            counters[f"{request.get('model')}:{status}"] += 1
            fields = dict(attempt=attempt + 1, model=request.get("model"),
                          status=status, error=type(exc).__name__,
                          request_id=getattr(exc, "request_id", None))
            if not ra.is_retryable(exc) or attempt == ra.MAX_ATTEMPTS - 1:
                log_attempt(event="stop", **fields)
                raise
            delay = ra.wait_seconds(exc, attempt)
            log_attempt(event="retry", delay=round(delay, 2), **fields)
            sleep(delay)


request = dict(model=ra.MODEL, max_tokens=50,
               messages=[{"role": "user", "content": "Say hello."}])

busy = FakeClient([status_error(429, headers={"retry-after": "2"}),
                   status_error(529, headers={"retry-after": "3"}),
                   reply("end_turn", text("Hello."))])
call_logged(busy, lambda s: None, **request)

try:
    call_logged(FakeClient([status_error(401)]), lambda s: None, **request)
except anthropic.AuthenticationError:
    pass

print(dict(sorted(counters.items())))
```

Run it:

```bash
python try_log.py
```

**You should see:**

```text
{"attempt": 1, "delay": 2.0, "error": "FakeRateLimitError", "event": "retry", "model": "claude-sonnet-5-5", "request_id": "req_fake_0001", "status": 429}
{"attempt": 2, "delay": 3.0, "error": "FakeOverloadedError", "event": "retry", "model": "claude-sonnet-5-5", "request_id": "req_fake_0001", "status": 529}
{"attempt": 1, "error": "FakeAuthenticationError", "event": "stop", "model": "claude-sonnet-5-5", "request_id": "req_fake_0001", "status": 401}
{'claude-sonnet-5-5:401': 1, 'claude-sonnet-5-5:429': 1, 'claude-sonnet-5-5:529': 1}
```

**Why:** the delays are exactly 2.0 and 3.0 because both errors carry `retry-after`, so there is no jitter. The `stop` line has no `delay` because the code did not wait. One JSON object per line can be searched and counted. The counters answer "how many 529s did we see, and which model was it?" (mistake 23). Notice what is **not** in any line: the key, the prompt and the messages. A real log would also carry token counts and elapsed time. Add them when you have them.

---

## Step 23 — Sort batch results by what to do next (added 2026-11, deepening)

Bulk work that can wait goes through the Message Batches API. This step practises only the decision table from the lesson. It does not call the Batches API. The result dictionaries are a simplified stand-in. The real result objects have more fields, and their exact shape is not in this lesson's brief.

**Do this.** Create `try_batch.py`.

```python
"""Lab scratch file: decide what to do with each batch result type."""
import re

CUSTOM_ID = re.compile(r"[a-zA-Z0-9_-]{1,64}")


def classify(result):
    kind = result["type"]
    if kind == "succeeded":
        if result.get("stop_reason") == "refusal":
            return "refused: resubmit on fallback"   # read stop_details first
        return "use"
    if kind == "errored":
        if result.get("error_type") == "invalid_request_error":
            return "fix request"
        return "retry"
    if kind in ("expired", "canceled"):
        return "resubmit"
    return "unknown"


# Results come back in ANY order, so we match on custom_id.
results = [
    {"custom_id": "job-3", "type": "errored", "error_type": "api_error"},
    {"custom_id": "job-1", "type": "succeeded", "stop_reason": "end_turn"},
    {"custom_id": "job-6", "type": "succeeded", "stop_reason": "refusal"},
    {"custom_id": "job-5", "type": "canceled"},
    {"custom_id": "job-2", "type": "errored", "error_type": "invalid_request_error"},
    {"custom_id": "job-4", "type": "expired"},
]
for result in sorted(results, key=lambda r: r["custom_id"]):
    print(f"{result['custom_id']}: {classify(result)}")

print("valid ids:", bool(CUSTOM_ID.fullmatch("job-1")), bool(CUSTOM_ID.fullmatch("job 1")))
```

Run it:

```bash
python try_batch.py
```

**You should see:**

```text
job-1: use
job-2: fix request
job-3: retry
job-4: resubmit
job-5: resubmit
job-6: refused: resubmit on fallback
valid ids: True False
```

**Why:** one failed request does not affect the others, so each result is judged alone. A `succeeded` result is not always a usable answer: the refusals-and-fallback page says a refused batch item comes back as `succeeded` with `stop_reason: "refusal"` and `stop_details`, and never carries a fallback credit token. So `classify` checks `stop_reason` first. `job-6` is refused, so you read its `stop_details` and resubmit it on a fallback model, as a new batch or as direct requests. Using it as is would treat a refusal as a real answer (lesson 3.15). An `invalid_request_error` result means the body is wrong, so resending it unchanged fails again. Other errored results can be retried. An `expired` result needs resubmitting. For `canceled` the lesson gives only the type name. Resubmitting it if you still need the work is our reading. The ids must match `^[a-zA-Z0-9_-]{1,64}$`, which is why `job 1` with a space is refused. Because results arrive in any order, the code sorted by `custom_id` before printing.

---

## Finish

1. Make the script report a hard stop in one line. The lesson notes that nothing catches the two named exceptions. Replace the last two lines of `resilient_agent.py` with:

   ```python
   if __name__ == "__main__":
       try:
           run_loop(TASK)
       except (RetriesExhausted, LoopBudgetExceeded) as exc:
           raise SystemExit(f"Stopped: {type(exc).__name__}: {exc}")
   ```

   A permanent API error, such as a 401, still ends with its own traceback. That is intended: it carries the status and the request ID, and it needs a person to fix it.

2. Optional, small cost: run `python resilient_agent.py` once more to confirm that the real agent still works after your changes in steps 11 and 12.
3. Keep `fake_api.py`. The exercise and the debug task use it.
4. Leave the virtual environment with `deactivate` when you stop for the day.
5. Answer the six "Explain it back" questions in `lesson.md` section 9 (the last three were added 2026-11, deepening), in writing, before you start `exercise.md`.
6. Keep `breaker.py` and `throttle.py`. Exercise Part B builds on the same ideas, from a blank file.

**Checklist — you have seen each of these with your own eyes**

- [ ] A real 401 with its status, type, message and request ID.
- [ ] A transient error retried, with waits that double and carry jitter.
- [ ] A permanent error raised at once: one request, no wait.
- [ ] `RetriesExhausted` after four attempts, with the last real error attached.
- [ ] A `retry-after` value used in place of the backoff, and `x-should-retry: false` stopping a retry.
- [ ] The spend cap raised at once, and retried four times when the first check is removed.
- [ ] Stacked retries taking clearly longer than one policy.
- [ ] Bad tool input sent back as `is_error`, with no API retry involved.
- [ ] Each of the three hard stops tripping, with its named exception.
- [ ] A request ID and the rate-limit headers on a successful call.
- [ ] (steps 15 to 23, added 2026-11, deepening) A write tool run once for a replayed block and for a re-issue with a new `tool_use` id (same business key), a different write still running, and a checkpoint that names what still has to run.
- [ ] (step 16b) A transcript converted with `to_dict()`, saved, loaded and checked for intact `tool_use` / `tool_result` pairs.
- [ ] (step 20) Oldest tool turns trimmed as pairs, with the pairing check still passing.
- [ ] The SDK backoff range per retry, and a 300-second `retry-after` that your own code would obey in full.
- [ ] A token bucket limiting rate and a semaphore limiting concurrency, and the difference between them.
- [ ] A breaker that opens after repeated retry failures, fails fast, and ignores a 400.
- [ ] A refusal, a cut-off tool call and a context overflow each handled by a different branch, none by a blind retry.
- [ ] An async call stopped by a total deadline and by cancellation.
- [ ] One JSON log line per attempt, and counters by model and status.
