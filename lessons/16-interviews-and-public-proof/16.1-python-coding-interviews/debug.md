Not run by the content team — if a step fails, check the current official docs listed in resources.md. The check scripts in this file have not been run; they were traced by hand against the reference fixes in solution.md. If a check shows FAIL for a fix you are sure is right, say so.

# 16.1 Debug task — an agent loop that looks fine

This file has two tasks. Task 1 (below) has three faults. Task 2 was added 2026-11 (deepening) and has two more faults, on retries and worker pools. Do Task 1 first.

## Task 1

**Time:** 20 minutes on a timer. This is the "fix a broken agent loop under time pressure" task.

**Code quality:** learning prototype. Python 3.11 or newer. Standard library only. No API key, no cost.

**The situation.** A teammate wrote this async agent runner and says it works. It has three faults. Each one matches a common mistake from the lesson. You get the symptoms below, and no answers. Find each fault, fix it, and say which rule it breaks.

Save the code as `debug_agent.py`.

```python
import asyncio
import json

async def run_agent(client, tool_defs, tools, task, max_turns=5):
    messages = [{"role": "user", "content": task}]
    for turn in range(max_turns):
        response = await client.messages.create(
            model="claude-sonnet-5-5", max_tokens=1024,
            tools=tool_defs, messages=messages)
        if response.stop_reason == "end_turn":
            text = next((b.text for b in response.content if b.type == "text"), "")
            return "end_turn", text
        results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            try:
                value = await tools[block.name](**block.input)
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": json.dumps(value)})
            except Exception as exc:
                print(f"tool {block.name} failed: {exc}")
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
    return "max_turns", ""
```

Save this as `debug_check.py` in the same folder. It does not fix anything. It only reports.

```python
import asyncio, time
from debug_agent import run_agent

class Block:
    def __init__(self, **f): self.__dict__.update(f)

def reply(stop, *blocks): return Block(stop_reason=stop, content=list(blocks))
def use(i, name, **inp): return Block(type="tool_use", id=i, name=name, input=inp)
def text(t): return Block(type="text", text=t)

class Messages:
    def __init__(self, script):
        self.script, self.sent = list(script), None
    async def create(self, **kw):
        self.sent = list(kw["messages"])
        return self.script.pop(0)

class Client:
    def __init__(self, script): self.messages = Messages(script)

async def slow(x):
    await asyncio.sleep(0.2)
    return {"x": x}
async def boom():
    raise RuntimeError("service down")
TOOLS = {"slow": slow, "boom": boom}

def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)

async def main():
    # 1: a failing call and an unknown call next to a good one
    c = Client([reply("tool_use", use("a", "slow", x=1), use("b", "boom"), use("c", "nope")),
                reply("end_turn", text("done"))])
    await run_agent(c, [], TOOLS, "go")
    res = c.messages.sent[-1]["content"]
    uses = 3
    print("  tool_use blocks sent by the model:", uses, "| tool_result blocks the loop returned:", len(res))
    check("1 one result per call, ids in order",
          [b["tool_use_id"] for b in res] == ["a", "b", "c"])
    check("1b failures flagged with is_error",
          [b.get("is_error") for b in res[1:]] == [True, True])

    # 2: three independent 0.2 s tools
    c = Client([reply("tool_use", use("a", "slow", x=1), use("b", "slow", x=2), use("c", "slow", x=3)),
                reply("end_turn", text("done"))])
    t0 = time.perf_counter()
    await run_agent(c, [], TOOLS, "go")
    took = time.perf_counter() - t0
    print(f"  three 0.2 s tools took {took:.2f}s")
    check("2 the three tools overlapped (< 0.4s)", took < 0.4)

    # 3: a reply cut off at max_tokens (the script has only this one reply)
    c = Client([reply("max_tokens", text("The answer is par"))])
    try:
        r = await run_agent(c, [], TOOLS, "go")
        print("  returned:", r)
        check("3 cut-off reply reported as max_tokens", r[0] == "max_tokens")
    except IndexError:
        print("  IndexError raised inside run_agent")
        check("3 cut-off reply reported as max_tokens", False)

asyncio.run(main())
```

---

## Symptoms

Run `python debug_check.py` before you change anything. You should see failures like these.

1. **Check 1 fails.** The two `FAIL 1` and `FAIL 1b` lines appear. The counts line prints `3 | 1`. The terminal also shows `tool boom failed: service down` and a second `failed` line for `nope`.
2. **Check 2 fails.** The timing line shows about 0.6 seconds for three tools that each sleep 0.2 seconds. The check wants under 0.4.
3. **Check 3 fails.** The check prints an `IndexError` message and `FAIL 3 cut-off reply reported as max_tokens`.

(The reasons are in `solution.md`, Part 2. Find them yourself first.)

## What to do

1. Run the check and write down each failing line.
2. Find each fault in the code, and fix it with the smallest change you can. Do not rewrite the whole function.
3. Run the check again until every line says `PASS`.
4. For each fault, say out loud: the lesson rule it breaks, how it showed up, and how you would catch it in a code review without running anything.
5. Say what a fake client like this one would not reveal (hint: it never checks message shape).

Do not read `solution.md` until you have a fix for all three.

---

## Task 2 — a batch runner that sometimes never finishes (added 2026-11, deepening)

**Time:** 20 minutes on a timer. Python 3.11 or newer. Standard library only. No API key, no cost.

**The situation.** A teammate wrote a small batch runner: a bounded queue, two workers, and a retry wrapper that honours `retry-after`. They say it works, and it does on a good day. It has two faults. Each matches a common mistake from lesson section 8. Symptoms only below.

Save the code as `debug_pool.py`.

```python
import asyncio

def retry_after_seconds(exc):
    headers = getattr(getattr(exc, "response", None), "headers", None) or {}
    value = headers.get("retry-after")
    return float(value) if value is not None else None

async def call_with_retry(call, *, max_attempts=4, base=0.5, sleep=asyncio.sleep):
    for attempt in range(1, max_attempts + 1):
        try:
            return await call()
        except Exception as exc:
            code = getattr(exc, "status_code", None)
            retryable = code in (408, 409, 429) or (code is not None and code >= 500)
            if not retryable or attempt == max_attempts:
                raise
            delay = base * 2 ** (attempt - 1)
            hinted = retry_after_seconds(exc)
            if hinted is not None:
                delay = max(hinted, delay)
            await sleep(delay)

async def worker(queue, results, handle, sleep):
    while True:
        index, item = await queue.get()
        results[index] = await call_with_retry(lambda: handle(item), sleep=sleep)
        queue.task_done()

async def run_batch(items, handle, workers=2, sleep=asyncio.sleep):
    queue, results = asyncio.Queue(maxsize=4), {}
    tasks = [asyncio.create_task(worker(queue, results, handle, sleep))
             for _ in range(workers)]
    for index, item in enumerate(items):
        await queue.put((index, item))
    await queue.join()
    for t in tasks:
        t.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    return [results.get(i) for i in range(len(items))]
```

Save this as `debug_pool_check.py` in the same folder. It does not fix anything. It only reports.

```python
import asyncio
from debug_pool import call_with_retry, run_batch

SPEND = "enforced_spend_limit_reached"

class Err(Exception):
    def __init__(self, code, headers=None, error_code=None):
        super().__init__(f"HTTP {code}")
        self.status_code = code
        self.error_code = error_code
        self.response = type("R", (), {"headers": headers or {}})()

def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)

async def main():
    waits = []
    async def sleep(s):
        waits.append(s)

    # 1: one item fails with an error that must not be retried
    async def handle(n):
        if n == 1:
            raise ValueError("bad item")
        return n * 10
    try:
        res = await asyncio.wait_for(run_batch([0, 1, 2], handle, sleep=sleep), 2)
        print("  results:", res)
        check("1 the batch finishes and every item has a result",
              res[0] == 0 and res[2] == 20 and res[1] is not None)
    except TimeoutError:
        print("  run_batch did not finish within 2 s")
        check("1 the batch finishes and every item has a result", False)

    # 2: a 429 that says the spending cap is reached
    calls = [0]
    waits.clear()
    async def capped():
        calls[0] += 1
        raise Err(429, error_code=SPEND)
    try:
        await call_with_retry(capped, sleep=sleep)
    except Err:
        pass
    print("  calls made:", calls[0], "| waits:", waits)
    check("2 a spend-cap 429 is tried once, with no wait", calls[0] == 1 and waits == [])

asyncio.run(main())
```

### Symptoms

Run `python debug_pool_check.py` before you change anything.

1. **The program stalls.** With one bad item in the batch, `run_batch` does not return. The check gives up after 2 seconds and prints `run_batch did not finish within 2 s`. You may also see `Task exception was never retrieved` on the terminal. On a batch where every item succeeds, the same code finishes normally.
2. **Pointless waiting.** For a 429 that carries the spend-cap error code, the check shows more than one call and a list of growing waits.

### What to do

1. Run the check and write down each failing line.
2. Find each fault and fix it with the smallest change you can.
3. Run the check again until both lines say `PASS`.
4. For each fault, say: the lesson mistake it matches, how it showed up, and how you would catch it in a code review without running anything.
5. Say what a retry wrapper like this still lacks for production (name two things from lesson 3.9).

Do not read `solution.md` until you have a fix for both.
