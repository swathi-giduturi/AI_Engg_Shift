Run status — if a step fails, check the current official docs listed in resources.md. Not run: `buggy_stream_agent.py`, `repro.py` and the outputs stated for them (Part 1). Run offline on 2026-11-27 (Python 3.12.13, anthropic 2.14.0): the Part 2 relay files; the broken version gave the described symptom. See `code-check.md`.

# 2.5 Debug task — the streamed order-support agent

A colleague took the order-support agent from 2.2 and made it stream. They did not want to depend on the final message, so they collect the text and the tool calls from the events themselves. They say it is finished. It answers a plain question correctly on most runs. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8. (added 2026-11, deepening) Part 2 at the end of this file adds a fourth fault, in a separate small relay file.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need the real API or an API key for this task.

**Before you start.** Activate the lab's virtual environment first (`source .venv/bin/activate` in your lab `work/` folder). `buggy_stream_agent.py` and the fake client both import `anthropic`, so the package must be installed even on the offline route.

All data is synthetic.

---

## The code

Save this as `buggy_stream_agent.py`.

```python
"""Order-support agent with streamed progress. Learning prototype."""
import json
import sys

import anthropic

MODEL = "claude-sonnet-5-5"
MAX_TURNS = 10  # hard stop: most requests to the model in one run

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


def stream_turn(client, messages):
    """Stream one model turn. Returns (text, tool_calls, stop_reason)."""
    text_parts = []
    tool_calls = []
    current_call = None
    input_json = ""
    stop_reason = None

    with client.messages.stream(
        model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages
    ) as stream:
        for event in stream:
            if event.type == "content_block_start":
                if event.content_block.type == "tool_use":
                    current_call = {"id": event.content_block.id,
                                    "name": event.content_block.name}
                    print(f"\n[calling {current_call['name']}...]", flush=True)
            elif event.type == "content_block_stop":
                if current_call is not None:
                    try:
                        current_call["input"] = json.loads(input_json)
                    except json.JSONDecodeError:
                        current_call["input"] = None
                    current_call["raw"] = input_json
                    tool_calls.append(current_call)
                    current_call = None
            elif event.type == "message_delta":
                stop_reason = event.delta.stop_reason
            elif event.type in ("message_start", "message_stop", "text", "input_json"):
                pass  # nothing to do for these
            else:
                # everything else is a content_block_delta
                if event.delta.type == "text_delta":
                    text_parts.append(event.delta.text)
                    print(event.delta.text, end="", flush=True)
                elif event.delta.type == "input_json_delta":
                    input_json += event.delta.partial_json

    return "".join(text_parts), tool_calls, stop_reason


def run_agent(task, client):
    messages = [{"role": "user", "content": task}]
    stop_reason = None

    for _ in range(MAX_TURNS):
        text, tool_calls, stop_reason = stream_turn(client, messages)
        if stop_reason != "tool_use":
            break

        tool_results = []
        for tool_call in tool_calls:
            if tool_call["input"] is None:
                # the accumulated input was not valid JSON: tell the model
                tool_results.append({
                    "type": "tool_result", "tool_use_id": tool_call["id"],
                    "content": json.dumps({"INVALID_JSON": tool_call["raw"]}),
                    "is_error": True,
                })
                print(f"[{tool_call['name']} failed]", flush=True)
                continue
            try:
                result = run_tool(tool_call["name"], tool_call["input"])
                tool_results.append({"type": "tool_result", "tool_use_id": tool_call["id"],
                                     "content": json.dumps(result)})
                print(f"[{tool_call['name']} done]", flush=True)
            except Exception as exc:
                tool_results.append({"type": "tool_result", "tool_use_id": tool_call["id"],
                                     "content": str(exc), "is_error": True})
                print(f"[{tool_call['name']} failed]", flush=True)

        messages.append({"role": "assistant", "content": text})
        messages.append({"role": "user", "content": tool_results})

    print()
    if stop_reason == "tool_use":
        return f"[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]"
    if stop_reason != "end_turn":
        return f"[no final answer: stop_reason={stop_reason}]"
    return "[done]"


if __name__ == "__main__":
    print(run_agent(sys.argv[1], anthropic.Anthropic()))
```

The answer text is printed as it streams, so `run_agent` returns only a short status string.

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "Hello, can you help me with an order?" works. "What is the status of order A100?" never works. The screen shows `[calling shop_get_order...]` and `[shop_get_order done]`, and then the script dies with an HTTP 400 error from the API that mentions `tool_result` and `tool_use`. This happens on every question that needs a lookup.

**Symptom 2.** "What is the status of orders A100 and A200?" shows `[shop_get_order done]` for one order and `[shop_get_order failed]` for the other. Both orders exist. Asking about A200 alone never shows `failed`. Someone printed what was sent back to the model for the failed call, and it began with `{"INVALID_JSON":`.

**Symptom 3.** Every so often the script dies before printing a single word, even on "Hello". The traceback ends with an `AttributeError` that names `delta`. Running the same question again usually works.

---

## Reproduce the symptoms offline (free)

You need `fake_stream.py` from `exercise.md` (section "Check kit, part 1"). Copy only the `fake_stream.py` code block into the same folder as `buggy_stream_agent.py`. Do not read the rest of that section until you have finished this task, because it explains what some of the errors below mean. Then save this as `repro.py`.

```python
"""Reproduces the three symptoms with scripted streams. No API calls, no cost."""
import sys

from buggy_stream_agent import run_agent
from fake_stream import FakeClient, call, reply, text

scenario = sys.argv[1]

if scenario == "1":
    # Scenario for symptom 1.
    client = FakeClient([
        reply("tool_use", text("Let me look that up."),
              call("toolu_1", "shop_get_order", order_id="A100")),
        reply("end_turn", text("Order A100 is delivered.")),
    ])
elif scenario == "2":
    # Scenario for symptom 2.
    client = FakeClient([
        reply("tool_use", text("I'll look up both orders."),
              call("toolu_1", "shop_get_order", order_id="A100"),
              call("toolu_2", "shop_get_order", order_id="A200")),
        reply("end_turn", text("A100 is delivered. A200 is in transit.")),
    ])
elif scenario == "3":
    # Scenario for symptom 3. This stream carries extra events.
    client = FakeClient([
        reply("end_turn", text("Hello! How can I help with your order?")),
    ], extra_events=True)
else:
    raise SystemExit("Usage: python repro.py 1|2|3")

print(run_agent("scripted task", client))
print("requests made:", client.messages.calls)
for message in client.messages.last_messages or []:
    if message["role"] == "user" and not isinstance(message["content"], str):
        for block in message["content"]:
            print("tool_result sent:", "ERROR" if block.get("is_error") else "ok",
                  block["content"])
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
```

**With the code as given**, each scenario ends in a traceback:

| Scenario | Printed before the traceback | Last line of the traceback starts with |
|---|---|---|
| 1 | `[calling shop_get_order...]` and `[shop_get_order done]` | `RuntimeError: Simulated 400: tool_result blocks were found with no matching tool_use block` |
| 2 | Two `[calling shop_get_order...]` lines, then `[shop_get_order done]` and `[shop_get_order failed]` | The same `Simulated 400` as scenario 1 |
| 3 | Nothing | `AttributeError`, and the message names `delta` |

Scenario 2 shows two things going wrong in one run. Only one of them is symptom 2.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_stream_agent.py`. Change as little as you can. Keep the colleague's approach of collecting tool calls from the events. Do not rewrite the tools.
3. Prove each fix by running the three scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | The text `Order A100 is delivered.`, then `[done]`, `requests made: 2` and one `tool_result sent: ok` line |
| 2 | Two `[shop_get_order done]` lines and no `failed` line. The text `A100 is delivered. A200 is in transit.`, then `[done]`, `requests made: 2` and two `tool_result sent: ok` lines, one per order |
| 3 | The text `Hello! How can I help with your order?`, then `[done]` and `requests made: 1`. No traceback |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**Optional, with a very small cost:** after fixing, run the real thing once.

```bash
python buggy_stream_agent.py "What is the status of orders A100 and A200?"
```

Then compare your work with `solution.md`.

---

## Part 2 — the relay that will not be cancelled (added 2026-11, deepening)

**Time:** about 20 minutes. **Cost:** none. No API key. It needs Python 3.11 or later, and the `lab_fake.py` file from lab step 14 (copy it into the folder). If you skipped step 14, write the `FakeAsyncStream` class from that step first.

A colleague wrote a relay that turns a text stream into `(event, data)` pairs for a browser. It has **1 planted fault**, from `lesson.md` section 8, common mistakes 13 to 20. Same rules: symptoms only, answers in `solution.md`.

Save this as `buggy_relay.py`.

```python
"""Relay a text stream as (event, data) pairs. Learning prototype."""


async def relay(stream, log):
    try:
        async with stream as s:
            async for text in s.text_stream:
                yield ("text", {"t": text})
        yield ("done", {"ok": True})
    except BaseException:
        log.append("stopped early")
        return
    finally:
        log.append("relay finished")
```

Save this as `repro_relay.py`.

```python
"""Closes the browser tab, as far as the relay can tell. Offline, no API calls."""
import asyncio

from buggy_relay import relay
from lab_fake import FakeAsyncStream


async def consume(gen, got):
    async for event, data in gen:
        got.append((event, data))


async def main():
    log, got = [], []
    stream = FakeAsyncStream(list("abcdef"), delay=0.1)
    task = asyncio.create_task(consume(relay(stream, log), got))
    await asyncio.sleep(0.35)       # the tab closes here: the server cancels the task
    task.cancel()
    try:
        await task
        print("await task: returned normally")
    except asyncio.CancelledError:
        print("await task: raised CancelledError")
    print("task.cancelled():", task.cancelled())
    print("pieces:", [d["t"] for e, d in got if e == "text"])
    print("log:", log)
    print("stream closed:", stream.closed)


asyncio.run(main())
```

**The symptom.** Run `python repro_relay.py`. The relay stops, the stream is closed, and the log has both lines, so the clean-up looks fine. But the caller asked for a cancel and was never told: it sees `await task: returned normally` and `task.cancelled(): False`. A test that expects the cancellation to be visible fails, and code that relies on seeing it would be fooled in the same way.

**With the code as given**, expect:

```text
await task: returned normally
task.cancelled(): False
pieces: ['a', 'b', 'c']
log: ['stopped early', 'relay finished']
stream closed: True
```

**Your task.**

1. Write one sentence that names the cause and the line responsible, before you change anything.
2. Fix it with the smallest change. Do not remove the clean-up. Do not touch `lab_fake.py`.
3. Run `repro_relay.py` again. **When it is fixed, you should see** `await task: raised CancelledError` and `task.cancelled(): True`. The `pieces` line and the `stream closed` line should be unchanged.
4. Write down which numbered common mistake from `lesson.md` section 8 this matches.

Then compare your work with `solution.md`, Part D.
