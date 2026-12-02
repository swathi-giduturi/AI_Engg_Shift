Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.6 Guided lab — count, cost, cache, compare

**What you build:** a token count, a cost function, and a before-and-after measurement of prompt caching on one long prompt. Then you break the cache on purpose in two ways, try automatic caching, and add a cost line to the 2.2 agent loop.

**Time:** about 75 to 100 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 1 to 3 are free: token counting is free, and the cost function makes no API call. Steps 4 to 9 make real message calls, and those cost money. The whole lab is about 20 to 25 calls on `claude-sonnet-5-5`. Most of them send a prompt of a few thousand tokens and ask for at most 200 output tokens. At the prices read on 2026-11-25 (input $2 and output $10 per million tokens), our estimate is roughly 10 to 25 US cents for the whole lab. That is an estimate, not a measurement: nobody on the content team ran the lab, and the token count of the lab's text is not known until you count it in step 1. Prices change, so check the pricing page listed in `resources.md` and watch the usage page of your account. There is no mock route for steps 4 to 9, because the purpose is to see real `usage` numbers. The exercise and the debug task do have a free offline route. Before you start, set a monthly spend limit in the Anthropic Console, or check whether your account lets you set one, so a mistake cannot cost more than you accept.

**Timing matters in this lab.** A cache entry lives for 5 minutes by default. Where a step says "run it again straight away", do that within 5 minutes.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. The `anthropic` package needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine. If you still have the virtual environment from the 2.2 lab, you may activate that one and skip the install.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the SDK.

   ```bash
   pip install anthropic
   ```

   The brief for this topic records package version 2.14.0.

4. Set the environment variable `ANTHROPIC_API_KEY` in your shell, the way you learned in topic 1.6. Do not write the key into any file in this folder, and do not paste it into code.

5. Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** a Python version of 3.10 or higher, an install that finishes without errors, and `key set`.

**Why:** `anthropic.Anthropic()` reads `ANTHROPIC_API_KEY` from the environment. Nothing in this lab needs the key in a file.

**Model ID.** The lab uses `claude-sonnet-5-5`, the same ID as the 2.2 lab. Its minimum cacheable length is 512 tokens. If the API says the model is unknown, pick a current ID from the docs, change the `MODEL` line, and look up that model's prices and caching minimum before you go on.

---

## Step 1 — Count before you send (free)

**Do this.** Create `common.py`. Every later step imports from it. Importing it makes no API call.

```python
"""Shared pieces for the 2.6 lab. Importing this file makes no API call."""
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-sonnet-5-5"

# A long, fixed text. Built the same way every run, so it is identical each time.
POLICY = "\n".join(
    f"Rule {i}: an order of type {i} needs manager approval above {i * 10} dollars."
    for i in range(1, 301)
)
SYSTEM_INTRO = "You answer questions about company policy. Use only the policy text."
QUESTION = "What is the approval limit for an order of type 7?"
```

Create `count.py`:

```python
from common import MODEL, POLICY, QUESTION, SYSTEM_INTRO, client

count = client.messages.count_tokens(
    model=MODEL,
    system=SYSTEM_INTRO + "\n" + POLICY,
    messages=[{"role": "user", "content": QUESTION}],
)
print(count.json())
```

Run it:

```bash
python count.py
```

**You should see:** one line shaped like `{"input_tokens": ...}` with a number in the thousands. We do not state the number, because nobody ran this. Write your number down in a file named `results.md`. You will need it in step 4.

Check it against the caching minimum: it must be well above 512. If it is not, make `range(1, 301)` larger before you continue.

**Why:** the count endpoint takes the same `model`, `system` and `messages` as a real call, but it generates nothing and bills nothing. It counts input only. It is an estimate: the docs say the real input count might differ by a small amount. The number depends on the model, so always count against the model ID you will send to.

---

## Step 2 — Show that the count ignores caching (free)

**Do this.** Add this to the end of `count.py` and run it again.

```python
def count_blocks(marked):
    policy_block = {"type": "text", "text": POLICY}
    if marked:
        policy_block["cache_control"] = {"type": "ephemeral"}
    result = client.messages.count_tokens(
        model=MODEL,
        system=[{"type": "text", "text": SYSTEM_INTRO}, policy_block],
        messages=[{"role": "user", "content": QUESTION}],
    )
    return result.input_tokens


question_only = client.messages.count_tokens(
    model=MODEL,
    messages=[{"role": "user", "content": QUESTION}],
).input_tokens

print("blocks, no marker:  ", count_blocks(False))
print("blocks, with marker:", count_blocks(True))
print("question only:      ", question_only)
```

**You should see:** three more lines. The first two numbers are the same. The third is small, a few tens of tokens at most. The two block counts may differ by a few tokens from the step 1 number, because step 1 sent the system prompt as one string and this step sends it as two blocks. We did not run it, so we cannot say by how much.

Write down `blocks, no marker` minus `question only`. That is your estimate of the size of the cacheable prefix. In step 5 you will compare it with `cache_creation_input_tokens`.

**Why:** you may put `cache_control` in a count request, but caching only occurs during actual message creation. So the count never tells you how much will be read from cache. That is lesson mistake 8. The only place to see cache results is `response.usage` on a real call.

If `result.input_tokens` raises an attribute error, print `result.json()` and read the field name from there.

---

## Step 3 — A cost function with a test (free)

**Do this.** Add this to the end of `common.py`.

```python
from types import SimpleNamespace

# USD per million tokens. Read from the pricing page on 2026-11-25. Re-check before use.
PRICES = {
    "claude-sonnet-5-5": {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00},
}


def cost_of(usage, prices):
    """Cost in USD of one call. Treats every cache write as a 5-minute write."""
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    total = (
        usage.input_tokens * prices["input"]
        + written * prices["write_5m"]
        + read * prices["read"]
        + usage.output_tokens * prices["output"]
    )
    return total / 1_000_000


# A check with made-up numbers: 5,000 read + 20 input + 200 output = $0.00254.
fake = SimpleNamespace(input_tokens=20, cache_creation_input_tokens=0,
                       cache_read_input_tokens=5000, output_tokens=200)
assert abs(cost_of(fake, PRICES[MODEL]) - 0.00254) < 1e-9

if __name__ == "__main__":
    print("cost_of check passed")
```

Run it:

```bash
python common.py
```

**You should see:** `cost_of check passed`.

Now break it once. Change `"read": 0.10` to `"read": 1.00` and run again.

**You should see:** an `AssertionError` traceback, and no "passed" line.

**Then restore** `"read": 0.10` and run once more to see the pass line again.

**Why:** the function multiplies each of the four usage fields by its own price and divides by one million. That is the formula in lesson 3.8. The prices sit in one dictionary with the date they were read, so there is one place to update. The `assert` is a tiny test: 5,000 x 0.10 + 20 x 2 + 200 x 10 = 2,540, and 2,540 / 1,000,000 = 0.00254. When you changed a price, the test caught it. Because the `assert` is at module level, it also runs every time another file imports `common`.

---

## Step 4 — One real call, and compare the count with real usage (paid, one call)

**Do this.** Create `one_call.py` and run it.

```python
from common import MODEL, POLICY, PRICES, QUESTION, SYSTEM_INTRO, client, cost_of

response = client.messages.create(
    model=MODEL,
    max_tokens=200,
    system=[{"type": "text", "text": SYSTEM_INTRO}, {"type": "text", "text": POLICY}],
    messages=[{"role": "user", "content": QUESTION}],
)
u = response.usage
print(u.model_dump_json())
total_input = u.input_tokens + (u.cache_creation_input_tokens or 0) + (u.cache_read_input_tokens or 0)
print("total input:", total_input)
print("cost USD:", f"{cost_of(u, PRICES[MODEL]):.6f}")
print("answer:", next((b.text for b in response.content if b.type == "text"), ""))
```

**You should see:**

- A JSON line with `input_tokens`, `output_tokens`, `cache_creation_input_tokens` and `cache_read_input_tokens`. Both cache fields are 0, because there is no `cache_control` anywhere in the request. The line may hold other fields too.
- `total input:` equal to `input_tokens`, and close to your `blocks, no marker` count from step 2. It may differ by a small amount.
- A cost of about one or two cents.
- An answer that gives 70 dollars (rule 7 says 7 x 10).

Write the count, the real total and the difference between them in `results.md`.

**Why:** this is the "before" picture. With no caching, the whole input is in `input_tokens`, so `input_tokens` happens to equal the total. The count from step 2 was an estimate of this number. The docs say the two may differ by a small amount, and that you are not billed for system-added tokens.

---

## Step 5 — Measure before and after (paid, four calls, then two more)

**Do this.** Create `measure.py`.

```python
import sys

from common import MODEL, POLICY, PRICES, QUESTION, SYSTEM_INTRO, client, cost_of


def ask(cached):
    policy_block = {"type": "text", "text": POLICY}
    if cached:
        policy_block["cache_control"] = {"type": "ephemeral"}
    response = client.messages.create(
        model=MODEL,
        max_tokens=200,
        system=[{"type": "text", "text": SYSTEM_INTRO}, policy_block],
        messages=[{"role": "user", "content": QUESTION}],
    )
    return response.usage


runs = [("no cache, call 1", False), ("no cache, call 2", False),
        ("cache, call 1", True), ("cache, call 2", True)]
if sys.argv[1:] == ["cached"]:
    runs = runs[2:]  # only the two cached calls, to save money in later steps

print("label | input | cache write | cache read | output | cost USD")
for label, cached in runs:
    u = ask(cached)
    print(label, "|", u.input_tokens, "|", u.cache_creation_input_tokens, "|",
          u.cache_read_input_tokens, "|", u.output_tokens, "|",
          f"{cost_of(u, PRICES[MODEL]):.6f}")
```

Run all four calls:

```bash
python measure.py
```

**You should see:** a table with four rows. Check each row against this.

| Row | input | cache write | cache read | cost |
|---|---|---|---|---|
| no cache, call 1 and 2 | the whole input, thousands | 0 | 0 | about the same as step 4 |
| cache, call 1 | small: the question only | above 0, close to your prefix estimate from step 2 | 0 | usually the highest of the four (output length varies a little between calls) |
| cache, call 2 | small | 0 | above 0, equal to call 1's write | far lower than the others |

For every row, add input + cache write + cache read. The four totals should be the same, or within a few tokens.

Copy the table into `results.md`.

**Now run only the cached calls again, straight away** (within 5 minutes):

```bash
python measure.py cached
```

**You should see:** this time both rows show a cache read and no cache write. "cache, call 1" is no longer a write.

**Why:**

- The `cache_control` on the policy block is an explicit breakpoint. Everything up to and including that block is the prefix. The question comes after it, so it stays in `input_tokens` at the normal price.
- The first cached call found no entry and wrote one. A write costs 1.25 times the base input price, so that call cost more than an uncached call. This is lesson mistake 7: do not judge caching from the first call.
- The second cached call found the entry and read it, at a fraction of the input price.
- On the second run of the script the entry was still alive, so even the first call was a read. Each use restarts the 5 minutes at no cost.
- `input_tokens` on the cached rows is tiny. It is not the total input. Total input is the three input fields added together. This is lesson mistake 1.

If both cache fields are 0 on the cached rows, the prefix was below the minimum or it did not match. Steps 6 and 7 show you each cause on purpose.

---

## Step 6 — Break it: a prefix that is too short (paid, two very small calls)

**Do this.** In `common.py`, change `range(1, 301)` to `range(1, 6)`. Then run:

```bash
python count.py
python measure.py cached
```

**You should see:** a count well below 512. Then two rows where cache write and cache read are both 0. There is no error and no warning. The answers would still be correct.

**Why:** a prompt below the model's minimum is processed without caching, and no error is returned. The only sign is in `usage`. This is lesson mistake 2. The count from `count.py` is how you find the cause: compare it with the minimum for your model.

**Then restore** `range(1, 301)` and run `python count.py` to confirm the count is back to your step 1 number.

---

## Step 7 — Break it: something changes at the start of the prefix (paid, four calls)

**Do this.** In `measure.py`, add `import time` at the top. Then change the `system=` line in `ask` so that the first block starts with a timestamp:

```python
        system=[{"type": "text", "text": f"Request time: {time.time()}. " + SYSTEM_INTRO},
                policy_block],
```

Run:

```bash
python measure.py cached
```

**You should see:** both rows show a cache write above 0 and a cache read of 0. Both calls cost about as much as the most expensive row in step 5.

**Why:** a cache hit needs an exact match of all content up to the breakpoint. The timestamp is different on every call and it sits at the very start, so no prefix ever matches. Every call is a write at 1.25 times the input price. Caching is now making this script more expensive than no caching at all. This is lesson mistake 3.

**Now move the changing part after the breakpoint.** Restore the `system=` line:

```python
        system=[{"type": "text", "text": SYSTEM_INTRO}, policy_block],
```

and change the `messages=` line to carry the timestamp:

```python
        messages=[{"role": "user",
                   "content": QUESTION + f" (Request time: {time.time()})"}],
```

Run `python measure.py cached` again.

**You should see:** cache reads again. If the step 5 entry is still alive (less than 5 minutes since it was last used), both rows are reads. If not, the first row is a write and the second a read.

**Why:** the stable content is first and the changing content is last. The prefix up to the breakpoint is identical again, so it matches. The timestamp is now part of `input_tokens`, which was never cached anyway.

**Then restore** the original `messages=` line (`"content": QUESTION`) and remove `import time`.

---

## Step 8 — Automatic caching (Emerging; paid, two calls)

**Do this.** Create `auto.py` and run it.

```python
from common import MODEL, POLICY, PRICES, QUESTION, SYSTEM_INTRO, client, cost_of

print("label | input | cache write | cache read | output | cost USD")
for label in ("auto, call 1", "auto, call 2"):
    response = client.messages.create(
        model=MODEL,
        max_tokens=200,
        cache_control={"type": "ephemeral"},  # one top-level field, no marker on any block
        system=[{"type": "text", "text": SYSTEM_INTRO}, {"type": "text", "text": POLICY}],
        messages=[{"role": "user", "content": QUESTION}],
    )
    u = response.usage
    print(label, "|", u.input_tokens, "|", u.cache_creation_input_tokens, "|",
          u.cache_read_input_tokens, "|", u.output_tokens, "|",
          f"{cost_of(u, PRICES[MODEL]):.6f}")
```

**You should see:** call 2 shows a cache read above 0. Call 1 shows a cache write, or a cache read if an entry from the earlier steps is still alive, or some of each. `input_tokens` is very small on both.

**Why:** one top-level `cache_control` turns on automatic caching. The system puts one breakpoint on the last cacheable block and moves it forward as a conversation grows. Here the last block is the question, so the prefix now includes the question. You did not mark any block yourself.

**If this step fails with a Python `TypeError` about an unexpected argument:** the brief did not confirm that the SDK accepts a top-level `cache_control` argument. Check the prompt-caching page in `resources.md` for the current form, note the result in `results.md`, and carry on with explicit breakpoints.

**Remember:** automatic caching is not supported on Amazon Bedrock. There it returns a 400 error and you use explicit breakpoints.

---

## Step 9 — Caching and a cost line in the 2.2 agent loop (paid, two short agent runs)

This step uses the calendar agent from the 2.2 lab. The file below is complete, so you do not need your own 2.2 file. If you have it, compare the two. Changes from 2.2: the loop variable is named `turn`, each turn prints its usage and adds to a running cost, the loop uses `break` on a final answer, and the model call has `cache_control`, which you can switch off with the environment variable `USE_CACHE=0` (step 9c). The turn-cap check after the loop is kept.

**Do this.** Create `agent_cost.py`.

```python
import json
import os

from common import MODEL, PRICES, client, cost_of

# Caching is on unless you run:  USE_CACHE=0 python agent_cost.py
USE_CACHE = os.environ.get("USE_CACHE", "1") != "0"
CACHE_ARGS = {"cache_control": {"type": "ephemeral"}} if USE_CACHE else {}
print("caching:", "on" if USE_CACHE else "off")

tools = [
    {
        "name": "create_calendar_event",
        "description": "Create a calendar event with a title, a start and an end.",
        "input_schema": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "start": {"type": "string", "format": "date-time"},
                "end": {"type": "string", "format": "date-time"},
            },
            "required": ["title", "start", "end"],
        },
    },
    {
        "name": "list_calendar_events",
        "description": "List existing calendar events.",
        "input_schema": {"type": "object", "properties": {}},
    },
]


def run_tool(name, tool_input):
    if name == "create_calendar_event":
        return {"event_id": "evt_123", "status": "created", "title": tool_input["title"]}
    if name == "list_calendar_events":
        return {"events": [{"title": "Existing meeting", "start": "14:00", "end": "15:00"}]}
    raise ValueError(f"Unknown tool: {name}")


TASK = ("Today is 2026-11-25. Add a 15-minute standup at 9am tomorrow "
        "unless I have a clash.")
messages = [{"role": "user", "content": TASK}]
MAX_TURNS = 10

count = client.messages.count_tokens(model=MODEL, tools=tools, messages=messages)
print("count before turn 0:", count.input_tokens)

run_cost = 0.0
for turn in range(MAX_TURNS):
    response = client.messages.create(
        model=MODEL, max_tokens=1024, tools=tools, messages=messages,
        **CACHE_ARGS,  # automatic caching (Emerging), or nothing when USE_CACHE=0
    )
    u = response.usage
    run_cost += cost_of(u, PRICES[MODEL])
    print(f"turn {turn}: input={u.input_tokens} write={u.cache_creation_input_tokens} "
          f"read={u.cache_read_input_tokens} output={u.output_tokens}")
    if response.stop_reason != "tool_use":
        break
    tool_results = []
    for block in response.content:
        if block.type == "tool_use":
            try:
                result = run_tool(block.name, block.input)
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": json.dumps(result)})
            except Exception as exc:
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": str(exc), "is_error": True})
    messages.append({"role": "assistant", "content": response.content})
    messages.append({"role": "user", "content": tool_results})

if response.stop_reason == "tool_use":
    print(f"Stopped after {MAX_TURNS} turns without a final answer.")
    print(f"Cost of this run: ${run_cost:.6f}")
    raise SystemExit(1)

print("stop_reason:", response.stop_reason)
print(next((b.text for b in response.content if b.type == "text"), ""))
print(f"Cost of this run: ${run_cost:.6f}")
```

If step 8 failed with a `TypeError`, this file will fail the same way. In that case read the step and its "Why", and come back to it after you have checked the docs.

### 9a — Run it as it is

```bash
python agent_cost.py
```

**You should see:** a count, then one `turn N:` line per model call (usually 2 to 4), a final `stop_reason: end_turn`, an answer, and a cost for the run.

Look at the count first. This prompt is two short tool definitions and a one-sentence task. The count may be below 512 or only a little above it. If it is below 512, turn 0 shows `write=0 read=0` and no error. Later turns may start to show writes once the conversation has grown past the minimum. Write down what you see.

**Why:** the minimum applies here too. Zeros with no error are the correct behaviour for a short prompt, not a bug. Notice also that the count is larger than the task text alone. Tool definitions count as input tokens, and so does a hidden tool-use system prompt (286 tokens on Sonnet 5.5 with `tool_choice` of `auto`).

### 9b — Add a long, stable system prompt

Add this above the `count = ...` line:

```python
HOUSE_RULES = "You manage a calendar. Follow these house rules.\n" + "\n".join(
    f"Rule {i}: a meeting of kind {i} may last at most {i * 5} minutes and needs {i % 4} reminders."
    for i in range(1, 81)
)
```

Add `system=HOUSE_RULES,` to **both** calls: the `count_tokens` call and the `messages.create` call. Run it again.

**You should see:** a count clearly above 512, and then a pattern like this. Your numbers will differ.

| Turn | write | read | input |
|---|---|---|---|
| 0 | large: tools, system and the task | 0 | very small |
| 1 | small: the new assistant and tool-result turns | large: about what turn 0 wrote | very small |
| 2 and later | small | larger each turn | very small |

The last line shows the cost of the whole run. Run the script a second time straight away. Turn 0 should now be a read.

Copy both runs into `results.md`.

**Why:**

- The agent loop resends `tools`, `system` and the whole `messages` list on every turn. Without caching you pay full price for all of it each time.
- Automatic caching puts the breakpoint on the last block and moves it forward each turn. On each later turn the conversation up to the previous turn is read from cache, and only the newly added turns are written.
- `run_cost` adds the cost of every model call. An agent run is several calls, so cost per run is the sum, not the cost of the last call.
- `tools` is the same list object on every call, and `HOUSE_RULES` is built once. Tools come first in the cache order, so any change to them between turns would invalidate everything after them.

### 9c — Before and after on the same agent run (paid, two more agent runs)

This is the agent-run version of the before and after from step 5. Keep the 9b file as it is (with `HOUSE_RULES`). Only the switch changes.

1. Run it with caching off:

   ```bash
   USE_CACHE=0 python agent_cost.py
   ```

2. Straight away (within 5 minutes), run it with caching on:

   ```bash
   python agent_cost.py
   ```

   Because the 9b runs may still be alive in the cache, turn 0 of this run may be a read and not a write. If you want a cold "after" run, wait more than 5 minutes after your last cached run before step 1, and then do step 1 and step 2 in quick succession. Note in `results.md` which case you had.

3. Copy both runs into `results.md`: every `turn N:` line and the `Cost of this run:` line. Put them side by side, labelled "no caching" and "caching".

**You should see:**

- With `USE_CACHE=0`: `caching: off`, and on every turn `write=0 read=0`, with `input` growing as the conversation grows. The run cost is the highest you have seen for this task.
- With caching on: `caching: on`, a read on turns after the first (and maybe on turn 0), and a very small `input`.
- The number of turns is usually the same in both runs, but the model may take a different path, so a run can have more or fewer turns. If the turn counts differ, say so in `results.md` and compare the cost per turn as well as the cost per run.
- The caching run costs less, as long as it had at least one read. On a cold run, the write on turn 0 costs more than the same turn without caching, and the saving shows from turn 1.
- The total input per turn (the three input fields added together) is the same, or within a few tokens, in both runs for the same turn number.

**Why:** this is the lesson's outcome measured on an agent run: same task, same prompt, one switch, and the cost of each run worked out from `usage` and not from the price list. Output tokens cost the same in both runs, so the saving is smaller than the cut in input price. Only the first run (the cold one) pays the write. If the saving is small or the cost goes up, look at the per-turn lines before you guess: with a prompt near the 512 minimum, early turns may not cache at all.

---

## Finish

1. Keep `common.py`. Topics 8.1 and 11.1 build on the cost function.
2. Make sure `results.md` holds: your count, the step 4 comparison of count against real total, the step 5 table, the two step 9b runs, and the two step 9c runs (no caching and caching) with their per-turn usage and "Cost of this run" lines. For each table, note the model ID and the date you read the prices.
3. Leave the virtual environment with `deactivate` when you stop for the day.
4. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] A free token count, and the same count with and without `cache_control`.
- [ ] A cost function whose test fails when a price is wrong.
- [ ] A count and a real `usage` total for the same request, and the gap between them.
- [ ] A cache write on one call and a cache read on the next, with the write costing the most.
- [ ] `input_tokens` tiny on a cached call while the total input stayed the same.
- [ ] Both cache fields at 0, with no error, for a prefix that was too short.
- [ ] A write on every call, caused by a timestamp at the start of the prefix, and reads again after moving it.
- [ ] Automatic caching from one top-level field (or a note of why it did not run).
- [ ] An agent run with per-turn usage and one cost-per-run line.
- [ ] The same agent run with caching off and on, within 5 minutes of each other, with both "Cost of this run" lines and per-turn usage recorded in `results.md`.
