# 11.4 Debug task — a harness that looks fine and is not

**Time:** 30 to 45 minutes.

**Cost:** none. The code below uses a scripted stand-in for the model and makes no API calls.

## The situation

A teammate wrote this small evaluation harness. It runs 11 trials against a scripted fake model. Each trial has a "mode" that decides what the fake model does. It prints a pass rate and a count of model calls. The teammate says the output "looks great". You are not sure.

The classes at the top are simplified stand-ins for the SDK errors, so that the file runs with no SDK and no key. Their class hierarchy mirrors the SDK's. The loop itself is like the loop you used in 2.2 and in the lab.

Save the code as `debug_harness.py` and run it with `python debug_harness.py`.

```python
import re


class RateLimitError(Exception):
    """Stand-in for anthropic.RateLimitError (any 429)."""


class EnforcedSpendLimitReachedError(RateLimitError):
    """Stand-in for anthropic.EnforcedSpendLimitReachedError (the monthly spend-cap error)."""


class APIConnectionError(Exception):
    """Stand-in for a network failure or timeout."""


MAX_TURNS = 40


class FakeModel:
    def __init__(self, mode):
        self.mode = mode
        self.calls = 0

    def create(self, messages):
        self.calls += 1
        if self.mode == "spend_cap":
            raise EnforcedSpendLimitReachedError("monthly spend cap reached")
        if self.mode == "network":
            raise APIConnectionError("connection failed")
        if self.mode == "bad_id":  # this model never learns the right order ID format
            return {"stop": "tool_use", "id": f"toolu_{self.calls}",
                    "name": "get_order_status", "input": {"order_id": "42"}}
        if self.calls == 1:
            return {"stop": "tool_use", "id": "toolu_1",
                    "name": "get_order_status", "input": {"order_id": "ORD-00042"}}
        return {"stop": "end_turn", "text": "Order ORD-00042 has shipped."}


def run_tool(name, tool_input):
    """Return (text, is_error)."""
    order_id = tool_input.get("order_id", "")
    if not re.fullmatch(r"ORD-\d{5}", order_id):
        return "Error: invalid input", True
    return '{"order_id": "ORD-00042", "status": "shipped"}', False


def run_trial(mode):
    model = FakeModel(mode)
    messages = [{"role": "user", "content": "Where is order 42?"}]
    for turn in range(MAX_TURNS):
        try:
            resp = model.create(messages)
        except RateLimitError:
            return {"mode": mode, "status": "fallback", "calls": model.calls}
        except APIConnectionError:
            return {"mode": mode, "status": "fallback", "calls": model.calls}
        if resp["stop"] == "end_turn":
            return {"mode": mode, "status": "done", "calls": model.calls,
                    "passed": "shipped" in resp["text"]}
        text, is_error = run_tool(resp["name"], resp["input"])
        messages.append({"role": "assistant", "content": resp})
        messages.append({"role": "user", "content": [
            {"type": "tool_result", "tool_use_id": resp["id"],
             "content": text, "is_error": is_error}]})
    return {"mode": mode, "status": "turn_limit", "calls": model.calls}


MODES = ["ok"] * 5 + ["network"] * 2 + ["bad_id"] + ["spend_cap"] * 3


def main():
    results = [run_trial(mode) for mode in MODES]
    done = [r for r in results if r["status"] == "done"]
    passed = sum(1 for r in done if r["passed"])
    print(f"pass rate: {passed}/{len(done)} = {100 * passed / len(done):.0f}%")
    print("total model calls:", sum(r["calls"] for r in results))


if __name__ == "__main__":
    main()
```

## What you see

Running it prints exactly this:

```text
pass rate: 5/5 = 100%
total model calls: 55
```

## Symptoms

1. The report says 100%, but the run had 11 trials. Only some of them ever produced an answer. The report does not say how many trials did not, or why.
2. The last three trials in the list are meant to hit the monthly spend cap. Nothing in the output mentions a spend cap, and the harness went on through every remaining trial instead of stopping.
3. One single trial used 40 model calls. Every one of those calls ended in an error result from the tool. The other trials used 1 or 2 calls.

## Your task

1. Find the cause of each symptom. There are three faults in the code. Point at the line for each.
2. Fix each one with the smallest change that removes the cause.
3. Run the file again. Before you open `solution.md`, write down what you expect the output to be after your fixes, then compare.

Do not change `FakeModel`, `run_tool` or `MODES`. They are the test setup.

## Hints for study (not answers)

- Re-read lesson sections 3.6 to 3.8, and use the 9.4 method: read each symptom, then find the line in the code that could produce it.

---

## Part B — a write tool that "has idempotency" (added 2026-11, deepening)

**Time:** 15 to 20 minutes. **Cost:** none. No API calls.

A teammate added retry to a tool that creates orders. The tool even has an idempotency store, and the teammate says duplicate orders "cannot happen any more". The "timeout" is simulated: on the first attempt the row is saved and then the tool raises `TransientError`, as if the reply had been lost.

Save the code as `debug_idem.py` and run it with `python debug_idem.py`.

```python
import uuid


class TransientError(Exception):
    pass


ORDERS = []   # the "database"
SEEN = {}     # idempotency store: key -> first result


def create_order(item, key, lose_reply):
    """The write tool. lose_reply simulates a timeout after the row was saved."""
    if key in SEEN:
        return SEEN[key]
    ORDERS.append(item)
    result = f"created {item}"
    SEEN[key] = result
    if lose_reply:
        raise TransientError("timeout")
    return result


def run_with_retry(item, attempts=3):
    for attempt in range(attempts):
        key = str(uuid.uuid4())
        try:
            return create_order(item, key, lose_reply=(attempt == 0))
        except TransientError:
            continue
    raise TransientError("gave up")


def main():
    print("result:", run_with_retry("book"))
    print("rows:", ORDERS)


if __name__ == "__main__":
    main()
```

### What you see

```text
result: created book
rows: ['book', 'book']
```

### Symptom

1. One order was requested and the call reports one success, but the table holds two rows for it. The log shows exactly one lost reply. The idempotency store is being used on every call, and it did not stop the duplicate.

### Your task

Find the cause, fix it with the smallest change, and write down the output you expect after the fix before you open `solution.md`. Do not change `create_order`: it is the tool under test.

Hint for study (not an answer): re-read the lesson's idempotency section.
