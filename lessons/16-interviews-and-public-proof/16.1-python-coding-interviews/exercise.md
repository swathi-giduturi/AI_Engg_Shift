Not run by the content team — if a step fails, check the current official docs listed in resources.md. The check scripts in this file have not been run either. If a check shows FAIL for code you are sure is right, treat the script as the suspect and report it.

# 16.1 Solo exercise — a hardened async agent runner, from a blank file

This file has three parts. Part A is the original exercise. Parts B and C were added 2026-11 (deepening) and cover the retry, queue, idempotency and streaming material. Do Part A first.

## Part A

**Time:** 45 minutes on a timer. Treat it as a real timed round (the 30-minute timeline in the lesson, plus 15 minutes because it combines the pieces). Stop at the timer, note what is unfinished, and then finish it without the timer.

**Code quality:** learning prototype.

**Cost:** none. You never call the real API. The check script supplies an async fake client.

**Python:** 3.11 or newer. Standard library only (`asyncio`, `json`). Do not install or import `anthropic`.

This exercise is different from the lab. In the lab you built each piece on its own, with a sync loop. Here you combine them in one async runner, wrap the model call in a retry, and parse a JSON final answer.

---

## The task

Write `agent.py` from a blank file. It must define one coroutine:

```python
async def run_agent(client, tool_defs, tools, task, *,
                    max_turns=5, tool_timeout=1.0, max_parallel=2,
                    max_attempts=3, sleep=asyncio.sleep) -> dict
```

- `client.messages.create(**kwargs)` is a coroutine. You `await` it. It takes `model`, `max_tokens`, `tools` and `messages`, as the real async client does.
- `tool_defs` is the list you pass as `tools=` to the model. `tools` is a dict that maps a tool name to a coroutine function. Tools are called as `await tools[name](**block.input)`.
- `task` is the first user message.

### Return value

A dictionary with exactly these keys:

| Key | Meaning |
|---|---|
| `status` | one of `"ok"`, `"bad_json"`, `"max_turns"`, `"max_tokens"`, `"refusal"`, `"other"` |
| `data` | the parsed JSON object when `status` is `"ok"`, otherwise `None` |
| `message` | the final text, or an error message, or `""` |
| `turns` | how many model calls were made (not counting retries) |

### Requirements

1. **The loop.** Send `messages` to the model. Continue only while `stop_reason` is `"tool_use"`. Stop at `max_turns` model calls and return status `"max_turns"`.
2. **Every tool call answered.** A reply may hold several `tool_use` blocks. Return one `tool_result` per block, with the matching `tool_use_id`, all in one `user` message, with no text before them. The assistant message you append before it is `response.content`, unchanged. The `content` of each result is a string.
3. **Tools run together,** read-only style. Use `asyncio.gather` so that independent calls overlap. At most `max_parallel` tools run at once. Each tool gets its own time limit of `tool_timeout` seconds.
4. **Failures are answered, not raised.** An unknown tool name, a tool that raises, and a tool that times out each produce a `tool_result` with `is_error` set to true and an instructive message (what went wrong, and what the model could try). The run continues.
5. **Stop reasons.** `end_turn` is the only finished answer. Return `"max_tokens"` for a cut-off reply, `"refusal"` for a refusal, and `"other"` for any other stop reason. Put the reply's text in `message`.
6. **Final answer is JSON.** On `end_turn`, the text should hold one JSON object, possibly with prose or a code fence around it. Extract it and parse it. If that fails, return status `"bad_json"`, `data` `None`, and a `message` that you could send back to the model (it says what was wrong). Your parser must never raise.
7. **Retry the model call.** A failed `client.messages.create` call is retried only when the error is retryable: a `TimeoutError`, or an exception whose `status_code` is 408, 409, 429, or 500 and above. Do not retry anything else (for example 400). Make at most `max_attempts` attempts in all. The wait between attempts doubles each time, starting at 0.5 seconds. Wait with `await sleep(seconds)`, using the `sleep` parameter, never `time.sleep`. When retries run out, or the error is not retryable, let the exception propagate.

### Constraints

- No framework, no SDK, no third-party package.
- Do not call `asyncio.sleep` or `time.sleep` directly in your loop. Only the injected `sleep`.
- Do not catch `BaseException` or use a bare `except:`.
- Keep the dispatcher, the retry wrapper, the JSON extractor and the loop as separate functions.
- Never put a real secret anywhere. This exercise needs none.

### Say it aloud

Before you type, spend the first three minutes as in an interview. Say the restatement, ask two edge-case questions (write them down; for example, "what if two tool calls arrive and one hangs?"), and state your plan and its cost in model calls. Then write a first plain version. Then test. At the end, say three things you would add with more time.

---

## How to check it works

Save the file below as `check_agent.py` in the same folder as `agent.py`. It contains no solution. Run `python check_agent.py`. Every line should start with `PASS`.

```python
import asyncio, time
from agent import run_agent

class Block:
    def __init__(self, **f): self.__dict__.update(f)

def reply(stop, *blocks): return Block(stop_reason=stop, content=list(blocks))
def use(i, name, **inp): return Block(type="tool_use", id=i, name=name, input=inp)
def text(t): return Block(type="text", text=t)

class ApiError(Exception):
    def __init__(self, code):
        super().__init__(f"HTTP {code}")
        self.status_code = code

class Messages:
    def __init__(self, script):
        self.script, self.calls, self.sent = list(script), 0, None
    async def create(self, **kw):
        self.calls += 1
        self.sent = list(kw["messages"])      # a copy of what was sent on this call
        item = self.script.pop(0)
        if isinstance(item, Exception):
            raise item
        return item

class Client:
    def __init__(self, script): self.messages = Messages(script)

async def slow(x):
    await asyncio.sleep(0.2)
    return {"x": x}
async def boom():
    raise RuntimeError("service down")
async def hang():
    await asyncio.sleep(5)
TOOLS = {"slow": slow, "boom": boom, "hang": hang}

def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)

async def main():
    # A: two calls in one reply, run together, results shaped correctly
    c = Client([reply("tool_use", use("a", "slow", x=1), use("b", "slow", x=2)),
                reply("end_turn", text('{"total": 3}'))])
    t0 = time.perf_counter()
    r = await run_agent(c, [], TOOLS, "go", max_parallel=2)
    took = time.perf_counter() - t0
    last, before = c.messages.sent[-1], c.messages.sent[-2]
    check("A1 status ok and data parsed", r["status"] == "ok" and r["data"] == {"total": 3})
    check("A2 two 0.2s tools overlapped (< 0.35s)", took < 0.35)
    check("A3 one user message, ids in order, all tool_result",
          last["role"] == "user" and before["role"] == "assistant"
          and [b["tool_use_id"] for b in last["content"]] == ["a", "b"]
          and all(b["type"] == "tool_result" for b in last["content"]))
    check("A4 result content is a string", all(isinstance(b["content"], str) for b in last["content"]))
    check("A5 turns counted", r["turns"] == 2)

    # B: the semaphore limits concurrency
    c = Client([reply("tool_use", use("a", "slow", x=1), use("b", "slow", x=2)),
                reply("end_turn", text('{"ok": true}'))])
    t0 = time.perf_counter()
    await run_agent(c, [], TOOLS, "go", max_parallel=1)
    check("B1 max_parallel=1 runs them one at a time (>= 0.35s)", time.perf_counter() - t0 >= 0.35)

    # C: failures are answered
    c = Client([reply("tool_use", use("a", "boom"), use("b", "nope"), use("c", "hang")),
                reply("end_turn", text('{"a": 1}'))])
    t0 = time.perf_counter()
    r = await run_agent(c, [], TOOLS, "go", tool_timeout=0.1)
    res = c.messages.sent[-1]["content"]
    check("C1 three results, all is_error, ids in order",
          [b["tool_use_id"] for b in res] == ["a", "b", "c"] and all(b.get("is_error") is True for b in res))
    check("C2 run finished and the hang was cut off (< 1s)", r["status"] == "ok" and time.perf_counter() - t0 < 1)
    check("C3 error texts are not just 'failed'", all(len(b["content"]) > 15 for b in res))

    # D: the hard stop
    c = Client([reply("tool_use", use("a", "slow", x=1))] * 3)
    r = await run_agent(c, [], TOOLS, "go", max_turns=2)
    check("D1 max_turns reported, exactly 2 model calls", r["status"] == "max_turns" and c.messages.calls == 2 and r["turns"] == 2)

    # E: other stop reasons
    for reason, want in (("max_tokens", "max_tokens"), ("refusal", "refusal"), ("pause_turn", "other")):
        c = Client([reply(reason, text("some text"))])
        r = await run_agent(c, [], TOOLS, "go")
        check(f"E {reason} -> {want}, no extra model call",
              r["status"] == want and r["data"] is None and c.messages.calls == 1)

    # F: JSON handling
    fence = "`" * 3
    c = Client([reply("end_turn", text("Sure:\n" + fence + 'json\n{"n": 7}\n' + fence))])
    r = await run_agent(c, [], TOOLS, "go")
    check("F1 fenced JSON parsed", r["status"] == "ok" and r["data"] == {"n": 7})
    for bad in ("not json at all", '{"n": 7,}', '{"n": 7'):
        c = Client([reply("end_turn", text(bad))])
        r = await run_agent(c, [], TOOLS, "go")
        check(f"F2 bad JSON {bad!r} -> bad_json, no crash",
              r["status"] == "bad_json" and r["data"] is None and len(r["message"]) > 10)

    # G: retry on the model call
    waits = []
    async def fake_sleep(s): waits.append(s)
    c = Client([ApiError(429), ApiError(503), reply("end_turn", text('{"k": 1}'))])
    r = await run_agent(c, [], TOOLS, "go", sleep=fake_sleep)
    check("G1 two retries then success", r["status"] == "ok" and c.messages.calls == 3 and r["turns"] == 1)
    check("G2 wait grows between attempts", len(waits) == 2 and 0 < waits[0] < waits[1])

    c = Client([ApiError(400), reply("end_turn", text('{"k": 1}'))])
    try:
        await run_agent(c, [], TOOLS, "go", sleep=fake_sleep)
        check("G3 400 is raised, not retried", False)
    except ApiError:
        check("G3 400 is raised, not retried", c.messages.calls == 1)

    c = Client([ApiError(429)] * 5)
    try:
        await run_agent(c, [], TOOLS, "go", max_attempts=3, sleep=fake_sleep)
        check("G4 gives up after max_attempts", False)
    except ApiError:
        check("G4 gives up after max_attempts", c.messages.calls == 3)

asyncio.run(main())
```

Then run it once more by hand with a failing input of your own, for example a reply that holds one good call and one call to a tool that does not exist, and read the `messages` list that your loop sent.

You are done when:
- every check line says `PASS`,
- you can explain every `PASS` by pointing at a line of your code,
- you have graded yourself with `rubric.md`.

Do not read `solution.md` until you have graded yourself on Part A. Then do Parts B and C below, grade them too, and only then read the matching parts of `solution.md`.

---

## Part B — a resilient batch processor (added 2026-11, deepening)

**Time:** 40 minutes on a timer. **Cost:** none. **Python:** 3.11 or newer, standard library only. Do not install or import `anthropic`. This part is not the lab: the lab built each piece alone, with the retry on a single call. Here you combine a bounded queue, a pool of workers, a retry with jitter and a time budget, and idempotency keys, and the results must come back in input order.

### The task

Write `batch.py` from a blank file. It must define:

```python
async def process_batch(items, handle, *, workers=3, queue_size=4,
                        max_attempts=4, base=0.5, cap=8.0, budget=30.0,
                        sleep=asyncio.sleep, now=time.monotonic,
                        rng=random.uniform) -> list[dict]
```

- `handle` is a coroutine function. You call it as `await handle(item, key)` (both positional). It either returns a value or raises.
- Return one dictionary per item, **in input order**, with these keys: `index`, `status` (`"ok"` or `"error"`), `attempts` (how many times `handle` was called for this item), and either `value` (when ok) or `error` (a non-empty string, when not).

### Requirements

1. **Queue and workers.** Put `(index, item)` on a bounded `asyncio.Queue` created as `asyncio.Queue(maxsize=queue_size)` (call it through the `asyncio` module, so the check can see it). Start `workers` worker tasks. After the last `put`, wait for the queue to finish, cancel the workers, and collect them with `gather(..., return_exceptions=True)`.
2. **No hang.** One item failing must never stop the batch. Whatever `handle` raises, the unfinished count must still go down, and the item gets an `error` result.
3. **Retry per item.** Retry only: `TimeoutError`, or an error whose `status_code` is 408, 409, 429 or 500 and above. Never retry anything else (for example 400, or a `ValueError`). At most `max_attempts` calls per item.
4. **Never retry a spend-cap 429.** If the error has `error_code == "enforced_spend_limit_reached"`, stop at once. (In the real API this code is in `error.details.error_code`. The check's fake error carries it as an attribute.)
5. **Wait with full jitter and `retry-after`.** Before attempt `n + 1`, the wait is `rng(0, min(cap, base * 2 ** (n - 1)))`. If the error has `error.response.headers.get("retry-after")` holding a number, the wait is the larger of that number and the jittered value. A header that is not a number is ignored.
6. **A time budget per item.** When an item's first attempt starts, record `deadline = now() + budget`. If `now() + wait` would pass the deadline, do not sleep: give up with the last error, before sleeping.
7. **An idempotency key.** The key for item `i` is `f"item-{i}"`. It is the same on every attempt for that item and different across items. Say aloud why you built it from the index and not from anything the model chose, and what the downstream service must do.
8. **Injected time.** Wait only with `await sleep(seconds)`. Read the clock only with `now()`. Get randomness only from `rng(lo, hi)`.

### Constraints

- No third-party package. No `time.sleep`. No bare `except:` and no `except BaseException`.
- Keep three separate functions: the retry policy for one item, the worker, and `process_batch`.
- Never put a real secret anywhere. This exercise needs none.

### Say it aloud

Before typing: restate the problem, ask two edge-case questions (for example, "what if `items` is empty?" and "should the budget be per item or per batch?"), and state your plan and its cost in calls. After: name the failure that would hang `join()` and the line that prevents it.

### How to check it works

Save as `check_batch.py` next to `batch.py`. It contains no solution. Every line should start with `PASS`.

```python
import asyncio, time
from batch import process_batch

SPEND = "enforced_spend_limit_reached"

class Err(Exception):
    def __init__(self, code, headers=None, error_code=None):
        super().__init__(f"HTTP {code}")
        self.status_code = code
        self.error_code = error_code
        self.response = type("R", (), {"headers": headers or {}})()

def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)

def fakes():
    clock, waits = [0.0], []
    async def sleep(s):
        waits.append(s)
        clock[0] += s            # the fake sleep moves the fake clock
    return dict(sleep=sleep, now=lambda: clock[0], rng=lambda lo, hi: hi), waits

async def run(items, handle, **kw):
    try:
        return await asyncio.wait_for(process_batch(items, handle, **kw), 5)
    except TimeoutError:
        print("  process_batch did not finish within 5 s (a hang?)")
        return None

async def main():
    # B1: order, values, concurrency
    live, peak = [0], [0]
    async def handle(item, key):
        live[0] += 1
        peak[0] = max(peak[0], live[0])
        await asyncio.sleep(0.05)
        live[0] -= 1
        return item * 2
    t0 = time.perf_counter()
    res = await run(list(range(6)), handle, workers=3, queue_size=4)
    took = time.perf_counter() - t0
    check("B1a values in input order",
          res is not None and [r["value"] for r in res] == [0, 2, 4, 6, 8, 10]
          and [r["index"] for r in res] == list(range(6))
          and all(r["status"] == "ok" and r["attempts"] == 1 for r in res))
    check("B1b exactly 3 handles ran at once", peak[0] == 3)
    check("B1c overlapped (< 0.25 s)", took < 0.25)

    # B2: retry-after raises the jittered wait
    kw, waits = fakes()
    calls = [0]
    async def handle(item, key):
        calls[0] += 1
        if calls[0] == 1:
            raise Err(429, {"retry-after": "3"})
        return "done"
    res = await run([0], handle, **kw)
    check("B2 waited max(retry-after, jitter) = 3.0, 2 attempts",
          res is not None and waits == [3.0] and res[0]["status"] == "ok" and res[0]["attempts"] == 2)

    # B3: a spend-cap 429 is not retried
    kw, waits = fakes()
    async def handle(item, key):
        raise Err(429, error_code=SPEND)
    res = await run([0], handle, **kw)
    check("B3 spend-cap 429: one attempt, no wait, error result",
          res is not None and res[0]["status"] == "error" and res[0]["attempts"] == 1
          and waits == [] and len(res[0]["error"]) > 0)

    # B4: a non-retryable failure does not stop the others
    kw, waits = fakes()
    async def handle(item, key):
        if item == 0:
            raise ValueError("bad item")
        return item
    res = await run([0, 1, 2], handle, **kw)
    check("B4 item 0 error after 1 attempt, items 1 and 2 ok",
          res is not None and res[0]["status"] == "error" and res[0]["attempts"] == 1
          and res[1]["value"] == 1 and res[2]["value"] == 2)

    # B5: attempts run out
    kw, waits = fakes()
    async def handle(item, key):
        raise Err(500)
    res = await run([0], handle, max_attempts=3, **kw)
    check("B5 3 attempts, waits [0.5, 1.0], error",
          res is not None and res[0]["attempts"] == 3 and waits == [0.5, 1.0]
          and res[0]["status"] == "error")

    # B6: the budget stops the retrying
    kw, waits = fakes()
    async def handle(item, key):
        raise Err(503)
    res = await run([0], handle, max_attempts=10, budget=1.0, **kw)
    check("B6 budget 1.0: one wait of 0.5, then give up after 2 attempts",
          res is not None and waits == [0.5] and res[0]["attempts"] == 2
          and res[0]["status"] == "error")

    # B7: idempotency key, stable across attempts, distinct across items
    kw, waits = fakes()
    saved, executions, keys = {}, [0], {}
    async def handle(item, key):
        keys.setdefault(item, set()).add(key)
        first = key not in saved
        if first:
            executions[0] += 1
            saved[key] = item * 10
            raise TimeoutError          # it executed, but the reply was lost
        return saved[key]
    res = await run([0, 1, 2], handle, **kw)
    check("B7a every item ok on attempt 2, values from the saved response",
          res is not None and [r["value"] for r in res] == [0, 10, 20]
          and all(r["attempts"] == 2 for r in res))
    check("B7b executed once per item, key stable per item, keys distinct",
          executions[0] == 3 and all(len(v) == 1 for v in keys.values())
          and len({k for v in keys.values() for k in v}) == 3)

    # B8: the queue is bounded
    real, seen = asyncio.Queue, []
    class Spy(real):
        def __init__(self, maxsize=0):
            seen.append(maxsize)
            super().__init__(maxsize)
    asyncio.Queue = Spy
    try:
        kw, waits = fakes()
        async def handle(item, key):
            return item
        res = await run([1, 2, 3], handle, queue_size=2, **kw)
    finally:
        asyncio.Queue = real
    check("B8 one queue, created with maxsize=queue_size (2)", seen == [2] and res is not None)

    # B9: empty input
    kw, waits = fakes()
    res = await run([], handle, **kw)
    check("B9 empty input gives []", res == [])

asyncio.run(main())
```

Then run it again by hand with a case of your own, for example `workers=1, queue_size=1` and ten items, and say why the producer waits.

### You are done with Part B when

- every line says `PASS`,
- you can point at the line that keeps `join()` from hanging,
- you graded yourself with the Part B items in `rubric.md`.

---

## Part C — rebuild a stream, and trim history by budget (added 2026-11, deepening)

**Time:** 20 minutes on a timer. **Cost:** none. Standard library only.

### The task

Write `stream.py` from a blank file with two functions.

```python
def assemble(events) -> tuple[list[dict], str | None]
def trim_to_budget(messages, budget, count) -> list[dict]
```

**`assemble(events)`** takes a list of stream event dictionaries (as in lab Step 14) and returns `(blocks, stop_reason)`, a tuple. Requirements:

1. Rebuild every content block by `index`, in index order. A `text` block gets its `text_delta` pieces joined. A `tool_use` block gets its `input_json_delta` pieces joined and parsed once, at `content_block_stop`. No pieces at all means an empty input, `{}`.
2. `message_delta` gives the `stop_reason` (in `ev["delta"]["stop_reason"]`).
3. Ignore `ping` events and any event type you do not know.
4. An event of type `error` (its payload is in `ev["error"]`, with `type` and `message`) raises an exception whose text contains the error type, for example `overloaded_error`. Say aloud why this is a different failure from a dropped connection, and which one the SDK retries (neither).
5. If the events end without a `message_stop`, raise `ConnectionError`. This must happen even if a tool call was half built. You must never raise a JSON error for a half-built block.

**`trim_to_budget(messages, budget, count)`** drops the oldest whole turns. `count(message)` returns the size of one message. Requirements:

1. The first message (the user task) is always kept.
2. After it, messages come in `assistant` / `user` pairs. Drop the oldest pair first, then the next, until the total size is at most `budget`. Never drop one half of a pair.
3. If only the first message is left and it is still over budget, return just that message. Do not raise.
4. If the messages after the first do not form whole pairs (an odd count), raise `ValueError`.
5. Do not change the list that was passed in.

### Constraints

- No third-party package. No bare `except:`.
- Say a Big-O sentence for `trim_to_budget` (n messages).

### How to check it works

Save as `check_stream.py` next to `stream.py`. Every line should start with `PASS`.

```python
from stream import assemble, trim_to_budget

def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)

def ev(kind, **kw):
    return {"type": kind, **kw}

GOOD = [
    ev("message_start", message={}),
    ev("ping"),
    ev("content_block_start", index=0, content_block={"type": "text", "text": ""}),
    ev("content_block_delta", index=0, delta={"type": "text_delta", "text": "Let me "}),
    ev("content_block_delta", index=0, delta={"type": "text_delta", "text": "check."}),
    ev("content_block_stop", index=0),
    ev("something_new", data=1),
    ev("content_block_start", index=1,
       content_block={"type": "tool_use", "id": "t1", "name": "get_weather", "input": {}}),
    ev("content_block_delta", index=1, delta={"type": "input_json_delta", "partial_json": ""}),
    ev("content_block_delta", index=1,
       delta={"type": "input_json_delta", "partial_json": '{"location": "San Fra'}),
    ev("content_block_delta", index=1,
       delta={"type": "input_json_delta", "partial_json": 'ncisco"}'}),
    ev("content_block_stop", index=1),
    ev("message_delta", delta={"stop_reason": "tool_use"}),
    ev("message_stop"),
]

want = [{"type": "text", "text": "Let me check."},
        {"type": "tool_use", "id": "t1", "name": "get_weather",
         "input": {"location": "San Francisco"}}]
check("C1 text and tool_use rebuilt, ping and unknown events ignored",
      assemble(GOOD) == (want, "tool_use"))

try:
    assemble(GOOD[:6] + [ev("error", error={"type": "overloaded_error", "message": "Overloaded"})])
    check("C2 error event raises", False)
except Exception as exc:
    check("C2 error event raises, text names overloaded_error", "overloaded_error" in str(exc))

try:
    assemble(GOOD[:-1])
    check("C3 missing message_stop raises ConnectionError", False)
except ConnectionError:
    check("C3 missing message_stop raises ConnectionError", True)
except Exception as exc:
    check("C3 missing message_stop raises ConnectionError (got " + type(exc).__name__ + ")", False)

try:
    assemble(GOOD[:10])        # cut while the tool call is half built
    check("C4 half-built tool_use gives ConnectionError, not a JSON error", False)
except ConnectionError:
    check("C4 half-built tool_use gives ConnectionError, not a JSON error", True)
except Exception as exc:
    check("C4 half-built tool_use gives ConnectionError, not a JSON error (got "
          + type(exc).__name__ + ")", False)

def msg(role, tag, n):
    return {"role": role, "content": tag, "tokens": n}

count = lambda m: m["tokens"]
hist = [msg("user", "task", 10)]
for i in (1, 2, 3):
    hist += [msg("assistant", f"a{i}", 5), msg("user", f"u{i}", 5)]

check("C5 within budget: nothing dropped", trim_to_budget(hist, 40, count) == hist)
r = trim_to_budget(hist, 25, count)
check("C6 budget 25: first plus the newest pair only",
      [m["content"] for m in r] == ["task", "a3", "u3"])
check("C7 budget 5: only the first message, no error",
      trim_to_budget(hist, 5, count) == [hist[0]])
check("C8 the input list was not changed", len(hist) == 7)
try:
    trim_to_budget(hist[:-1], 25, count)
    check("C9 odd tail raises ValueError", False)
except ValueError:
    check("C9 odd tail raises ValueError", True)
```

### You are done with Part C when

- every line says `PASS`,
- you can say which `stop_reason` your function returns for a stream with no `message_delta` (your choice, and say why),
- you graded yourself with the Part C items in `rubric.md`.

Do not read the Part B and C sections of `solution.md` until you have graded yourself.
