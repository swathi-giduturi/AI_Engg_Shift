Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the starter code and `check_offline.py` below, and the outputs stated for them.

# 2.4 Solo exercise — a stock reorder agent that survives failures

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 2 hours.

**Cost.** Checks 1 and 2 use the fake client and cost nothing. Check 3 is one real run of 2 to 4 short requests. That is a very small cost, but the content team did not check current prices, so look at the pricing page in the official docs.

**Before you start.**

- Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). You need `anthropic` and `jsonschema` installed.
- Copy `fake_api.py` from lab step 3 into the folder you work in. Do not change it.
- The offline checks do not need an API key.

---

## Goal

A small shop keeps stock levels for its items. You will write an agent that looks at stock levels and creates a reorder for any item that is running low.

The tools are given to you. Your work is everything around them: the retry policy, the validation of tool input, the log of failures and the hard stops. In the lab, the lesson gave you that code. Here you write it yourself, and it has to do four things the lab code did not:

1. The client is passed in. Nothing is global.
2. Every failed attempt is recorded, including the last one and the ones that are not retried.
3. The time budget also covers the waits between retries.
4. The log records the `error_code` of each failed attempt, so that a monthly spend cap 429 can be told apart from an ordinary rate limit 429 by reading the log alone.

Schema validation (R3) and per-tool failure counts (R5) are deliberate review of lab steps 11 and 12. The parts that are new are the injected client and clock, the six-key failure log, and the time budget over waits.

All data is synthetic and lives in memory. No real system is touched.

---

## Starter code

This part is topic 2.2 material, so it is given. Copy it to the top of a new file named `reorder_agent.py`. Do not change the tool definitions or `run_tool`.

```python
"""Stock reorder agent. Learning prototype, not production."""
import json
import random
import sys
import time

import anthropic
from jsonschema import Draft202012Validator

MODEL = "claude-sonnet-5-5"

STOCK = {  # synthetic data
    "SKU-100": {"name": "USB-C cable", "on_hand": 4, "reorder_point": 10},
    "SKU-200": {"name": "Laptop stand", "on_hand": 25, "reorder_point": 5},
}
REORDERS = []    # run_tool appends {"sku": ..., "quantity": ...} here
RETRY_LOG = []   # your code appends one dictionary per failed API attempt here

TOOLS = [
    {
        "name": "stock_get_level",
        "description": (
            "Return how many units of one item are on hand, and its reorder point. "
            "Use this before you say anything about an item's stock and before you "
            "create a reorder. Do not use it to list which items exist. "
            "sku is the exact item code the user gave, such as SKU-100. "
            "An item needs a reorder when on_hand is below reorder_point."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"sku": {"type": "string"}},
            "required": ["sku"],
        },
    },
    {
        "name": "stock_create_reorder",
        "description": (
            "Create one reorder for one item and return a confirmation. Use this only "
            "after stock_get_level has shown that on_hand is below reorder_point. "
            "Do not call it twice for the same item. "
            "sku is the exact item code. quantity is how many units to order, a whole "
            "number from 1 to 500. A reorder cannot be cancelled with this tool."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "sku": {"type": "string"},
                "quantity": {"type": "integer"},
            },
            "required": ["sku", "quantity"],
        },
    },
]


def _item(sku):
    if sku not in STOCK:
        raise ValueError(
            f"No item with sku {sku!r}. Known items: {', '.join(sorted(STOCK))}. "
            "Use one of these exact codes, or tell the user the item does not exist."
        )
    return STOCK[sku]


def run_tool(name, tool_input):
    """Runs one tool. Assumes the input already has the right shape."""
    if name == "stock_get_level":
        item = _item(tool_input["sku"])
        return {"sku": tool_input["sku"], "on_hand": item["on_hand"],
                "reorder_point": item["reorder_point"]}
    if name == "stock_create_reorder":
        sku, quantity = tool_input["sku"], tool_input["quantity"]
        _item(sku)
        if not 1 <= quantity <= 500:
            raise ValueError(
                f"quantity must be from 1 to 500, got {quantity}. "
                "Call the tool again with a quantity in that range."
            )
        if any(entry["sku"] == sku for entry in REORDERS):
            raise ValueError(
                f"{sku} already has a reorder. Do not call this tool again for it. "
                "Tell the user a reorder already exists."
            )
        REORDERS.append({"sku": sku, "quantity": quantity})
        return {"sku": sku, "quantity": quantity, "status": "reorder_created"}
    raise ValueError(
        f"Unknown tool: {name}. Available tools: stock_get_level, stock_create_reorder."
    )
```

Read `run_tool` before you go on. It checks values (is the item known, is the quantity in range). It does not check shape: it reads `tool_input["sku"]` without asking whether the key is there or whether the value is a string. Shape is your job, in R3.

---

## Requirements

### R1. Module layout

`reorder_agent.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `STOCK`, `REORDERS`, `RETRY_LOG`, `TOOLS`, `run_tool` | The starter code. Change the two lists in place (`append`). Never reassign them. |
| `MAX_ATTEMPTS`, `BASE_DELAY`, `MAX_DELAY` | Retry settings. Use 4, 0.5 and 8.0. |
| `MAX_TURNS`, `MAX_TOOL_FAILURES`, `MAX_SECONDS` | Loop limits. Use 6, 2 and 30. |
| `RetriesExhausted`, `LoopBudgetExceeded` | Two exception classes of your own. |
| `is_retryable(exc)` | Returns `True` or `False`. |
| `wait_seconds(exc, attempt)` | Returns the seconds to wait as a number. `attempt` is 0 for the first failure of a call. |
| `validate_input(name, tool_input)` | Returns `None` when the input is good. Raises `ValueError` when it is not. |
| `run_agent(task, client, sleep=time.sleep, clock=time.monotonic)` | Runs the loop for one task. Returns the final text. |

`run_agent` must use the `client`, `sleep` and `clock` it is given, everywhere. It must not create a client, call `time.sleep` directly, or call `time.monotonic` directly. `clock` is a function that returns the current time in seconds, like `time.monotonic`. It is passed in for the same reason as `sleep`: so that a test can control it.

When the file is run as a script, it creates the client, takes the task from the first command-line argument, prints the returned text, then prints `REORDERS` and `RETRY_LOG`. If `RetriesExhausted` or `LoopBudgetExceeded` is raised, it prints one line that names the exception and its message, and exits with a non-zero status.

### R2. The retry policy

- `is_retryable` returns `True` for connection errors, timeouts, and statuses 408, 409, 429 and 500 or above.
- It returns `False` for the monthly spend cap, for any response whose `x-should-retry` header is `false`, for every other status, and for anything that is not an SDK error.
- `wait_seconds` returns the `retry-after` value as a number when the response has one.
- With no response, with no `retry-after` header, or with a `retry-after` value that cannot be read as a number, it returns `min(MAX_DELAY, BASE_DELAY * 2 ** attempt)` plus a random jitter between 0 and 0.25 seconds.
- A call is attempted at most `MAX_ATTEMPTS` times. When the last attempt fails with a retryable error, raise `RetriesExhausted` with the last real error attached as its cause.
- An error that is not retryable is raised again unchanged, at once.
- Only SDK errors are handled. A bug in your own code, such as a `TypeError`, is never retried and never renamed.

### R3. Tool input validation

- `validate_input` checks the input against the tool's own `input_schema`, using `jsonschema` (topic 1.3).
- An unknown tool name raises `ValueError`.
- A failed check raises `ValueError` with a message that names every problem and says what to do next. The model will read this text.
- The loop calls `validate_input` before `run_tool`. When either one fails, the loop sends a `tool_result` with `is_error` set to true and the error text as content. Every `tool_use` block gets exactly one `tool_result`, as in topic 2.2.

### R4. The failure log

For every failed API attempt, append one dictionary to `RETRY_LOG` with exactly these keys:

| Key | Value |
|---|---|
| `error_code` | The error's `error_code` (`e.error_code`, `error.details.error_code`), or `None` when there is none or there was no response |
| `attempt` | 1 for the first attempt of a call, 2 for the second, and so on |
| `status` | The HTTP status, or `None` when there was no response |
| `request_id` | The request ID, or `None` when there was no response |
| `delay` | The seconds you are about to wait, or `None` when you will not wait |
| `action` | One of `"retry"`, `"not_retryable"`, `"gave_up"`, `"over_budget"` |

`"gave_up"` is the last attempt of a call. `"over_budget"` is explained in R5. Also print each entry as one line. The log must never contain the API key, the task text or any message content.

### R5. Three hard stops

| Hard stop | Rule | What is raised |
|---|---|---|
| 1. Attempts per call | R2 | `RetriesExhausted` |
| 2. Turns | At most `MAX_TURNS` requests that return a response. If the model still wants tools after that, stop. | `LoopBudgetExceeded` |
| 3. Time | See below. | `LoopBudgetExceeded` |

The time budget is `MAX_SECONDS` for the whole task, measured with `clock` from the moment `run_agent` starts.

- At the top of every turn: if more than `MAX_SECONDS` have passed, raise `LoopBudgetExceeded`.
- Before every retry wait: if the time already passed plus the wait would be more than `MAX_SECONDS`, do not wait. Log the attempt with action `"over_budget"` and raise `LoopBudgetExceeded`.

There is a fourth limit, on tool failures:

- Count failures in a row separately for each tool name. A failure is a failed `validate_input` or a failed `run_tool`.
- A success of a tool resets that tool's count to 0. Calls to other tools do not change it.
- When any tool reaches `MAX_TOOL_FAILURES` failures in a row, finish building the turn's messages, then raise `LoopBudgetExceeded`.

### R6. The rest of the loop

Everything from topic 2.2 still holds: send `TOOLS` on every request, handle every `tool_use` block, append `response.content` unchanged, then one `user` message with all the results. When `stop_reason` is not `tool_use`, return the first text block. You may handle the other stop reasons as you did in 2.2. The checks use only `tool_use` and `end_turn`.

---

## Constraints

- Only the Python standard library, `anthropic` and `jsonschema`.
- The script builds its client with the SDK's own retries turned off. Your code owns the policy (Design A in the lesson). Set a client timeout shorter than the default.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in a print, in the log or in an error message.
- No real stock system, no files, no network calls other than the Claude API.
- Use the model ID from the lab.

---

## How to check it works

### Checks 1 and 2 — `check_offline.py`

This is test scaffolding, not part of your answer. Copy it into the same folder as `reorder_agent.py` and `fake_api.py`.

```python
"""Offline checks for reorder_agent.py. No API calls, no cost."""
import anthropic

import reorder_agent as agent
from fake_api import (FakeClient, call, connection_error, reply, status_error,
                      text, timeout_error)

GET = "stock_get_level"
REORDER = "stock_create_reorder"
SPEND_CAP = "enforced_spend_limit_reached"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


class FakeTime:
    """A clock that only moves when the code 'sleeps'."""
    def __init__(self):
        self.now = 1000.0
        self.sleeps = []

    def clock(self):
        return self.now

    def sleep(self, seconds):
        self.sleeps.append(seconds)
        self.now += seconds


def run(script, repeat_last=False):
    agent.RETRY_LOG.clear()
    agent.REORDERS.clear()
    fake_time = FakeTime()
    client = FakeClient(script, repeat_last=repeat_last)
    try:
        outcome = agent.run_agent("scripted task", client,
                                  sleep=fake_time.sleep, clock=fake_time.clock)
    except Exception as exc:
        outcome = exc
    return outcome, client, fake_time.sleeps


def column(key):
    return [entry.get(key) for entry in agent.RETRY_LOG]


# --- Check 1: the policy functions and the validator ---
check("1a retries 408, 409, 429, 500, 503, 529, connection errors and timeouts",
      all(agent.is_retryable(e) for e in
          [status_error(s) for s in (408, 409, 429, 500, 503, 529)]
          + [connection_error(), timeout_error()]))
check("1b does not retry 400, 401, 403, 404, 413 or a non-SDK error",
      not any(agent.is_retryable(e) for e in
              [status_error(s) for s in (400, 401, 403, 404, 413)]
              + [ValueError("not an SDK error")]))
check("1c does not retry the spend cap",
      agent.is_retryable(status_error(429, error_code=SPEND_CAP)) is False)
check("1d follows x-should-retry: false on a 500",
      agent.is_retryable(status_error(500, headers={"x-should-retry": "false"})) is False)
check("1e uses retry-after when present",
      agent.wait_seconds(status_error(429, headers={"retry-after": "12"}), 0) == 12)
plain = status_error(529)
check("1f backoff doubles: about 0.5, 1, 2",
      0.5 <= agent.wait_seconds(plain, 0) <= 0.75
      and 1.0 <= agent.wait_seconds(plain, 1) <= 1.25
      and 2.0 <= agent.wait_seconds(plain, 2) <= 2.25)
check("1g backoff is capped at MAX_DELAY",
      8.0 <= agent.wait_seconds(plain, 10) <= 8.25)
check("1h jitter: 20 waits are not all the same",
      len({agent.wait_seconds(plain, 0) for _ in range(20)}) > 1)
check("1i an error with no response still gets a backoff",
      0.5 <= agent.wait_seconds(connection_error(), 0) <= 0.75)
check("1j an unreadable retry-after falls back to backoff",
      0.5 <= agent.wait_seconds(status_error(429, headers={"retry-after": "soon"}), 0) <= 0.75)

check("1k good input passes",
      agent.validate_input(REORDER, {"sku": "SKU-100", "quantity": 20}) is None)
bad_inputs = [
    (REORDER, {"sku": "SKU-100"}),
    (REORDER, {"sku": "SKU-100", "quantity": "ten"}),
    (GET, {}),
    ("stock_delete_item", {"sku": "SKU-100"}),
]
for name, bad in bad_inputs:
    try:
        agent.validate_input(name, bad)
        check(f"1l rejects {name} {bad}", False)
    except ValueError as exc:
        check(f"1l rejects {name} {bad} with a useful message", len(str(exc)) > 20)
    except Exception as exc:
        check(f"1l rejects {name} {bad} with ValueError, not {type(exc).__name__}", False)

# --- Check 2: the whole loop, against scripted failures ---
# 2a: transient errors on the way to a finished task
outcome, client, sleeps = run([
    status_error(529),
    connection_error(),
    reply("tool_use", call("toolu_1", GET, sku="SKU-100")),
    status_error(429, headers={"retry-after": "3"}),
    reply("tool_use", call("toolu_2", REORDER, sku="SKU-100", quantity=20)),
    reply("end_turn", text("Reordered 20.")),
])
check("2a returns the final text", outcome == "Reordered 20.")
check("2a made 6 requests", client.messages.calls == 6)
check("2a waited three times: backoff, longer backoff, then retry-after",
      len(sleeps) == 3 and 0.5 <= sleeps[0] <= 0.75
      and 1.0 <= sleeps[1] <= 1.25 and sleeps[2] == 3)
check("2a created exactly one reorder",
      agent.REORDERS == [{"sku": "SKU-100", "quantity": 20}])
check("2a logged three retries with attempt, status, request ID and delay",
      column("action") == ["retry"] * 3 and column("attempt") == [1, 2, 1]
      and column("status") == [529, None, 429]
      and column("request_id") == ["req_fake_0001", None, "req_fake_0001"]
      and column("delay") == sleeps)
check("2a error_code is None for these three errors", column("error_code") == [None] * 3)

# 2b: a permanent error
outcome, client, sleeps = run([status_error(401)], repeat_last=True)
check("2b a 401 reaches the caller unchanged",
      isinstance(outcome, anthropic.AuthenticationError))
check("2b one request and no wait", client.messages.calls == 1 and sleeps == [])
check("2b logged as not_retryable with no delay",
      column("action") == ["not_retryable"] and column("status") == [401]
      and column("delay") == [None])

# 2c: the spend cap
outcome, client, sleeps = run([status_error(429, error_code=SPEND_CAP)], repeat_last=True)
check("2c the spend cap reaches the caller unchanged",
      isinstance(outcome, anthropic.RateLimitError)
      and getattr(outcome, "error_code", None) == SPEND_CAP)
check("2c one request and no wait", client.messages.calls == 1 and sleeps == [])
check("2c the log records the error_code, so the spend cap can be told from a rate limit",
      column("error_code") == [SPEND_CAP] and column("action") == ["not_retryable"])

# 2d: a transient error that never goes away
outcome, client, sleeps = run([status_error(529)], repeat_last=True)
check("2d raises RetriesExhausted", isinstance(outcome, agent.RetriesExhausted))
check("2d MAX_ATTEMPTS requests and one wait fewer",
      client.messages.calls == agent.MAX_ATTEMPTS
      and len(sleeps) == agent.MAX_ATTEMPTS - 1)
check("2d the last real error is attached as the cause",
      getattr(outcome.__cause__, "status_code", None) == 529)
check("2d the last log entry is gave_up with no delay",
      column("action") == ["retry"] * (agent.MAX_ATTEMPTS - 1) + ["gave_up"]
      and column("delay")[-1] is None)

# 2e: a wait that is longer than the whole budget
outcome, client, sleeps = run([status_error(429, headers={"retry-after": "45"})],
                              repeat_last=True)
check("2e raises LoopBudgetExceeded without waiting",
      isinstance(outcome, agent.LoopBudgetExceeded)
      and sleeps == [] and client.messages.calls == 1)
check("2e logged as over_budget", column("action") == ["over_budget"])

# 2f: waits that add up past the budget
outcome, client, sleeps = run([status_error(429, headers={"retry-after": "12"})],
                              repeat_last=True)
check("2f raises LoopBudgetExceeded", isinstance(outcome, agent.LoopBudgetExceeded))
check("2f waited 12 s twice, then refused the third wait",
      sleeps == [12, 12] and client.messages.calls == 3)

# 2g: bad tool input that the model then corrects
outcome, client, sleeps = run([
    reply("tool_use", call("toolu_1", REORDER, sku="SKU-100")),
    reply("tool_use", call("toolu_2", REORDER, sku="SKU-100", quantity=20)),
    reply("end_turn", text("Done.")),
])
first_result = client.messages.last_messages[2]["content"][0]
check("2g the loop survived and returned the final text", outcome == "Done.")
check("2g the bad input went back as is_error with the right id",
      first_result.get("is_error") is True
      and first_result.get("tool_use_id") == "toolu_1")
check("2g the error text says what to fix",
      "quantity" in first_result.get("content", "")
      and len(first_result.get("content", "")) > 20)
check("2g the corrected call created one reorder",
      agent.REORDERS == [{"sku": "SKU-100", "quantity": 20}])

# 2h: the same tool fails every time
outcome, client, sleeps = run([
    reply("tool_use", call("toolu_1", GET, sku="NOPE")),
], repeat_last=True)
check("2h raises LoopBudgetExceeded", isinstance(outcome, agent.LoopBudgetExceeded))
check("2h stopped after MAX_TOOL_FAILURES requests",
      client.messages.calls == agent.MAX_TOOL_FAILURES)

# 2i: two tools fail once each, then both succeed
outcome, client, sleeps = run([
    reply("tool_use", call("toolu_1", GET, sku="NOPE")),
    reply("tool_use", call("toolu_2", REORDER, sku="SKU-100", quantity=0)),
    reply("tool_use", call("toolu_3", GET, sku="SKU-100")),
    reply("tool_use", call("toolu_4", REORDER, sku="SKU-100", quantity=20)),
    reply("end_turn", text("Done.")),
])
check("2i failures are counted per tool, so this run finishes",
      outcome == "Done." and client.messages.calls == 5)

# 2j: a model that never stops asking for tools
outcome, client, sleeps = run([
    reply("tool_use", call("toolu_1", GET, sku="SKU-200")),
], repeat_last=True)
check("2j raises LoopBudgetExceeded", isinstance(outcome, agent.LoopBudgetExceeded))
check("2j stopped at MAX_TURNS requests", client.messages.calls == agent.MAX_TURNS)

# 2k: a bug that is not an API error
outcome, client, sleeps = run([TypeError("a bug in your own code")], repeat_last=True)
check("2k a TypeError reaches the caller unchanged", isinstance(outcome, TypeError))
check("2k it was not retried", client.messages.calls == 1 and sleeps == [])
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. Between the `PASS` lines you also see the log lines your own code prints. That is expected.

If the script stops early, read the message:

- `Simulated runaway: 50 requests in one run` means nothing stopped your loop or your retries.
- `The script ran out` means your code made more requests than the scenario expects.
- `Simulated 400: tool_use ids were found without tool_result blocks` means a `tool_use` block did not get its `tool_result`.
- A traceback that ends inside `check_offline.py` on a line with `outcome.__cause__` or `last_messages[2]` means the scenario just above it did not end the way it should. Fix that scenario's `FAIL` lines first.

### Check 3 — one real run (small cost)

Set `ANTHROPIC_API_KEY` in your shell first.

```bash
python reorder_agent.py "Check SKU-100 and SKU-200. Reorder 20 units of any item whose on_hand is below its reorder_point. Then tell me what you did."
```

Expected: the answer says a reorder of 20 was created for SKU-100 and none for SKU-200. `REORDERS` shows exactly one entry, `{'sku': 'SKU-100', 'quantity': 20}`. `RETRY_LOG` is most likely `[]`. If it has entries, a real transient error happened and your code handled it. Read them.

The model's wording will differ from run to run. The facts should not.

---

# Part B — a resilience kit for long runs (added 2026-11, deepening)

Part A made one loop survive failures. Part B builds the pieces a long, shared, restartable run needs: a retry budget, a client-side rate limiter that can speed up and slow down, a write-once tool runner, an atomic state file, a stop-reason router and two context helpers. It practises lesson sections 3.10 to 3.19. Do Part A first. Part B does not touch `reorder_agent.py`.

**Time:** about 90 minutes. **Cost:** none. Everything is offline. No API key is needed.

## Goal

Write `resilience_kit.py` from a blank file. It is a module of small, independent parts. It is not a script. The check script imports it. All data is synthetic.

## Requirements

The module exposes exactly these names.

### K1. `RetryBudget(capacity, refill_per_success)`

A shared allowance of retries for a whole process (section 3.12).

- It starts full. `tokens` is a public attribute.
- `try_spend()` takes one token and returns `True`. When fewer than one token is left it takes nothing and returns `False`.
- `record_success()` adds `refill_per_success` tokens, never going above `capacity`.

### K2. `call_with_budget(fn, budget, is_retryable, wait, sleep, max_attempts=4)`

Calls `fn()` with no arguments and returns its result.

- On success, call `budget.record_success()` and return.
- On an exception: if `is_retryable(exc)` is false, raise it again unchanged, spending nothing.
- If it is retryable and it was the last attempt, raise `RetriesExhausted` with the last error as its cause. This spends no token.
- Otherwise, spend a token with `try_spend()`. If there is none, raise `RetryBudgetEmpty` with the last error as its cause. If there is one, call `sleep(wait(exc, attempt))` (`attempt` is 0 for the first failure) and try again.
- `RetriesExhausted` and `RetryBudgetEmpty` are two exception classes of your own.

### K3. `TokenBucket(capacity, rate, clock=time.monotonic)`

A synchronous bucket, driven by an injected clock so that a test controls time. This is not the lab's async version.

- It starts full. `rate` is tokens per second and is a public attribute.
- `take(cost=1)` first adds `elapsed * rate` tokens (never above `capacity`). If enough tokens exist it removes `cost` and returns `0.0`. If not, it removes nothing and returns the seconds to wait: `(cost - tokens) / rate`. A `cost` above `capacity` raises `ValueError`.
- `slow_down(factor=0.5)` multiplies `rate` by `factor`, but never below `MIN_RATE`, a module constant of `0.01`.
- `speed_up(step, ceiling)` adds `step` to `rate`, but never above `ceiling`. The docs advise raising traffic by at most one step at a time, which is why it takes a step and not a factor.

### K4. `ToolRunner(run_tool, write_tools)`

- `run(block_id, name, tool_input)` returns `json.dumps(run_tool(name, tool_input))`.
- If `block_id` is already in `done` (a public dict), return the stored text and do not call `run_tool`.
- Append `block_id` to `executions` (a public list) every time `run_tool` is about to be called, even if it then raises.
- Store the result in `done` only for a tool in `write_tools`, and only when it did not raise. An exception from `run_tool` reaches the caller unchanged.
- `pending(ids)` returns the ids that have no stored result, in the same order.
- `export()` returns `{"done": <a copy of done>}`. `restore(state)` loads that back in.
- Limit of this design (lesson 3.11): keying on `block_id` covers a **replay** of the same saved block only. When the model re-issues a call it arrives with a NEW `tool_use` id, so a production write tool also needs a business key built from every field that makes two writes different (for example `f"{name}:{tool_input['sku']}"`). The check script below tests only the `block_id` behaviour. In your notes, say in one or two sentences how you would add the business key to `ToolRunner` (written question 3 below is a good place).

### K5. `save_state(path, state)` and `load_state(path)`

- `save_state` writes JSON to `path + ".tmp"` and then renames it over `path`, so a crash never leaves half a file. No temporary file remains afterwards.
- `load_state` returns `None` when there is no file.

### K6. `next_action(response)`

Reads `response.stop_reason` and returns a string.

| `stop_reason` | Returns |
|---|---|
| `tool_use` | `"run_tools"` |
| `end_turn` | `"finish"` |
| `refusal` | `"refuse"` |
| `pause_turn` | `"resend"` |
| `max_tokens`, and a `tool_use` block is in `response.content` | `"raise_max_tokens"` |
| `max_tokens`, no `tool_use` block | `"truncated"` |
| `model_context_window_exceeded` | `"truncated"` |
| anything else | `"other"` |

### K7. `is_context_overflow(exc)` and `truncate_result(value, limit)`

- `is_context_overflow` is true only for an `anthropic.BadRequestError` whose `api_message` contains "prompt is too long", ignoring case. It is false for any other error, for a 413 and for a non-SDK error.
- `truncate_result` returns `value` unchanged when `len(value) <= limit`. Otherwise it returns the first `limit` characters followed by `... [truncated N characters]`, where N is how many were cut.

## Constraints

- Standard library and `anthropic` only. No third-party retry or limiter libraries.
- No global state in the classes: two `RetryBudget` or `ToolRunner` objects must not affect each other.
- No real `sleep` and no real clock inside the classes except as the default argument of `clock`.
- No secrets anywhere. No network.

## How to check Part B

Save this as `check_kit.py` next to `resilience_kit.py` and `fake_api.py`. It is test scaffolding, not part of your answer.

```python
"""Offline checks for resilience_kit.py. No API calls, no cost."""
import json
import os

import resilience_kit as kit
from fake_api import call, reply, status_error, text


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


class Clock:
    def __init__(self):
        self.now = 100.0

    def __call__(self):
        return self.now


def retryable(exc):
    return isinstance(exc, ConnectionError)


def wait(exc, attempt):
    return 0.1 * (attempt + 1)


def flaky(failures):
    state = {"n": 0}

    def fn():
        state["n"] += 1
        if state["n"] <= failures:
            raise ConnectionError("drop")
        return "ok"
    return fn, state


def attempt(fn, budget, max_attempts=4):
    sleeps = []
    try:
        result = kit.call_with_budget(fn, budget, retryable, wait, sleeps.append,
                                      max_attempts=max_attempts)
    except Exception as exc:
        result = exc
    return result, sleeps


# --- K1: RetryBudget ---
budget = kit.RetryBudget(capacity=3, refill_per_success=0.5)
check("1a starts full: three spends work, the fourth does not",
      [budget.try_spend() for _ in range(4)] == [True, True, True, False])
budget.record_success()
budget.record_success()
check("1b two successes give back one token",
      budget.try_spend() is True and budget.try_spend() is False)
for _ in range(20):
    budget.record_success()
check("1c tokens never pass capacity", budget.tokens == 3)

# --- K2: call_with_budget ---
b = kit.RetryBudget(5, 0.5)
fn, st = flaky(2)
result, sleeps = attempt(fn, b)
check("2a retries until success", result == "ok" and st["n"] == 3)
check("2b the waits come from the wait function", sleeps == [0.1, 0.2])
check("2c two tokens spent, half a token returned", b.tokens == 3.5)

b = kit.RetryBudget(5, 0.5)
fn, st = flaky(99)
result, sleeps = attempt(fn, b)
check("2d attempts run out first: RetriesExhausted after 4 calls",
      isinstance(result, kit.RetriesExhausted) and st["n"] == 4)
check("2e the last attempt spends no token", b.tokens == 2)
check("2f the last real error is the cause",
      isinstance(result.__cause__, ConnectionError))

b = kit.RetryBudget(1, 0.0)
fn, st = flaky(99)
result, sleeps = attempt(fn, b)
check("2g an empty budget stops retries: RetryBudgetEmpty after 2 calls, cause kept",
      isinstance(result, kit.RetryBudgetEmpty) and st["n"] == 2
      and isinstance(result.__cause__, ConnectionError))

ran = []


def bad():
    ran.append(1)
    raise ValueError("a bug")


b = kit.RetryBudget(5, 0.5)
result, sleeps = attempt(bad, b)
check("2h a non-retryable error is raised at once, unchanged, spending nothing",
      isinstance(result, ValueError) and len(ran) == 1 and b.tokens == 5 and sleeps == [])

# --- K3: TokenBucket ---
clock = Clock()
bucket = kit.TokenBucket(capacity=2, rate=1.0, clock=clock)
check("3a two takes pass at once", bucket.take() == 0.0 and bucket.take() == 0.0)
check("3b the third must wait one second and takes nothing",
      bucket.take() == 1.0 and bucket.take() == 1.0)
clock.now += 0.5
check("3c half a second later it must wait half a second", bucket.take() == 0.5)
clock.now += 10
check("3d refill stops at capacity",
      bucket.take() == 0.0 and bucket.take() == 0.0 and bucket.take() > 0)
bucket.slow_down()
check("3e slow_down halves the rate", bucket.rate == 0.5)
bucket.slow_down(0.0001)
check("3f slow_down never goes below MIN_RATE",
      bucket.rate == 0.01 and kit.MIN_RATE == 0.01)
bucket.speed_up(0.25, 1.0)
check("3g speed_up adds one step", abs(bucket.rate - 0.26) < 1e-9)
bucket.speed_up(2.0, 1.0)
check("3h speed_up stops at the ceiling", bucket.rate == 1.0)
try:
    kit.TokenBucket(2, 1.0, clock).take(5)
    refused = False
except ValueError:
    refused = True
check("3i a cost above capacity raises ValueError", refused)

# --- K4: ToolRunner ---
executed = []


def fake_tool(name, tool_input):
    executed.append(name)
    if tool_input.get("fail"):
        raise ValueError("tool failed")
    return {"ok": True, "name": name}


runner = kit.ToolRunner(fake_tool, write_tools={"write_thing"})
first = runner.run("t1", "write_thing", {})
second = runner.run("t1", "write_thing", {})
check("4a a repeated write returns the stored result",
      first == second == json.dumps({"ok": True, "name": "write_thing"}))
check("4b the write ran once", executed == ["write_thing"])
runner.run("t2", "read_thing", {})
runner.run("t2", "read_thing", {})
check("4c a read-only tool runs again each time",
      executed == ["write_thing", "read_thing", "read_thing"])
try:
    runner.run("t3", "write_thing", {"fail": True})
    error = None
except ValueError as exc:
    error = exc
check("4d a failed write raises and stores nothing",
      isinstance(error, ValueError) and "t3" not in runner.done)
runner.run("t3", "write_thing", {})
check("4e executions lists every call to run_tool",
      runner.executions == ["t1", "t2", "t2", "t3", "t3"])
check("4f pending lists the ids with no stored result",
      runner.pending(["t1", "t3", "t9"]) == ["t9"])
state = json.loads(json.dumps(runner.export()))
fresh = kit.ToolRunner(fake_tool, write_tools={"write_thing"})
fresh.restore(state)
before = len(executed)
fresh.run("t1", "write_thing", {})
check("4g after a restore the stored write does not run again",
      len(executed) == before and fresh.executions == [])

# --- K5: save_state and load_state ---
path = "kit_state.json"
if os.path.exists(path):
    os.remove(path)
check("5a load_state returns None when there is no file", kit.load_state(path) is None)
kit.save_state(path, {"turn": 3, "done": {"t1": "x"}})
check("5b a saved state loads back equal",
      kit.load_state(path) == {"turn": 3, "done": {"t1": "x"}})
check("5c no temporary file is left behind", not os.path.exists(path + ".tmp"))
kit.save_state(path, {"turn": 4})
check("5d a second save replaces the first", kit.load_state(path) == {"turn": 4})
os.remove(path)

# --- K6: next_action ---
check("6a tool_use -> run_tools",
      kit.next_action(reply("tool_use", call("t1", "x"))) == "run_tools")
check("6b end_turn -> finish", kit.next_action(reply("end_turn", text("a"))) == "finish")
check("6c refusal -> refuse", kit.next_action(reply("refusal")) == "refuse")
check("6d pause_turn -> resend", kit.next_action(reply("pause_turn")) == "resend")
check("6e max_tokens with a tool_use block -> raise_max_tokens",
      kit.next_action(reply("max_tokens", call("t1", "x"))) == "raise_max_tokens")
check("6f max_tokens with only text -> truncated",
      kit.next_action(reply("max_tokens", text("cut"))) == "truncated")
check("6g model_context_window_exceeded -> truncated",
      kit.next_action(reply("model_context_window_exceeded")) == "truncated")
check("6h an unlisted stop_reason -> other",
      kit.next_action(reply("stop_sequence")) == "other")

# --- K7: context helpers ---
overflow = status_error(400)
overflow.api_message = "prompt is too long: 250000 tokens > 200000 maximum"
check("7a a 400 'prompt is too long' is an overflow", kit.is_context_overflow(overflow) is True)
check("7b another 400 is not", kit.is_context_overflow(status_error(400)) is False)
check("7c a 413 is not", kit.is_context_overflow(status_error(413)) is False)
check("7d a non-SDK error is not",
      kit.is_context_overflow(ValueError("prompt is too long")) is False)
check("7e short text is unchanged", kit.truncate_result("short", 200) == "short")
cut = kit.truncate_result("x" * 1000, 200)
check("7f long text is cut with a marker",
      cut.startswith("x" * 200) and cut.endswith("[truncated 800 characters]")
      and len(cut) < 1000)
```

Run it:

```bash
python check_kit.py
```

**Pass mark:** 45 lines, every one starting with `PASS`, and nothing printed between them. If the script stops with a traceback, read the last line: an `AttributeError` names a missing name from the K sections.

## Three written questions

Answer these in your notes, in a few sentences each. They are not checked by a script.

1. In `call_with_budget`, why does the last attempt spend no token, and why does a non-retryable error spend none either?
2. `TokenBucket.take` returns the wait instead of sleeping. Name two things that this makes easier compared with the lab's `acquire`.
3. `ToolRunner` stores a result only after `run_tool` returns. Describe one failure that this still does not protect against, and one thing you would do about it. Also say what a re-issued call with a new `tool_use` id does to this runner, and what key would stop it.

---

### Then grade yourself

Open `rubric.md` and grade your file, Part A first and then Part B. After that, read `solution.md` and compare.

Keep `reorder_agent.py`. Module lab 2 asks for retries in your own loop.
