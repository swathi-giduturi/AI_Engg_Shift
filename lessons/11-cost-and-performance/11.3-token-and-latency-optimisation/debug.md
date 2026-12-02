If a step fails, check the current official docs listed in resources.md.

What was and was not run (this replaces any blanket "not run" statement): the code check on 2026-11-27 ran `buggy_optimiser.py` and the Part 2 buggy fan-out file offline, and the symptoms stated here reproduced. Neither file calls the API, so there is no API-calling code in this task that was left unrun.

# 11.3 Debug task — the optimised calendar agent

A colleague added caching, parallel tools and a cost report to the calendar agent and says all three work. The code looks reasonable. It has **3 planted faults**, one per helper.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. The file has no API calls and needs no API key and no `anthropic` package. It runs offline on stand-in data.

All data is synthetic.

---

## The code

Save as `buggy_optimiser.py`.

```python
"""Optimised calendar agent, three helpers. Learning prototype."""
import time
from datetime import datetime
from types import SimpleNamespace

POLICY = "Rule 1: confirm the room and the attendees before you answer. " * 120   # fixed text

PRICES = {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00}  # USD per million tokens


# ---- Helper 1: the system prompt, with a cache breakpoint ----
def system_blocks():
    return [
        {"type": "text",
         "text": f"You are a calendar assistant. Current time: {datetime.now().isoformat()}"},
        {"type": "text", "text": POLICY, "cache_control": {"type": "ephemeral"}},
    ]


# ---- Helper 2: turn one assistant turn's tool results into messages ----
def results_to_messages(tool_results):
    """tool_results: a list of tool_result dicts, one per tool_use in ONE assistant turn."""
    return [{"role": "user", "content": [result]} for result in tool_results]


# ---- Helper 3: price one call ----
def call_cost(usage):
    total_input = (usage.input_tokens
                   + usage.cache_creation_input_tokens
                   + usage.cache_read_input_tokens)
    return (total_input * PRICES["input"] + usage.output_tokens * PRICES["output"]) / 1_000_000


# ---- Offline demo ----
def demo():
    # Helper 1: is the cached prefix identical across two requests one second apart?
    first = system_blocks()
    time.sleep(1)
    second = system_blocks()
    print("prefix identical across requests:", first == second)

    # Helper 2: one assistant turn asked for three tools at once.
    results = [{"type": "tool_result", "tool_use_id": f"toolu_{i}", "content": "{}"}
               for i in (1, 2, 3)]
    messages = results_to_messages(results)
    print("messages added:", len(messages), [m["role"] for m in messages])

    # Helper 3: one cached step, priced by the report.
    usage = SimpleNamespace(input_tokens=200, cache_creation_input_tokens=0,
                            cache_read_input_tokens=3000, output_tokens=100)
    print(f"reported cost: ${call_cost(usage):.6f}")


if __name__ == "__main__":
    demo()
```

Run `python buggy_optimiser.py`.

---

## Symptoms

Each symptom below is something the team saw in a real run of the full agent, or in the demo above. Match each to a fault. There is one fault per helper, but the symptoms are written from the outside.

**Symptom 1 — "caching made it more expensive".** In the cached run, `cache_creation_input_tokens` is large on every step of every trial and `cache_read_input_tokens` is 0 on every step. The cached run costs more per task than the baseline, which used the same system prompt with no `cache_control`. No error was raised. The prompt is well above the model's minimum size. The demo line `prefix identical across requests:` prints a value that the team did not expect from a "fixed" prefix.

**Symptom 2 — "the parallel change helped at first, then stopped".** On step 1 of each task the model asks for 2 or 3 tools at once, but on later steps and later trials it asks for one tool per turn, and the average tool calls per tool-using message drifts towards 1.0. The `tool s` column shows no gain. The demo line `messages added:` shows a number the team did not expect for a single assistant turn.

**Symptom 3 — "the cache is not saving anything on paper".** The cost report for the cached run is almost the same as the baseline for the same total token counts, even though most of each prompt is read from the cache. A hand calculation for the demo step (200 uncached input tokens, 3,000 cache-read tokens, 100 output tokens, Sonnet 5.5 prices from the file) gives a much lower number than the `reported cost:` line.

---

## What to hand in

1. The three fixed helpers.
2. The demo output before and after each fix.
3. One sentence per fault: what the mistake was, and how you would spot it in the `usage` fields or the `messages` list of a real run.
4. For symptom 3, your hand calculation, shown step by step.

**Check your own fixes**

- After fix 1: the `prefix identical across requests:` line reads `True`, and `system_blocks()` still returns two blocks.
- After fix 2: the `messages added:` line matches what one assistant turn adds to the conversation.
- After fix 3: `reported cost:` equals your hand calculation to six decimal places.

When you are done, compare your three faults with the common mistakes in `lesson.md` section 8.

---

## Part 2 (added 2026-11, deepening) — the fan-out and compaction helpers

The same colleague then added a cached fan-out, a compaction swap and a billed-token report. The code looks reasonable and has **3 more planted faults**, one per helper. Same rules: symptoms only, answers in `solution.md`.

**Time:** about 30 minutes. **Cost:** none. The file is offline, uses a stand-in client, and needs no API key and no `anthropic` package. All data is synthetic. The shape of `usage.iterations` entries (`type`, `input_tokens`, `output_tokens`) is a stand-in shape, as in the lab.

Save as `buggy_fanout.py`.

```python
"""Cached fan-out, compaction swap, billed tokens. Offline, stand-in client. Learning prototype."""
import asyncio
from types import SimpleNamespace


class MockClient:
    """A cache entry is readable only after the first call finishes."""
    def __init__(self):
        self.warm = False

    async def create(self, question):
        hit = self.warm                     # decided when the request starts
        await asyncio.sleep(0.05)
        self.warm = True
        return SimpleNamespace(input_tokens=50,
                               cache_creation_input_tokens=0 if hit else 3000,
                               cache_read_input_tokens=3000 if hit else 0,
                               output_tokens=100)


# ---- Helper 4: run many questions against one cached prefix ----
async def fan_out(client, questions, k=6):
    sem = asyncio.Semaphore(k)

    async def one(q):
        async with sem:
            return await client.create(q)

    return await asyncio.gather(*(one(q) for q in questions), return_exceptions=True)


# ---- Helper 5: put a compaction summary in place of the old messages ----
def swap_in_summary(history, response):
    block = response["content"][0]
    return [{"role": "assistant", "content": [block]}] + history


# ---- Helper 6: count what a response billed ----
def billed_tokens(response):
    u = response["usage"]
    return u["input_tokens"] + u["output_tokens"]


def demo():
    results = asyncio.run(fan_out(MockClient(), [f"q{i}" for i in range(6)]))
    print("fan-out: written", sum(r.cache_creation_input_tokens for r in results),
          "read", sum(r.cache_read_input_tokens for r in results))

    history = [{"role": "user", "content": "Q1"},
               {"role": "assistant", "content": [{"type": "text", "text": "A1"}]},
               {"role": "user", "content": "Q2"},
               {"role": "assistant", "content": [{"type": "text", "text": "A2"}]}]
    response = {"stop_reason": "compaction",
                "content": [{"type": "compaction", "content": "Summary.", "signature": "sig_demo"}],
                "usage": {"input_tokens": 0, "output_tokens": 0,
                          "iterations": [{"type": "compaction",
                                          "input_tokens": 40000, "output_tokens": 1200}]}}
    # The summary covers all four messages in `history`.
    new = swap_in_summary(history, response)
    print("messages after swap:", len(new), [m["role"] for m in new])
    print("billed tokens:", billed_tokens(response))


if __name__ == "__main__":
    demo()
```

Run `python buggy_fanout.py`.

### Symptoms

**Symptom 4 — "the fan-out paid the cache write on every call".** The 6 questions share one 3,000-token cached prefix and were sent together. The total of `cache_creation_input_tokens` is as large as 6 uncached prompts and the total of `cache_read_input_tokens` is 0. No error was raised and every call succeeded. The run was fast, but the bill for the prefix was far higher than the team's estimate for a cached run.

**Symptom 5 — "the summary did not shrink the conversation".** After the compaction swap, the next request is nearly as large as before it. Nothing raised an error and the model still answers. The demo line `messages after swap:` shows more messages than the team expected after a summary that covers the whole history.

**Symptom 6 — "the compaction call was free on the dashboard".** The report for the compaction response shows zero tokens and zero cost, but the provider's usage page shows a billed summarising call. The demo line `billed tokens:` is not what the response says it consumed.

### What to hand in (Part 2)

1. The three fixed helpers. For helper 5 you may change its signature.
2. The demo output before and after each fix.
3. One sentence per fault: the mistake, and the number or list in a real run that would expose it.
4. For symptom 6, say where in the response the true count lives and why the top-level fields are zero.

**Check your own fixes**

- After fix 4: the `fan-out:` line shows `written 3000`, and the `read` total equals the other 5 calls' prefix.
- After fix 5: `messages after swap:` matches the number of messages left after a summary that covers the whole history.
- After fix 6: `billed tokens:` equals the sum of the input and output tokens of every entry the response lists.
- No fix may stop `fan_out` from keeping a failed call in its result list.
