Try the lab before reading this.

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 1 reference solution

This is one good design, not the only one. It is a learning prototype, not production code. None of it has been run. Run it, and treat any difference from what is written here as a finding.

The synthetic data and the mock server are in `starter.md` (Part A). They are not repeated here.

## 1. The design in one picture

```text
cli.py  main(argv) -> exit code
  |  load_api_key()  ---- fails clearly: exit 2, before any call
  |  choose backend: MockBackend (httpx MockTransport) or SdkBackend (Anthropic SDK)
  v
runner.py  run_all(backend, tickets)        asyncio.gather(return_exceptions=True), semaphore
  |           run_one(...) per ticket       asyncio.timeout around the whole ticket
  |             1. backend.count   (to_thread)   token count, free on the real route
  |             2. fits?  no  -> record "too_big", nothing sent
  |             3. backend.send    (to_thread)   the HTTP call
  |             4. stop_reason != end_turn -> record "stopped_early"
  |             5. schema.parse_reply:  json.loads -> JSON schema -> TicketLabel
  v
list of records (plain dicts) -> render() -> printed lines, exit code 0 / 1
```

Files:

| File | Job |
|---|---|
| `config.py` | the key, the constants |
| `models.py` | the typed model |
| `schema.py` | the schema, `ReplyError`, `parse_reply` |
| `prompts.py` | the prompt constants |
| `backend.py` | two backends with the same two methods |
| `runner.py` | the async code and the fit check |
| `cli.py` | the command line, logging, exit codes, `render` |
| `mock_server.py` | from `starter.md` |

## 2. Key code

### `config.py` (topics 1.6, 1.8)

```python
import os
from collections.abc import Mapping

KEY_NAME = "ANTHROPIC_API_KEY"
DEFAULT_MODEL = "claude-sonnet-5-5"
MAX_TOKENS = 1024
MAX_CALLS = 10
MARGIN = 0.10
WINDOW = {
    "claude-sonnet-5-5": 1_000_000,
    "claude-haiku-5-5": 1_000_000,
    "mock-small": 5_000,  # made up, so a test can overflow it cheaply
}


class MissingSecretError(RuntimeError):
    """A required secret is not set in the environment."""


def load_api_key(env: Mapping[str, str] | None = None) -> str:
    key = os.getenv(KEY_NAME) if env is None else env.get(KEY_NAME)
    if key is None or key.strip() == "":
        raise MissingSecretError(
            f"{KEY_NAME} is not set or is empty. Set it in your shell, then run again."
        )
    return key


def model_name(env: Mapping[str, str] | None = None) -> str:
    source = os.environ if env is None else env
    return source.get("LAB_MODEL", DEFAULT_MODEL)
```

Reasoning:

- The message is built from `KEY_NAME` only. The variable `key` never enters the f-string. That one detail keeps the secret out of error text (1.6).
- `env` is a parameter so a test can pass `{}` for "missing". The lessons give no way to delete a variable from `os.environ`, so we do not need one.
- `WINDOW` includes a made-up `mock-small` so the overflow test is cheap and needs no real tokens.

### `models.py` (topic 1.2)

```python
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class TicketLabel(BaseModel):
    model_config = ConfigDict(extra="forbid")
    label: Literal["billing", "technical", "other"]
    priority: int = Field(gt=0)
    reason: str = Field(max_length=200)

    @field_validator("priority", mode="after")
    @classmethod
    def at_most_three(cls, value: int) -> int:
        if value > 3:
            raise ValueError("priority must be 1, 2 or 3")
        return value

    @field_validator("reason", mode="after")
    @classmethod
    def not_blank(cls, value: str) -> str:
        if value.strip() == "":
            raise ValueError("reason must not be blank")
        return value
```

Reasoning:

- `extra="forbid"` turns a misspelt key into an error instead of silently dropping it.
- `gt=0` and `max_length` are `Field` constraints. The upper bound of 3 needs a validator, because the 1.2 lesson names only `gt` among the numeric constraints. It raises `ValueError`, not `assert`.

### `schema.py` (topic 1.3)

```python
import json

from jsonschema import Draft202012Validator
from pydantic import ValidationError

from models import TicketLabel

REPLY_SCHEMA = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "label": {"enum": ["billing", "technical", "other"]},
        "priority": {"type": "integer", "minimum": 1, "maximum": 3},
        "reason": {"type": "string", "pattern": "\\S", "maxLength": 200},
    },
    "required": ["label", "priority", "reason"],
    "additionalProperties": False,
}
Draft202012Validator.check_schema(REPLY_SCHEMA)  # a broken schema stops us at import
_VALIDATOR = Draft202012Validator(REPLY_SCHEMA)


class ReplyError(Exception):
    def __init__(self, kind: str, problems: list[str]):
        super().__init__(f"{kind}: " + "; ".join(problems))
        self.kind = kind
        self.problems = problems


def parse_reply(text: str) -> TicketLabel:
    try:
        data = json.loads(text)  # layer 1: is it JSON at all?
    except json.JSONDecodeError as exc:
        raise ReplyError(
            "not_json", [f"{exc.msg} (line {exc.lineno}, column {exc.colno})"]
        ) from None
    errors = sorted(_VALIDATOR.iter_errors(data), key=str)  # layer 2: the right shape?
    if errors:
        raise ReplyError(
            "bad_shape", [f"{e.json_path} [{e.validator}] {e.message}" for e in errors]
        )
    try:
        return TicketLabel.model_validate(data)  # typed object for the rest of the program
    except ValidationError as exc:
        raise ReplyError("bad_model", [str(exc)]) from None
```

Reasoning:

- `pattern: "\\S"` means "contains one non-space character". A pattern matches anywhere in the string (1.3), so no anchors are needed. It makes the schema reject a blank reason, as the model does.
- `iter_errors` reports every error with its `json_path`. `validate` would stop at the first.
- `bad_model` should never fire. If it does, the schema and the model disagree. The contract test (below) is the drift alarm.
- The error text can contain parts of the model's reply. It never contains the key, because the key is not in scope here.

### `prompts.py` (topic 1.9)

```python
CLEAR_SYSTEM = "You are a support ticket router for an online software company."

PROMPT = """<context>
Your reply is read by a program, not a person. The program parses your whole
reply as JSON, so any text outside the JSON object breaks it.
</context>

<instructions>
1. Read the ticket inside the <ticket> tags.
2. Choose one label: billing, technical or other.
3. If the ticket is about money in any way (charges, refunds, invoices), choose billing.
4. Choose a priority: 1 (low), 2 (normal) or 3 (urgent: the customer cannot work).
5. Write a reason of at most 20 words.
6. Reply with one JSON object on one line and nothing else, with exactly these keys:
   "label" (string), "priority" (integer), "reason" (string).
</instructions>

<examples>
<example>
<ticket>I was charged twice this month.</ticket>
<reply>{"label": "billing", "priority": 2, "reason": "Duplicate charge reported."}</reply>
</example>
<example>
<ticket>The app crashes every time I open it and my team cannot work.</ticket>
<reply>{"label": "technical", "priority": 3, "reason": "Crash blocks the whole team."}</reply>
</example>
<example>
<ticket>Your update broke the export button and I want a refund.</ticket>
<reply>{"label": "billing", "priority": 2, "reason": "Refund requested, so billing."}</reply>
</example>
<example>
<ticket>Do you have an office in Pune?</ticket>
<reply>{"label": "other", "priority": 1, "reason": "General question."}</reply>
</example>
</examples>

<ticket>
{ticket}
</ticket>"""


def build_prompt(ticket: str) -> str:
    return PROMPT.replace("{ticket}", ticket)
```

Reasoning:

- Four techniques from 1.9: a role, context (why the format matters), numbered instructions with the exact format, and varied examples with one edge case.
- `.replace`, not `.format`: the JSON examples contain braces, and `.format` treats braces as placeholders.
- Format is stated as what to do ("one JSON object on one line"), not as what to avoid.
- The ticket block is last. The mock server reads only the text after the last `<ticket>` tag.
- The examples wrap the reply in `<reply>` tags. A real model may copy those tags into its answer. If you see `not_json` with `<reply>` in the raw text, that is the cause. Fix one thing at a time.

### `backend.py` (topics 1.5, 1.6, 1.8, 1.9)

```python
import anthropic
import httpx
from pydantic import BaseModel

from config import MAX_TOKENS
from mock_server import handler


class ModelReply(BaseModel):
    text: str
    stop_reason: str
    input_tokens: int
    output_tokens: int


class BackendError(Exception):
    def __init__(self, kind, action, status=None, retry_after=None):
        super().__init__(f"{kind} ({action}) status={status}")
        self.kind = kind
        self.action = action
        self.status = status
        self.retry_after = retry_after


def _action_for(code: int) -> str:
    return "may retry" if code == 429 or code >= 500 else "fix request"


class MockBackend:
    model = "mock-small"

    def __init__(self, api_key: str):
        self._key = api_key

    def _post(self, path: str, payload: dict) -> dict:
        client = httpx.Client(
            transport=httpx.MockTransport(handler),
            base_url="http://mock.local",
            timeout=5.0,
            headers={"x-api-key": self._key, "anthropic-version": "2026-10-21"},
        )
        try:
            with client:
                response = client.post(path, json=payload)
                response.raise_for_status()
                return response.json()
        except httpx.TimeoutException:
            raise BackendError("timeout", "may retry") from None
        except httpx.HTTPStatusError as exc:
            code = exc.response.status_code
            raise BackendError(
                "status", _action_for(code), status=code,
                retry_after=exc.response.headers.get("retry-after"),
            ) from None
        except httpx.RequestError:
            raise BackendError("network", "report") from None

    @staticmethod
    def _messages(prompt: str) -> list:
        return [{"role": "user", "content": prompt}]

    def count(self, system: str, prompt: str) -> int:
        data = self._post("/v1/messages/count_tokens", {
            "model": self.model, "system": system, "messages": self._messages(prompt)})
        return data["input_tokens"]

    def send(self, system: str, prompt: str) -> ModelReply:
        data = self._post("/v1/messages", {
            "model": self.model, "max_tokens": MAX_TOKENS, "system": system,
            "messages": self._messages(prompt)})
        text = "".join(b["text"] for b in data["content"] if b["type"] == "text")
        return ModelReply(
            text=text, stop_reason=data["stop_reason"],
            input_tokens=data["usage"]["input_tokens"],
            output_tokens=data["usage"]["output_tokens"])


class SdkBackend:
    def __init__(self, api_key: str, model: str):
        self._key = api_key
        self.model = model

    def _client(self) -> anthropic.Anthropic:
        # max_retries=0: retries are topic 2.4, and they would multiply the cost.
        return anthropic.Anthropic(api_key=self._key, max_retries=0, timeout=30.0)

    @staticmethod
    def _guard(call):
        try:
            return call()
        except anthropic.APIStatusError as exc:
            code = exc.status_code
            raise BackendError("status", _action_for(code), status=code) from None
        except anthropic.APIConnectionError:
            raise BackendError("network", "may retry") from None
        except anthropic.APIError:
            raise BackendError("api", "report") from None

    def count(self, system: str, prompt: str) -> int:
        result = self._guard(lambda: self._client().messages.count_tokens(
            model=self.model, system=system,
            messages=[{"role": "user", "content": prompt}]))
        return result.input_tokens

    def send(self, system: str, prompt: str) -> ModelReply:
        message = self._guard(lambda: self._client().messages.create(
            model=self.model, max_tokens=MAX_TOKENS, system=system,
            messages=[{"role": "user", "content": prompt}]))
        text = "".join(b.text for b in message.content if b.type == "text")
        return ModelReply(
            text=text, stop_reason=message.stop_reason,
            input_tokens=message.usage.input_tokens,
            output_tokens=message.usage.output_tokens)
```

Reasoning:

- Both backends have the same two methods. The runner does not care which one it gets. That is what lets the tests run with no network and no key.
- Every failure becomes a `BackendError` with a `kind` and an `action`. The `except` order has the specific class first (1.5): a timeout is a `RequestError`.
- Errors carry the status code and `Retry-After` only. We never put `str(exc)`, headers or bodies into a record. The lessons do not say whether SDK error text hides the key (1.6 resources, section 8).
- Text comes from blocks of type `"text"`. Never `content[0].text`: a reply can start with a thinking block (1.9).
- No `temperature`, `top_p` or `top_k`: they return a 400 on current Claude models (1.7).
- `max_retries=0` and `timeout=30.0` are SDK options named on the SDK page (`1.9` resources, fact 26). The exact constructor form was not verified. If the constructor rejects them, check the SDK page.
- `anthropic.APIConnectionError` covers connection failure or timeout (1.8 resources, fact 28). We do not tell them apart. If you want to, check the subclass in the lab.
- A new client per call. See "Design decisions" below.

### `runner.py` (topics 1.4, 1.8, 1.9)

```python
import asyncio
import time

from backend import BackendError
from config import MARGIN, MAX_TOKENS, WINDOW
from prompts import CLEAR_SYSTEM, build_prompt
from schema import ReplyError, parse_reply


def fits(model: str, counted: int, max_tokens: int = MAX_TOKENS) -> tuple[int, bool]:
    needed = int(counted * (1 + MARGIN)) + max_tokens
    return needed, needed <= WINDOW[model]


async def run_one(backend, ticket: str, limit: float = 20.0) -> dict:
    start = time.perf_counter()
    prompt = build_prompt(ticket)
    try:
        async with asyncio.timeout(limit):
            counted = await asyncio.to_thread(backend.count, CLEAR_SYSTEM, prompt)
            needed, ok = fits(backend.model, counted)
            if not ok:
                return {"ok": False, "kind": "too_big", "counted": counted,
                        "detail": f"needs about {needed} of {WINDOW[backend.model]}"}
            reply = await asyncio.to_thread(backend.send, CLEAR_SYSTEM, prompt)
    except TimeoutError:  # outside the async with, as 1.4 requires
        return {"ok": False, "kind": "deadline", "detail": f"over {limit}s"}
    except BackendError as exc:
        return {"ok": False, "kind": exc.kind,
                "detail": f"status={exc.status} action={exc.action} "
                          f"retry_after={exc.retry_after}"}

    base = {"counted": counted, "input_tokens": reply.input_tokens,
            "output_tokens": reply.output_tokens, "stop_reason": reply.stop_reason,
            "raw": reply.text, "elapsed": time.perf_counter() - start}
    if reply.stop_reason != "end_turn":
        return {**base, "ok": False, "kind": "stopped_early",
                "detail": f"stop_reason={reply.stop_reason}"}
    try:
        parsed = parse_reply(reply.text)
    except ReplyError as exc:
        return {**base, "ok": False, "kind": exc.kind, "detail": "; ".join(exc.problems)}
    return {**base, "ok": True, "label": parsed.label,
            "priority": parsed.priority, "reason": parsed.reason}


async def run_all(backend, tickets, limit: float = 20.0, concurrency: int = 3) -> list:
    sem = asyncio.Semaphore(concurrency)

    async def guarded(index: int, ticket: str) -> dict:
        async with sem:
            record = await run_one(backend, ticket, limit)
            record["index"] = index
            return record

    results = await asyncio.gather(
        *(guarded(i, t) for i, t in enumerate(tickets, 1)), return_exceptions=True)
    return [
        r if isinstance(r, dict)
        else {"index": i, "ok": False, "kind": "crash", "detail": type(r).__name__}
        for i, r in enumerate(results, 1)
    ]
```

Reasoning:

- `gather(return_exceptions=True)`, not `TaskGroup`. One bad ticket must not cancel the other nine. `TaskGroup` cancels the rest on the first failure (1.4). That suits all-or-nothing work. This is a collect-what-you-can job.
- `run_one` returns a record for every expected failure, so most failures never reach `gather`. The `return_exceptions=True` is the net for the unexpected ones. A surprise becomes a `crash` record with the exception's type name only.
- Results come back in input order, so `index` matches the ticket (1.4).
- `to_thread` keeps blocking HTTP calls off the event loop. The SDK and the mock client here are the blocking kind. Topic 1.5 covered only the blocking style of `httpx`.
- Two timeouts, on purpose. The `httpx` timeout is a per-phase inactivity limit (1.5). The `asyncio.timeout` is a limit on the whole ticket. Topic 1.5 says not to rely on the first for a hard deadline.
- The semaphore sits outside `run_one`, so the per-ticket time limit starts after the ticket gets its turn.
- Count before send. Counting is free on the real route (1.8). A prompt over the window gets a 400 on every model, so refusing early saves a doomed call.
- `stop_reason` is checked before parsing. A cut-off reply is a failure even if its text looks valid (1.9).
- Raw text is kept in the record so a failure can be inspected later.
- The record has the ticket's index, not its text, so logs stay small.

### `cli.py` (topics 1.1, 1.6)

```python
import asyncio
import json
import logging
import sys

from backend import MockBackend, SdkBackend
from config import KEY_NAME, MAX_CALLS, WINDOW, MissingSecretError, load_api_key, model_name
from runner import run_all

USAGE = 'usage: python cli.py [--mock] (--file tickets.txt | "ticket text" ...)'


def parse_args(argv):
    mock = "--mock" in argv
    rest = [a for a in argv if a != "--mock"]
    if len(rest) == 2 and rest[0] == "--file":
        with open(rest[1], encoding="utf-8") as handle:
            return mock, [line.strip() for line in handle if line.strip()]
    return mock, rest


def render(results: list) -> list[str]:
    lines = []
    for r in results:
        head = f"[{r['index']}]"
        if r["ok"]:
            lines.append(
                f"{head} ok label={r['label']} priority={r['priority']} "
                f"counted={r['counted']} used={r['input_tokens']}/{r['output_tokens']} "
                f"stop={r['stop_reason']} {r['elapsed']:.1f}s")
        else:
            lines.append(f"{head} FAIL kind={r['kind']} {r.get('detail', '')}")
    passed = sum(1 for r in results if r["ok"])
    lines.append(f"summary: {passed} ok, {len(results) - passed} failed")
    return lines


def main(argv: list[str]) -> int:
    logging.basicConfig(filename="myapp.log", level=logging.INFO, force=True)
    mock, tickets = parse_args(argv)
    if not tickets:
        print(USAGE, file=sys.stderr)
        return 2
    if len(tickets) > MAX_CALLS:
        print(f"Refusing {len(tickets)} tickets: the cap is {MAX_CALLS}.", file=sys.stderr)
        return 2
    try:
        key = load_api_key()
    except MissingSecretError as exc:
        print(exc, file=sys.stderr)
        logging.error("stopped at start-up: %s is missing", KEY_NAME)
        return 2
    backend = MockBackend(key) if mock else SdkBackend(key, model_name())
    if backend.model not in WINDOW:
        print(f"Unknown model {backend.model}. Add it to WINDOW in config.py.", file=sys.stderr)
        return 2

    logging.info("run start: tickets=%d backend=%s model=%s",
                 len(tickets), "mock" if mock else "sdk", backend.model)
    results = asyncio.run(run_all(backend, tickets))
    for r in results:
        logging.info("ticket %d: %s elapsed=%.1fs", r["index"],
                     "ok" if r["ok"] else r["kind"], r.get("elapsed", 0.0))
    with open("raw_outputs.jsonl", "a", encoding="utf-8") as raw_file:
        for r in results:
            raw_file.write(json.dumps({"index": r["index"], "raw": r.get("raw")}) + "\n")
    for line in render(results):
        print(line)
    return 0 if all(r["ok"] for r in results) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

Reasoning:

- `main` returns an int, and only the bottom block calls `sys.exit`. So tests call `main` directly.
- Exit codes: 0 all ok, 1 some failed, 2 refused before any call. A script or a pipeline reads these (1.1).
- Every refusal happens before any backend is built. No call can happen before the key, the cap and the model are checked.
- The log holds the variable name, counts, kinds and times. Not the prompt, not the raw text, not headers, not the key.
- `raw_outputs.jsonl` is in `.gitignore`. It holds model text, which can be anything.

## 3. Key tests

### `test_config.py`

```python
from config import KEY_NAME, MissingSecretError, load_api_key

FAKE_KEY = "sk-ant-FAKE-1234"


def message_for(env):
    try:
        load_api_key(env)
    except MissingSecretError as exc:
        return str(exc)
    raise AssertionError("expected MissingSecretError")


def test_missing_names_the_variable():
    assert KEY_NAME in message_for({})


def test_empty_and_blank_fail_the_same_way():
    assert KEY_NAME in message_for({KEY_NAME: ""})
    assert KEY_NAME in message_for({KEY_NAME: "   "})


def test_good_key_is_returned():
    assert load_api_key({KEY_NAME: FAKE_KEY}) == FAKE_KEY
```

### `test_contract.py`

```python
from schema import ReplyError, parse_reply

CASES = [...]  # paste the CASES table from starter.md (A3) here


def test_every_case_gives_the_expected_kind():
    for text, expected in CASES:
        try:
            result = parse_reply(text)
        except ReplyError as exc:
            assert exc.kind == expected, (text, exc.kind)
        else:
            assert expected is None, text
            assert result.label


def test_one_bad_reply_reports_every_problem():
    try:
        parse_reply('{"label": "refund", "priority": 7, "reason": "x", "extra": 1}')
    except ReplyError as exc:
        assert exc.kind == "bad_shape"
        assert len(exc.problems) == 3  # enum, maximum, additionalProperties
    else:
        raise AssertionError("expected ReplyError")
```

Because the table never expects `bad_model`, the exact-kind check is also the drift alarm. If the schema lets something through that the model refuses, a case changes kind and the test fails.

What the probes should show (reasoned, not run): `1.0` is accepted by both (1.3 says a zero fractional part counts as an integer; 1.2 says lax mode accepts `3.0` for an `int`). `true` is not covered by any lesson. If the schema accepts it, decide: reject it with a `not` rule or accept it, and put the sample in the table either way. Write down what you saw.

### `test_backend.py`

```python
from backend import BackendError, MockBackend

FAKE_KEY = "sk-ant-FAKE-1234"
SYSTEM = "You are a router."


def error_for(ticket_text, backend=None):
    backend = backend or MockBackend(FAKE_KEY)
    try:
        backend.send(SYSTEM, f"<ticket>{ticket_text}</ticket>")
    except BackendError as exc:
        return exc
    raise AssertionError("expected BackendError")


def test_good_send():
    reply = MockBackend(FAKE_KEY).send(SYSTEM, "<ticket>I was charged twice.</ticket>")
    assert reply.stop_reason == "end_turn"
    assert "billing" in reply.text
    assert reply.input_tokens > 0 and reply.output_tokens > 0


def test_timeout():
    exc = error_for("SIMULATE_TIMEOUT")
    assert (exc.kind, exc.action) == ("timeout", "may retry")


def test_rate_limit_keeps_retry_after():
    exc = error_for("SIMULATE_429")
    assert exc.status == 429 and exc.retry_after == "2" and exc.action == "may retry"


def test_server_error():
    exc = error_for("SIMULATE_500")
    assert exc.status == 500 and exc.action == "may retry"


def test_bad_key_is_not_retried():
    exc = error_for("hello", MockBackend("wrong"))
    assert exc.status == 401 and exc.action == "fix request"
    assert "wrong" not in str(exc)


def test_known_token_count():
    # system "You are a router." is 4 words; "one two three" is 3 words: 10 + 2 * 7
    assert MockBackend(FAKE_KEY).count(SYSTEM, "one two three") == 24
```

### `test_runner.py`

```python
import asyncio
import time

from backend import MockBackend
from runner import run_all

FAKE_KEY = "sk-ant-FAKE-1234"
GOOD = ["I was charged twice.", "The app crashes.", "Do you have an office in Pune?"]


class SpyBackend(MockBackend):
    def __init__(self, key):
        super().__init__(key)
        self.sends = 0

    def send(self, system, prompt):
        self.sends += 1
        return super().send(system, prompt)


def run(tickets, backend=None, **kwargs):
    return asyncio.run(run_all(backend or MockBackend(FAKE_KEY), tickets, **kwargs))


def test_all_ok_and_in_order():
    results = run(GOOD)
    assert [r["index"] for r in results] == [1, 2, 3]
    assert [r["label"] for r in results] == ["billing", "technical", "other"]


def test_one_failure_keeps_the_others():
    results = run([GOOD[0], "SIMULATE_TIMEOUT", GOOD[1]])
    assert [r["ok"] for r in results] == [True, False, True]
    assert results[1]["kind"] == "timeout"


def test_calls_run_at_the_same_time():
    start = time.perf_counter()
    run(["SLOW one", "SLOW two", "SLOW three"], concurrency=3)
    assert time.perf_counter() - start < 2.0


def test_semaphore_limits_the_calls():
    start = time.perf_counter()
    run(["SLOW one", "SLOW two", "SLOW three"], concurrency=1)
    assert time.perf_counter() - start >= 2.8


def test_overall_limit_gives_deadline():
    assert run(["SLOW one"], limit=0.2)[0]["kind"] == "deadline"


def test_bad_replies_get_their_own_kinds():
    kinds = [r["kind"] for r in run(
        ["SIMULATE_NOT_JSON x", "SIMULATE_BAD_SHAPE x", "SIMULATE_MAX_TOKENS x"])]
    assert kinds == ["not_json", "bad_shape", "stopped_early"]


def test_too_big_is_refused_before_sending():
    spy = SpyBackend(FAKE_KEY)
    result = run(["word " * 3000], backend=spy)[0]
    assert result["kind"] == "too_big"
    assert spy.sends == 0
```

Notes:

- The timing tests have loose limits on purpose. A tight limit would fail on a slow machine.
- The `SLOW` mock call uses `time.sleep` inside a worker thread. That is fine. A `time.sleep` inside a coroutine would not be (1.4).
- The last test checks the thing that matters: nothing was sent.

### `test_cli.py`

```python
import asyncio
import os

from backend import MockBackend
from cli import main, render
from config import KEY_NAME, MAX_CALLS
from runner import run_all

FAKE_KEY = "sk-ant-FAKE-1234"


def test_missing_key_exits_2():
    os.environ[KEY_NAME] = ""
    assert main(["--mock", "hello"]) == 2


def test_good_ticket_exits_0():
    os.environ[KEY_NAME] = FAKE_KEY
    assert main(["--mock", "I was charged twice."]) == 0


def test_failed_ticket_exits_1():
    os.environ[KEY_NAME] = FAKE_KEY
    assert main(["--mock", "SIMULATE_500"]) == 1


def test_too_many_tickets_exits_2():
    os.environ[KEY_NAME] = FAKE_KEY
    assert main(["--mock"] + ["hello"] * (MAX_CALLS + 1)) == 2


def test_key_never_leaks():
    os.environ[KEY_NAME] = FAKE_KEY
    tickets = ["I was charged twice.", "SIMULATE_500", "SIMULATE_NOT_JSON"]
    main(["--mock"] + tickets)
    with open("myapp.log", encoding="utf-8") as log_file:
        log_text = log_file.read()
    results = asyncio.run(run_all(MockBackend(FAKE_KEY), tickets))
    shown = "\n".join(render(results)) + str(results)
    assert "ticket 1" in log_text  # the log is not empty, so it cannot pass by being empty
    assert FAKE_KEY not in log_text
    assert "ok" in shown and FAKE_KEY not in shown
```

The log may also hold the sentence `stopped at start-up: ANTHROPIC_API_KEY is missing` from an earlier test. That names the variable, which is allowed. So the test does not forbid the variable name in the log. It forbids the key. The log file keeps growing across tests because `basicConfig` appends. That is fine here.

## 4. Design decisions and why

1. **A backend with two methods.** The runner needs `count` and `send`. It does not know about `httpx` or the SDK. The tests use the mock. The real route is one class. Result: every behaviour except "does the real model answer well" is tested with no key and no cost.
2. **Records, not exceptions, for expected failures.** Ten tickets, one failure: the other nine must still print. An exception would end the run or need a handler at every call site. A record can be counted, rendered and tested.
3. **`gather(return_exceptions=True)` and not `TaskGroup`.** See the reasoning under `runner.py`. Partial results are the job.
4. **Two layers of rules, with a drift alarm.** The schema is the contract. It reports every error with a path, and it could be handed to another tool. The model is the typed object the rest of the program uses. The cost is that the rules exist twice. The contract test is how you pay that cost. The lesson 1.3 option "generate the schema from the model" removes the duplicate. We write the schema by hand because the outcome of 1.3 is to write one.
5. **Check `stop_reason` before parsing.** A truncated reply can look valid. Treating it as failed is the documented advice (1.9).
6. **Count, then check fit, then send.** Counting is free on the real route and rate-limited. The count is an estimate, so the check adds a 10 percent margin and reserves `max_tokens`. The answer room is part of the budget (1.8).
7. **A new client for every call.** Topic 1.5 says to reuse one client so connections are pooled. The lessons do not say whether one blocking client may be shared between threads, and `to_thread` uses threads. So this design pays for safety with no pooling. It is the one place the design breaks a lesson's habit, on purpose. The upgrade is an async client, which module 1 does not teach. Mention it as a known cost in your notes.
8. **The key is never in an error, a record or a log.** Errors carry kind, status, action and `Retry-After`. We never format `str(exc)` from the SDK, because the lessons do not say whether it hides the key. The fake-key test proves the absence. It also proves the log is not empty, so an empty log cannot pass.
9. **`max_retries=0`.** Retries are topic 2.4. With the SDK default of up to two retries, ten tickets could become thirty requests. Zero retries makes the call count equal the cap.
10. **Exit codes 0, 1, 2.** A caller can tell "all fine", "some tickets failed" and "refused to start" apart. All refusals happen before any call.
11. **A hard cap of 10 tickets.** It is your spending limit written as code. Together with `max_tokens=1024` it bounds the worst case (see `README.md`).
12. **A mock that is honest about being a mock.** It counts tokens by a made-up rule. Do not read its numbers as Claude's. Timeouts on it are simulated and nothing really waits (1.5). A green test run does not prove the real route works. Milestone 6 does.

## 5. Milestone 8 sketch (`measure.py`)

Reuse the pipeline. Do not rewrite it.

```python
import asyncio
import json
from collections import Counter

from backend import MockBackend, SdkBackend
from config import load_api_key, model_name
from runner import run_all

TICKETS = [
    ("I was billed after I cancelled my plan.", "billing"),
    ("Login fails with error 500 since this morning.", "technical"),
    ("Can I get an invoice with our company address on it?", "billing"),
    ("Do you sponsor student hackathons?", "other"),
]
RUNS = 3
MAX_CALLS_HERE = 12


def measure(backend):
    assert len(TICKETS) * RUNS <= MAX_CALLS_HERE, "Too many calls. Lower RUNS."
    valid = agreed = correct = total = 0
    saved = []
    for text, expected in TICKETS:
        results = asyncio.run(run_all(backend, [text] * RUNS))
        labels = [r.get("label") or "<invalid>" for r in results]
        valid += sum(1 for r in results if r["ok"])
        agreed += Counter(labels).most_common(1)[0][1]
        correct += sum(1 for label in labels if label == expected)
        total += RUNS
        saved.append({"ticket": text, "raw": [r.get("raw") for r in results]})
    with open("raw_measure.json", "w", encoding="utf-8") as handle:
        json.dump({"model": backend.model, "results": saved}, handle, indent=2)
    print(f"valid {valid}/{total}, agreement {agreed}/{total}, correct {correct}/{total}")
```

Notes:

- An invalid reply counts as the label `<invalid>`. Five invalid replies would "agree" with each other, which is why you also report valid and correct.
- Add `raw_measure.json` to `.gitignore`.
- Choose the backend in a small `if __name__ == "__main__":` block. Use `SdkBackend(load_api_key(), model_name())` for the real route. Use `WobblyBackend()` from `starter.md` for the local route.
- Valid and consistent is not the same as correct. The three numbers show that.
- Each batch of three runs is sent at once, so the model sees three parallel calls for one ticket. The Messages API is stateless (1.9), so the runs do not affect each other.
- On `WobblyBackend` the numbers are not a model result.

## 6. Cost summary for the real route

- Calls: milestone 6 sends 3 messages. Milestone 8 sends up to 12. Counting is free.
- Worst case output: 15 messages x 1,024 tokens, about 15,400 tokens. At $10 per million that is about $0.15.
- Input: each prompt is a few hundred tokens. 15 messages at about 500 tokens is about 7,500 tokens. At $2 per million that is about $0.015.
- Worst case total is about $0.17. Real runs use far fewer output tokens, because a reply is one short line (thinking tokens may add to it; they count toward `max_tokens`).
- Prices are from the 1.8 resources file and have not been re-checked.

## 7. What was not verified

- No code in this lab has been run.
- The `anthropic.Anthropic(...)` options `max_retries` and `timeout`, and the names `anthropic.APIStatusError`, `anthropic.APIConnectionError` and `anthropic.APIError`, come from the SDK page as summarised in the lessons. Check them against the page.
- Whether `message.usage.input_tokens` and `message.stop_reason` work as attribute access. The lessons saw the JSON field names and a printed `Usage(input_tokens=25, output_tokens=13)`.
- What `response.json()` raises on invalid JSON in `httpx`. The mock never sends it.
- Whether a real model puts text or code fences around the JSON, and whether it copies the `<reply>` tags. The `not_json` kind exists for exactly this.
- Whether one blocking `httpx` or SDK client is safe to share across threads.
- Whether `asyncio.timeout` stops a worker thread that is already running. The lessons say the timeout cancels the waiting task. They do not say what happens to the thread. The `httpx` and SDK timeouts are the real limit on the thread.
- Whether `true` passes as an `integer` in your installed `jsonschema` (1.3 left it open).
