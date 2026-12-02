Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 1 starters and synthetic data

Use this file in two ways.

- Part A is synthetic data and a mock model server. Every learner needs it, or needs to write their own.
- Part B is a fallback starter for each earlier topic this lab reuses. Use one only if your own earlier work is missing or broken. Each is the lesson's own code, shortened. The lesson it came from is named.

All data here is made up. No real customer, no real key.

---

## Part A: synthetic data and the mock server

### A1. `tickets.txt` (six normal tickets)

One ticket per line. All six should come back ok on the mock route.

```text
I was billed after I cancelled my plan.
Login fails with error 500 since this morning.
Can I get an invoice with our company address on it?
The export button does nothing on Windows.
Do you sponsor student hackathons?
I was charged twice this month.
```

Expected labels, for milestone 8 and for your own checks (this is the answer key of the synthetic set):

| Line | Expected label |
|---|---|
| 1 | billing |
| 2 | technical |
| 3 | billing |
| 4 | technical |
| 5 | other |
| 6 | billing |

### A2. `tickets_faults.txt` (fault tickets, mock route only)

Each line triggers one fault in the mock server. These words mean nothing to a real model.

```text
I was charged twice this month.
SIMULATE_TIMEOUT please
SIMULATE_429 please
SIMULATE_500 please
SIMULATE_NOT_JSON please
SIMULATE_BAD_SHAPE please
SIMULATE_MAX_TOKENS please
SLOW export button does nothing
```

On the mock route expect: line 1 ok, line 2 `timeout`, line 3 `status` (429), line 4 `status` (500), line 5 `not_json`, line 6 `bad_shape`, line 7 `stopped_early`, line 8 ok after about 1 second. The exit code is 1.

### A3. Reply samples for the contract test (milestone 2)

Use these in `test_contract.py`. Add your own too.

```python
CASES = [
    ('{"label": "billing", "priority": 2, "reason": "Duplicate charge."}', None),
    ('{"label": "billing", "priority": 2,', "not_json"),
    ("{'label': 'billing', 'priority': 2, 'reason': 'x'}", "not_json"),
    ("Sure! This is a billing ticket.", "not_json"),
    ("{}", "bad_shape"),
    ('{"label": "refund", "priority": 2, "reason": "x"}', "bad_shape"),
    ('{"label": "other", "priority": 0, "reason": "x"}', "bad_shape"),
    ('{"label": "other", "priority": 4, "reason": "x"}', "bad_shape"),
    ('{"label": "other", "priority": "2", "reason": "x"}', "bad_shape"),
    ('{"label": "other", "priority": 2, "reason": "   "}', "bad_shape"),
    ('{"label": "other", "priority": 2, "reason": "x", "extra": 1}', "bad_shape"),
    ('{"label": "other", "priority": null, "reason": "x"}', "bad_shape"),
]
```

Probe samples (find out what happens, then decide where each belongs):

```python
PROBES = [
    '{"label": "other", "priority": true, "reason": "x"}',
    '{"label": "other", "priority": 1.0, "reason": "x"}',
]
```

### A4. `mock_server.py` (the fake model server)

This stands in for a model API. It lives in your own process. Nothing touches the network.

It follows the shapes in `lessons/01-foundations/1.5-calling-http-apis/lesson.md` (a handler that branches on the path and may raise an `httpx` exception) and the response fields in `lessons/01-foundations/1.7-how-llms-work/resources.md` (fact 27).

Three things to know:

- The token count here is a made-up rule: `10 + 2 x words`. It is **not** the Claude tokenizer.
- The server reads only the text after the last `<ticket>` tag. So your prompt must put the ticket in `<ticket>` tags, at the end.
- The fault words (`SIMULATE_...`, `SLOW`) are looked for in that ticket text only.

```python
import json
import time

import httpx

VALID_KEY_PREFIX = "sk-ant-"


def mock_count(body: dict) -> int:
    words = len(str(body.get("system") or "").split())
    for message in body["messages"]:
        words += len(message["content"].split())
    return 10 + 2 * words


def label_for(ticket: str) -> tuple[str, int, str]:
    lower = ticket.lower()
    if any(w in lower for w in ("charge", "refund", "invoice", "billed", "payment")):
        return "billing", 2, "Money is involved."
    if any(w in lower for w in ("crash", "error", "fails", "broken", "does nothing")):
        return "technical", 2, "Something does not work."
    return "other", 1, "General question."


def handler(request: httpx.Request) -> httpx.Response:
    key = request.headers.get("x-api-key", "")
    if not key.startswith(VALID_KEY_PREFIX):
        return httpx.Response(401, json={"error": "authentication_error"})
    body = json.loads(request.content)
    path = request.url.path
    if path == "/v1/messages/count_tokens":
        return httpx.Response(200, json={"input_tokens": mock_count(body)})
    if path != "/v1/messages":
        return httpx.Response(404, json={"error": "not found"})

    prompt = body["messages"][0]["content"]
    ticket = prompt.rsplit("<ticket>", 1)[-1]
    if "SIMULATE_TIMEOUT" in ticket:
        raise httpx.ReadTimeout("simulated timeout")
    if "SIMULATE_429" in ticket:
        return httpx.Response(429, headers={"Retry-After": "2"},
                              json={"error": "too many requests"})
    if "SIMULATE_500" in ticket:
        return httpx.Response(500, json={"error": "server fault"})
    if "SLOW" in ticket:
        time.sleep(1)  # runs inside a worker thread, so it does not block the event loop

    if "SIMULATE_NOT_JSON" in ticket:
        text = "Sure! I think this is a billing ticket."
    elif "SIMULATE_BAD_SHAPE" in ticket:
        text = json.dumps({"label": "refund", "priority": 7, "reason": "x", "extra": 1})
    else:
        label, priority, reason = label_for(ticket)
        text = json.dumps({"label": label, "priority": priority, "reason": reason})
    stop = "max_tokens" if "SIMULATE_MAX_TOKENS" in ticket else "end_turn"
    return httpx.Response(200, json={
        "content": [{"type": "text", "text": text}],
        "stop_reason": stop,
        "usage": {"input_tokens": mock_count(body), "output_tokens": len(text.split())},
    })
```

### A5. `WobblyBackend` (local route for milestone 8 only)

A stub that returns varied canned strings, like topic 1.9's advice for learners with no key or no credit. Its numbers are **not** a model result. Put it in `measure.py`, or in `backend.py` after `MockBackend`.

```python
import json
import random

from backend import ModelReply


class WobblyBackend:
    model = "mock-small"

    def count(self, system, prompt):
        return 10 + 2 * len((system + " " + prompt).split())

    def send(self, system, prompt):
        ticket = prompt.rsplit("<ticket>", 1)[-1].lower()
        if any(w in ticket for w in ("charge", "invoice", "billed")):
            label = "billing"
        elif any(w in ticket for w in ("fails", "does nothing")):
            label = "technical"
        else:
            label = "other"
        good = json.dumps({"label": label, "priority": 2, "reason": "Canned."})
        text = random.choice([
            good, good, good,
            "```json\n" + good + "\n```",
            "Sure! " + good,
            '{"label": "refund", "priority": 2, "reason": "Canned."}',
        ])
        return ModelReply(text=text, stop_reason="end_turn",
                          input_tokens=self.count(system, prompt),
                          output_tokens=len(text.split()))
```

---

## Part B: fallback starters for earlier topics

### B1. From 1.1: project skeleton and first test

Source: `lessons/01-foundations/1.1-python-environment/lesson.md`, section 5.

Commands are in `README.md` (Setup). Files:

`app.py`

```python
def add_one(x):
    return x + 1
```

`test_app.py`

```python
from app import add_one


def test_add_one():
    assert add_one(3) == 4
```

Run `python -m pytest`. Expect one pass and exit code 0. You can use `test_app.py` as your `test_smoke.py`.

### B2. From 1.2: a model that rejects bad input

Source: `lessons/01-foundations/1.2-type-hints-data-models/lesson.md`, section 5, Parts 2 and 3.

```python
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator


class Order(BaseModel):
    model_config = ConfigDict(extra='forbid')
    id: int
    item: str
    quantity: int = Field(gt=0)
    status: Literal['new', 'paid', 'shipped'] = 'new'

    @field_validator('item', mode='after')
    @classmethod
    def not_blank(cls, value: str) -> str:
        if value.strip() == '':
            raise ValueError('item must not be blank')
        return value


try:
    Order.model_validate({'id': 7, 'item': 'pen', 'quantity': 0})
except ValidationError as e:
    print(e)
```

Change the fields to `label`, `priority` and `reason` for `TicketLabel`.

### B3. From 1.3: a schema and a two-layer check

Source: `lessons/01-foundations/1.3-json-and-json-schemas/lesson.md`, section 5, Sample 1.

```python
import json
from jsonschema import Draft202012Validator

schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "city": {"type": "string", "minLength": 1},
        "units": {"enum": ["celsius", "fahrenheit"]},
        "days": {"type": "integer", "minimum": 1, "maximum": 7},
    },
    "required": ["city"],
    "additionalProperties": False,
}
Draft202012Validator.check_schema(schema)
validator = Draft202012Validator(schema)


def check(text):
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        return [f"not JSON: {exc.msg} (line {exc.lineno}, column {exc.colno})"]
    errors = sorted(validator.iter_errors(data), key=str)
    return [f"{e.json_path} [{e.validator}] {e.message}" for e in errors]
```

Swap the properties for `label`, `priority` and `reason`.

### B4. From 1.4: partial results with a time limit per call

Source: `lessons/01-foundations/1.4-async-python/lesson.md`, section 5, Sample C, and section 6 (semaphore).

```python
import asyncio


async def slow_call(name, seconds, fail=False):
    await asyncio.sleep(seconds)
    if fail:
        raise ValueError(f"{name} failed")
    return f"{name} done"


async def safe_call(name, seconds, limit, fail=False):
    try:
        async with asyncio.timeout(limit):
            value = await slow_call(name, seconds, fail)
        return {"name": name, "ok": True, "value": value}
    except TimeoutError:
        return {"name": name, "ok": False, "error": f"timed out after {limit}s"}
    except ValueError as exc:
        return {"name": name, "ok": False, "error": str(exc)}


sem = asyncio.Semaphore(2)


async def limited_call(name):
    async with sem:
        return await slow_call(name, 1)


async def main():
    results = await asyncio.gather(
        safe_call("a", 1, limit=2),
        safe_call("b", 1, limit=2, fail=True),
        safe_call("c", 5, limit=2),
        return_exceptions=True,
    )
    for result in results:
        print(result)


asyncio.run(main())
```

To run a blocking function inside async code, use `await asyncio.to_thread(func, *args)` (same lesson, section 3.10).

### B5. From 1.5: a mock API and a client that classifies failures

Source: `lessons/01-foundations/1.5-calling-http-apis/lesson.md`, section 5, Parts 1 and 2.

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


with httpx.Client(transport=transport, base_url="http://mock.local",
                  timeout=5.0) as client:
    for path in ["/tickets", "/invalid", "/busy", "/broken", "/slow", "/nowhere"]:
        print(path, create_ticket(client, path, {"title": "Printer is down"}))
```

### B6. From 1.6: loading a key and proving it does not leak

Source: `lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md`, section 5, Parts 1 and 2.

`app.py`

```python
import logging
import os

from anthropic import Anthropic

KEY_NAME = "ANTHROPIC_API_KEY"


class MissingSecretError(RuntimeError):
    """A required secret is not set in the environment."""


def load_api_key() -> str:
    key = os.getenv(KEY_NAME)
    if key is None or key.strip() == "":
        raise MissingSecretError(
            f"{KEY_NAME} is not set or is empty. "
            "Set it in your shell or in a .env file, then run again."
        )
    return key


def main() -> Anthropic:
    logging.basicConfig(filename="myapp.log", level=logging.INFO, force=True)
    key = load_api_key()
    client = Anthropic(api_key=key)
    logging.info(f"Client ready. Key was read from {KEY_NAME}.")
    return client
```

`test_secrets.py`

```python
import os

from app import KEY_NAME, MissingSecretError, load_api_key, main

FAKE_KEY = "sk-ant-FAKE-1234"


def error_text_for(value: str) -> str:
    os.environ[KEY_NAME] = value
    try:
        load_api_key()
    except MissingSecretError as exc:
        return str(exc)
    raise AssertionError("expected MissingSecretError")


def test_empty_key_fails_and_names_the_variable():
    assert KEY_NAME in error_text_for("")


def test_key_never_reaches_the_log():
    os.environ[KEY_NAME] = FAKE_KEY
    main()
    with open("myapp.log") as log_file:
        log_text = log_file.read()
    assert KEY_NAME in log_text
    assert FAKE_KEY not in log_text
```

### B7. From 1.7: nothing to build

Topic 1.7 has no code this lab needs. You only need two ideas. First, replies vary from run to run, so one run proves little. Second, current Claude models return a 400 error if you send `temperature`, `top_p` or `top_k`, so you leave them out. Source: `lessons/01-foundations/1.7-how-llms-work/lesson.md`, sections 1, 6 and 8.

### B8. From 1.8: counting and the fit check

Source: `lessons/01-foundations/1.8-tokens-and-context-windows/lesson.md`, section 5, Examples 1 and 2.

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment

WINDOW = {"claude-haiku-4-5-20251001": 200_000, "claude-opus-5-5": 1_000_000}
MARGIN = 0.10


def fits(model, system, messages, max_tokens):
    count = client.messages.count_tokens(model=model, system=system, messages=messages)
    needed = int(count.input_tokens * (1 + MARGIN)) + max_tokens
    return count.input_tokens, needed, needed <= WINDOW[model]
```

Add the missing-key check from B6 before you build the client.

### B9. From 1.9: one call read safely, and a first prompt pair

Source: `lessons/01-foundations/1.9-prompt-basics/lesson.md`, section 5, Parts 1 and 2.

```python
import os
import sys
import anthropic

if not os.environ.get("ANTHROPIC_API_KEY"):
    sys.exit("ANTHROPIC_API_KEY is not set. Set it and run again.")

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"


def ask(system, prompt):
    kwargs = {"model": MODEL, "max_tokens": 1024,
              "messages": [{"role": "user", "content": prompt}]}
    if system:
        kwargs["system"] = system
    message = client.messages.create(**kwargs)
    if message.stop_reason == "max_tokens":
        return None  # cut off: counted as a failure, never graded
    return "".join(b.text for b in message.content if b.type == "text")
```

The lesson's own clear prompt (it asks for a one-word label, not JSON, so you must change the format step for this lab):

```python
CLEAR_SYSTEM = "You are a support ticket router for an online software company."
CLEAR_PROMPT = """<context>
Your reply is read by a program, not a person. The program sends the ticket
to the team whose name matches your reply, so any extra word breaks the routing.
</context>

<instructions>
1. Read the ticket inside the <ticket> tags.
2. Choose the one label that fits best: billing, technical or other.
3. If the ticket is about money in any way (charges, refunds, invoices), choose billing.
4. Reply with the label word only: one lower-case word on one line.
</instructions>

<examples>
<example>
<ticket>I was charged twice this month.</ticket>
<reply>billing</reply>
</example>
<example>
<ticket>The app crashes when I upload a photo.</ticket>
<reply>technical</reply>
</example>
<example>
<ticket>Do you have an office in Pune?</ticket>
<reply>other</reply>
</example>
</examples>

<ticket>
{ticket}
</ticket>"""
```

If you use this, fix two things: the output format (one JSON object with three keys) and the `.format` call (use `.replace`, because JSON braces break `.format`).
