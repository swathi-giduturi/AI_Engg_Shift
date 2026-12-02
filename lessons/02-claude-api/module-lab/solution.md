Try the lab before reading this.

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 2: reference design and key code

This is one way to build it. Yours can differ. Judge yours with `rubric.md`, not by matching this file.

All code is a learning prototype. None of it was run by the content team. Facts come only from the `resources.md` and `lesson.md` files of topics 2.1 to 2.8 under `lessons/02-claude-api/`. Where a choice is our own engineering advice, the text says so.

## 1. The design in one picture

```text
question
   |
   v
 run_research  (hard stops: turns, seconds, dollars, repairs, tool failures)
   |
   +--> stream_turn --> call_with_retry --> client.messages.stream   (progress lines)
   |                         ^ max_retries=0, so the retry policy is ours
   |
   +--> stop_reason?
         pause_turn : append assistant content, call again
         tool_use   : check_input + run_batch  (reads together, writes in order)
                      one user message, only tool_result blocks
         end_turn   : take the answer text, validate with Pydantic
                      bad: append error text, ask again (cap 2)
         other      : raise NoUsableAnswer
   |
   v
 print the note, then "Cost of this run: $..."
```

## 2. Decisions and reasons

| Decision | Reason | Source |
|---|---|---|
| Own retry policy with `max_retries=0` | One call is exactly one request. Attempts do not multiply. We can log each attempt. | 2.4 lesson section 4 |
| Tools list built once at module level | Any change to tool definitions invalidates the whole cache. | 2.6 lesson mistake 4 |
| One explicit cache breakpoint on the `GUIDELINES` system block | Order is tools, system, messages. One breakpoint covers tools and system. Explicit breakpoints are Established. Automatic caching is Emerging. | 2.6 lesson section 3.5 |
| `GUIDELINES` is long and fixed | The prefix must pass the 512-token minimum for Sonnet 5.5, or nothing is cached and no error appears. | 2.6 lesson section 3.7 |
| `strict: true` plus `jsonschema` check | Strict guarantees the shape. The check enforces values. The error text tells the model what to fix. | 2.2 lesson section 3.7; 2.4 lesson section 3.8 |
| Reads with `asyncio.gather`, writes one at a time | The API sets no execution order. Read-only calls are safe together. Writes may depend on order. | 2.2 lesson section 3.9 |
| A skipped write still gets an `is_error` result | Every `tool_use` id needs a `tool_result`, or the API returns a 400. | 2.2 lesson section 3.9 |
| Results only for `tool_use` blocks | A `server_tool_use` block never gets a `tool_result`. | 2.8 lesson section 3.2 |
| `pause_turn` appends the response and calls again, with the same tools | That is the documented way to continue. It counts toward the turn cap. | 2.8 lesson section 3.3 |
| Plain JSON from the prompt, then Pydantic | Works with web search with no doubt about a 400. The notes do not say whether web search's always-on citations clash with `output_config.format`. | 2.3 lesson section 7 (alternatives); 2.7 `resources.md` fact 30 |
| Check `stop_reason` before parsing | `refusal` and `max_tokens` are not validation errors. Repairing them wastes calls. | 2.3 lesson section 3.9 |
| Answer text is the text after the last non-text block | A final message can hold text before the search blocks and the answer after. This choice is ours. Verify it live by printing block types. | 2.8 lesson section 3.2 (server blocks sit in the same turn) |
| Do not print the streamed JSON | A user wants status, not raw JSON. Tool names only. | 2.5 mistake 12 |
| Send `messages=list(messages)` | The request cannot change after it is sent. Tests can read it later. This choice is ours. | our engineering advice |
| Cost = four token buckets plus searches | `input_tokens` is not the total input. Search is $10 per 1,000. | 2.6 lesson section 3.3 and 3.8; 2.8 lesson section 6 |
| Thinking tokens are not added again | They are billed as output tokens and are inside `output_tokens`. | 2.7 `resources.md` facts 13 and 14 |
| `max_uses` of 2 and a per-run dollar cap | In-code cost control. The brief found no dollar limit setting. | 2.8 lesson section 6 |
| Lazy `client` | Tests import the module with no key. The program fails with a clear message when the key is missing. | 1.6 habit; our choice |

## 3. The full program (`notes_assistant.py`)

### Part A: imports, settings, errors

```python
import asyncio
import copy
import json
import os
import random
import sys
import time
from typing import Literal

import anthropic
from jsonschema import Draft202012Validator
from pydantic import BaseModel, ConfigDict, ValidationError, field_validator

from data import ALLOWED_TAGS, GUIDELINES, NOTES

MODEL = "claude-sonnet-5-5"
# USD per million tokens, read from the pricing page on 2026-11-25 (2.6 resources.md).
PRICES = {"claude-sonnet-5-5": {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00}}
SEARCH_PRICE = 10.0 / 1000              # "$10 USD per 1,000 searches" (2.8 resources.md)

MAX_TURNS = 10                          # model calls, pause_turn continuations included
MAX_TOOL_FAILURES = 3                   # same tool failing in a row
MAX_REPAIRS = 2
MAX_SECONDS = 120
MAX_RUN_COST = 0.25                     # dollars
MAX_ATTEMPTS, BASE_DELAY, MAX_DELAY = 4, 0.5, 8.0

client = None                           # built in main(), after the key check


class RetriesExhausted(Exception):
    """A retryable error kept happening until the attempts ran out."""

class LoopBudgetExceeded(Exception):
    """A hard stop was reached: turns, seconds, dollars or repeated tool failures."""

class NoUsableAnswer(Exception):
    """The model stopped for a reason that is not a finished answer."""
```

### Part B: the notes tools

```python
notes_state = copy.deepcopy(NOTES)

def reset_state():
    notes_state.clear()
    notes_state.update(copy.deepcopy(NOTES))

TOOLS = [
    {
        "name": "notes_search",
        "description": (
            "Search the research notes by keywords and return matching note ids and titles. "
            "Use it first when you do not know which note holds the answer. "
            "Do not use it to read a note: it returns titles only, not the full text. "
            "The query is a few plain keywords; it returns at most 5 matches."
        ),
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {"query": {"type": "string", "description": "A few keywords."}},
            "required": ["query"],
            "additionalProperties": False,
        },
    },
    {
        "name": "notes_get",
        "description": (
            "Return the full text of one research note by its id, for example N-006. "
            "Use it when you know the id and need the facts inside the note. "
            "Do not guess ids; use notes_search if you are not sure. "
            "It changes nothing and is safe to call for several notes at the same time."
        ),
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {"note_id": {"type": "string", "description": "A note id such as N-006."}},
            "required": ["note_id"],
            "additionalProperties": False,
        },
    },
    {
        "name": "notes_tag",
        "description": (
            "Add one tag to one research note. Use it only when the user asks you to tag a note. "
            "Allowed tags are review, todo and done. "
            "This changes the note, so calls run one after another, never together. "
            "It returns the note's tags after the change."
        ),
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {
                "note_id": {"type": "string", "description": "A note id such as N-005."},
                "tag": {"type": "string", "enum": sorted(ALLOWED_TAGS)},
            },
            "required": ["note_id", "tag"],
            "additionalProperties": False,
        },
    },
]
TOOL_BY_NAME = {t["name"]: t for t in TOOLS}
READ_ONLY = {"notes_search", "notes_get"}
SERVER_TOOLS = [{"type": "web_search_20250305", "name": "web_search", "max_uses": 2}]
ALL_TOOLS = TOOLS + SERVER_TOOLS        # built once; the same object on every call


async def notes_search(query):
    await asyncio.sleep(0.2)            # stands in for a slow service
    words = [w for w in query.lower().split() if len(w) >= 3]
    hits = [{"id": nid, "title": n["title"]} for nid, n in notes_state.items()
            if any(w in (n["title"] + " " + n["text"]).lower() for w in words)]
    return {"matches": hits[:5]}

async def notes_get(note_id):
    await asyncio.sleep(0.2)
    note = notes_state.get(note_id)
    if note is None:
        raise ValueError(f"No note with id {note_id!r}. Call notes_search to find valid ids.")
    return {"id": note_id, **note}

async def notes_tag(note_id, tag):
    note = notes_state.get(note_id)
    if note is None:
        raise ValueError(f"No note with id {note_id!r}. Call notes_search to find valid ids.")
    if tag not in ALLOWED_TAGS:         # strict guarantees shape; we still check the value
        raise ValueError(f"Tag {tag!r} is not allowed. Allowed tags: {sorted(ALLOWED_TAGS)}.")
    if tag not in note["tags"]:
        note["tags"].append(tag)
    return {"id": note_id, "tags": note["tags"]}

async def run_tool(name, tool_input):
    if name == "notes_search":
        return await notes_search(**tool_input)
    if name == "notes_get":
        return await notes_get(**tool_input)
    if name == "notes_tag":
        return await notes_tag(**tool_input)
    raise ValueError(f"Unknown tool: {name}")

def check_input(name, tool_input):
    tool = TOOL_BY_NAME.get(name)
    if tool is None:
        raise ValueError(f"Unknown tool: {name}")
    errors = sorted(Draft202012Validator(tool["input_schema"]).iter_errors(tool_input), key=str)
    if errors:
        needed = tool["input_schema"].get("required", [])
        raise ValueError("Bad input: " + "; ".join(e.message for e in errors)
                         + f". {name} needs {needed}.")
```

Why `run_tool` is async: the reads must be awaited together. `asyncio.gather` is the tool 2.2 names for this.

### Part C: running one turn's tool calls

```python
async def run_batch(blocks):
    """One tool_result per block, in the same order as the blocks."""
    async def one(block):
        try:
            check_input(block.name, block.input)
            out = await run_tool(block.name, block.input)
            return json.dumps(out), False
        except Exception as exc:        # a failing tool must not crash the loop
            return str(exc), True

    outcome = {}
    reads = [b for b in blocks if b.name in READ_ONLY]
    writes = [b for b in blocks if b.name not in READ_ONLY]   # unknown names land here too
    for block, res in zip(reads, await asyncio.gather(*(one(b) for b in reads))):
        outcome[block.id] = res
    failed = False
    for block in writes:                # one at a time, in order
        if failed:
            outcome[block.id] = ("Not executed: a preceding call failed.", True)
            continue
        outcome[block.id] = await one(block)
        failed = outcome[block.id][1]
    return [{"type": "tool_result", "tool_use_id": b.id,
             "content": outcome[b.id][0], "is_error": outcome[b.id][1]} for b in blocks]
```

Why this shape: the reads finish together, so three reads take about one read's time. Writes run in order and stop after a failure. Every `tool_use` id gets a result. The final list is built from `blocks`, so the order is the same as the model's.

### Part D: the result model

```python
class Source(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["note", "web"]
    ref: str

    @field_validator("kind", mode="before")
    @classmethod
    def _lower_kind(cls, value):
        return value.lower() if isinstance(value, str) else value


class ResearchNote(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question: str
    answer: str
    sources: list[Source]
    confidence: Literal["low", "medium", "high"]

    @field_validator("confidence", mode="before")
    @classmethod
    def _lower_confidence(cls, value):
        return value.lower() if isinstance(value, str) else value

    @field_validator("sources")
    @classmethod
    def _check_sources(cls, sources):
        if not sources:
            raise ValueError("sources must hold at least one source")
        for s in sources:
            if s.kind == "note" and s.ref not in NOTES:
                raise ValueError(f"note id {s.ref!r} does not exist; use ids from your tool results")
        return sources
```

Why: the grammar cannot enforce rules about values, so Pydantic does it. The note-id check is the part a schema could never do. The `before` validators handle the capitalisation the docs warn about. `extra="forbid"` rejects invented fields.

### Part E: the retry policy

```python
def is_retryable(exc):
    if isinstance(exc, anthropic.EnforcedSpendLimitReachedError):
        return False                                    # first: it is a kind of RateLimitError
    if isinstance(exc, anthropic.APIConnectionError):
        return True                                     # no response: network or timeout
    if isinstance(exc, anthropic.APIStatusError):
        response = getattr(exc, "response", None)
        if response is not None and response.headers.get("x-should-retry") == "false":
            return False
        if getattr(exc, "type", None) == "overloaded_error":
            return True                                 # also the mid-stream case: status 200 or None
        status = exc.status_code
        if status is None:
            return False
        return status in (408, 409, 429) or status >= 500
    return False                                        # unknown or our own bug: permanent


def wait_seconds(exc, attempt):
    response = getattr(exc, "response", None)
    if response is not None and response.headers.get("retry-after"):
        try:
            return float(response.headers["retry-after"])
        except (TypeError, ValueError):
            pass                                        # unreadable: use backoff
    return min(MAX_DELAY, BASE_DELAY * 2 ** attempt) + random.uniform(0, 0.25)


def call_with_retry(fn, sleep=None, retryable=None):
    sleep = sleep or time.sleep
    retryable = retryable or is_retryable
    for attempt in range(MAX_ATTEMPTS):
        try:
            return fn()
        except Exception as exc:                        # is_retryable filters; bugs are re-raised
            if not retryable(exc):
                raise
            if attempt == MAX_ATTEMPTS - 1:
                raise RetriesExhausted(f"Gave up after {MAX_ATTEMPTS} attempts") from exc
            delay = wait_seconds(exc, attempt)
            print(f"\n[attempt {attempt + 1} failed: status={getattr(exc, 'status_code', None)} "
                  f"request_id={getattr(exc, 'request_id', None)}; "
                  f"retrying this turn in {delay:.2f}s]", flush=True)
            sleep(delay)
```

Why `except Exception` here when 2.4 used `except anthropic.APIError`: the tests need to pass in a stand-in error and a stand-in check (`retryable=`). A real bug, such as a `TypeError`, makes `is_retryable` return `False`, so it is re-raised at once, as 2.4 wants. The branches of `is_retryable` that use SDK classes are not covered by these tests. Write that down as a known gap.

The check order follows 2.4: spend cap first, connection errors, the `x-should-retry` header, then status. The stream-error case is decided from `type` because the status is 200 or missing (2.5 mistake 9).

### Part F: one streamed turn, with progress

```python
SYSTEM_INTRO = (
    "You are a research-notes assistant for the Riverton bike-share pilot. "
    "Answer the user's question with the notes tools. Use web search only when the notes "
    "cannot answer. "
    "For maximum efficiency, whenever you need to perform multiple independent operations, "
    "invoke all relevant tools simultaneously rather than sequentially. "
    "When you are done, reply with exactly one JSON object and nothing else. Its keys are "
    '"question" (string), "answer" (string), "sources" (a list of objects, each with "kind" '
    'set to "note" or "web", and "ref" set to a note id or a web address) and "confidence" '
    '("low", "medium" or "high"). Do not use code fences.'
)

def build_system(use_cache):
    guidelines = {"type": "text", "text": GUIDELINES}
    if use_cache:
        guidelines["cache_control"] = {"type": "ephemeral"}   # tools + system are the prefix
    return [{"type": "text", "text": SYSTEM_INTRO}, guidelines]


def _stream_once(request):
    writing = False
    with client.messages.stream(**request) as stream:
        for event in stream:
            if event.type != "content_block_start":
                continue                                   # ignore every other event type
            kind = event.content_block.type
            if kind == "tool_use":
                print(f"\n[calling {event.content_block.name}...]", flush=True)
            elif kind == "server_tool_use":
                print("\n[searching the web...]", flush=True)
            elif kind == "text" and not writing:
                writing = True
                print("\n[writing the answer...]", flush=True)
        return stream.get_final_message()                  # read inside the with block


def stream_turn(messages, use_cache):
    request = dict(model=MODEL, max_tokens=4096, tools=ALL_TOOLS,
                   system=build_system(use_cache), messages=list(messages))
    return call_with_retry(lambda: _stream_once(request))
```

Why the stream is inside the retry: the SDK does not retry after a stream has started, and a tool call cannot be resumed part-way. So the whole turn is asked for again. Progress lines already on screen stay. The retry notice says what happened.

Why `max_tokens=4096`: thinking tokens count toward `max_tokens` on models that think by default. A small limit could end the turn with `max_tokens` and little text (2.1 mistake 9).

### Part G: cost

```python
def searches_of(usage):
    stu = getattr(usage, "server_tool_use", None)
    return (getattr(stu, "web_search_requests", 0) or 0) if stu is not None else 0


def cost_of(usage, prices):
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    tokens = (usage.input_tokens * prices["input"]
              + written * prices["write_5m"]
              + read * prices["read"]
              + usage.output_tokens * prices["output"]) / 1_000_000
    return tokens + searches_of(usage) * SEARCH_PRICE      # output_tokens already holds thinking
```

### Part H: the loop

```python
def final_text(response):
    """Text after the last non-text block. Earlier text can be words before a search."""
    parts = []
    for block in response.content:
        if block.type == "text":
            parts.append(block.text)
        else:
            parts = []
    return "".join(parts)


def run_research(question, use_cache=True):
    messages = [{"role": "user", "content": question}]
    started, cost, searches, calls = time.monotonic(), 0.0, 0, 0
    repairs, streak = 0, {}
    for turn in range(MAX_TURNS):
        if time.monotonic() - started > MAX_SECONDS:
            raise LoopBudgetExceeded(f"Over {MAX_SECONDS} seconds")
        if cost > MAX_RUN_COST:
            raise LoopBudgetExceeded(f"Cost ${cost:.4f} is over the cap ${MAX_RUN_COST}")
        response = stream_turn(messages, use_cache)
        u = response.usage
        calls += 1
        cost += cost_of(u, PRICES[MODEL])
        searches += searches_of(u)
        client_blocks = [b for b in response.content if b.type == "tool_use"]
        print(f"\ncall {calls}: stop={response.stop_reason} tool_use_blocks={len(client_blocks)} "
              f"input={u.input_tokens} write={u.cache_creation_input_tokens} "
              f"read={u.cache_read_input_tokens} output={u.output_tokens} "
              f"searches={searches_of(u)}", flush=True)
        messages.append({"role": "assistant", "content": response.content})   # unchanged

        if response.stop_reason == "pause_turn":
            continue
        if response.stop_reason == "tool_use":
            if not client_blocks:
                raise NoUsableAnswer("stop_reason tool_use but no client tool_use block")
            results = asyncio.run(run_batch(client_blocks))
            messages.append({"role": "user", "content": results})   # only tool_result blocks
            for block, res in zip(client_blocks, results):
                if res["is_error"]:
                    streak[block.name] = streak.get(block.name, 0) + 1
                else:
                    streak[block.name] = 0          # a success resets that tool's count
                print(f"[{block.name} {'failed' if res['is_error'] else 'done'}]", flush=True)
            if max(streak.values(), default=0) >= MAX_TOOL_FAILURES:
                raise LoopBudgetExceeded("The same tool failed too many times in a row")
            continue
        if response.stop_reason != "end_turn":
            raise NoUsableAnswer(f"No usable answer: stop_reason={response.stop_reason}")

        try:
            note = ResearchNote.model_validate_json(final_text(response))
        except ValidationError as exc:
            repairs += 1
            if repairs > MAX_REPAIRS:
                raise NoUsableAnswer(f"Still invalid after {MAX_REPAIRS} repairs") from exc
            messages.append({"role": "user", "content":
                f"Your answer failed validation:\n{exc}\nReturn a corrected JSON object only."})
            continue
        return note, cost, calls, searches
    raise LoopBudgetExceeded(f"No final answer after {MAX_TURNS} turns")
```

Reasons for each part:

- The assistant message is appended right after the call, on every branch. All three branches need it.
- `pause_turn` adds no user message. The next call sends the same tools. It still uses one of the `MAX_TURNS` slots.
- The failure count is kept per tool name. A success resets that tool's count to 0. So three failures of the same tool in a row stop the run, but three failures spread over time do not.
- The streak check comes after the user message is appended, so `messages` is still valid when the exception is raised (2.4 section 5, Part 3).
- The repair path appends only a user message. The assistant message with the bad answer is already there.
- The cost check runs at the start of the next turn, so one call can cross the cap before it is noticed. The cap is a stop, not a guarantee. Say so in your write-up.
- The program makes no change to `messages` while a request is in flight, because each request gets a copy.

### Part I: the entry point

```python
def format_note(note):
    lines = [f"Q: {note.question}", f"A: {note.answer}", f"Confidence: {note.confidence}", "Sources:"]
    lines += [f"  - {s.kind}: {s.ref}" for s in note.sources]
    return "\n".join(lines)


def main(argv):
    use_cache = "--no-cache" not in argv
    question = " ".join(a for a in argv if not a.startswith("--"))
    if not question:
        sys.exit("Usage: python notes_assistant.py [--no-cache] \"your question\"")
    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("ANTHROPIC_API_KEY is not set. Set it in your shell and run again.")
    global client
    client = anthropic.Anthropic(max_retries=0, timeout=60.0)   # we own the retries
    try:
        note, cost, calls, searches = run_research(question, use_cache)
    except (RetriesExhausted, LoopBudgetExceeded, NoUsableAnswer) as exc:
        sys.exit(f"\nStopped: {exc}")
    print("\n" + format_note(note))
    print(f"\nCost of this run: ${cost:.6f} ({calls} model calls, {searches} searches)")


if __name__ == "__main__":
    main(sys.argv[1:])
```

Notes on safety in this file:

- The key is read only by the SDK from the environment. No line prints it. The missing-key message does not contain it.
- Logs show status, request ID, delay and counts. They never show the prompt or the key.
- Tool input is checked twice: `strict` for shape, `check_input` and the tag allow-list for values.
- Note ids come from a dictionary. The tools never open a file. If you turn notes into files later, you must validate paths (2.8 memory tool: path traversal).
- Web content is untrusted. It stays inside server blocks that we pass back unchanged. We never run text from it as an instruction. Topic 10.1 covers prompt injection properly.

## 4. Key tests (`test_notes.py`)

```python
import asyncio
import time
from types import SimpleNamespace as NS

import pytest
import notes_assistant as na
from fake_claude import (FakeClient, MidStreamFailure, response, server_search_block,
                         text_block, tool_use_block, usage)

GOOD = ('{"question": "q", "answer": "a", '
        '"sources": [{"kind": "Note", "ref": "N-006"}], "confidence": "HIGH"}')   # caps on purpose

def block(i, name, tool_input):
    return NS(type="tool_use", id=i, name=name, input=tool_input)

def test_reads_run_together_and_keep_order():
    blocks = [block("a", "notes_get", {"note_id": "N-001"}),
              block("b", "notes_get", {"note_id": "N-002"}),
              block("c", "notes_get", {"note_id": "N-003"})]
    start = time.monotonic()
    results = asyncio.run(na.run_batch(blocks))
    assert time.monotonic() - start < 0.5            # three 0.2 s reads, not 0.6 s
    assert [r["tool_use_id"] for r in results] == ["a", "b", "c"]

def test_failed_write_skips_the_next_write_but_still_answers_it():
    na.reset_state()
    blocks = [block("w1", "notes_tag", {"note_id": "N-999", "tag": "review"}),
              block("w2", "notes_tag", {"note_id": "N-005", "tag": "review"})]
    r = asyncio.run(na.run_batch(blocks))
    assert r[0]["is_error"] and r[1]["is_error"]
    assert "Not executed" in r[1]["content"]
    assert na.notes_state["N-005"]["tags"] == []

def test_mixed_turn_answers_only_the_client_block():
    na.reset_state()
    script = [response([server_search_block(), tool_use_block("t1", "notes_get", {"note_id": "N-001"})],
                       "tool_use"),
              response([text_block(GOOD)])]
    na.client = FakeClient(script)
    note, *_ = na.run_research("q")
    sent = na.client.messages.requests[1]["messages"][-1]["content"]
    assert [b["tool_use_id"] for b in sent] == ["t1"]
    assert note.confidence == "high"                  # capitals were accepted

def test_retry_waits_grow_and_stop():
    class FakeTransient(Exception):
        pass
    waits = []
    calls = {"n": 0}
    def flaky():
        calls["n"] += 1
        raise FakeTransient()
    with pytest.raises(na.RetriesExhausted):
        na.call_with_retry(flaky, sleep=waits.append, retryable=lambda e: isinstance(e, FakeTransient))
    assert calls["n"] == na.MAX_ATTEMPTS
    assert waits == sorted(waits) and max(waits) <= na.MAX_DELAY + 0.25

def test_cost_of_matches_the_2_6_numbers():
    u = usage(i=20, o=200, r=5000, searches=0)
    assert abs(na.cost_of(u, na.PRICES[na.MODEL]) - 0.00254) < 1e-9
    u2 = usage(i=20, o=200, r=5000, searches=2)
    assert abs(na.cost_of(u2, na.PRICES[na.MODEL]) - 0.02254) < 1e-9
```

`test_retry_waits_grow_and_stop` passes the wait through `sleep=waits.append`, so no real waiting. Random jitter can make two close waits cross; the first waits double, so the sort check holds. If yours flakes, test with jitter set to zero.

Also write tests for: a repair after a bad note id (check the error text is in the next request), three bad answers (clear error, original attached), `max_tokens` never reaching the validator, a `MidStreamFailure` that is retried, 11 `tool_use` turns raising `LoopBudgetExceeded`, and a large fake `usage` tripping the dollar cap.

## 5. Caching and the cost line: what the table should look like

Fill this in from your own runs. The notes did not measure it, and neither did we.

| Run | input | write | read | output | cost USD |
|---|---|---|---|---|---|
| no cache 1 | ... | 0 | 0 | ... | ... |
| no cache 2 | ... | 0 | 0 | ... | ... |
| no cache 3 | ... | 0 | 0 | ... | ... |
| cache 1 | ... | above 0 | 0 on the first call | ... | ... |
| cache 2 | ... | 0 | above 0 | ... | ... |
| cache 3 | ... | 0 | above 0 | ... | ... |

What the docs lead you to expect, from 2.6 section 3.8: the first cached call pays 1.25 times the input price for the cached prefix. Later calls pay 0.05 times on Sonnet 5.5. Within one run, the second and later calls already read the prefix, so the first run can show a read too. Output tokens cost the same either way. Over 3 runs you may see a saving. Over 1 run you may not. Do not say more than the runs show.

If both cache fields stay 0 with caching on: count the stable prefix with `count_tokens` (client tools only) and check it is above 512. Then check that nothing at the start of the prompt changes between calls.

Optional stretch. Add automatic caching with `cache_control={"type": "ephemeral"}` at the top level of the request. It is Emerging, and the notes did not confirm that the streaming helper accepts it. If you get a type error or a 400, remove it. It takes one of the four breakpoint slots. If the last block has an explicit breakpoint with a different TTL, the API returns a 400 (2.6 `resources.md`, fact 14).

## 6. Tool search fallback

If you used `starter.md` section 8, the main change is the tool list: `ALL_TOOLS = TOOLS + [search_tool] + deferred`. The loop does not change. The discovered `crm_action_N` tool arrives as a normal `tool_use` block. Add a stub handler. Never answer a `srvtoolu_` id. Put no `cache_control` on a deferred tool. Add `"other"` to `Source.kind`.

## 7. What this design does not do

These are the known gaps. The rubric lists them too.

- A connection that drops in the middle of a stream may give no error event and may not raise `APIConnectionError` (2.5 `resources.md`, fact 23). The code does not handle that case.
- The SDK-class branches of `is_retryable` are not unit tested, because building SDK exceptions by hand needs an HTTP response object.
- The dollar cap is checked between turns, so one call can pass it.
- `cost_of` prices every cache write as a 5-minute write. A 1-hour TTL would be under-counted.
- Whether `web_search_requests` repeats across the continuation calls of one turn is not known from the notes. The cost line may count a search twice. Compare it with your Console.
- It does not continue a response cut off by `max_tokens`. It stops with a clear error. The docs' fix is to raise `max_tokens`.
- It has no human check on the web source. The `ref` of a web source is not verified in code.
