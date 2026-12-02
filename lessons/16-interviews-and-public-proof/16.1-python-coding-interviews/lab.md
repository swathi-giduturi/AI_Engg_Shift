Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.1 Guided lab — the five problem types, one at a time

**What you build:** the practice kit from the lesson (a fake client) and one small solution for each problem type: the loop, concurrent tool handling, retry with backoff, JSON extraction, and a broken loop that you inspect. Then you practise writing the loop from memory against a timer.

**Time:** about 60 to 90 minutes for Steps 0 to 8. Steps 9 to 16 (added 2026-11, deepening) take about another 90 minutes, and Steps 17 and 18 (added 2026-11, deepening) about 40 minutes more. You can stop after Step 8 and come back.

**Code quality:** learning prototype, not production.

**Cost:** none. Every step uses the fake client. No API key, no account, no network, no charge. Do not set `ANTHROPIC_API_KEY` for this lab, and do not install `anthropic`.

**Reminder about the interview side.** The lesson says no official source lists real agent-role interview questions. The problem types, the six-step routine and the timings are content team advice. The Python and API rules are sourced.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. You need 3.11 or newer, because `asyncio.timeout` was added in 3.11.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Do not install anything for Steps 1 to 15 and Step 18. Only the standard library is used (`asyncio`, `json`, `random`, `time`, `functools`, `collections`, `contextlib`, `unittest.mock`). Steps 16 and 17 use `pytest` and `pytest-asyncio`, which are free but not standard library.

**You should see:** `Python 3.11.x` or higher.

**Why:** the samples need `asyncio.timeout`. Nothing else is needed, which is also why you can practise this on any laptop, offline.

---

## Step 1 — Build the fake client

**Do this.** Create `fake.py` with exactly this content.

```python
class Block:
    """A tiny object with whatever fields you give it."""
    def __init__(self, **fields):
        self.__dict__.update(fields)

class FakeMessages:
    def __init__(self, script):
        self.script = list(script)      # the replies, in order
        self.last_messages = None       # what the loop sent on its latest call

    def create(self, **kwargs):
        self.last_messages = kwargs["messages"]
        return self.script.pop(0)       # IndexError here = the loop called too often

class FakeClient:
    def __init__(self, script):
        self.messages = FakeMessages(script)

def reply(stop_reason, *blocks):
    return Block(stop_reason=stop_reason, content=list(blocks))
```

Check it from a Python prompt:

```bash
python -c "from fake import Block, FakeClient, reply; c = FakeClient([reply('end_turn', Block(type='text', text='hi'))]); r = c.messages.create(messages=[]); print(r.stop_reason, r.content[0].text)"
```

**You should see:** `end_turn hi`

Now call it a second time to see the empty-script error:

```bash
python -c "from fake import Block, FakeClient, reply; c = FakeClient([]); c.messages.create(messages=[])"
```

**You should see:** a traceback ending in `IndexError: pop from empty list`.

**Why:** `Block` turns keyword arguments into attributes, so `Block(type="text", text="hi").text` works the same way as a real content block. The fake is deterministic: the same script gives the same run every time. The `IndexError` is a feature. It tells you your loop made more model calls than you planned. Remember what the fake does not do: it does not check roles, message order or `tool_use_id`, so it will never raise the API's 400 error. You catch those faults by reading `last_messages`.

---

## Step 2 — Problem type 1: the loop

**Do this.** Create `loop.py` with this content.

```python
import json
from fake import Block, FakeClient, reply

MODEL = "claude-sonnet-5-5"   # the fake ignores it; a real client would not

def add(a, b):
    return a + b

TOOLS = {"add": add}

def run_tool(name, tool_input):
    if name not in TOOLS:
        raise ValueError(f"Unknown tool '{name}'. Available tools: {sorted(TOOLS)}")
    return TOOLS[name](**tool_input)

def run_agent(client, tool_defs, task, max_turns=5):
    messages = [{"role": "user", "content": task}]
    for _ in range(max_turns):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=tool_defs, messages=messages)
        if response.stop_reason != "tool_use":
            text = next((b.text for b in response.content if b.type == "text"), "")
            return response.stop_reason, text
        results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            try:
                out = {"content": json.dumps(run_tool(block.name, block.input))}
            except Exception as exc:
                out = {"content": f"{type(exc).__name__}: {exc}", "is_error": True}
            results.append({"type": "tool_result", "tool_use_id": block.id, **out})
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
    return "max_turns", ""

if __name__ == "__main__":
    client = FakeClient([
        reply("tool_use", Block(type="tool_use", id="t1", name="add", input={"a": 2, "b": 3}),
                          Block(type="tool_use", id="t2", name="nope", input={})),
        reply("end_turn", Block(type="text", text="The sum is 5.")),
    ])
    print(run_agent(client, [], "Add 2 and 3"))
    print(client.messages.last_messages[-1])
```

Run it:

```bash
python loop.py
```

**You should see:**

```text
('end_turn', 'The sum is 5.')
{'role': 'user', 'content': [{'type': 'tool_result', 'tool_use_id': 't1', 'content': '5'}, {'type': 'tool_result', 'tool_use_id': 't2', 'content': "ValueError: Unknown tool 'nope'. Available tools: ['add']", 'is_error': True}]}
```

These are the content team's expectations, not measured results. Small differences in spacing or quote style are fine.

**Why:**
- The first reply holds two `tool_use` blocks. The inner `for` visits every block, so both get a result. One is a success and one is a failure (an unknown tool), and the failure still gets its `tool_result`, with `is_error` true. The docs say to answer each `tool_use` "even if the tool failed".
- `results.append` sits outside the `try`, so a failure cannot skip the answer.
- `tool_use_id` is `block.id`, not the name.
- The error text lists the real tool names. That is an instructive error, so the model can correct itself.
- The last message is the user message with only `tool_result` blocks. That is the required shape.

---

## Step 3 — Prove the loop stops, and prove it tells you why

**Do this.** Add this to the bottom of `loop.py`, inside the `if __name__ == "__main__":` block (indent it), and run again.

```python
    forever = FakeClient([
        reply("tool_use", Block(type="tool_use", id=f"t{i}", name="add", input={"a": 1, "b": 1}))
        for i in range(10)
    ])
    print(run_agent(forever, [], "Never ends", max_turns=3))
    print("model calls made:", 10 - len(forever.messages.script))

    cut = FakeClient([reply("max_tokens", Block(type="text", text="The answer is par"))])
    print(run_agent(cut, [], "Cut off"))

    refused = FakeClient([reply("refusal", Block(type="text", text="I can't help with that."))])
    print(run_agent(refused, [], "Refused"))
```

**You should see:**

```text
('max_turns', '')
model calls made: 3
('max_tokens', 'The answer is par')
('refusal', "I can't help with that.")
```

**Why:**
- The scripted model asks for a tool ten times. Your cap of 3 ended it after exactly 3 calls, and the function returned `"max_turns"`, so a caller can tell a capped run from a finished one.
- The function returns the stop reason **with** the text. A `max_tokens` stop is text that was cut off, not an answer. A `refusal` is not an answer either. Only `end_turn` is a finished answer. The lesson's table lists seven stop reasons and only `tool_use` continues the loop.

**Check yourself:** say out loud, in one sentence, why `while True` would be a fault here. (Answer: no stopping condition, so a model that keeps asking for tools runs for ever and costs money on every turn.)

---

## Step 4 — Problem type 3: run tool calls together, with a time limit

**Do this.** Create `tools_async.py` with this content.

```python
import asyncio, json

def error(block, text):
    return {"type": "tool_result", "tool_use_id": block.id, "content": text, "is_error": True}

async def run_one(block, tools, sem, limit):
    try:
        if block.name not in tools:
            raise ValueError(f"Unknown tool '{block.name}'. Available: {sorted(tools)}")
        async with sem:
            async with asyncio.timeout(limit):
                value = await tools[block.name](**block.input)
        return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(value)}
    except TimeoutError:
        return error(block, f"Timed out after {limit}s. Try a narrower request.")
    except Exception as exc:
        return error(block, f"{type(exc).__name__}: {exc}")

async def run_tools(content, tools, limit=2, max_at_once=3):
    sem = asyncio.Semaphore(max_at_once)
    calls = [b for b in content if b.type == "tool_use"]
    done = await asyncio.gather(
        *(run_one(b, tools, sem, limit) for b in calls), return_exceptions=True)
    return [r if isinstance(r, dict) else error(b, f"Not executed: {r!r}")
            for b, r in zip(calls, done)]
```

Now create `try_async.py`:

```python
import asyncio, time
from fake import Block
from tools_async import run_tools

async def quick():
    await asyncio.sleep(0.1)
    return {"ok": True}

async def slow():
    await asyncio.sleep(10)
    return {}

def use(i, name):
    return Block(type="tool_use", id=i, name=name, input={})

async def main():
    tools = {"quick": quick, "slow": slow}
    blocks = [use("t1", "quick"), use("t2", "slow"), use("t3", "nope")]
    t0 = time.perf_counter()
    for r in await run_tools(blocks, tools, limit=0.5):
        print(r)
    print(f"took {time.perf_counter() - t0:.1f}s")

    two = [use("a", "quick"), use("b", "quick")]
    for cap in (2, 1):
        t0 = time.perf_counter()
        await run_tools(two, tools, limit=0.5, max_at_once=cap)
        print(f"max_at_once={cap}: {time.perf_counter() - t0:.1f}s")

asyncio.run(main())
```

Run it:

```bash
python try_async.py
```

**You should see** (expectations, not measured):

```text
{'type': 'tool_result', 'tool_use_id': 't1', 'content': '{"ok": true}'}
{'type': 'tool_result', 'tool_use_id': 't2', 'content': 'Timed out after 0.5s. Try a narrower request.', 'is_error': True}
{'type': 'tool_result', 'tool_use_id': 't3', 'content': "ValueError: Unknown tool 'nope'. Available: ['quick', 'slow']", 'is_error': True}
took 0.5s
max_at_once=2: 0.1s
max_at_once=1: 0.2s
```

**Why:**
- Three results come back in input order, one per call, although one hung and one named a tool that does not exist. The model would still get three answers.
- The whole thing took about 0.5 seconds, not 10. The three calls ran together, and the `slow` call was cancelled at its limit.
- `except TimeoutError` is outside the `async with asyncio.timeout(...)`. That is the only place it can be caught.
- `except Exception` does not catch `CancelledError`, because it subclasses `BaseException`. That is on purpose: a cancellation must pass through.
- The last two lines show the semaphore. With room for 2, two 0.1 s calls overlap (about 0.1 s). With room for 1, they take turns (about 0.2 s).
- `zip(calls, done)` relies on `gather` returning results in the order you passed the awaitables (taught in 1.4).

**Try one change.** Remove `return_exceptions=True` and rerun. The output should look the same, because `run_one` catches everything itself. Say why you still keep it. (It protects the "one result per block" rule from any exception that escapes `run_one`.)

---

## Step 5 — Problem type 4: retry with backoff

**Do this.** Create `retry.py` with this content.

```python
import asyncio

RETRYABLE_CODES = {408, 409, 429}

class ApiError(Exception):
    """Stand-in for a real API error that carries an HTTP status code."""
    def __init__(self, status_code):
        super().__init__(f"HTTP {status_code}")
        self.status_code = status_code

def is_retryable(exc):
    if isinstance(exc, TimeoutError):
        return True
    code = getattr(exc, "status_code", None)
    return code is not None and (code in RETRYABLE_CODES or code >= 500)

async def call_with_retry(call, max_attempts=3, base_delay=0.5, sleep=asyncio.sleep):
    for attempt in range(1, max_attempts + 1):
        try:
            return await call()
        except Exception as exc:
            if not is_retryable(exc) or attempt == max_attempts:
                raise
            await sleep(base_delay * 2 ** (attempt - 1))

async def run(outcomes):
    waits = []
    async def fake_sleep(seconds):
        waits.append(seconds)
    async def flaky():
        item = outcomes.pop(0)
        if isinstance(item, Exception):
            raise item
        return item
    try:
        print("result:", await call_with_retry(flaky, sleep=fake_sleep), "waits:", waits)
    except Exception as exc:
        print("raised:", exc, "waits:", waits, "calls left:", len(outcomes))

async def main():
    await run([ApiError(429), ApiError(500), "ok"])
    await run([ApiError(400), "ok"])
    await run([ApiError(429), ApiError(429), ApiError(429), "ok"])

asyncio.run(main())
```

Run it:

```bash
python retry.py
```

**You should see** (expectations, not measured):

```text
result: ok waits: [0.5, 1.0]
raised: HTTP 400 waits: [] calls left: 1
raised: HTTP 429 waits: [0.5, 1.0] calls left: 1
```

**Why:**
- Line 1: a 429 and a 500 are retryable, so the function waited 0.5 s and then 1 s (the wait doubles) and the third call succeeded. The wait was recorded, not slept, because `sleep` is a parameter. The whole test ran instantly.
- Line 2: a 400 is bad input. It would fail the same way every time, so it was raised at once with no wait.
- Line 3: three attempts in all (the same default as the Anthropic SDK). Three failures used them up, and the last error was re-raised. One item was left unused in the list.

**What this version leaves out.** There is no jitter, no cap on total time and no `retry-after` header. In an interview you say that you would add them. Step 9 adds jitter (random.uniform), retry-after and a total budget.

**Say out loud:** if you also wrapped an SDK call in this function, the attempts would multiply (3 of yours times 3 of the SDK's is 9 calls). That is the content team's conclusion. Decide which layer owns retries.

---

## Step 6 — Problem type 5: pull JSON out of messy text

**Do this.** Create `parse.py` with this content.

```python
import json

def extract_json(text):
    """Return (data, None) on success or (None, error_message) on failure."""
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        return None, "No JSON object found. Reply with one JSON object and nothing else."
    try:
        return json.loads(text[start:end + 1]), None
    except json.JSONDecodeError as exc:
        return None, (f"Invalid JSON: {exc.msg} at line {exc.lineno} column {exc.colno}. "
                      "Reply with one valid JSON object and nothing else.")

FENCE = "`" * 3
samples = [
    'Here you go: {"city": "Pune", "days": 3} Hope that helps.',
    FENCE + 'json\n{"city": "Pune", "days": 3}\n' + FENCE,
    '{"city": "Pune", "days": 3,}',
    '{"city": "Pune", "da',
]
for sample in samples:
    print(extract_json(sample))
```

Run it:

```bash
python parse.py
```

**You should see:**
1. `({'city': 'Pune', 'days': 3}, None)` for the sentence-wrapped sample.
2. The same dictionary for the code-fenced sample.
3. `(None, 'Invalid JSON: ...')` for the trailing comma. The `msg` is likely `Expecting property name enclosed in double quotes`, with a line and column. Read your own output and note the column.
4. `(None, 'No JSON object found. ...')` for the cut-off text, because it has no closing brace.

**Why:** `find` and `rfind` cut away prose and fences on both sides. `json.loads` does the real parsing. `JSONDecodeError` carries `msg`, `lineno` and `colno`, so the message tells the model where the fault is. The function returns a pair and never raises, so the caller chooses the next move: send the error back to the model, retry once, or give up. Say which you would choose and why.

**Try this.** Add a fifth sample: `'Note {braces} here: {"a": 1}'`. Run it. You should see an error, not the data, because the first `{` is in the prose. That is the known limit of this approach. Say it out loud as a limitation, not a surprise.

---

## Step 7 — Fix the broken loop (the interview task)

**Do this.** Create `broken.py`. It reuses `MODEL` and `run_tool` from `loop.py`.

```python
from fake import Block, FakeClient, reply
from loop import MODEL, run_tool

def run_agent_broken(client, tool_defs, task):
    messages = [{"role": "user", "content": task}]
    while True:
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=tool_defs, messages=messages)
        if response.stop_reason == "end_turn":
            return response.content[0].text
        block = next(b for b in response.content if b.type == "tool_use")
        result = run_tool(block.name, block.input)
        messages.append({"role": "assistant", "content": [
            {"type": "text", "text": "Here is the result:"},
            {"type": "tool_result", "tool_use_id": block.name, "content": str(result)},
        ]})

def use(i, name, **inp):
    return Block(type="tool_use", id=i, name=name, input=inp)

# Run 1: a clean script. It "works" on the fake.
c1 = FakeClient([reply("tool_use", use("t1", "add", a=2, b=3)),
                 reply("end_turn", Block(type="text", text="The sum is 5."))])
print(run_agent_broken(c1, [], "Add 2 and 3"))
print(c1.messages.last_messages)

# Run 2: an unknown tool.
c2 = FakeClient([reply("tool_use", use("t1", "nope")),
                 reply("end_turn", Block(type="text", text="done"))])
try:
    print(run_agent_broken(c2, [], "x"))
except Exception as exc:
    print("run 2 raised:", type(exc).__name__, exc)

# Run 3: a reply cut off at max_tokens.
c3 = FakeClient([reply("max_tokens", Block(type="text", text="par"))])
try:
    print(run_agent_broken(c3, [], "x"))
except BaseException as exc:
    print("run 3 raised:", type(exc).__name__)
```

Run it.

**You should see:**
- Run 1 prints `The sum is 5.`, so it looks fine. Then it prints the message list. Read it. The last message has role `assistant`, it holds a text block before a `tool_result`, and the `tool_use_id` is `add`, not `t1`. The fake did not complain. The real API would return a 400.
- Run 2 prints `run 2 raised: ValueError Unknown tool 'nope'. ...`. The loop crashed and `is_error` was never set.
- Run 3 raises `StopIteration` (the `next(...)` found no `tool_use` block). A cut-off reply was treated as a tool call.

**Now fix it.** Set yourself a 5-minute timer first. Before you type, say your fixing order out loud (content team advice): first the shape of the two appended messages, then every block answered, then the exits.

Write your fixed version as `run_agent_fixed` in the same file and run the three runs against it. Compare it to `loop.py` when you are done.

**You should see:** run 1 still gives `The sum is 5.`, and the last message is now a `user` message with one `tool_result` whose `tool_use_id` is `t1`. Run 2 finishes without raising, and the last message holds a `tool_result` with `is_error` true. Run 3 returns a `max_tokens` outcome and does not call the model again.

**Why:** the lesson lists eight faults in this function: no cap, exit only on `end_turn`, only the first `tool_use` handled, no `try`/`except`, the assistant `content` never appended, results appended with the wrong role, text before the `tool_result`, and `tool_use_id` set to the name. Count how many you found. Which ones could the fake never reveal? (The four about message shape: they need you to read `last_messages`.)

---

## Step 8 — Write the loop from memory, against a timer

**Do this.** Close `loop.py`. In a new file `memory.py`, with a 10-minute timer running, write the agent loop again from memory. It must:
- handle several `tool_use` blocks in one reply,
- answer a failing tool with `is_error`,
- never run for ever,
- return the stop reason with the text.

Talk aloud as you type: one sentence before each block of code, saying what it is for and which rule it follows. Then test it with the two scripts from steps 2 and 3. If you want a partner, explain it to one.

**You should see:** the same outputs as steps 2 and 3. If you ran out of time, note which part you forgot (usually the order of the two appends, or the `is_error` branch) and repeat the step tomorrow.

**Why:** the lesson says the loop should be small enough to write from memory in about 10 minutes. That is content team advice, not from the docs, but it is a good yardstick. Coding in silence is a habit to drop, not a style.

---

## Step 9 — Retry done properly: jitter, `retry-after`, a time budget (added 2026-11, deepening)

This step builds lesson Sample 7 and adds the spend-cap rule from 3.9. Cost: none (fake errors, fake sleep, fake clock).

**Do this.** Create `retry2.py`.

```python
import asyncio, random, time

SPEND_CAP = "enforced_spend_limit_reached"
RETRYABLE_CODES = {408, 409, 429}

class Err(Exception):
    """Stand-in for an API error. Not the SDK's class."""
    def __init__(self, code, headers=None, error_code=None):
        super().__init__(f"HTTP {code}")
        self.status_code = code
        self.error_code = error_code      # stand-in for error.details.error_code
        self.response = type("R", (), {"headers": headers or {}})()

def retry_after_seconds(exc):
    headers = getattr(getattr(exc, "response", None), "headers", None) or {}
    value = headers.get("retry-after")
    try:
        return float(value) if value is not None else None
    except ValueError:
        return None          # the HTTP-date form is not parsed here

def is_retryable(exc):
    if getattr(exc, "error_code", None) == SPEND_CAP:
        return False         # a spend-cap 429 keeps failing until access resumes
    code = getattr(exc, "status_code", None)
    return code is not None and (code in RETRYABLE_CODES or code >= 500)

async def call_with_budget(call, is_retryable, *, max_attempts=4, base=0.5, cap=8.0,
                           budget=30.0, sleep=asyncio.sleep, now=time.monotonic,
                           rng=random.uniform):
    deadline = now() + budget
    for attempt in range(1, max_attempts + 1):
        try:
            return await call()
        except Exception as exc:
            if not is_retryable(exc) or attempt == max_attempts:
                raise
            delay = rng(0, min(cap, base * 2 ** (attempt - 1)))
            hinted = retry_after_seconds(exc)
            if hinted is not None:
                delay = max(hinted, delay)
            if now() + delay > deadline:
                raise                    # the wait would pass the budget
            await sleep(delay)
```

Create `try_retry2.py`.

```python
import asyncio
from retry2 import Err, call_with_budget, is_retryable, retry_after_seconds

async def run(outcomes, **kw):
    waits = []
    async def call():
        item = outcomes.pop(0)
        if isinstance(item, Exception):
            raise item
        return item
    async def fake_sleep(seconds):
        waits.append(seconds)
    try:
        result = await call_with_budget(call, is_retryable, sleep=fake_sleep,
                                        now=lambda: 0.0, rng=lambda lo, hi: hi, **kw)
        print("result:", result, "waits:", waits)
    except Exception as exc:
        print("raised:", exc, "waits:", waits, "calls left:", len(outcomes))

async def main():
    await run([Err(429, {"retry-after": "3"}), Err(500), "ok"])
    await run([Err(429, {"retry-after": "3"}), "ok"], budget=1.0)
    await run([Err(429, error_code="enforced_spend_limit_reached"), "ok"])
    await run([Err(503)] * 5, max_attempts=3)
    print(retry_after_seconds(Err(429, {"retry-after": "120"})),
          retry_after_seconds(Err(429, {"retry-after": "Wed, 21 Oct 2015 07:28:00 GMT"})),
          retry_after_seconds(Err(429)))

asyncio.run(main())
```

Run `python try_retry2.py`.

**You should see** (expectations, not measured):

```text
result: ok waits: [3.0, 1.0]
raised: HTTP 429 waits: [] calls left: 1
raised: HTTP 429 waits: [] calls left: 1
raised: HTTP 503 waits: [0.5, 1.0] calls left: 2
120.0 None None
```

**Why:**
- Line 1: the test passes `rng=lambda lo, hi: hi`, so jitter always picks the ceiling (0.5, then 1.0). The first 429 carries `retry-after: 3`, and `max(hinted, delay)` lifts the wait from 0.5 to 3.0. You never wait less than the server asked.
- Line 2: same first error, but `budget=1.0`. The wait of 3.0 would pass the deadline, so the function raises at once with no sleep. The check happens before the sleep, so it never starts a wait it cannot finish.
- Line 3: a spend-cap 429 is not retried. It has no `retry-after` and "keeps failing until access resumes". The first call is the only call. (In the real API the code is in `error.details.error_code`. Here `Err.error_code` is a stand-in.)
- Line 4: three attempts, two waits (0.5 and 1.0), then the last error is raised.
- Line 5: `120.0` for a seconds value, `None` for an HTTP-date value (not parsed here) and `None` when there is no header. A fully general version would parse the date as well.

**Say aloud:** why `sleep`, `now` and `rng` are parameters (a test runs instantly and deterministically), and why wrapping the SDK's own retries in this function would multiply attempts unless the SDK client uses `max_retries=0`.

**Try one change.** Pass `now=lambda: 0.0` and no clock advance, as above: the budget never "runs down" because the fake clock stays at 0. In the exercise you will use a clock that moves when the fake sleep is called. Say why that test is stronger.

---

## Step 10 — Idempotency keys: network retry versus model re-issue (added 2026-11, deepening)

**Do this.** Create `idem.py` (it needs `fake.py` from Step 1).

```python
from fake import Block

def key_by_id(block):
    return f"{block.id}:{sorted(block.input.items())}"

def key_by_args(block):
    return f"{block.name}:{sorted(block.input.items())}"

class Service:
    """Stand-in for a downstream service that honours an idempotency key."""
    def __init__(self):
        self.saved, self.executions = {}, 0
    def write(self, key, payload):
        if key not in self.saved:
            self.executions += 1
            self.saved[key] = f"wrote {payload}"
        return self.saved[key]        # a repeat gets the saved first response

args = {"path": "a.txt"}
first = Block(type="tool_use", id="t1", name="write_file", input=args)
network_retry = first                 # the same block sent a second time
model_reissue = Block(type="tool_use", id="t9", name="write_file", input=args)
for keyer in (key_by_id, key_by_args):
    svc = Service()
    for b in (first, network_retry, model_reissue):
        svc.write(keyer(b), "hello")
    print(keyer.__name__, svc.executions)
```

Run `python idem.py`.

**You should see:**

```text
key_by_id 2
key_by_args 1
```

**Why:**
- Three sends, one intended write. The `id`-based key treated the network retry as a repeat (same `id`) but the model's re-issue as new, because the docs say a re-issued call is "a new `tool_use` block" with a new `id`. So the file was written twice.
- The argument-based key stopped both. It would also block a deliberate second write of the same file. There is no free answer: say which you chose and why.
- `Service.write` is what makes this work. Your key does nothing unless the downstream service saves the first response and returns it on a repeat. The lesson found no idempotency header on the Claude Messages API, so none is used here. The pattern is modelled on Stripe's key mechanism.

**Check yourself:** a tool only reads data. Do you need a key? (No: reads are safe to repeat. The risk is in tools that create, send or pay.)

---

## Step 11 — A circuit breaker with a fake clock (added 2026-11, deepening)

**Do this.** Create `breaker.py`.

```python
import time

class CircuitOpen(Exception):
    pass

class Breaker:
    def __init__(self, threshold=2, reset_after=10.0, now=time.monotonic):
        self.threshold, self.reset_after, self.now = threshold, reset_after, now
        self.failures, self.opened_at = 0, None

    @property
    def state(self):
        if self.opened_at is None:
            return "closed"
        if self.now() - self.opened_at >= self.reset_after:
            return "half_open"
        return "open"

    async def call(self, fn):
        if self.state == "open":
            raise CircuitOpen("circuit open: failing fast")
        try:
            result = await fn()
        except Exception:
            self.failures += 1
            if self.state == "half_open" or self.failures >= self.threshold:
                self.opened_at = self.now()      # (re)start the timer
            raise
        self.failures, self.opened_at = 0, None  # success closes the circuit
        return result
```

Create `try_breaker.py`.

```python
import asyncio
from breaker import Breaker, CircuitOpen

def make():
    clock, up = [0.0], [False]
    async def fn():
        if not up[0]:
            raise RuntimeError("down")
        return "ok"
    return clock, up, fn, Breaker(now=lambda: clock[0])

async def attempt(b, fn):
    try:
        return await b.call(fn)
    except Exception as exc:
        return type(exc).__name__

async def main():
    print("-- scenario 1: the service recovers")
    clock, up, fn, b = make()
    for _ in range(3):
        print(await attempt(b, fn), b.state)
    clock[0], up[0] = 10.0, True
    print(b.state, await attempt(b, fn), b.state)

    print("-- scenario 2: the probe fails")
    clock, up, fn, b = make()
    await attempt(b, fn)
    await attempt(b, fn)
    clock[0] = 10.0
    print(b.state, await attempt(b, fn), b.state)
    clock[0] = 19.0
    print(b.state, await attempt(b, fn), b.state)

    print("-- scenario 3: two rare failures, far apart")
    clock, up, fn, b = make()
    print(await attempt(b, fn), b.state)
    clock[0] = 100000.0
    print(await attempt(b, fn), b.state)

asyncio.run(main())
```

Run `python try_breaker.py`.

**You should see** (expectations, not measured):

```text
-- scenario 1: the service recovers
RuntimeError closed
RuntimeError open
CircuitOpen open
half_open ok closed
-- scenario 2: the probe fails
half_open RuntimeError open
open CircuitOpen open
-- scenario 3: two rare failures, far apart
RuntimeError closed
RuntimeError open
```

**Why:**
- Scenario 1: two failures reach the threshold of 2, so the breaker opens. The third call never reaches the service: `CircuitOpen` is raised at once ("fails immediately"). After the timer (10 s on the fake clock) the state reads `half_open`, a call goes through, succeeds, and the breaker closes.
- Scenario 2: in Half-Open a failure reopens the circuit and restarts the timer, so at 19.0 (only 9 s later) it is open again and fails fast.
- Scenario 3 shows a gap from lesson 3.11: the failure counter never resets over time, so two failures 100,000 seconds apart still open the breaker. The Azure pattern says the Closed counter "is time based" and resets at intervals.

**Say aloud** the three things this sample leaves out (the counter does not reset, Half-Open lets every concurrent caller through rather than one probe, and every exception counts, not only retryable ones). Then pick one and describe the fix.

---

## Step 12 — A token bucket with a fake clock (added 2026-11, deepening)

**Do this.** Create `bucket.py`.

```python
import asyncio, time

class TokenBucket:
    def __init__(self, capacity, rate, now=time.monotonic, sleep=asyncio.sleep):
        self.capacity, self.rate, self.now, self.sleep = capacity, rate, now, sleep
        self.tokens, self.last = float(capacity), now()

    def _refill(self):
        t = self.now()
        self.tokens = min(self.capacity, self.tokens + (t - self.last) * self.rate)
        self.last = t

    def try_acquire(self):
        self._refill()
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False

    async def acquire(self):
        while not self.try_acquire():
            await self.sleep((1 - self.tokens) / self.rate)
```

Create `try_bucket.py`.

```python
import asyncio
from bucket import TokenBucket

clock = [0.0]
bucket = TokenBucket(capacity=2, rate=1.0, now=lambda: clock[0])
got = [bucket.try_acquire() for _ in range(3)]
clock[0] = 1.0
got.append(bucket.try_acquire())
print(got)

async def main():
    clock, waits = [0.0], []
    async def fake_sleep(seconds):
        waits.append(seconds)
        clock[0] += seconds              # the fake sleep moves the fake clock
    b = TokenBucket(capacity=1, rate=2.0, now=lambda: clock[0], sleep=fake_sleep)
    for _ in range(3):
        await b.acquire()
    print(waits, clock[0])

asyncio.run(main())
```

Run `python try_bucket.py`.

**You should see** (expectations, not measured):

```text
[True, True, False, True]
[0.5, 0.5] 1.0
```

**Why:**
- A burst of `capacity` (2) calls goes straight through, the third is refused, and one second later one token has been earned, so the fourth passes. That is "continuously replenished up to your maximum limit". It also shows why a limit of 60 per minute (about 1 per second) can still give a 429 on a short burst.
- In the second part the bucket holds 1 token and earns 2 per second. The first `acquire` is free. The second finds 0 tokens and sleeps `(1 - 0) / 2 = 0.5` s. The third does the same. Total fake time: 1.0 s.
- Because `sleep` and `now` are injected, the whole test takes no real time.

**Say aloud:** a semaphore limits how many calls are in flight; a token bucket limits how many calls start per second. A client may need both. (Content team conclusion.)

---

## Step 13 — Worker pool and `asyncio.wait` (added 2026-11, deepening)

### 13a. A pool that cannot hang `join()`

**Do this.** Create `pool.py`.

```python
import asyncio

async def worker(queue, results, handle):
    while True:
        item = await queue.get()
        try:
            results.append(await handle(item))
        except Exception as exc:
            results.append(exc)          # keep the failure; do not lose the item
        finally:
            queue.task_done()            # always runs, so join() cannot hang

async def run_pool(items, handle, workers=3, maxsize=5):
    queue, results = asyncio.Queue(maxsize=maxsize), []
    tasks = [asyncio.create_task(worker(queue, results, handle))
             for _ in range(workers)]
    for item in items:
        await queue.put(item)            # blocks when full: back-pressure
    await queue.join()
    for t in tasks:
        t.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    return results

async def naive_worker(queue, results, handle):
    # the shape of the official sample: no try / finally
    while True:
        item = await queue.get()
        results.append(await handle(item))
        queue.task_done()

async def run_naive(items, handle, workers=3):
    queue, results = asyncio.Queue(), []
    tasks = [asyncio.create_task(naive_worker(queue, results, handle))
             for _ in range(workers)]
    for item in items:
        await queue.put(item)
    try:
        await asyncio.wait_for(queue.join(), timeout=1)
        print("naive pool: finished")
    except TimeoutError:
        print("naive pool: join() still waiting after 1 s")
    for t in tasks:
        t.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    return sorted(results)

async def handle(n):
    await asyncio.sleep(0.05)
    if n == 3:
        raise ValueError("bad 3")
    return n * n

async def main():
    results = await run_pool(range(1, 6), handle)
    print(len(results), sum(isinstance(r, Exception) for r in results))
    print(await run_naive(range(1, 6), handle))

asyncio.run(main())
```

Run `python pool.py`.

**You should see** (expectations, not measured):

```text
5 1
naive pool: join() still waiting after 1 s
[1, 4, 16, 25]
```

**Why:**
- The safe pool returns five results, one of them the `ValueError`. `finally: queue.task_done()` always runs, so the unfinished count reaches zero and `join()` returns.
- In the naive pool, item 3 raises inside the worker. The worker task dies before `task_done()`, the count stays at 1, and `join()` waits for ever. The `wait_for` timeout is only there so that the lab ends. This is an observation about the official sample's shape, not something the docs page says. The four good results are still there.
- `Queue(maxsize=5)` makes `put` wait when five items are queued: back-pressure.
- Shutdown order: stop producing, `await queue.join()`, cancel the workers, `gather(..., return_exceptions=True)`. Before Python 3.13 there is no `Queue.shutdown()`.
- Results are in finish order, not input order. The exercise (Part B) asks you to fix that.

### 13b. First result wins, and results in finish order

**Do this.** Create `waiting.py`.

```python
import asyncio

async def fast():
    await asyncio.sleep(0.1)
    return "fast"

async def slow():
    await asyncio.sleep(5)
    return "slow"

async def first_wins():
    tasks = [asyncio.create_task(fast()), asyncio.create_task(slow())]
    done, pending = await asyncio.wait(
        tasks, timeout=2, return_when=asyncio.FIRST_COMPLETED)
    for t in pending:
        t.cancel()                       # wait() never cancels for you
    await asyncio.gather(*pending, return_exceptions=True)
    print([t.result() for t in done], len(pending))

async def in_finish_order():
    tasks = [asyncio.create_task(fast()), asyncio.create_task(slow())]
    try:
        for coro in asyncio.as_completed(tasks, timeout=1):
            print(await coro)
    except TimeoutError:
        print("timed out; slow still running:", not tasks[1].done())
    tasks[1].cancel()                    # as_completed does not cancel for you
    await asyncio.gather(tasks[1], return_exceptions=True)

async def main():
    await first_wins()
    await in_finish_order()

asyncio.run(main())
```

Run `python waiting.py`.

**You should see** (expectations, not measured):

```text
['fast'] 1
fast
timed out; slow still running: True
```

**Why:**
- `wait` returns two sets, `(done, pending)`, and does not raise `TimeoutError`. With `FIRST_COMPLETED` it returned as soon as `fast` finished. `slow` was left running until you cancelled it.
- `as_completed` gave `fast` first. At the 1 s timeout it raised `TimeoutError` and left `slow` running ("continue to run"). The plain-iterator form used here works on older Python versions. The async-iterator form needs 3.13.
- Both use `create_task` first: bare coroutines are not allowed in `wait()` since 3.11.

---

## Step 14 — Rebuild a streamed tool call from events (added 2026-11, deepening)

**Do this.** Create `stream_lab.py`.

```python
import json

def assemble(events):
    blocks, stop_reason, finished = {}, None, False
    for ev in events:
        kind = ev["type"]
        if kind == "content_block_start":
            blocks[ev["index"]] = {"block": dict(ev["content_block"]), "json": ""}
        elif kind == "content_block_delta":
            slot, delta = blocks[ev["index"]], ev["delta"]
            if delta["type"] == "input_json_delta":
                slot["json"] += delta["partial_json"]
            elif delta["type"] == "text_delta":
                slot["block"]["text"] += delta["text"]
        elif kind == "content_block_stop":
            slot = blocks[ev["index"]]
            if slot["block"]["type"] == "tool_use":
                slot["block"]["input"] = json.loads(slot["json"] or "{}")
        elif kind == "message_delta":
            stop_reason = ev["delta"].get("stop_reason")
        elif kind == "message_stop":
            finished = True
    if not finished:
        raise ConnectionError("stream ended without message_stop")
    return [blocks[i]["block"] for i in sorted(blocks)], stop_reason

events = [
    {"type": "content_block_start", "index": 0,
     "content_block": {"type": "tool_use", "id": "t1", "name": "get_weather", "input": {}}},
    {"type": "content_block_delta", "index": 0,
     "delta": {"type": "input_json_delta", "partial_json": "{\"location\": \"San Fra"}},
    {"type": "content_block_delta", "index": 0,
     "delta": {"type": "input_json_delta", "partial_json": "ncisco\"}"}},
    {"type": "content_block_stop", "index": 0},
    {"type": "message_delta", "delta": {"stop_reason": "tool_use"}},
    {"type": "message_stop"},
]

print(assemble(events))
try:
    assemble(events[:-1])
except ConnectionError as exc:
    print("ConnectionError:", exc)
try:
    json.loads('{"location": "San Fra')
except json.JSONDecodeError as exc:
    print("naive parse:", exc.msg)
```

Run `python stream_lab.py`.

**You should see** (expectations, not measured):

```text
([{'type': 'tool_use', 'id': 't1', 'name': 'get_weather', 'input': {'location': 'San Francisco'}}], 'tool_use')
ConnectionError: stream ended without message_stop
naive parse: Unterminated string starting at
```

**Why:**
- The two `partial_json` pieces are only joined, never parsed one by one. The first piece alone is not valid JSON (the third line shows the error you would get by parsing it). The parse happens once, at `content_block_stop`. The final `input` is an object.
- Dropping `message_stop` simulates a dropped connection. No error event is sent in that case, so a stream with no `message_stop` is treated as failed, and the half-built block is never returned.
- Not verified: the exact dictionary shapes of `content_block_start` (the `content_block` key) and `message_delta` (the `delta` key). The lesson took the event names and delta fields from the streaming docs, but not the full payloads. Compare with a real stream before relying on them.
- An error event (`event: error`, for example `overloaded_error`) is a different failure: the SDK surfaces it as `anthropic.APIStatusError`, you check `e.type`, and the SDK does not retry it. This offline sample does not cover that case. Part C of the exercise does.

---

## Step 15 — Validate tool input, trim history, find every JSON object (added 2026-11, deepening)

**Do this.** Create `checks.py`.

```python
import json

SCHEMAS = {"plan_trip": {"city": str, "days": int}}   # field -> required type

def validate(name, tool_input):
    """Return None if fine, else an error message for the model."""
    if name not in SCHEMAS:
        return f"Unknown tool '{name}'. Available tools: {sorted(SCHEMAS)}"
    for field, kind in SCHEMAS[name].items():
        if field not in tool_input:
            return f"Error: Missing required '{field}' parameter"
        if not isinstance(tool_input[field], kind):
            return f"Error: '{field}' must be {kind.__name__}"
    if name == "plan_trip" and not 1 <= tool_input["days"] <= 14:
        return "Error: 'days' must be between 1 and 14"
    return None

def trim_history(messages, max_turns=3):
    """Keep the first user message and the last max_turns assistant/user pairs."""
    first, rest = messages[0], messages[1:]
    keep = rest[-2 * max_turns:] if max_turns > 0 else []
    while keep and keep[0]["role"] != "assistant":
        keep = keep[1:]                  # never start on an orphaned tool_result
    return [first] + keep

DECODER = json.JSONDecoder()

def extract_all(text):
    """Return every JSON object found in text, in order."""
    found, pos = [], 0
    while True:
        start = text.find("{", pos)
        if start == -1:
            return found
        try:
            obj, used = DECODER.raw_decode(text[start:])
            found.append(obj)
            pos = start + used           # continue after this document
        except ValueError:               # JSONDecodeError is a ValueError
            pos = start + 1              # that brace was not JSON; try the next

print(validate("plan_trip", {"city": "Pune", "days": 3}))
print(validate("plan_trip", {"city": "Pune", "days": 30}))
print(validate("plan_trip", {"city": "Pune"}))
print(validate("book_flight", {}))

history = [{"role": "user", "content": "task"}]
for i in range(4):
    history += [{"role": "assistant", "content": f"tool_use {i}"},
                {"role": "user", "content": f"tool_result {i}"}]
print([m["role"] for m in trim_history(history, 2)])
print(len(trim_history(history, 0)))
print(len([1, 2, 3][-0:]))

for sample in ['Note {braces} here: {"a": 1}',
               'Two: {"x": 1} and {"y": [1, 2]} done',
               '{"a": 1, "b":']:
    print(extract_all(sample))
```

Run `python checks.py`.

**You should see** (expectations, not measured):

```text
None
Error: 'days' must be between 1 and 14
Error: Missing required 'days' parameter
Unknown tool 'book_flight'. Available tools: ['plan_trip']
['user', 'assistant', 'user', 'assistant', 'user']
1
3
[{'a': 1}]
[{'x': 1}, {'y': [1, 2]}]
[]
```

**Why:**
- `validate` returns a message, so the loop can put it straight into an `is_error: true` result. The range rule (1 to 14 days) is the kind that strict mode's schema subset cannot express (`minimum` and `maximum` are not supported), so it stays in your code. Each message names the bad field so the model can fix the call.
- `trim_history` keeps an even number of messages from the end, so a `tool_use` message and its `tool_result` message are never split. The `max_turns > 0` guard exists because `rest[-0:]` is the whole list: the line printing `3` shows the trap.
- `extract_all` skips the prose brace in `{braces}` (a `ValueError`, so it moves on one character), finds the real object, and ignores text after it. The cut-off object gives `[]`, which is why the `stop_reason == "max_tokens"` check must come first. What `raw_decode` raises is not documented on the page the lesson read, so the code catches `ValueError`, the documented parent of `JSONDecodeError`. Check in an interpreter what it actually raises.

**Say aloud:** the cost of trimming (the model loses early tool results) and a Big-O sentence for `trim_history`.

---

## Step 16 — Fast tests with `AsyncMock` and `parametrize` (added 2026-11, deepening)

This step needs two third-party packages, `pytest` and `pytest-asyncio`. They are free. The lesson did not read their install instructions or versions, so open the pytest and pytest-asyncio pages in `resources.md` first and install as they say (the usual form is `pip install pytest pytest-asyncio`). Do this inside the virtual environment from Step 0. Still no API key and no charge.

**Do this.**

1. Open `retry.py` from Step 5 and indent its last line under a main guard, so that importing the file does not run the demo.

   ```python
   if __name__ == "__main__":
       asyncio.run(main())
   ```

2. Create `test_retry.py`.

   ```python
   import pytest
   from unittest.mock import AsyncMock
   from retry import ApiError, call_with_retry, is_retryable

   @pytest.mark.parametrize("code, expected", [(429, True), (500, True), (400, False)])
   def test_is_retryable(code, expected):
       assert is_retryable(ApiError(code)) is expected

   @pytest.mark.asyncio
   async def test_retries_then_succeeds():
       outcomes = [ApiError(429), "ok"]
       def step():
           item = outcomes.pop(0)
           if isinstance(item, Exception):
               raise item
           return item
       call, sleep = AsyncMock(side_effect=step), AsyncMock()
       assert await call_with_retry(call, sleep=sleep) == "ok"
       assert call.await_count == 2
       sleep.assert_awaited_once_with(0.5)

   @pytest.mark.asyncio
   async def test_bad_request_is_not_retried():
       call, sleep = AsyncMock(side_effect=ApiError(400)), AsyncMock()
       with pytest.raises(ApiError):
           await call_with_retry(call, sleep=sleep)
       assert call.await_count == 1
       sleep.assert_not_awaited()
   ```

3. Run `pytest -q`.

**You should see** (expectation, not measured): 5 passed, in well under a second. The parametrized test counts as three, plus the two async tests.

**Why:**
- `parametrize` runs one test function once per row, so adding a case is one more tuple.
- `AsyncMock(side_effect=step)`: when the mock is awaited it calls `step`; a return value is the result and a raised exception is raised. `AsyncMock()` as `sleep` records the wait and returns at once, so no test waits.
- `await_count`, `assert_awaited_once_with(0.5)` and `assert_not_awaited()` check how often and with what. (The lesson's source read named the first two. Confirm `assert_not_awaited` works in your version.)
- In pytest-asyncio's default strict mode, an `async def` test needs `@pytest.mark.asyncio`.

**Try two changes, and write down what you see.**
1. Change `0.5` to `0.7` in the `assert_awaited_once_with` line. The test should fail. Read the failure text.
2. Remove `@pytest.mark.asyncio` from one async test. The lesson could not verify what pytest-asyncio does in strict mode when the marker is missing, so your observation is the answer. Put the marker back.

---

## Step 17 — A fixture that gives each test a fresh fake clock, then break it on purpose (added 2026-11, deepening)

This step builds lesson Sample 18 (see also lesson 3.18). It needs `pytest` and `pytest-asyncio`, installed as in Step 16. No API key, no charge.

**Do this.**

1. Copy lesson Sample 7 into `budget.py`. Delete its last line, `asyncio.run(main())`, so that importing the file does not run the demo.
2. Copy the `test_budget.py` of lesson Sample 18 into the same folder. Read the fixture before you run it. It is a plain `@pytest.fixture` with no `scope`, so the scope is the default, `function`.
3. Run `pytest -q test_budget.py`.

**You should see** (expectation, not measured): `2 passed`.

**Now break it.** Do each change, run `pytest -q test_budget.py`, and write down the result before you move on.

1. Shared state. In `test_budget.py`, add `CLOCK = FakeClock()` below the class. Change the fixture to:

   ```python
   @pytest.fixture(scope="module")
   def fake_clock():
       return CLOCK
   ```

   With `test_one_wait_is_recorded` first in the file, expect `test_clock_starts_fresh` to fail: the one object was shared, so its `sleeps` already holds `[0.5]` and its time is no longer `0.0`. Read the assertion text pytest prints.
2. Order dependence. Swap the two test functions in the file so that `test_clock_starts_fresh` comes first. Run again. Expect both to pass this time, even though the code is still wrong. Write one sentence on why a passing run does not prove the fixture is safe.
3. Restore. Remove `CLOCK` and `scope="module"`, build `FakeClock()` inside the fixture again, and run. Expect `2 passed` in either test order.

**Why:**
- A fixture is a function that builds what a test needs. A test asks for it by argument name. The default `function` scope builds a new value for every test, so nothing leaks between tests. ([pytest fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html))
- With `scope="module"` the docs say the value is "shared for all tests requesting it" (their wording for `session` scope). A stateful fake shared this way carries leftovers from one test into the next, so the result depends on test order. That reading of the scope facts is content team judgement, which is why you are asked to observe it yourself.
- The fixture is synchronous on purpose. In pytest-asyncio strict mode an `async def` fixture needs `@pytest_asyncio.fixture`. ([pytest-asyncio concepts](https://pytest-asyncio.readthedocs.io/en/stable/concepts.html))

**Say aloud:** when a wide scope is fine (costly setup that is read-only), and why a fake with a call counter is never that.

---

## Step 18 — Three generic warm-ups and a retry decorator (added 2026-11, deepening)

This step runs lesson Samples 17 and 19. Standard library only. No key, no charge.

### 18a. Generator, context manager, sliding window

**Do this.** Copy lesson Sample 17 into `warmups.py` and run `python warmups.py`.

**You should see** (expectation, not measured):

```text
[[1, 2], [3, 4], [5]]
[]
caught: ['risky finished in 0.0s']
['m2', 'm3', 'm4']
```

**Now the failure variants.** Append this to `warmups.py` and run it again.

```python
@contextmanager
def timer_no_finally(label, log):
    start = time.monotonic()
    yield
    log.append(f"{label} finished in {time.monotonic() - start:.1f}s")

log2 = []
try:
    with timer_no_finally("risky", log2):
        raise ValueError("boom")
except ValueError:
    print("caught:", log2)
```

**You should see** a last line of `caught: []`. The `ValueError` is thrown in at the `yield`, so the line after it never runs and the log stays empty. In the first version the same `with` block raised too, but the `finally` still wrote the log line.

Then do these three small changes and note what happens.

1. Call `chunks([1, 2, 3, 4, 5], 0)`. Decide what it should do, then see what it does. (`range(0, 5, 0)` raises `ValueError` in Python. Confirm it.)
2. Print `list(gen)` a third time. Still `[]`.
3. Change `maxlen=3` to `maxlen=0`, append four messages and print the window. Say what that tells you about `deque(maxlen=N)` and a bad `N`. (Observe; the lesson did not read that case.)

**Why:** a generator is used up after one pass. `@contextmanager` runs the code after `yield` as the exit, and an exception from the block arrives at the `yield`, so cleanup belongs in `finally`. A bounded `deque` drops the oldest item with no error. ([contextlib](https://docs.python.org/3/library/contextlib.html), [collections](https://docs.python.org/3/library/collections.html); the failure modes are content team judgement.)

### 18b. The retry decorator, with and without `functools.wraps`

**Do this.** Copy lesson Sample 19 into `retry_deco.py` and run `python retry_deco.py`.

**You should see** (expectation, not measured): `ok 3 flaky Fails twice, then works.`

Now delete the line `@functools.wraps(fn)` and run again.

**You should see:** `ok 3 wrapper None`. The decorated function now reports the wrapper's name, and its docstring is gone. That is what the docs mean by "the metadata of the returned function will reflect the wrapper definition rather than the original". ([functools](https://docs.python.org/3/library/functools.html)) Put the line back.

**Try two changes.**
1. Set `max_attempts=2` on `@retry`. The function fails twice, so the last `ConnectionError` should be re-raised out of `asyncio.run`. Confirm.
2. Change `retryable=(ConnectionError,)` to `retryable=(TimeoutError,)`. A `ConnectionError` is not retried now and escapes on the first call. Confirm that `len(calls)` would be 1.

**Say aloud:** why this decorator must not wrap a write tool without an idempotency key (Step 10), and what it lacks compared with Step 9 (jitter, `retry-after`, a deadline).

---

## Finish

1. Keep the files. Lab 16 (a full mock interview loop) and topic 16.3 reuse `fake.py` and the loop.
2. Leave the virtual environment with `deactivate`.
3. Answer the seven "Explain it back" questions in `lesson.md` section 9 aloud before you start `exercise.md`: questions 1 to 3 now, questions 4 to 6 after Steps 9 to 16, and question 7 (fixtures, generators, context managers, `deque`, `functools.wraps`) after Steps 17 and 18.

**Checklist — you have seen each of these with your own eyes**

- [ ] A fake client giving the same run every time, and an `IndexError` when the loop calls too often.
- [ ] A loop that answers a good call and a bad call in one reply.
- [ ] A capped run reporting `max_turns`, and `max_tokens` and `refusal` reported as not-finished.
- [ ] Three tool calls run together with one hung, one unknown, all answered, in about the time of the limit.
- [ ] A semaphore changing the run time.
- [ ] A retry that doubled its wait, one that did not retry a 400, and one that gave up after three attempts.
- [ ] JSON extracted from prose and from a code fence, and two failures turned into error messages.
- [ ] A broken loop that passes on the fake but has the wrong message shape in `last_messages`.

Added 2026-11 (deepening), Steps 9 to 18:

- [ ] A retry that raised a short wait to the `retry-after` value, refused to wait past its budget, and did not retry a spend-cap 429.
- [ ] An id-based idempotency key writing twice and an argument-based key writing once, and a reason to prefer each.
- [ ] A circuit breaker going closed, open, half-open, closed, and one reopening after a failed probe, and the "counter never resets" gap.
- [ ] A token bucket allowing a burst and then a steady rate, tested with a fake clock.
- [ ] A worker pool that finishes with one failed item, and the naive version whose `join()` never returns.
- [ ] `asyncio.wait` and `as_completed` leaving the slow task running until you cancelled it.
- [ ] A streamed tool call rebuilt from events, and a cut-off stream reported as a failure.
- [ ] Input validation with a range rule, trimming that keeps tool pairs whole, and JSON objects found in messy text.
- [ ] Five passing tests that never sleep, and your own notes on what a missing async marker does.
- [ ] A function-scope fixture giving each test a fresh fake clock (2 passed), then a module-scope shared clock making the second test fail, and your notes on what changed when you swapped the test order (Step 17).
- [ ] A generator that gave `[]` on its second pass, a `@contextmanager` without `try`/`finally` printing `caught: []`, and a `deque(maxlen=3)` dropping `m1` with no error (Step 18).
- [ ] A retry decorator printing `ok 3 flaky Fails twice, then works.` with `@functools.wraps`, and the changed name and docstring without it (Step 18).
