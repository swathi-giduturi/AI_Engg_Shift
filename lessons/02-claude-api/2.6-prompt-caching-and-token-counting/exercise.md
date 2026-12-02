Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fake_cache_client.py`, `check_offline.py`) and the outputs stated for it.

# 2.6 Solo exercise — a cost meter for an on-call runbook helper

Build this from a blank file. Do not copy your lab files and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 to 120 minutes.

**Cost.** Checks 1 to 4 use a fake client and cost nothing. Check 5 runs your script three times against the real API. Each run is 10 calls with a prompt of roughly one to two thousand tokens (count it) and at most 150 output tokens. At the prices read on 2026-11-25 our estimate is roughly 3 to 5 US cents per run, so 10 to 15 cents in all. That is an estimate, not a measurement. Check the pricing page listed in `resources.md` first, and set a monthly spend limit in the Anthropic Console (or check whether one can be set).

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). `cost_meter.py` imports `anthropic` at the top, so the package must be installed even for the free offline checks. The offline checks do not need an API key.

---

## Goal

An on-call team has a long runbook. A runbook is a document that says what to do when an alert fires. A helper script sends the whole runbook to the model with every question. Each question is different, but the runbook is the same.

You will write a module that:

1. turns any `usage` object into a total input figure and a cost, for more than one model;
2. builds the request so that the runbook can be cached;
3. counts the request first, and does not ask for caching when the prompt is certainly too short for the model;
4. runs the same five questions without and with caching, and reports the before and after numbers.

All data is synthetic. No real system is touched.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `cost_meter.py`.

```python
RUNBOOK = "\n".join(
    f"Alert {i}: if service-{i} error rate passes {i + 2} percent, page team-{i % 5} "
    f"and wait {i * 2} minutes before a restart."
    for i in range(1, 61)
)

SYSTEM_INTRO = ("You are an on-call assistant. Answer only from the runbook text. "
                "If the runbook does not cover it, say so.")

QUESTIONS = [
    "Which team do I page for alert 7?",
    "How long do I wait before restarting service-12?",
    "At what error rate does alert 30 fire?",
    "Which alerts page team-3? List the first three.",
    "What do I do when service-99 has a high error rate?",
]
```

Prices, in USD per million tokens, read from the pricing page on 2026-11-25. Type these into your own `PRICES` dictionary.

| Model ID | Input | 5-minute write | 1-hour write | Cache read | Output |
|---|---|---|---|---|---|
| `claude-sonnet-5-5` | 2.00 | 2.50 | 4.00 | 0.10 | 10.00 |
| `claude-haiku-4-5-20251001` | 1.00 | 1.25 | 2.00 | 0.10 | 5.00 |

Minimum cacheable length: 512 tokens for `claude-sonnet-5-5`, 4,096 tokens for `claude-haiku-4-5-20251001`.

---

## Requirements

### R1. Module layout

`cost_meter.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `RUNBOOK`, `SYSTEM_INTRO`, `QUESTIONS` | The starter data, unchanged. |
| `PRICES` | A dictionary keyed by model ID. Each value is a dictionary with exactly the keys `input`, `write_5m`, `write_1h`, `read`, `output`. Both models from the table. A comment gives the date the prices were read. |
| `MIN_CACHE_TOKENS` | A dictionary keyed by model ID, with the two minimums above. |
| `total_input(usage)` | Returns the total input tokens of one call, as an integer. |
| `cost_of(usage, prices)` | Returns the cost in USD of one call, as a float. `prices` is one row of `PRICES`. |
| `cache_outcome(usage)` | Returns one of four strings: `"read"`, `"write"`, `"read+write"`, `"none"`. |
| `build_request(model, question, cached)` | Returns a dictionary of keyword arguments for `client.messages.create`. Makes no API call. |
| `run_batch(client, model, questions, cached)` | Sends one request per question and returns a list of row dictionaries. `client` is passed in. Do not create the client inside this function. |
| `summarise(rows)` | Returns one dictionary of totals for a batch. |
| `report(before, after)` | Returns a string that compares two batches. |

When the file is run as a script, it creates `anthropic.Anthropic()`, runs the five questions on `claude-sonnet-5-5` without caching, then with caching, prints every row of both batches, and prints the string from `report`.

### R2. Reading usage

- `total_input` adds the three input fields. A cache field that is `None` counts as 0.
- `cost_of` prices each of the four usage fields with its own price and divides by one million.
- `cost_of` prices 1-hour writes at `write_1h`. When `usage` has a `cache_creation` object, use its `ephemeral_1h_input_tokens` for the 1-hour part, and price the rest of `cache_creation_input_tokens` at `write_5m`. When `usage` has no `cache_creation` object, price every write at `write_5m`. (The lesson's function left this out on purpose. Here you add it.)
- `cache_outcome` looks only at the two cache fields: both above 0 gives `"read+write"`, only the read field gives `"read"`, only the write field gives `"write"`, neither gives `"none"`.

### R3. Building the request

`build_request` returns a dictionary with these keys and no others: `model`, `max_tokens` (150), `system`, `messages`.

- `system` is a list of two text blocks: `SYSTEM_INTRO` first, `RUNBOOK` second.
- `messages` is `[{"role": "user", "content": question}]`, with the question as a plain string.
- With `cached=True`, the runbook block carries an explicit breakpoint, `{"type": "ephemeral"}`. No other block carries one. Do not use the top-level automatic field in this exercise.
- With `cached=False`, there is no `cache_control` anywhere.
- The `system` list is the same, character for character, for every question. Nothing that changes per request goes into it.

### R4. Running a batch

`run_batch(client, model, questions, cached)`:

- If `model` has no row in `PRICES` or no entry in `MIN_CACHE_TOKENS`, raise an exception before any request is made. The message names the model and says what to do next. Never fall back to another model's numbers.
- With `cached=True`, first count the request for the first question with `client.messages.count_tokens`. If the count is below the model's minimum, send every request in the batch without a breakpoint. The count covers the whole request, so it is a little larger than the prefix. That is fine for this guard: if the whole request is below the minimum, the prefix certainly is.
- Count once per batch, not once per question. With `cached=False`, do not count at all.
- Send the questions in order, one request each.
- Return one row per question, in order. Each row is a dictionary with exactly these keys:

| Key | Value |
|---|---|
| `question` | The question text |
| `input` | `usage.input_tokens` |
| `write` | Cache write tokens, 0 if empty |
| `read` | Cache read tokens, 0 if empty |
| `output` | `usage.output_tokens` |
| `total_input` | From `total_input(usage)` |
| `outcome` | From `cache_outcome(usage)` |
| `cost` | From `cost_of(usage, PRICES[model])` |

### R5. Reporting

- `summarise(rows)` returns a dictionary with exactly these keys: `calls` (number of rows), `total_input`, `write`, `read`, `output` and `cost`, each the sum over the rows.
- `report(before, after)` returns a string. It shows, for each batch: calls, total input, cache write, cache read, output and cost. Costs are printed with 6 decimal places. It ends with a line that contains the word `saving` and the saving as a percentage of the before cost. If the before cost is 0, it says the saving is not available and does not divide.

---

## Constraints

- Only the Python standard library and the `anthropic` package.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in a print, or in an error message.
- No tools and no agent loop in this exercise. One request per question.
- The report never prints the runbook text.
- Use explicit breakpoints only.

---

## How to check it works

### Check kit, part 1 — `fake_cache_client.py`

This is test scaffolding, not part of your answer. Copy it into the same folder. It stands in for the Anthropic client and imitates a few documented caching rules: the cache order (tools, system, messages), exact match of the prefix up to a breakpoint, the per-model minimum with no error below it, and the limit of 4 breakpoints. Its "tokenizer" is a rough stand-in (one token per 4 characters), so its numbers are not real token counts. Its cache entries never expire. It is used again in `debug.md`.

```python
"""Stand-in for the Anthropic client that imitates prompt caching. Costs nothing.
Test scaffolding only. It copies a few documented rules and nothing more."""
import json
from types import SimpleNamespace

MIN_CACHE_TOKENS = {"claude-sonnet-5-5": 512, "claude-haiku-4-5-20251001": 4096}


def fake_tokens(text):
    """Rough stand-in for a tokenizer: 1 token per 4 characters. Not a real count."""
    return len(text) // 4


def _blocks(kwargs):
    """Flatten a request into [text, cache_control] pairs in cache order."""
    out = []
    for tool in kwargs.get("tools") or []:
        body = {key: value for key, value in tool.items() if key != "cache_control"}
        out.append([json.dumps(body), tool.get("cache_control")])
    system = kwargs.get("system") or []
    if isinstance(system, str):
        system = [{"type": "text", "text": system}]
    for block in system:
        out.append([block["text"], block.get("cache_control")])
    for message in kwargs["messages"]:
        content = message["content"]
        if isinstance(content, str):
            content = [{"type": "text", "text": content}]
        for block in content:
            out.append([message["role"] + ": " + block.get("text", ""),
                        block.get("cache_control")])
    return out


class FakeMessages:
    def __init__(self):
        self.cache = set()       # prefixes written so far (this fake never expires them)
        self.calls = 0           # number of create calls
        self.count_calls = 0     # number of count_tokens calls
        self.requests = []       # the keyword arguments of each create call
        self.metered_input = []  # the true total input of each create call

    def count_tokens(self, **kwargs):
        self.count_calls += 1
        return SimpleNamespace(input_tokens=sum(fake_tokens(t) for t, _ in _blocks(kwargs)))

    def create(self, **kwargs):
        blocks = _blocks(kwargs)
        top_level = kwargs.get("cache_control")
        if top_level and blocks and not blocks[-1][1]:
            blocks[-1][1] = top_level  # automatic caching: mark the last block
        marks = [i for i, (_, control) in enumerate(blocks) if control]
        if len(marks) > 4:
            raise RuntimeError("Simulated 400: at most 4 cache breakpoints per request.")

        self.calls += 1
        self.requests.append(kwargs)
        minimum = MIN_CACHE_TOKENS.get(kwargs["model"], 512)
        sizes = [fake_tokens(t) for t, _ in blocks]
        total = sum(sizes)
        self.metered_input.append(total)

        read = 0
        longest = 0
        ttl = None
        for i in marks:
            size = sum(sizes[: i + 1])
            if size < minimum:
                continue  # too short: not cached, and no error
            key = "\x00".join(t for t, _ in blocks[: i + 1])
            if key in self.cache:
                read = max(read, size)
            self.cache.add(key)
            longest = size
            ttl = blocks[i][1].get("ttl")
        written = longest - read
        written_1h = written if ttl == "1h" else 0

        usage = SimpleNamespace(
            input_tokens=total - read - written,
            cache_creation_input_tokens=written,
            cache_read_input_tokens=read,
            output_tokens=40,
            cache_creation=SimpleNamespace(
                ephemeral_5m_input_tokens=written - written_1h,
                ephemeral_1h_input_tokens=written_1h,
            ),
        )
        return SimpleNamespace(
            stop_reason="end_turn",
            content=[SimpleNamespace(type="text", text="scripted answer")],
            usage=usage,
        )


class FakeClient:
    def __init__(self):
        self.messages = FakeMessages()
```

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too.

```python
"""Offline checks for cost_meter.py. No API calls, no cost."""
import json
from types import SimpleNamespace

import cost_meter as cm
from fake_cache_client import FakeClient

SONNET = "claude-sonnet-5-5"
HAIKU = "claude-haiku-4-5-20251001"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def usage(inp, written, read, out, **extra):
    return SimpleNamespace(input_tokens=inp, cache_creation_input_tokens=written,
                           cache_read_input_tokens=read, output_tokens=out, **extra)


def close(a, b):
    return abs(a - b) < 1e-9


# --- Check 1: prices, totals, cost ---
check("1a price rows for both models",
      cm.PRICES[SONNET] == {"input": 2.00, "write_5m": 2.50, "write_1h": 4.00,
                            "read": 0.10, "output": 10.00}
      and cm.PRICES[HAIKU] == {"input": 1.00, "write_5m": 1.25, "write_1h": 2.00,
                               "read": 0.10, "output": 5.00})
check("1b caching minimums for both models",
      cm.MIN_CACHE_TOKENS[SONNET] == 512 and cm.MIN_CACHE_TOKENS[HAIKU] == 4096)

read_call = usage(20, 0, 5000, 200)
write_call = usage(20, 5000, 0, 200)
check("1c total input adds the three input fields",
      cm.total_input(read_call) == 5020 and cm.total_input(write_call) == 5020)
check("1d cost of a cache read on Sonnet 5.5",
      close(cm.cost_of(read_call, cm.PRICES[SONNET]), 0.00254))
check("1e cost of a 5-minute write on Sonnet 5.5",
      close(cm.cost_of(write_call, cm.PRICES[SONNET]), 0.01454))
check("1f the same read at Haiku 4.5 prices",
      close(cm.cost_of(read_call, cm.PRICES[HAIKU]), 0.00152))

hour_call = usage(20, 5000, 0, 200, cache_creation=SimpleNamespace(
    ephemeral_5m_input_tokens=0, ephemeral_1h_input_tokens=5000))
check("1g a 1-hour write is priced at write_1h",
      close(cm.cost_of(hour_call, cm.PRICES[SONNET]), 0.02204))
mixed_call = usage(0, 3000, 0, 0, cache_creation=SimpleNamespace(
    ephemeral_5m_input_tokens=1000, ephemeral_1h_input_tokens=2000))
check("1h mixed 5-minute and 1-hour writes are priced separately",
      close(cm.cost_of(mixed_call, cm.PRICES[SONNET]), 0.0105))

empty_call = usage(100, None, None, 10)
check("1i empty cache fields count as 0",
      cm.total_input(empty_call) == 100
      and close(cm.cost_of(empty_call, cm.PRICES[SONNET]), 0.0003))
check("1j the four cache outcomes",
      [cm.cache_outcome(u) for u in (read_call, write_call, usage(5, 300, 4000, 9), empty_call)]
      == ["read", "write", "read+write", "none"])

# --- Check 2: the request ---
a = cm.build_request(SONNET, "first question", True)
b = cm.build_request(SONNET, "second question", True)
plain = cm.build_request(SONNET, "first question", False)
check("2a system is a list of blocks with the runbook last",
      isinstance(a["system"], list) and a["system"][-1]["text"] == cm.RUNBOOK)
check("2b the breakpoint is on the last system block and nowhere else",
      a["system"][-1].get("cache_control") == {"type": "ephemeral"}
      and all("cache_control" not in block for block in a["system"][:-1]))
check("2c the prefix is identical for two different questions",
      json.dumps(a["system"]) == json.dumps(b["system"]))
check("2d the question comes last, as plain text",
      a["messages"] == [{"role": "user", "content": "first question"}])
check("2e an uncached request has no cache_control anywhere",
      "cache_control" not in plain
      and all("cache_control" not in block for block in plain["system"]))
check("2f explicit breakpoints only: no top-level cache_control",
      "cache_control" not in a)
check("2g the same text is sent with and without caching",
      [block["text"] for block in plain["system"]] == [block["text"] for block in a["system"]])

# --- Check 3: before and after, against the fake cache ---
fake = FakeClient()
before = cm.run_batch(fake, SONNET, cm.QUESTIONS, cached=False)
after = cm.run_batch(fake, SONNET, cm.QUESTIONS, cached=True)
n = len(cm.QUESTIONS)
check("3a one row and one request per question",
      len(before) == n and len(after) == n and fake.messages.calls == 2 * n)
check("3b nothing is cached in the before batch",
      all(row["outcome"] == "none" for row in before))
check("3c after: the first call writes, every later call reads",
      [row["outcome"] for row in after] == ["write"] + ["read"] * (n - 1))
check("3d total input per question is the same before and after",
      [row["total_input"] for row in before] == [row["total_input"] for row in after])
check("3e total input matches what the fake metered",
      [row["total_input"] for row in before + after] == fake.messages.metered_input)
check("3f on a read, only the question is left at full price",
      all(row["input"] < 100 for row in after[1:]))
check("3g the first cached call costs more than the first uncached call",
      after[0]["cost"] > before[0]["cost"])
sb, sa = cm.summarise(before), cm.summarise(after)
check("3h the cached batch is cheaper overall", sa["cost"] < sb["cost"])
check("3i the summary is the sum of the rows",
      sa["calls"] == n
      and sa["total_input"] == sum(row["total_input"] for row in after)
      and sa["read"] == sum(row["read"] for row in after)
      and sa["write"] == sum(row["write"] for row in after)
      and close(sa["cost"], sum(row["cost"] for row in after)))
check("3j counted once for the cached batch, never for the uncached one",
      fake.messages.count_calls == 1)
text = cm.report(before, after)
check("3k the report is a string with both costs and a saving line",
      isinstance(text, str) and f"{sb['cost']:.6f}" in text
      and f"{sa['cost']:.6f}" in text and "saving" in text.lower())

# --- Check 4: a model with a higher minimum, and an unknown model ---
fake = FakeClient()
rows = cm.run_batch(fake, HAIKU, cm.QUESTIONS, cached=True)
check("4a below the model's minimum, nothing is cached",
      all(row["outcome"] == "none" for row in rows))
check("4b and no breakpoint was sent at all",
      all("cache_control" not in block
          for request in fake.messages.requests for block in request["system"]))
check("4c the cost uses that model's own price row",
      close(rows[0]["cost"], (rows[0]["input"] * 1.00 + rows[0]["output"] * 5.00) / 1_000_000))

fake = FakeClient()
try:
    cm.run_batch(fake, "claude-not-in-my-table", cm.QUESTIONS, cached=True)
    check("4d an unknown model is refused", False)
except Exception as exc:
    check("4d an unknown model is refused before any request, with a useful message",
          fake.messages.calls == 0 and "claude-not-in-my-table" in str(exc)
          and len(str(exc)) > 60)
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. There are 32 lines. If the script crashes instead, read the last line of the traceback:

- A `TypeError` that mentions `NoneType` in check 1 means a cache field of `None` was used in arithmetic.
- An `AttributeError` that mentions `cache_creation` means you read that object without checking it is there.
- A `KeyError` from inside `fake_cache_client.py` means your request is missing `model` or `messages`, or a system block is missing `text`.

### Check 5 — three real runs, and your written results (small cost)

1. Run the script once.

   ```bash
   python cost_meter.py
   ```

   Expected: five "before" rows with outcome `none`. Five "after" rows: the first is `write` and the other four are `read`. For each question, total input is the same before and after, or within a few tokens. The first "after" row is the only one with a cache write, so it usually has the highest cost of all ten rows (a long answer on another row can outweigh it, because output length varies). The report shows a positive saving.

   If every "after" row is `none`, look at what your count returned before you look at anything else.

2. Run it a second and a third time, each within 5 minutes of the run before.

   Expected: now all five "after" rows are `read`, including the first. The saving is larger than in run 1.

3. Create `results.md`. For each of the three runs, paste the report. Add: the model ID, the date, the date the prices were read, and the token count your code got from `count_tokens`. Then answer in two or three sentences each:

   - Why is the saving in run 1 smaller than in runs 2 and 3?
   - Which single number would mislead a reader most if you reported it alone, and why?
   - If the five questions arrived 10 minutes apart, what would the "after" batch look like, and what would you change?

Your `results.md` is the deliverable for this topic's outcome: before and after numbers that you measured.

### Then grade yourself

Open `rubric.md` and grade your file and your `results.md`. After that, read `solution.md` and compare.

Keep `cost_meter.py`. Topics 8.1 and 11.1 build on it.
