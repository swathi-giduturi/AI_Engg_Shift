If a step fails, check the current official docs listed in resources.md.

What was and was not run (this replaces any blanket "not run" statement): the offline blocks (Steps 1, 2 `common.py`, 5, 6, 9, 10 and 13 to 18) were run by the code check on 2026-11-27 and matched the output stated here. The steps that call the API (3, 4, 7, 8, 11 and 19) were not run by the content team; you run and verify them in the lab. Treat their stated output as expected behaviour, not as recorded output.

# 11.3 Guided lab — apply caching and parallel tools, and measure each

**What you build:** a small calendar agent with a long fixed system prompt and two slow read-only tools. You run it three ways (baseline, cached, cached plus parallel), save a report for each, and compare them. You also break caching on purpose, and you send a small batch.

**Time:** about 90 to 120 minutes, plus waiting for the batch in step 11. Steps 13 to 19 (added 2026-11, deepening) add about 60 minutes, and steps 13 to 18 are offline and free.

**Code quality:** learning prototype, not production.

**Starter:** this lab includes its own fallback starter (a tiny agent plus a generated policy file). You do not need your 11.1 `cost_report.py` or your 11.1 `baseline_report.json`. If you have them, you may reuse `PRICES` and `cost_of`.

**Cost, read this first.** Steps 3, 4, 7, 8 and 11 call the Claude API and cost money. Steps 5, 6 and 9 are free. Each variant is 2 tasks x 3 trials, each trial 2 to 3 requests of about 2,500 to 3,000 input tokens (step 3's input column gives the real number). That is roughly 15 to 20 requests per variant. At Sonnet 5.5 prices ($2 input / $10 output per million tokens) the whole lab should come to well under one dollar, most likely a few cents to a few tens of cents. The batch in step 11 is 10 short questions at half price. These are our estimates from the prices in the lesson. Check your usage page. Prices change; they were read on 2026-11-25.

---

## Step 0 — Setup

**Do this**

1. Check Python (3.10 or later).

   ```bash
   python3 --version
   ```

2. Make a working folder with a virtual environment.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   pip install anthropic
   ```

3. Set `ANTHROPIC_API_KEY` in your shell (topic 1.6). Never write it into a file in this folder.

4. Check that Python can see it, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** Python 3.10 or higher, a clean install, and `key set`.

**Why:** `anthropic.Anthropic()` reads the key from the environment. The lab model is `claude-sonnet-5-5`. If the API says the model is unknown, check the models page in the official docs and change the `MODEL` line in `common.py`.

---

## Step 1 — Generate a long, fixed policy file

Caching needs a prefix above the model's minimum. For Sonnet 5.5 that is 512 tokens. The calendar agent from 2.2 is far below that, so we add a long, fixed system prompt. The file must contain no dates and no run IDs.

**Do this.** Create `make_policy.py`.

```python
lines = [
    f"Rule {i}: For meeting category C{i}, confirm the room and the attendees, "
    f"and keep a buffer of {5 + i % 4} minutes before and after. "
    "Mention the category in your answer only if the user asks for it."
    for i in range(1, 61)
]
with open("calendar_policy.txt", "w") as f:
    f.write("\n".join(lines))
print("wrote", len(lines), "rules,", sum(len(l) for l in lines), "characters")
```

Run `python make_policy.py`.

**You should see:** `wrote 60 rules, ` followed by a number of characters of about 11,000.

**Why:** a rough rule is 4 characters per token, so this is on the order of 2,500 to 3,000 tokens, comfortably above 512. That is our rough rule, not a measurement. In step 3 the `input` column will give you the real number. The text is identical on every run, which is what a cache needs: a hit requires a prefix that is 100% identical.

---

## Step 2 — Write the shared code and the agent

**Do this.** Create `common.py` with prices and the cost function.

```python
PRICES_READ = "2026-11-25"   # date the prices were read. Re-check before you trust them.
MODEL = "claude-sonnet-5-5"
PRICES = {  # USD per million tokens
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
```

Now create `agent.py`. It is long, so read each block as you type it.

```python
import asyncio
import json
import sys
import time

import anthropic
from common import MODEL, PRICES, PRICES_READ, cost_of

client = anthropic.Anthropic()          # reads ANTHROPIC_API_KEY from the environment
MAX_TURNS = 8
TOOL_DELAY_S = 1.0                      # MADE-UP delay that stands in for a slow API

LABELS = ("baseline", "cached", "cached_parallel", "cached_broken")
LABEL = sys.argv[1] if len(sys.argv) > 1 else "baseline"
assert LABEL in LABELS, f"first argument must be one of {LABELS}"
CACHED = LABEL != "baseline"            # the ONE thing that differs: baseline vs cached
PARALLEL = LABEL == "cached_parallel"   # the ONE thing that differs: cached vs cached_parallel
BROKEN = LABEL == "cached_broken"       # used on purpose in step 7
TRIALS = 1 if BROKEN else 3
TASK_SET = "calendar-lab-v1"

with open("calendar_policy.txt") as f:
    POLICY = f.read()                   # long, FIXED text: no dates, no run IDs

tools = [
    {
        "name": "create_calendar_event",
        "description": ("Create one new event on the user's calendar and return its event ID. "
                        "Use it only when the user asks you to create an event. "
                        "title is the event name. start and end are date-times such as "
                        "2026-11-26T09:00:00."),
        "input_schema": {
            "type": "object",
            "properties": {"title": {"type": "string"},
                           "start": {"type": "string"},
                           "end": {"type": "string"}},
            "required": ["title", "start", "end"],
        },
    },
    {
        "name": "list_calendar_events",
        "description": ("List the user's calendar events for one day. Read-only. "
                        "day is a date such as 2026-11-26. Times are returned as HH:MM."),
        "input_schema": {
            "type": "object",
            "properties": {"day": {"type": "string"}},
            "required": ["day"],
        },
    },
    {
        "name": "list_room_bookings",
        "description": ("List the bookings of one meeting room for one day. Read-only. "
                        "room is a room name such as Atlas. day is a date such as 2026-11-26. "
                        "Times are returned as HH:MM."),
        "input_schema": {
            "type": "object",
            "properties": {"room": {"type": "string"}, "day": {"type": "string"}},
            "required": ["room", "day"],
        },
    },
]


def run_tool(name, tool_input):
    time.sleep(TOOL_DELAY_S)            # same delay in every variant
    if name == "list_calendar_events":
        return {"events": [{"title": "Design review", "start": "14:00", "end": "15:00"}]}
    if name == "list_room_bookings":
        return {"room": tool_input["room"],
                "bookings": [{"title": "Sprint planning", "start": "09:00", "end": "09:30"}]}
    if name == "create_calendar_event":
        return {"event_id": "evt_123", "status": "created", "title": tool_input["title"]}
    raise ValueError(f"Unknown tool: {name}")


def system_blocks():
    first = "You are a calendar assistant. Follow the policy below."
    if BROKEN:                          # step 7 only: a per-request value BEFORE the breakpoint
        first += f" Request time: {time.time()}"
    policy_block = {"type": "text", "text": POLICY}
    if CACHED:
        policy_block["cache_control"] = {"type": "ephemeral"}
    return [{"type": "text", "text": first}, policy_block]


def call_model(messages):
    return client.messages.create(
        model=MODEL, max_tokens=1024, tools=tools,
        system=system_blocks(), messages=messages,
    )


READ_ONLY = {"list_calendar_events", "list_room_bookings"}


async def run_one(block):
    try:
        out = await asyncio.to_thread(run_tool, block.name, block.input)
        return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(out)}
    except Exception as exc:
        return {"type": "tool_result", "tool_use_id": block.id,
                "content": str(exc), "is_error": True}


async def run_all(calls):
    return list(await asyncio.gather(*(run_one(b) for b in calls)))


def run_tools(content):
    calls = [b for b in content if b.type == "tool_use"]
    if PARALLEL and all(b.name in READ_ONLY for b in calls):
        return asyncio.run(run_all(calls))                  # at the same time
    return [asyncio.run(run_one(b)) for b in calls]         # one after another


def step_row(task_id, trial, step, response, model_s, tool_s, tool_calls):
    u = response.usage
    return {
        "task_id": task_id, "trial": trial, "step": step, "model": MODEL,
        "input": u.input_tokens,
        "cache_write": u.cache_creation_input_tokens or 0,
        "cache_read": u.cache_read_input_tokens or 0,
        "output": u.output_tokens,
        "cost_usd": cost_of(u, PRICES[MODEL]),
        "model_s": model_s, "tool_s": tool_s, "tool_calls": tool_calls,
        "stop_reason": response.stop_reason, "answer": "",
    }


def run_task(task_id, trial, prompt):
    messages = [{"role": "user", "content": prompt}]
    rows = []
    for step in range(1, MAX_TURNS + 1):
        t0 = time.perf_counter()
        response = call_model(messages)
        model_s = time.perf_counter() - t0

        calls = [b for b in response.content if b.type == "tool_use"]
        tool_s, tool_results = 0.0, []
        if response.stop_reason == "tool_use":
            t1 = time.perf_counter()
            tool_results = run_tools(response.content)
            tool_s = time.perf_counter() - t1

        rows.append(step_row(task_id, trial, step, response, model_s, tool_s, len(calls)))
        if response.stop_reason != "tool_use":
            rows[-1]["answer"] = "".join(b.text for b in response.content if b.type == "text")
            break
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})
    return rows


TASKS = [
    {"id": "clash", "prompt": "Today is 2026-11-25. For tomorrow, check my calendar and the "
                              "bookings of room Atlas, and tell me whether a 15-minute standup "
                              "at 9am in Atlas fits. Do not create anything."},
    {"id": "list", "prompt": "Today is 2026-11-25. What meetings do I have tomorrow, and is "
                             "room Atlas booked tomorrow? Do not create anything."},
]

if __name__ == "__main__":
    runs = []
    for task in TASKS:
        for i in range(TRIALS):
            rows = run_task(task["id"], i, task["prompt"])
            runs.append(rows)
            print(f"{task['id']} trial {i}: steps {len(rows)}, "
                  f"cost ${sum(r['cost_usd'] for r in rows):.6f}, "
                  f"seconds {sum(r['model_s'] + r['tool_s'] for r in rows):.2f}, "
                  f"tool s {sum(r['tool_s'] for r in rows):.2f}, "
                  f"input {sum(r['input'] for r in rows)}, "
                  f"written {sum(r['cache_write'] for r in rows)}, "
                  f"read {sum(r['cache_read'] for r in rows)}, "
                  f"calls per step {[r['tool_calls'] for r in rows]}, "
                  f"ended {rows[-1]['stop_reason']}")
    with open(f"{LABEL}_report.json", "w") as f:
        json.dump({"model": MODEL, "prices_read": PRICES_READ, "task_set": TASK_SET,
                   "label": LABEL, "runs": runs}, f, indent=2)
    print("saved", f"{LABEL}_report.json")
```

**You should see:** nothing yet. Do not run it. Check that `python -c "import ast,sys; ast.parse(open('agent.py').read())"` prints nothing (no syntax error).

**Why:** the three switches are the design. `CACHED` is the only difference between baseline and cached. `PARALLEL` is the only difference between cached and cached plus parallel. **The baseline uses the same long system prompt with no `cache_control`.** If the baseline had no policy at all, you would be comparing two different agents. The report rows keep the three input buckets in separate columns and add `tool_calls`, so that the evidence for each mechanism is in the file.

---

## Step 3 — Run the baseline (costs money)

**Do this.**

```bash
python agent.py baseline
```

**You should see:** six lines (2 tasks x 3 trials), then `saved baseline_report.json`. On each line:

- `written 0` and `read 0`. Nothing is cached in the baseline.
- `input` in the thousands. That is the real size of tools plus policy plus conversation, summed over the steps. If it is more than 512 per step, the policy is above the Sonnet 5.5 minimum.
- `ended end_turn`. If you see `tool_use`, the run hit `MAX_TURNS`; look at it before you go on.
- `tool s` of roughly 2 to 3 seconds when a step asked for two tools (each tool sleeps 1 second and they run one after another). `calls per step` may look like `[2, 0]` or `[1, 1, 0]`.

**Why:** this is your baseline: same tasks, same model, three trials. The `calls per step` list is the first look at whether there is anything to run in parallel. If every tool step shows `1`, the model is asking for one tool at a time on this task, and step 8 will show no effect. That is a valid finding, not a bug.

---

## Step 4 — Run the cached variant (costs money)

**Do this.**

```bash
python agent.py cached
```

**You should see:** on the very first line (trial 0 of `clash`), a large `written` and a `read` that is zero or small. After that, `read` is large on every step that follows and `written` is 0. Total `input + written + read` should be close to the baseline's `input`. Only its split changed. `cost` per trial should be lower than the baseline's for most trials.

If `written` and `read` are both 0 on every line, the prompt was not cached. Do not continue. Check that `calendar_policy.txt` exists and is long. Check the model ID. A prefix below the model's minimum is processed without caching and no error is returned.

**Why:** step 1 of trial 0 finds nothing cached, so it writes the prefix, at 1.25 times the normal input price. Step 2 reads it at 0.05 times the normal price on Sonnet 5.5 ($0.10 against $2 per million). Later trials, starting within 5 minutes, read even on their first step. So trial 0 is "cold" and the later trials are "warm", and your numbers differ between them.

---

## Step 5 — Compare the two reports (free)

**Do this.** Create `compare.py`.

```python
import json
import statistics
import sys


def load(path):
    with open(path) as f:
        data = json.load(f)
    per_task = {}
    for rows in data["runs"]:
        t = per_task.setdefault(rows[0]["task_id"], {"cost": [], "secs": []})
        t["cost"].append(sum(r["cost_usd"] for r in rows))
        t["secs"].append(sum(r["model_s"] + r["tool_s"] for r in rows))
    return data, per_task


def answer_ok(task_id, text):
    """A crude quality check for this lab only. Use your 9.x evaluation set for real work."""
    text = text.lower()
    if task_id == "clash":
        # The prompt itself says 9am, so key on the booking found by the tool, not on the time.
        return "sprint planning" in text or "09:00-09:30" in text
    return "design review" in text


def evidence(data):
    rows = [r for trial in data["runs"] for r in trial]
    using = [r["tool_calls"] for r in rows if r["tool_calls"] > 0]
    finals = [trial[-1] for trial in data["runs"]]
    passed = sum(answer_ok(r["task_id"], r["answer"]) for r in finals if r["stop_reason"] == "end_turn")
    return {
        "cache_read_total": sum(r["cache_read"] for r in rows),
        "calls_per_tool_step": (sum(using) / len(using)) if using else 0.0,
        "pass": f"{passed}/{len(finals)}",
    }


def compare(before_path, after_path):
    b_meta, before = load(before_path)
    a_meta, after = load(after_path)
    assert b_meta["model"] == a_meta["model"], "different models"
    assert b_meta["task_set"] == a_meta["task_set"], "different task sets"
    for task in before:
        c0, c1 = statistics.median(before[task]["cost"]), statistics.median(after[task]["cost"])
        s0, s1 = statistics.median(before[task]["secs"]), statistics.median(after[task]["secs"])
        print(f"{task}: trials {len(before[task]['cost'])} vs {len(after[task]['cost'])} | "
              f"median cost ${c0:.6f} -> ${c1:.6f} ({(c1 - c0) / c0:+.0%}) | "
              f"median latency {s0:.2f}s -> {s1:.2f}s ({(s1 - s0) / s0:+.0%})")
    print("before evidence:", evidence(b_meta))
    print("after evidence: ", evidence(a_meta))


if __name__ == "__main__":
    compare(sys.argv[1], sys.argv[2])
```

Run it.

```bash
python compare.py baseline_report.json cached_report.json
```

**You should see:** one line per task with a negative cost percentage (a saving), a latency change that may be small or even positive (caching mainly helps time to first token, which this report does not measure, so do not expect a big total-latency change), and an evidence line where `cache_read_total` is 0 before and above 0 after. `pass` should be the same before and after. Your numbers will differ from anyone else's. The lesson gives no measured figures on purpose.

**Why:** the two `assert` lines refuse to compare runs of different models or task sets. A negative percentage is a saving and a positive one is a loss. Report it either way. The `evidence` line is the "mechanism worked" check: non-zero `cache_read_total`. The `pass` count is the quality check. Here it is a crude keyword test. In real work it is your 9.x evaluation set. A saving must not be bought with lost accuracy.

Write down now, before step 6, one prediction for the parallel change: how much should `tool s` fall, and should cost change? (Expected: `tool s` falls, cost does not.)

---

## Step 6 — See parallel tools work, offline and free

**Do this.** Create `time_tools.py`. It imports `agent` and calls `run_tools` with stand-in blocks. It makes no API call.

```python
import time
from types import SimpleNamespace

import agent


def block(i, name, tool_input):
    return SimpleNamespace(type="tool_use", id=f"toolu_{i}", name=name, input=tool_input)


read_only = [
    block(1, "list_calendar_events", {"day": "2026-11-26"}),
    block(2, "list_room_bookings", {"room": "Atlas", "day": "2026-11-26"}),
    block(3, "list_room_bookings", {"room": "Borealis", "day": "2026-11-26"}),
]
mixed = read_only + [block(4, "create_calendar_event",
                           {"title": "Standup", "start": "2026-11-26T09:00:00",
                            "end": "2026-11-26T09:15:00"})]

for parallel in (False, True):
    for name, calls in (("3 read-only calls", read_only), ("3 read-only + 1 create", mixed)):
        agent.PARALLEL = parallel
        t0 = time.perf_counter()
        results = agent.run_tools(calls)
        print(f"PARALLEL={parallel!s:5} | {name:24} | {time.perf_counter() - t0:.2f}s | "
              f"ids {[r['tool_use_id'] for r in results]}")
```

Run `python time_tools.py` (no argument; the label defaults to `baseline`).

**You should see:** four lines.

- `PARALLEL=False` with 3 calls: about 3 seconds. With 4 calls: about 4 seconds.
- `PARALLEL=True` with 3 read-only calls: about 1 second.
- `PARALLEL=True` with the `create` call in the turn: about 4 seconds, because the whole turn runs one after another.
- In every line the ids come back in the same order as the calls: `toolu_1`, `toolu_2`, `toolu_3` (and `toolu_4`).

**Why:** `asyncio.gather` waits about as long as the slowest tool, not the sum. The `READ_ONLY` guard keeps any turn that contains a side-effect tool sequential. The result order still matches the call order, and each result carries its own `tool_use_id`. This is the mechanism with no API noise. It also shows that the delay is made up: real tools will gain whatever they really wait.

---

## Step 7 — Break caching on purpose (costs a little)

**Do this.**

```bash
python agent.py cached_broken
```

This runs 2 tasks x 1 trial. In `system_blocks`, the label `cached_broken` adds the current time to the **first** system block, which sits before the breakpoint.

**You should see:** `written` large on every line, `read` 0 on every line, and `cost` higher than the baseline for the same task.

**Why:** a cache hit needs a prefix that is 100% identical up to the breakpoint. Here the prefix changes on every request, so every request pays the 1.25x write price and never reads. This is common mistake 4 in the lesson: writes on every step, never a read. The fix is to keep timestamps and per-run IDs out of the cached part, or put them after the breakpoint.

Run `python compare.py baseline_report.json cached_broken_report.json` if you like. It should show a cost increase, and the evidence line shows `cache_read_total` 0.

---

## Step 8 — Run cached plus parallel (costs money)

**Do this.** Wait about 6 minutes if you want trial 0 to start cold again (the 5-minute entry expires). If you do not wait, trial 0 of this run reads a cache that the previous run wrote, so say so in your table. Then run:

```bash
python agent.py cached_parallel
python compare.py cached_report.json cached_parallel_report.json
```

**You should see:** a lower median latency, a `tool s` that is about the length of the slowest tool in each step (about 1 second) instead of the sum, and a cost that changes little (parallel work does not change tokens). In the `after evidence` line, `calls_per_tool_step` is above 1.0. `pass` is unchanged.

If `calls_per_tool_step` is exactly 1.0 or lower, the model asked for one tool at a time. There was nothing to run in parallel, and the lever shows no effect on this task. Report that as it is.

**Why:** this compares `cached` with `cached_parallel`, so only `PARALLEL` changed. That is the second pass of the cycle: the cached agent is the new baseline. Small cost differences between these two runs come from output variation and cache state, not from the parallel change. If the cost moved a lot, something else changed.

---

## Step 9 — Check the result format by reading it (free)

**Do this.** In `time_tools.py`, after the `read_only` run, add:

```python
agent.PARALLEL = True
msg = {"role": "user", "content": agent.run_tools(read_only)}
print("one user message, results:", len(msg["content"]), [b["type"] for b in msg["content"]])
```

**You should see:** `one user message, results: 3 ['tool_result', 'tool_result', 'tool_result']`.

**Why:** the required format is one user message holding one `tool_result` per `tool_use`, matched by `tool_use_id`, with the results before any text. A separate user message per result is wrong, and it reduces future parallel calls. `run_tools` returns one list, and the loop puts that list in one message.

---

## Step 10 — Price one example by hand (free)

**Do this.** In a scratch file, work out the cost of one step with `input=300`, `cache_write=0`, `cache_read=3000`, `output=100` on Sonnet 5.5, by hand. Then check it:

```python
from types import SimpleNamespace
from common import PRICES, cost_of
u = SimpleNamespace(input_tokens=300, cache_creation_input_tokens=0,
                    cache_read_input_tokens=3000, output_tokens=100)
print(cost_of(u, PRICES["claude-sonnet-5-5"]))
```

**You should see:** `0.0019`. By hand: 300 x $2 + 3,000 x $0.10 + 100 x $10 = 600 + 300 + 1,000 = 1,900 (in units of $ per million), so $0.0019.

**Why:** a cached run must be priced with the three input fields separately. Pricing it as 3,300 tokens x $2 would give $0.0076 and hide the saving.

---

## Step 11 (optional, costs a little) — A bulk job as a batch

**Do this.** Create `batch_demo.py`. Run it with `python batch_demo.py test` first.

```python
import sys
import time

import anthropic
from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
from anthropic.types.messages.batch_create_params import Request
from common import MODEL, PRICES, cost_of

client = anthropic.Anthropic()
QUESTIONS = [
    "In 2 sentences: what is a calendar clash?",
    "In 2 sentences: what is a recurring event?",
    "In 2 sentences: what is a time zone offset?",
    "In 2 sentences: what is an all-day event?",
    "In 2 sentences: what is a meeting buffer?",
    "In 2 sentences: what is a calendar invite?",
    "In 2 sentences: what is a room booking?",
    "In 2 sentences: what is an agenda?",
    "In 2 sentences: what is a declined invite?",
    "In 2 sentences: what is a standup meeting?",
]


def params_for(question):
    return dict(model=MODEL, max_tokens=300,
                messages=[{"role": "user", "content": question}])


if sys.argv[1:] == ["test"]:
    # Batch params are validated only when the batch ends. Test the shape first, with one call.
    r = client.messages.create(**params_for(QUESTIONS[0]))
    print("shape ok, stop_reason:", r.stop_reason, "| cost $%.6f" % cost_of(r.usage, PRICES[MODEL]))
    sys.exit()

batch = client.messages.batches.create(requests=[
    Request(custom_id=f"question-{i}", params=MessageCreateParamsNonStreaming(**params_for(q)))
    for i, q in enumerate(QUESTIONS)
])
print("batch id:", batch.id)

t0 = time.perf_counter()
while True:
    batch = client.messages.batches.retrieve(batch.id)
    if batch.processing_status == "ended":
        break
    print("still processing...")
    time.sleep(60)
print(batch.request_counts, "waited s:", round(time.perf_counter() - t0))

batch_cost, first = 0.0, True
for result in client.messages.batches.results(batch.id):
    outcome = result.result
    if first:
        print("first outcome:", outcome)       # check the attribute names here
        first = False
    match outcome.type:
        case "succeeded":
            batch_cost += cost_of(outcome.message.usage, PRICES[MODEL]) * 0.5   # batch discount
        case "errored":
            print("errored", result.custom_id)
        case "expired":
            print("expired", result.custom_id)
        case _:
            print(outcome.type, result.custom_id)
print(f"batch cost ${batch_cost:.6f}")
```

Then run `python batch_demo.py`. Keep the printed batch ID. If you stop the script, you can still read the results later from the ID with the same `retrieve` and `results` calls.

**You should see:** from `test`, one line `shape ok, stop_reason: end_turn`. From the batch, `batch id: msgbatch_...`, probably several `still processing...` lines (most batches finish in under an hour), then `request_counts` with `succeeded=10` and the others 0, then `first outcome:` showing a succeeded result with a `message`, then a `batch cost`.

**Why:** a batch is for work nobody waits for, where every request is known in advance. It is 50% cheaper and slower for any one request. The `0.5` is the discount: `cost_of` knows only standard prices. The code assumes `outcome.message.usage`. If your printed outcome shows a different shape, fix that line. To measure the effect, send the same 10 questions one by one through `client.messages.create` in a loop, sum `cost_of`, time the whole loop, and compare cost and wait. The expected direction is lower cost and a longer wait. Your measurement decides the size.

---

## Step 12 — Fill in the report table

**Do this.** Write the table below in a file `my_report.md`, with your own numbers. Leave a cell as "not measured" instead of inventing it.

| Variant | Trials | Median cost per task | Median latency per task | p95 latency | Eval pass rate | Evidence the mechanism worked |
|---|---|---|---|---|---|---|
| Baseline | 3 per task | | | | | n/a |
| + caching | 3 per task | | | | | cache read tokens > 0 |
| + parallel tools | 3 per task | | | | | tool calls per tool-using message > 1.0 |

Under it, write two sentences per row: which trials were cold and which warm (for caching), and what the made-up 1-second delay means for the parallel number.

**Why:** the report is the deliverable. A p95 over 3 trials is just the largest value, so say so.

---

## Steps 13 to 19 — the deepening labs (added 2026-11, deepening)

These steps practise the added lesson material: a cached fan-out under a concurrency limit, failure handling in a fan-out, cache-miss reasons, compaction accounting, deferred tools, and sizing against rate limits.

**Cost.** Steps 13 to 18 run **offline and are free**. They use a stand-in client written in step 13 and synthetic numbers. They do not call the API and need no key. Step 19 is optional, calls the API, and should cost a few cents (3 requests with a prefix of about 3,000 tokens).

**What the stand-ins are, and are not.** The mock client and the dictionaries below are our own stand-ins. They copy rules the lesson sourced from the docs (a cache entry is readable only after the first response, the order `tools`, `system`, `messages`, the swap rules). They are **not** the real API. The field names inside each `usage.iterations` entry are an assumption of ours: the lesson did not verify them, so print a real entry before you rely on them.

All steps need the `common.py` from step 2 in the same folder.

---

## Step 13 (added 2026-11, deepening) — A cached fan-out: cold burst, cold limited, warm first

**Do this.** Create `mock_api.py`.

```python
import asyncio
from types import SimpleNamespace

PREFIX_TOKENS = 3000      # made-up size of the shared cached prefix


class MockAsyncClient:
    """Offline stand-in for AsyncAnthropic. It is NOT the real API.
    Rule copied from the docs: a cache entry is readable only after the first response."""

    def __init__(self, latency=0.2, fail_on=()):
        self.latency = latency
        self.fail_on = set(fail_on)
        self.warm = False
        self.in_flight = 0
        self.max_in_flight = 0
        self.messages = self            # so the call looks like client.messages.create(...)

    async def create(self, **params):
        question = params["messages"][0]["content"]
        self.in_flight += 1
        self.max_in_flight = max(self.max_in_flight, self.in_flight)
        hit = self.warm                 # decided when the request starts
        await asyncio.sleep(self.latency)
        self.in_flight -= 1
        self.warm = True                # readable from now on
        if question in self.fail_on:
            raise RuntimeError(f"mock 529 for {question}")
        usage = SimpleNamespace(
            input_tokens=50,
            cache_creation_input_tokens=0 if hit else PREFIX_TOKENS,
            cache_read_input_tokens=PREFIX_TOKENS if hit else 0,
            output_tokens=100,
        )
        return SimpleNamespace(usage=usage)
```

Create `fan_out_demo.py`.

```python
import asyncio
import time

from common import MODEL, PRICES, cost_of
from mock_api import MockAsyncClient

QUESTIONS = [f"q{i}" for i in range(10)]


async def ask(client, sem, question):
    async with sem:                                  # at most k calls in flight
        return await client.messages.create(
            model="mock", max_tokens=300,
            messages=[{"role": "user", "content": question}])


async def fan_out(client, questions, k, warm_first):
    sem = asyncio.Semaphore(k)
    results, rest = [], questions
    if warm_first:
        results.append(await ask(client, sem, questions[0]))   # wait: warms the cache
        rest = questions[1:]
    results += await asyncio.gather(*(ask(client, sem, q) for q in rest),
                                    return_exceptions=True)
    return results


def summarise(label, client, results, secs):
    usages = [r.usage for r in results]
    read = sum(u.cache_read_input_tokens for u in usages)
    written = sum(u.cache_creation_input_tokens for u in usages)
    total = read + written + sum(u.input_tokens for u in usages)
    cost = sum(cost_of(u, PRICES[MODEL]) for u in usages)
    print(f"{label:18} max in flight {client.max_in_flight:2} | written {written:6} "
          f"read {read:6} | hit rate {read / total:.0%} | cost ${cost:.6f} | {secs:.1f}s")


if __name__ == "__main__":
    for label, k, warm_first in (("cold burst, k=10", 10, False),
                                 ("cold, k=3", 3, False),
                                 ("warm first, k=3", 3, True)):
        client = MockAsyncClient()
        t0 = time.perf_counter()
        results = asyncio.run(fan_out(client, QUESTIONS, k, warm_first))   # the only asyncio.run
        summarise(label, client, results, time.perf_counter() - t0)
```

Run `python fan_out_demo.py`.

**You should see:** three lines. Spacing may differ.

```
cold burst, k=10   max in flight 10 | written  30000 read      0 | hit rate 0% | cost $0.086000 | 0.2s
cold, k=3          max in flight  3 | written   9000 read  21000 | hit rate 69% | cost $0.035600 | 0.8s
warm first, k=3    max in flight  3 | written   3000 read  27000 | hit rate 89% | cost $0.021200 | 0.8s
```

The times are about 0.2 and 0.8 seconds, and may show as 0.3 or 0.9 on a slow machine. The token and cost numbers are exact.

**Why:** the mock copies the docs rule "a cache entry only becomes available after the first response starts". In the cold burst all 10 requests start before any has finished, so all 10 pay the write price and none reads. With a limit of 3, only the first wave of 3 pays the write; later calls start after the first wave ended and read. With a warm-first call, exactly one call pays the write. Look at the last two lines: the same wall-clock time (4 waves of 0.2 seconds either way) and a cost that is about 40 percent lower. The hit rate is `read / (read + written + input)`, the formula from section 3.3c. The semaphore, `gather` and warm-first design are the content team's, not the docs'. `asyncio.run` is called once, at the entry point.

---

## Step 14 (added 2026-11, deepening) — What happens when one call in the fan-out fails

**Do this.** Create `fail_demo.py`.

```python
import asyncio

from fan_out_demo import fan_out
from mock_api import MockAsyncClient

QUESTIONS = [f"q{i}" for i in range(10)]
client = MockAsyncClient(fail_on={"q4"})
results = asyncio.run(fan_out(client, QUESTIONS, 3, True))
bad = [(i, type(r).__name__) for i, r in enumerate(results) if isinstance(r, Exception)]
print("results:", len(results), "| failed:", bad)
```

**You should see:** `results: 10 | failed: [(4, 'RuntimeError')]`.

**Why:** `return_exceptions=True` keeps the failure in the result list, at the position of its question, so the other nine results are not lost. You must still look through the list: an exception object that nobody checks is mistake 20 in the lesson.

**Now the other design (needs Python 3.11 or later).** Create `taskgroup_demo.py`. It is a separate file because `except*` is a syntax error on 3.10.

```python
import asyncio

from fan_out_demo import ask
from mock_api import MockAsyncClient

QUESTIONS = [f"q{i}" for i in range(10)]


async def strict(client, questions, k):
    sem = asyncio.Semaphore(k)
    async with asyncio.TaskGroup() as tg:
        tasks = [tg.create_task(ask(client, sem, q)) for q in questions]
    return [t.result() for t in tasks]


try:
    asyncio.run(strict(MockAsyncClient(fail_on={"q4"}), QUESTIONS, 3))
except* RuntimeError as group:
    print("TaskGroup raised", type(group).__name__, "with", len(group.exceptions), "error(s)")
```

**You should see:** `TaskGroup raised ExceptionGroup with 1 error(s)`, and no results at all.

**In short, before the why:** an `ExceptionGroup` is one exception object that holds a list of other exceptions, and `except*` is the Python 3.11 syntax that catches matching exceptions inside such a group. If you have not met `async def`, `await` and `asyncio.run`, read the "Async from zero" block at the start of lesson section 3.5b first.

**Why:** when one task fails, `TaskGroup` cancels the remaining tasks and raises the errors together as an `ExceptionGroup`. An `ExceptionGroup` is a single exception object that holds a list of other exceptions (its `.exceptions` attribute), because several tasks can fail at once. `except* RuntimeError` is the Python 3.11 syntax that catches the `RuntimeError`s inside such a group; here `group` is a new `ExceptionGroup` holding only the matching errors. Pick `gather(..., return_exceptions=True)` when each item should succeed or fail alone, and `TaskGroup` when one failure should stop the rest. (The choice rule is team advice; the behaviour is from the Python docs.)

---

## Step 15 (added 2026-11, deepening) — Name the reason for a cache miss (a local stand-in for cache diagnostics)

The real feature is `client.beta.messages.create(..., diagnostics={"previous_message_id": ...})`, and the API names the reason on the server. Here you write a small local function that follows the same documented labels, so you learn what each label means and which part of the request it points at. It is not the real feature and it does not call the API.

**Do this.** Create `diagnose_demo.py`.

```python
import copy


def diagnose(prev, cur):
    """Earliest divergence only, in the cache order: model, tools, system, messages."""
    if prev["model"] != cur["model"]:
        return "model_changed"
    if prev["tools"] != cur["tools"]:
        return "tools_changed"
    if prev["system"] != cur["system"]:
        return "system_changed"
    n = len(prev["messages"])
    if cur["messages"][:n] != prev["messages"]:
        return "messages_changed"          # history edited or re-serialised, not appended
    return None


base = {"model": "m1", "tools": [{"name": "t", "description": "v1"}],
        "system": "policy v1", "messages": [{"role": "user", "content": "Q1"}]}

appended = copy.deepcopy(base)
appended["messages"] += [{"role": "assistant", "content": "A1"}, {"role": "user", "content": "Q2"}]

stamped = copy.deepcopy(appended)
stamped["system"] = "policy v1 | time 12:00:01"

new_tool_text = copy.deepcopy(appended)
new_tool_text["tools"][0]["description"] = "v2"

other_model = copy.deepcopy(appended)
other_model["model"] = "m2"

rewritten = copy.deepcopy(appended)
rewritten["messages"][0]["content"] = "Q1 (edited)"

two_things = copy.deepcopy(rewritten)
two_things["tools"][0]["description"] = "v2"

for name, cur in (("appended", appended), ("timestamp in system", stamped),
                  ("tool text edited", new_tool_text), ("model switched", other_model),
                  ("old message rewritten", rewritten), ("tool AND message", two_things)):
    print(f"{name:22} -> {diagnose(base, cur)}")
```

**You should see:**

```
appended               -> None
timestamp in system    -> system_changed
tool text edited       -> tools_changed
model switched         -> model_changed
old message rewritten  -> messages_changed
tool AND message       -> tools_changed
```

**Why:** a request that only appends to the history keeps its prefix. Any change earlier in the order breaks the prefix from that point on, and only the earliest divergence is reported, which is why the last line says `tools_changed` and hides the message change. `model_changed` shows why a router that switches model mid-conversation loses the cache. Write down, for each label, the part of your own agent you would look at first after a deploy. This stand-in has no `unavailable` branch. In the real feature, when model, system and tools match but `tool_choice`, `thinking`, `context_management`, `output_config` or the beta headers differ, the label is `unavailable`, not `tools_changed`.

---

## Step 16 (added 2026-11, deepening) — Compaction: the swap, and counting what was billed

**Do this.** Create `compaction_demo.py`. The response is synthetic. The shape follows the lesson (`stop_reason` of `"compaction"`, one `compaction` block with the fields `type`, `content` (the summary) and `signature`, `usage.iterations`). The names inside each `iterations` entry are our assumption.

```python
history = [
    {"role": "user", "content": "Q1"},
    {"role": "assistant", "content": [{"type": "text", "text": "A1"}]},
    {"role": "user", "content": "Q2"},
    {"role": "assistant", "content": [{"type": "text", "text": "A2"}]},
]
response = {
    "stop_reason": "compaction",
    "content": [{"type": "compaction", "content": "Summary of Q1 and Q2.", "signature": "sig_demo"}],
    "usage": {"input_tokens": 0, "output_tokens": 0,
              "iterations": [{"type": "compaction", "input_tokens": 40000, "output_tokens": 1200}]},
}


def swap_in_summary(history, response, n_summarised):
    assert response["stop_reason"] == "compaction", "no summary returned: read stop_reason first"
    block = response["content"][0]                    # exactly as returned: keep the signature
    return [{"role": "assistant", "content": [block]}] + history[n_summarised:]


def billed_tokens(usage):
    return sum(i["input_tokens"] + i["output_tokens"] for i in usage["iterations"])


new = swap_in_summary(history, response, 4)           # the summary covers all 4 messages
new.append({"role": "user", "content": "Q3"})
print("messages after swap:", len(new), [m["role"] for m in new])
print("block kept unchanged:", new[0]["content"][0] is response["content"][0])

mistake = [{"role": "assistant", "content": response["content"]}] + history
print("mistake, summarised messages left in:", len(mistake))

top = response["usage"]["input_tokens"] + response["usage"]["output_tokens"]
print("top-level tokens:", top, "| billed (iterations):", billed_tokens(response["usage"]))
```

**You should see:**

```
messages after swap: 2 ['assistant', 'user']
block kept unchanged: True
mistake, summarised messages left in: 5
top-level tokens: 0 | billed (iterations): 41200
```

**Why:** on demand, the returned block goes first in `messages`, unchanged, and exactly the summarised messages are removed. Leaving them in is a silent mistake: nothing errors and the old turns are sent again, so you pay for the history you meant to remove. The top-level usage of that response is zero. The docs say to sum across `usage.iterations`, so a report that reads the top-level fields shows no cost for the summarising call (mistake 21). In a real run, print one real `iterations` entry and use its real field names. Compaction also breaks the cached messages prefix once, so keep a breakpoint at the end of the system prompt.

---

## Step 17 (added 2026-11, deepening) — Check a deferred-tools list before you send it

Tool search sends a tool search tool plus tools marked `defer_loading: true`. The lesson lists three rules the API enforces with a 400. Here you check them locally, so a mistake costs nothing. This is our own check of the lesson's rules, not the API's validator.

**Do this.** Create `tools_check.py`.

```python
SEARCH = {"type": "tool_search_tool_regex_20251119", "name": "tool_search_tool_regex"}


def check_deferred_tools(tools):
    problems = []
    if all(t.get("defer_loading") is True for t in tools):
        problems.append("At least one tool must have defer_loading=false.")
    for t in tools:
        name = t.get("name", "?")
        deferred = t.get("defer_loading") is True
        if deferred and "cache_control" in t:
            problems.append(f"{name}: a deferred tool cannot also carry cache_control.")
        if deferred and str(t.get("type", "")).startswith("tool_search_tool"):
            problems.append(f"{name}: never defer the search tool.")
    return problems


good = [SEARCH, {"name": "get_weather", "defer_loading": True}, {"name": "list_events"}]
all_deferred = [{"name": "a", "defer_loading": True}, {"name": "b", "defer_loading": True}]
cached_deferred = [SEARCH, {"name": "get_weather", "defer_loading": True,
                            "cache_control": {"type": "ephemeral"}}]
search_deferred = [dict(SEARCH, defer_loading=True), {"name": "list_events"}]

print("good:", check_deferred_tools(good))
print("all deferred:", check_deferred_tools(all_deferred))
print("cache_control on deferred:", check_deferred_tools(cached_deferred))
print("search tool deferred:", check_deferred_tools(search_deferred))
```

**You should see:**

```
good: []
all deferred: ['At least one tool must have defer_loading=false.']
cache_control on deferred: ['get_weather: a deferred tool cannot also carry cache_control.']
search tool deferred: ['tool_search_tool_regex: never defer the search tool.']
```

**Why:** the lesson gives these three failures. Deferred tools stay out of the system-prompt prefix, so the prompt cache is preserved, but a deferred tool cannot carry its own `cache_control`. Tool search pays only when you have 10 or more tools or definitions over 10k tokens. With 3 tools like these, you would not use it. The lesson does not say whether the search tool itself counts as the non-deferred tool, so the first check is written literally: no tool in the list lacking `defer_loading: true` is the problem. If the API disagrees, trust the API and the current docs.

---

## Step 18 (added 2026-11, deepening) — Size a fan-out against the rate limits, by hand (free)

**Do this.** Use these numbers from the lesson for a Start-tier Sonnet 5.5 account: 4,000 RPM, 2,000,000 ITPM, 400,000 OTPM. Your own limits are in the Console (lesson 3.5c). Per call, use the mock's numbers: 50 uncached input tokens when warm, 3,050 when cold (the 3,000-token write counts toward ITPM), 100 output tokens. Work out, on paper, how many calls per minute each limit allows, for a warm run and a cold run. Then check with this:

```python
RPM, ITPM, OTPM = 4000, 2_000_000, 400_000
for label, uncached in (("warm", 50), ("cold", 3050)):
    by_itpm, by_otpm = ITPM // uncached, OTPM // 100
    print(f"{label}: RPM {RPM}, ITPM allows {by_itpm}, OTPM allows {by_otpm}, binding {min(RPM, by_itpm, by_otpm)}")
print("effective total input at an 80% hit rate:", 2_000_000 / (1 - 0.8))
```

**You should see:**

```
warm: RPM 4000, ITPM allows 40000, OTPM allows 4000, binding 4000
cold: RPM 4000, ITPM allows 655, OTPM allows 4000, binding 655
effective total input at an 80% hit rate: 10000000.0
```

The last number may print with a few extra digits after the point (floating-point noise).

**Why:** `input_tokens` and `cache_creation_input_tokens` count toward ITPM and `cache_read_input_tokens` does not. So a cold prefix is limited by ITPM (about 655 calls a minute here) and a warm one by RPM or OTPM. The last line is the docs' example (2,000,000 ITPM at 80 percent hits is about 10,000,000 total input tokens a minute). The tier numbers change, so read yours from the Console. Because the token bucket refills continuously, a burst can still hit a 429 below these averages, so start with a small `k`, let the SDK retry (it honours `retry-after`), and raise `k` while you watch the `anthropic-ratelimit-*-remaining` headers.

---

## Step 19 (added 2026-11, deepening, optional, costs a few cents) — Automatic caching, hit rate and the real diagnostics response

**Do this.** Copy the Part 7 code from section 5 of `lesson.md` into `auto_cache.py`. It uses `calendar_policy.txt` from step 1, a top-level `cache_control`, `client.beta.messages.create` and `diagnostics`. Before the loop's `print`, add one line that prints the whole diagnostics field once: `print(response.diagnostics)`. Run `python auto_cache.py`.

**You should see (our expectation, not a measured result):** turn 1 with a hit rate of 0 percent (a cache write). Turns 2 and 3 with a high hit rate, because the breakpoint moves forward and only the new turns are written. No `miss:` line if the history was only appended. The printed `diagnostics` shows you the real shape. If you get a 400 and you are on Amazon Bedrock, that is the documented limit for automatic caching.

**Why:** this is the same lever as step 4, with the breakpoint following the conversation. Treat it as its own change and measure it on its own. If turn 2 shows a low hit rate, read the miss label and compare it with step 15.

---

## Finish

**Checklist: you have seen each of these with your own eyes**

- [ ] Both cache fields at 0 in the baseline, and a large `written` then a large `read` in the cached run.
- [ ] Total input roughly the same in baseline and cached, with only the split changed.
- [ ] A cache that wrote on every step and never read, caused by a timestamp before the breakpoint.
- [ ] `tool s` falling when read-only tools ran together, and staying sequential when a `create` call was in the turn.
- [ ] Results returned in one user message, in call order.
- [ ] A cost computed from the three input fields, not from total tokens.
- [ ] (Optional) A batch ended, `request_counts` read, and the batch cost taken at half price.
- [ ] (Added 2026-11, deepening) A cold burst paying the write price on every call, and a warm-first fan-out paying it once.
- [ ] (Added) A failed call kept in the result list with `return_exceptions=True`, and the same failure stopping everything under `TaskGroup`.
- [ ] (Added) Each cache-miss label tied to the part of the request it points at.
- [ ] (Added) A compaction swap that keeps the block first and drops exactly the summarised messages, and a billed total taken from `usage.iterations`.
- [ ] (Added) A deferred-tools list checked before sending, and a fan-out sized from the limits with the cold prefix as the binding case.

Keep `agent.py`, `common.py` and `compare.py`. The exercise and Lab 11 reuse them. Do not commit `*_report.json` files with anything private in them. The data here is synthetic, so there should be nothing private.
