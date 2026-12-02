Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_agent.py`, `repro.py` and the outputs stated for them.

# 2.2 Debug task — the order-support agent

*(Added 2026-11: this file now has a second part, "Part 2", at the end, with 3 more planted faults in a different file. Added 2026-11, deepening: a "Part 3" follows it, with 3 more faults about thinking blocks, parallel batches and truncated calls. Do Part 1 first.)*

A colleague wrote this agent and says it is finished. It answers simple questions correctly. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need the real API or an API key for this task.

**Before you start.** Activate the lab's virtual environment first (`source .venv/bin/activate` in your lab `work/` folder). `buggy_agent.py` imports `anthropic` at the top, so the package must be installed even on the offline route.

All data is synthetic.

---

## The code

Save this as `buggy_agent.py`.

```python
"""Order-support agent. Learning prototype."""
import json
import sys

import anthropic

MODEL = "claude-sonnet-5-5"

ORDERS = {  # synthetic data
    "A100": {"status": "delivered", "total": 40.00, "refunded": False},
    "A200": {"status": "in_transit", "total": 15.50, "refunded": False},
}

TOOLS = [
    {
        "name": "shop_get_order",
        "description": (
            "Look up one customer order by its order ID and return its status, total "
            "and whether it has been refunded. Use this before you answer any question "
            "about an order, and before any refund. Do not use it to search for orders "
            "by customer name. order_id is the exact ID the user gave, such as A100. "
            "The status is one of: delivered, in_transit."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"order_id": {"type": "string"}},
            "required": ["order_id"],
        },
    },
    {
        "name": "shop_refund_order",
        "description": (
            "Refund one order in full and return the refunded amount. Use this only "
            "when the user clearly asks for a refund and shop_get_order shows the order "
            "is delivered and not yet refunded. Do not use it for orders in transit. "
            "order_id is the exact ID the user gave, such as A100. "
            "A refund cannot be undone."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"order_id": {"type": "string"}},
            "required": ["order_id"],
        },
    },
]


def _find_order(tool_input):
    order_id = tool_input.get("order_id")
    if not isinstance(order_id, str) or order_id not in ORDERS:
        raise ValueError(
            f"No order with ID {order_id!r}. Order IDs look like 'A100'. "
            "Ask the user to check the ID. Do not guess another one."
        )
    return order_id, ORDERS[order_id]


def run_tool(name, tool_input):
    if name == "shop_get_order":
        order_id, order = _find_order(tool_input)
        return {"order_id": order_id, "status": order["status"],
                "total": order["total"], "refunded": order["refunded"]}
    if name == "shop_refund_order":
        order_id, order = _find_order(tool_input)
        if order["status"] != "delivered":
            raise ValueError(
                f"Refund refused: order {order_id} is '{order['status']}'. Only delivered "
                "orders can be refunded. Do not retry. Tell the user why."
            )
        if order["refunded"]:
            raise ValueError(
                f"Refund refused: order {order_id} was already refunded. "
                "Do not retry. Tell the user."
            )
        order["refunded"] = True
        return {"order_id": order_id, "refunded": True, "amount": order["total"]}
    raise ValueError(f"Unknown tool: {name}. Available: shop_get_order, shop_refund_order.")


def run_agent(task, client):
    messages = [{"role": "user", "content": task}]
    response = client.messages.create(
        model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages
    )
    while response.stop_reason == "tool_use":
        tool_use = next(block for block in response.content if block.type == "tool_use")
        result = run_tool(tool_use.name, tool_use.input)
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": [
            {"type": "tool_result", "tool_use_id": tool_use.id,
             "content": json.dumps(result)},
        ]})
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages
        )
    if response.stop_reason != "end_turn":
        return f"[no final answer: stop_reason={response.stop_reason}]"
    return next((b.text for b in response.content if b.type == "text"), "")


if __name__ == "__main__":
    print(run_agent(sys.argv[1], anthropic.Anthropic()))
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "What is the status of order A100?" always works. "What is the status of orders A100 and A200?" works on some runs. On other runs the script dies with an HTTP 400 error from the API that mentions `tool_use` ids and `tool_result` blocks.

**Symptom 2.** "What is the status of order Z999?" kills the script with a Python traceback. The last line of the traceback starts with `ValueError: No order with ID 'Z999'`. The user gets no answer at all.

**Symptom 3.** One run kept sending requests to the model, one after another, for several minutes. Someone noticed and pressed Ctrl+C. Nobody can say how long it would have gone on. The script printed nothing that explained what it was doing.

---

## Reproduce the symptoms offline (free)

You need `fake_client.py` from `exercise.md` (section "Check kit, part 1"). Copy only the `fake_client.py` code block into the same folder as `buggy_agent.py`. Do not read the rest of that section until you have finished this task, because it explains what some of the errors below mean. Then save this as `repro.py`.

```python
"""Reproduces the three symptoms with scripted responses. No API calls, no cost."""
import sys

from buggy_agent import run_agent
from fake_client import FakeClient, call, reply, text

scenario = sys.argv[1]

if scenario == "1":
    # Scenario for symptom 1.
    client = FakeClient([
        reply("tool_use", text("I'll look up both orders."),
              call("toolu_1", "shop_get_order", order_id="A100"),
              call("toolu_2", "shop_get_order", order_id="A200")),
        reply("end_turn", text("A100 is delivered. A200 is in transit.")),
    ])
elif scenario == "2":
    # Scenario for symptom 2.
    client = FakeClient([
        reply("tool_use", call("toolu_1", "shop_get_order", order_id="Z999")),
        reply("end_turn", text("I could not find order Z999. Please check the ID.")),
    ])
elif scenario == "3":
    # Scenario for symptom 3.
    client = FakeClient([
        reply("tool_use", call("toolu_1", "shop_get_order", order_id="A100")),
    ], repeat_last=True)
else:
    raise SystemExit("Usage: python repro.py 1|2|3")

print(run_agent("scripted task", client))
print("requests made:", client.messages.calls)
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
```

**With the code as given**, each scenario ends in a traceback:

| Scenario | Last line of the traceback starts with |
|---|---|
| 1 | `RuntimeError: Simulated 400: tool_use ids were found without tool_result blocks immediately after` |
| 2 | `ValueError: No order with ID 'Z999'` |
| 3 | `RuntimeError: Simulated runaway: 50 model calls in one run` |

The fake client gives up after 50 requests so that scenario 3 ends. The real API would not.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_agent.py`. Change as little as you can. Do not rewrite the tools.
3. Prove each fix by running the three scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | The text `A100 is delivered. A200 is in transit.` and `requests made: 2` |
| 2 | The text `I could not find order Z999. Please check the ID.` and `requests made: 2` |
| 3 | The run ends by itself with a message that says why, well before 50 requests. No traceback. |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**Optional, with a very small cost:** after fixing, run the real thing once.

```bash
python buggy_agent.py "What is the status of orders A100 and A200?"
```

Then compare your work with `solution.md`.

---

## Part 2 (added 2026-11) — the refund batch agent

A different colleague wrote a refund agent that uses a strict tool. It has **3 more planted faults**, matching common mistakes from lesson.md section 8. Cost: none, offline route only. All data is synthetic. Symptoms only; answers are in `solution.md`.

Save this as `buggy_batch.py`.

```python
"""Refund batch agent. Learning prototype."""
import json
import sys

import anthropic

MODEL = "claude-sonnet-5-5"
MAX_TURNS = 6

ORDERS = {  # synthetic data
    "A100": {"total": 40.00, "refunded": False},
    "A300": {"total": 25.00, "refunded": False},
}

TOOLS = [
    {
        "name": "shop_refund_order",
        "description": (
            "Refund one delivered order and return the refunded amount. Use this only "
            "when the user clearly asks for a refund. Do not use it to look up an order. "
            "order_id is the exact ID the user gave, such as A100. amount is the sum to "
            "refund in dollars, up to the order total. A refund cannot be undone."
        ),
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {
                "order_id": {"type": "string"},
                "amount": {"type": "number"},
            },
            "required": ["order_id", "amount"],
            "additionalProperties": False,
        },
    },
]


def run_tool(name, tool_input):
    if name == "shop_refund_order":
        order = ORDERS.get(tool_input["order_id"])
        if order is None:
            raise ValueError(
                f"No order with ID {tool_input['order_id']!r}. Order IDs look like 'A100'. "
                "Ask the user to check the ID."
            )
        if order["refunded"]:
            raise ValueError("That order was already refunded. Do not retry. Tell the user.")
        order["refunded"] = True
        return {"order_id": tool_input["order_id"], "refunded_amount": tool_input["amount"]}
    raise ValueError(f"Unknown tool: {name}. Available: shop_refund_order.")


def run_agent(task, client, one_at_a_time=False):
    messages = [{"role": "user", "content": task}]
    extra = {"disable_parallel_tool_use": True} if one_at_a_time else {}

    for turn in range(1, MAX_TURNS + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages, **extra
        )
        if response.stop_reason != "tool_use":
            break

        tool_results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            try:
                result = run_tool(block.name, block.input)
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": json.dumps(result)})
            except Exception as exc:
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": str(exc), "is_error": True})
                break  # a failure ends this turn's work

        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

    if response.stop_reason == "tool_use":
        return f"[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]"
    if response.stop_reason != "end_turn":
        return f"[no final answer: stop_reason={response.stop_reason}]"
    return next((b.text for b in response.content if b.type == "text"), "")


if __name__ == "__main__":
    print(run_agent(sys.argv[1], anthropic.Anthropic()))
```

### The symptoms

**Symptom 4.** The team passes `one_at_a_time=True` to get one tool call per turn. The model still sometimes returns two `tool_use` blocks in one response. A reviewer reading the request log says the request body "does not look like the docs".

**Symptom 5.** A user asked for a refund of order A100. The model sent `amount: 500`. The tool accepted it and reported `refunded_amount: 500.0`. The order total is 40.00. Every request and every tool input was valid against the strict schema.

**Symptom 6.** "Refund A999 and A300." works when both calls succeed, but when the first call fails (A999 does not exist) the next request dies with an HTTP 400 that mentions `tool_use` ids without `tool_result` blocks.

### Reproduce offline

Use `fake_client.py` from `exercise.md` (the code block in "Check kit, part 1"). Save this as `repro_batch.py`.

```python
"""Reproduces symptoms 4 to 6 with scripted responses. No API calls, no cost."""
import sys

from buggy_batch import run_agent, run_tool
from fake_client import FakeClient, FakeMessages, call, reply, text


class RecordingMessages(FakeMessages):
    def __init__(self, script, repeat_last):
        super().__init__(script, repeat_last)
        self.kwargs_seen = []

    def create(self, **kwargs):
        self.kwargs_seen.append(kwargs)
        return super().create(**kwargs)


scenario = sys.argv[1]

if scenario == "4":
    client = FakeClient([reply("end_turn", text("ok"))])
    client.messages = RecordingMessages([reply("end_turn", text("ok"))], False)
    print(run_agent("scripted task", client, one_at_a_time=True))
    sent = client.messages.kwargs_seen[0]
    print("top-level arguments:", sorted(sent))
    print("tool_choice:", sent.get("tool_choice"))
elif scenario == "5":
    try:
        print(run_tool("shop_refund_order", {"order_id": "A100", "amount": 500.0}))
    except ValueError as exc:
        print("rejected:", exc)
    print("order total is 40.00")
elif scenario == "6":
    client = FakeClient([
        reply("tool_use",
              call("toolu_1", "shop_refund_order", order_id="A999", amount=10.0),
              call("toolu_2", "shop_refund_order", order_id="A300", amount=25.0)),
        reply("end_turn", text("A999 does not exist. A300 was not processed.")),
    ])
    print(run_agent("scripted task", client))
    print("requests made:", client.messages.calls)
else:
    raise SystemExit("Usage: python repro_batch.py 4|5|6")
```

With the code as given:

| Scenario | What you see |
|---|---|
| 4 | The top-level argument list includes `disable_parallel_tool_use`, and `tool_choice` is `None` |
| 5 | `{'order_id': 'A100', 'refunded_amount': 500.0}` |
| 6 | A traceback ending `RuntimeError: Simulated 400: tool_use ids were found without tool_result blocks immediately after: toolu_2` |

### Your task

1. For each symptom, write one sentence naming the cause and the line responsible, before you change any code.
2. Fix the three faults with the smallest change you can. Do not touch the tool description or the schema.
3. After the fix, you should see:

| Scenario | Output |
|---|---|
| 4 | The top-level argument list has no `disable_parallel_tool_use`, and `tool_choice` shows the flag set to `True` inside an `auto` object |
| 5 | A line starting `rejected:` that says what is wrong and what to try next |
| 6 | The text `A999 does not exist. A300 was not processed.` and `requests made: 2`, with no traceback |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

---

## Part 3 (added 2026-11, deepening) — the weather agent with thinking on

A third colleague added extended thinking and parallel lookups to a weather agent. It has **3 more planted faults**, matching common mistakes from lesson.md section 8. Cost: none, offline route only. All data is synthetic. Symptoms only; answers are in `solution.md`.

Save this as `buggy_thinking.py`.

```python
"""Weather agent with thinking on and parallel lookups. Learning prototype."""
import asyncio
import json
import sys

import anthropic

MODEL = "claude-sonnet-5-5"
MAX_TURNS = 6

CITIES = {"Paris": "18C, clear", "Rome": "21C, sunny"}  # synthetic data

TOOLS = [
    {
        "name": "weather_get_city",
        "description": (
            "Return the current weather for one city as a short summary. Use it whenever "
            "the user asks about the weather in a named city. Do not use it for forecasts "
            "or for anything other than weather. city is the exact city name, such as "
            "Paris. It returns one city per call, so ask once per city."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"city": {"type": "string"}},
            "required": ["city"],
        },
    },
]


def run_tool(name, tool_input):
    if name == "weather_get_city":
        city = tool_input["city"]
        if city not in CITIES:
            raise ValueError(
                f"No weather data for {city!r}. Known cities: Paris, Rome. "
                "Tell the user which city is missing."
            )
        return {"city": city, "weather": CITIES[city]}
    raise ValueError(f"Unknown tool: {name}. Available: weather_get_city.")


def call_one(block):
    result = run_tool(block.name, block.input)
    return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(result)}


async def run_all(blocks):
    return list(await asyncio.gather(*(asyncio.to_thread(call_one, b) for b in blocks)))


def rebuild(content):
    """Keep the stored assistant turn small: only what the loop needs."""
    kept = []
    for b in content:
        if b.type == "text":
            kept.append({"type": "text", "text": b.text})
        elif b.type == "tool_use":
            kept.append({"type": "tool_use", "id": b.id, "name": b.name, "input": b.input})
    return kept


def run_agent(task, client):
    messages = [{"role": "user", "content": task}]
    for turn in range(1, MAX_TURNS + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, thinking={"type": "adaptive"},
            tools=TOOLS, messages=messages,
        )
        blocks = [b for b in response.content if b.type == "tool_use"]
        if not blocks:
            break
        results = asyncio.run(run_all(blocks))
        messages.append({"role": "assistant", "content": rebuild(response.content)})
        messages.append({"role": "user", "content": results})

    if blocks:
        return f"[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]"
    if response.stop_reason != "end_turn":
        return f"[no final answer: stop_reason={response.stop_reason}]"
    return next((b.text for b in response.content if b.type == "text"), "")


if __name__ == "__main__":
    print(run_agent(sys.argv[1], anthropic.Anthropic()))
```

### The symptoms

**Symptom 7.** With thinking on, any question that needs a tool dies on the second request with an HTTP 400 `invalid_request_error`. The message says that `thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified. Questions that need no tool work.

**Symptom 8.** "What is the weather in Paris and Oslo?" kills the script with a traceback that ends `ValueError: No weather data for 'Oslo'`. A reviewer reading a debug log sees that the Paris lookup finished fine. The model never saw its result, and the user got no answer.

**Symptom 9.** On one run the model's output ran out of room (`stop_reason` was `max_tokens`) in the middle of a tool call. The script died with a traceback that ends `KeyError: 'city'`. The tool call that was run had no `city` in it.

### Reproduce offline

Use `fake_client.py` from `exercise.md` (the code block in "Check kit, part 1"). Save this as `repro_thinking.py`.

```python
"""Reproduces symptoms 7 to 9 with scripted responses. No API calls, no cost."""
import sys
from types import SimpleNamespace

import buggy_thinking as agent
from fake_client import FakeClient, FakeMessages, call, reply, text


def thinking(signature):
    return SimpleNamespace(type="thinking", thinking="", signature=signature)


class Smart(FakeMessages):
    """Records max_tokens, and raises a simulated 400 if a thinking block is changed."""

    def __init__(self, script, repeat_last):
        super().__init__(script, repeat_last)
        self.seen = []
        self.previous = None

    def create(self, **kwargs):
        self.seen.append(kwargs["max_tokens"])
        self._check_thinking(kwargs["messages"])
        result = super().create(**kwargs)
        self.previous = result
        return result

    def _check_thinking(self, messages):
        if self.previous is None or self.previous.stop_reason != "tool_use":
            return
        assistant = [m for m in messages if m["role"] == "assistant"]
        latest = assistant[-1]["content"] if assistant else []

        def signatures(blocks):
            out = []
            for b in blocks:
                kind = b["type"] if isinstance(b, dict) else b.type
                if kind in ("thinking", "redacted_thinking"):
                    out.append((kind, b.get("signature") if isinstance(b, dict) else b.signature))
            return out

        if signatures(latest) != signatures(self.previous.content):
            raise RuntimeError(
                "Simulated 400 invalid_request_error: `thinking` or `redacted_thinking` "
                "blocks in the latest assistant message cannot be modified"
            )


ran = []
original = agent.run_tool


def logging_run_tool(name, tool_input):
    ran.append(dict(tool_input))
    return original(name, tool_input)


agent.run_tool = logging_run_tool

scenario = sys.argv[1]
if scenario == "7":
    script = [
        reply("tool_use", thinking("sig_1"), call("toolu_1", "weather_get_city", city="Paris")),
        reply("end_turn", text("Paris is 18C, clear.")),
    ]
elif scenario == "8":
    script = [
        reply("tool_use", call("toolu_1", "weather_get_city", city="Paris"),
              call("toolu_2", "weather_get_city", city="Oslo")),
        reply("end_turn", text("Paris is 18C, clear. I have no data for Oslo.")),
    ]
elif scenario == "9":
    script = [
        reply("max_tokens", text("Let me check."), call("toolu_1", "weather_get_city")),
        reply("tool_use", call("toolu_2", "weather_get_city", city="Paris")),
        reply("end_turn", text("Paris is 18C, clear.")),
    ]
else:
    raise SystemExit("Usage: python repro_thinking.py 7|8|9")

client = FakeClient(script)
client.messages = Smart(script, False)
print(agent.run_agent("scripted task", client))
print("requests made:", client.messages.calls)
print("max_tokens sent:", client.messages.seen)
print("tool calls run:", sorted(ran, key=lambda d: d.get("city", "")))
```

With the code as given:

| Scenario | Last line of the traceback starts with |
|---|---|
| 7 | ``RuntimeError: Simulated 400 invalid_request_error: `thinking` or `redacted_thinking` `` |
| 8 | `ValueError: No weather data for 'Oslo'` |
| 9 | `KeyError: 'city'` |

### Your task

1. For each symptom, write one sentence naming the cause and the line responsible, before you change any code.
2. Fix the three faults with the smallest change you can. Do not touch the tools, the description or the schema. A fix may change how another symptom looks, so run all three scenarios again after each fix.
3. After all three fixes, you should see:

| Scenario | Output |
|---|---|
| 7 | `Paris is 18C, clear.`, `requests made: 2`, `max_tokens sent: [1024, 1024]`, `tool calls run: [{'city': 'Paris'}]` |
| 8 | `Paris is 18C, clear. I have no data for Oslo.`, `requests made: 2`, `max_tokens sent: [1024, 1024]`, and both cities in `tool calls run` (Oslo and Paris, sorted by city: Oslo first) |
| 9 | `Paris is 18C, clear.`, `requests made: 3`, `tool calls run: [{'city': 'Paris'}]` |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
