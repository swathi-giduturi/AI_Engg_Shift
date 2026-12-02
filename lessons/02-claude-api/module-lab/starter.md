Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 2 starters: data, a fake client, and fallbacks

Use this file in two ways.

- Section 1 and section 2 are for everyone. They give you the synthetic data and a fake client.
- Sections 3 to 8 are fallbacks. Each one stands in for a topic's earlier work. If your own code from that topic works, use yours. If not, paste the fallback.

All code here is a learning prototype. None of it was run by the content team.

## 1. Synthetic data (`data.py`)

Every note is made up. There is no real person, company or place.

```python
# data.py  -- synthetic. Safe to share.
NOTES = {
    "N-001": {"title": "Pilot goals",
              "text": "The Riverton bike-share pilot launches with 120 bikes and 15 stations. "
                      "Launch date is 2027-03-01. The pilot runs for 12 months.",
              "tags": []},
    "N-002": {"title": "Station sites",
              "text": "Fifteen station sites are chosen. Six are near schools, four near the "
                      "train station and five along the river path.",
              "tags": []},
    "N-003": {"title": "Pricing",
              "text": "Unlock fee is 1 dollar. Riding costs 0.15 dollars per minute. "
                      "Students get a 40 percent discount.",
              "tags": []},
    "N-004": {"title": "Maintenance",
              "text": "One technician per 40 bikes. Weekly safety checks. "
                      "Battery swaps happen three times a week.",
              "tags": []},
    "N-005": {"title": "Safety",
              "text": "Helmets are strongly advised. Two incident reports came from the test month. "
                      "The speed limit on the bikes is 20 km/h.",
              "tags": []},
    "N-006": {"title": "Budget",
              "text": "Total budget is 310000 dollars. Bikes take 55 percent, stations 25 percent "
                      "and operations 20 percent.",
              "tags": []},
    "N-007": {"title": "Survey results",
              "text": "412 people answered the survey. 68 percent would ride weekly. "
                      "The top concern was theft, named by 41 percent.",
              "tags": []},
    "N-008": {"title": "Open questions",
              "text": "We still need advice on battery recycling and on e-bike rules. "
                      "Nobody has checked current guidance yet.",
              "tags": []},
}

ALLOWED_TAGS = {"review", "todo", "done"}

# A long, fixed text. It is built the same way on every run, so it is identical each time.
# It exists so that the cached prefix is longer than the 512-token minimum for Sonnet 5.5.
GUIDELINES = "\n".join(
    f"Guideline {i}: when you cite a note, give its id, and keep each claim under {i * 5} words."
    for i in range(1, 121)
)

QUESTIONS = {
    "notes_only": "What is the pilot's total budget and how is it split, "
                  "and what was the biggest concern in the survey?",
    "web_and_notes": "What is the latest stable Python version? "
                     "Also, which note says how many bikes the pilot has?",
    "write": "Tag notes N-005 and N-006 with the tag 'review'.",
}
```

Facts you can check a live answer against:

- `notes_only`: the budget is 310000 dollars, split 55, 25 and 20 percent. The biggest concern is theft, at 41 percent. The answer needs notes N-006 and N-007.
- `web_and_notes`: the bike count is in N-001. The Python version comes from the web, so it changes. Check only that the answer cites N-001 and one web source.
- `write`: afterwards, `notes_state["N-005"]["tags"]` and `notes_state["N-006"]["tags"]` both hold `"review"`.

## 2. A fake client (`fake_claude.py`)

This lets you test the loop, the repair path, the retries and the cost line with no API key and no spend. It copies only the parts of the stream helper that topic 2.5 teaches: iterating events, `event.type == "text"`, `content_block_start`, and `get_final_message()`.

```python
# fake_claude.py
from types import SimpleNamespace as NS


def usage(i=100, o=50, w=0, r=0, searches=0):
    return NS(input_tokens=i, output_tokens=o,
              cache_creation_input_tokens=w, cache_read_input_tokens=r,
              server_tool_use=NS(web_search_requests=searches))


def text_block(text):
    return NS(type="text", text=text)


def tool_use_block(block_id, name, tool_input):
    return NS(type="tool_use", id=block_id, name=name, input=tool_input)


def server_search_block(block_id="srvtoolu_1"):
    return NS(type="server_tool_use", id=block_id, name="web_search", input={"query": "x"})


def response(content, stop_reason="end_turn", u=None):
    return NS(content=content, stop_reason=stop_reason, usage=u or usage())


class MidStreamFailure:
    """Script item: some text arrives, then the stream fails."""
    def __init__(self, partial_text, error):
        self.partial_text, self.error = partial_text, error


class FakeStream:
    def __init__(self, item):
        self.item = item

    def __enter__(self):
        if isinstance(self.item, Exception):
            raise self.item            # fails before the stream starts
        return self

    def __exit__(self, *exc_info):
        return False

    def __iter__(self):
        if isinstance(self.item, MidStreamFailure):
            yield NS(type="content_block_start", content_block=NS(type="text"))
            yield NS(type="text", text=self.item.partial_text)
            raise self.item.error
        for block in self.item.content:
            yield NS(type="content_block_start", content_block=block)
            if block.type == "text":
                yield NS(type="text", text=block.text)

    def get_final_message(self):
        return self.item


class FakeMessages:
    def __init__(self, script):
        self.script = list(script)     # responses or exceptions, used in order
        self.requests = []             # every request you sent, for your tests

    def stream(self, **request):
        self.requests.append(request)
        return FakeStream(self.script.pop(0))


class FakeClient:
    def __init__(self, script):
        self.messages = FakeMessages(script)
```

How to use it in a test:

```python
import notes_assistant as na
from fake_claude import *

def test_two_reads_in_one_turn_get_two_results():
    script = [
        response([tool_use_block("t1", "notes_get", {"note_id": "N-006"}),
                  tool_use_block("t2", "notes_get", {"note_id": "N-007"})], "tool_use"),
        response([text_block('{"question": "q", "answer": "a", '
                             '"sources": [{"kind": "note", "ref": "N-006"}], '
                             '"confidence": "high"}')]),
    ]
    na.client = FakeClient(script)
    note = na.run_research("q")
    # This works only if your code sends a copy of the list: messages=list(messages).
    # If you send the live list, it has grown by the time the test reads it.
    second_request = na.client.messages.requests[1]
    last_user = second_request["messages"][-1]["content"]
    assert [b["tool_use_id"] for b in last_user] == ["t1", "t2"]
```

The fake raises exceptions you build yourself. Building a real SDK exception by hand needs an HTTP response object. The 2.4 brief says a simple stand-in is easier. So use your own `class FakeTransient(Exception)` in tests, and inject the check that decides whether to retry. Milestone 5 explains this.

## 3. Fallback for topic 2.2 and 2.8: tools and a loop

Use this if your 2.2 loop is not usable. It is the 2.2 loop with the 2.8 additions: a server tool, a `pause_turn` branch, and results only for `tool_use` blocks. It is not yet parallel, structured, streamed or cached. You add those in the milestones.

Adapted from `lessons/02-claude-api/2.2-tool-use-agent-loop/lesson.md` (section 5, Part 2) and `lessons/02-claude-api/2.8-server-and-built-in-tools/lesson.md` (section 5, Example A).

```python
import json
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"
MAX_TURNS = 10

tools = [ ... ]   # your three notes tools: name, description, input_schema
server_tools = [{"type": "web_search_20250305", "name": "web_search", "max_uses": 2}]
all_tools = tools + server_tools

def run_tool(name, tool_input):
    ...           # dispatcher: route by name, raise ValueError on an unknown name

messages = [{"role": "user", "content": QUESTION}]
for _ in range(MAX_TURNS):
    response = client.messages.create(
        model=MODEL, max_tokens=4096, tools=all_tools, messages=messages)
    if response.stop_reason == "pause_turn":
        messages.append({"role": "assistant", "content": response.content})
        continue                                     # resend the same tools
    if response.stop_reason != "tool_use":
        break
    results = []
    for block in response.content:
        if block.type == "tool_use":                 # never server_tool_use
            try:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": json.dumps(run_tool(block.name, block.input))})
            except Exception as exc:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": str(exc), "is_error": True})
    messages.append({"role": "assistant", "content": response.content})
    messages.append({"role": "user", "content": results})   # only tool_result blocks
```

## 4. Fallback for topic 2.3: validate and repair

Use this if your 2.3 repair loop is not usable. Adapted from `lessons/02-claude-api/2.3-structured-output/lesson.md` (section 5, Part 3).

```python
from pydantic import BaseModel, ValidationError

class StandupResult(BaseModel):          # replace with your own ResearchNote model
    created: bool
    title: str
    start: str
    duration_minutes: int

MAX_REPAIRS = 2
# Inside your loop, after the model stops with end_turn:
#   text = <the text blocks of the final response>
#   try:
#       return StandupResult.model_validate_json(text)
#   except ValidationError as exc:
#       repairs += 1
#       if repairs > MAX_REPAIRS:
#           raise RuntimeError("Still invalid after repairs") from exc
#       messages.append({"role": "user", "content":
#           f"Your answer failed validation:\n{exc}\nReturn a corrected JSON object only."})
#
# Before parsing, check stop_reason. Raise on anything other than end_turn.
```

## 5. Fallback for topic 2.4: the retry policy

Use this if your 2.4 code is not usable. Adapted from `lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md` (section 5, Parts 1 and 2).

```python
import random
import time
import anthropic

client = anthropic.Anthropic(max_retries=0, timeout=60.0)   # we own the retries
MAX_ATTEMPTS, BASE_DELAY, MAX_DELAY = 4, 0.5, 8.0

class RetriesExhausted(Exception):
    pass

def is_retryable(exc):
    if isinstance(exc, anthropic.EnforcedSpendLimitReachedError):
        return False
    if isinstance(exc, anthropic.APIConnectionError):
        return True
    if isinstance(exc, anthropic.APIStatusError):
        if exc.response.headers.get("x-should-retry") == "false":
            return False
        status = exc.status_code
        if status is None:
            return False
        return status in (408, 409, 429) or status >= 500
    return False

def wait_seconds(exc, attempt):
    response = getattr(exc, "response", None)
    if response is not None and response.headers.get("retry-after"):
        try:
            return float(response.headers["retry-after"])
        except (TypeError, ValueError):
            pass
    return min(MAX_DELAY, BASE_DELAY * 2 ** attempt) + random.uniform(0, 0.25)
```

## 6. Fallback for topic 2.5: a streamed turn

Use this if your 2.5 code is not usable. Adapted from `lessons/02-claude-api/2.5-streaming/lesson.md` (section 5, Part 2).

```python
with client.messages.stream(
    model=MODEL, max_tokens=4096, tools=all_tools, messages=messages
) as stream:
    for event in stream:
        if (event.type == "content_block_start"
                and event.content_block.type == "tool_use"):
            print(f"\n[calling {event.content_block.name}...]", flush=True)
    response = stream.get_final_message()     # same Message that create() returns
```

## 7. Fallback for topic 2.6: the cost function

Use this if your 2.6 code is not usable. Adapted from `lessons/02-claude-api/2.6-prompt-caching-and-token-counting/lesson.md` (section 5, Part 2).

```python
# USD per million tokens. Read from the pricing page on 2026-11-25 (see 2.6 resources.md).
PRICES = {
    "claude-sonnet-5-5": {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00},
}

def cost_of(usage, prices):
    """Token cost in USD of one call. Treats every cache write as a 5-minute write."""
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    total = (usage.input_tokens * prices["input"]
             + written * prices["write_5m"]
             + read * prices["read"]
             + usage.output_tokens * prices["output"])
    return total / 1_000_000
```

The test from 2.6 still holds: 5,000 read tokens, 20 input tokens and 200 output tokens must cost 0.00254 dollars on Sonnet 5.5.

## 8. Fallback server tool: tool search instead of web search

Use this only if web search is disabled for your organisation, or you do not want per-search charges. Tool search is a server tool. It is not metered separately. Loaded definitions count as input tokens. Source: `lessons/02-claude-api/2.8-server-and-built-in-tools/resources.md`, facts 19 to 22.

```python
def make_tool(i):
    return {
        "name": f"crm_action_{i}",
        "description": f"Fake CRM action number {i}. Stub tool for a token test.",
        "input_schema": {"type": "object",
                         "properties": {"record_id": {"type": "string"}},
                         "required": ["record_id"]},
    }

many = [make_tool(i) for i in range(40)]
search_tool = {"type": "tool_search_tool_regex_20251119", "name": "tool_search_tool_regex"}
deferred = [dict(t, defer_loading=True) for t in many]
server_tools = [search_tool] + deferred       # the search tool itself is never deferred
# Send tools + server_tools on EVERY request. Do not put cache_control on a deferred tool.
```

Changes to the lab if you use this route:

- Add a stub `crm_action_N` handler to your dispatcher that returns a fixed dictionary.
- Replace the `web_and_notes` question with: "Run crm_action_17 on record R-9, then say which note gives the bike count."
- Let `Source.kind` also accept `"other"`. Use it with the tool name as `ref`.
- The discovered tool arrives as a normal `tool_use` block. Your loop runs it as usual. Never send a `tool_result` for a `srvtoolu_` id.
