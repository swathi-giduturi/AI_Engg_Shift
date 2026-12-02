Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.6 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the cost meter

### A.1 Reference `cost_meter.py`

```python
"""Cost meter and before/after caching report. Learning prototype, not production."""
import anthropic

SONNET = "claude-sonnet-5-5"
HAIKU_45 = "claude-haiku-4-5-20251001"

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

# USD per million tokens. Read from the pricing page on 2026-11-25. Re-check before use.
PRICES = {
    SONNET: {"input": 2.00, "write_5m": 2.50, "write_1h": 4.00, "read": 0.10, "output": 10.00},
    HAIKU_45: {"input": 1.00, "write_5m": 1.25, "write_1h": 2.00, "read": 0.10, "output": 5.00},
}

# Minimum cacheable prompt length in tokens. Read from the prompt-caching page on 2026-11-25.
MIN_CACHE_TOKENS = {SONNET: 512, HAIKU_45: 4096}


def total_input(usage):
    """All input tokens of one call: uncached + written to cache + read from cache."""
    return (usage.input_tokens
            + (usage.cache_creation_input_tokens or 0)
            + (usage.cache_read_input_tokens or 0))


def cost_of(usage, prices):
    """Cost in USD of one call. Prices 5-minute and 1-hour cache writes separately."""
    read = usage.cache_read_input_tokens or 0
    written = usage.cache_creation_input_tokens or 0
    split = getattr(usage, "cache_creation", None)
    written_1h = getattr(split, "ephemeral_1h_input_tokens", 0) or 0
    written_5m = written - written_1h
    total = (
        usage.input_tokens * prices["input"]
        + written_5m * prices["write_5m"]
        + written_1h * prices["write_1h"]
        + read * prices["read"]
        + usage.output_tokens * prices["output"]
    )
    return total / 1_000_000


def cache_outcome(usage):
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    if read and written:
        return "read+write"
    if read:
        return "read"
    if written:
        return "write"
    return "none"


def build_request(model, question, cached):
    """Keyword arguments for client.messages.create. Stable content first."""
    runbook_block = {"type": "text", "text": RUNBOOK}  # a new dictionary on every call
    if cached:
        runbook_block["cache_control"] = {"type": "ephemeral"}
    return {
        "model": model,
        "max_tokens": 150,
        "system": [{"type": "text", "text": SYSTEM_INTRO}, runbook_block],
        "messages": [{"role": "user", "content": question}],
    }


def _long_enough_to_cache(client, model, question):
    """Count the whole request once. Below the model's minimum, caching cannot happen."""
    request = build_request(model, question, cached=False)
    count = client.messages.count_tokens(
        model=request["model"], system=request["system"], messages=request["messages"]
    )
    return count.input_tokens >= MIN_CACHE_TOKENS[model]


def run_batch(client, model, questions, cached):
    if model not in PRICES or model not in MIN_CACHE_TOKENS:
        raise ValueError(
            f"No price row or caching minimum for model {model!r}. Add both to PRICES and "
            "MIN_CACHE_TOKENS, read from the pricing and prompt-caching pages for that "
            "exact model. Do not reuse another model's numbers."
        )
    mark = bool(cached and questions and _long_enough_to_cache(client, model, questions[0]))
    rows = []
    for question in questions:
        usage = client.messages.create(**build_request(model, question, mark)).usage
        rows.append({
            "question": question,
            "input": usage.input_tokens,
            "write": usage.cache_creation_input_tokens or 0,
            "read": usage.cache_read_input_tokens or 0,
            "output": usage.output_tokens,
            "total_input": total_input(usage),
            "outcome": cache_outcome(usage),
            "cost": cost_of(usage, PRICES[model]),
        })
    return rows


def summarise(rows):
    summary = {"calls": len(rows)}
    for key in ("total_input", "write", "read", "output", "cost"):
        summary[key] = sum(row[key] for row in rows)
    return summary


def report(before, after):
    lines = ["batch | calls | total input | cache write | cache read | output | cost USD"]
    for label, rows in (("before", before), ("after", after)):
        s = summarise(rows)
        lines.append(f"{label} | {s['calls']} | {s['total_input']} | {s['write']} | "
                     f"{s['read']} | {s['output']} | {s['cost']:.6f}")
    before_cost = summarise(before)["cost"]
    after_cost = summarise(after)["cost"]
    if before_cost > 0:
        percent = (before_cost - after_cost) / before_cost * 100
        lines.append(f"saving: {percent:.1f} percent of the before cost")
    else:
        lines.append("saving: not available, the before cost is 0")
    return "\n".join(lines)


def _print_rows(label, rows):
    print(label)
    print("input | write | read | output | total input | outcome | cost USD | question")
    for row in rows:
        print(row["input"], "|", row["write"], "|", row["read"], "|", row["output"], "|",
              row["total_input"], "|", row["outcome"], "|", f"{row['cost']:.6f}", "|",
              row["question"])


if __name__ == "__main__":
    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
    before_rows = run_batch(client, SONNET, QUESTIONS, cached=False)
    after_rows = run_batch(client, SONNET, QUESTIONS, cached=True)
    _print_rows("BEFORE (no caching)", before_rows)
    _print_rows("AFTER (caching)", after_rows)
    print(report(before_rows, after_rows))
```

### A.2 Expected output of `check_offline.py`

Every line starts with `PASS`. There are 32 lines: 1a to 1j (10), 2a to 2g (7), 3a to 3k (11), 4a to 4d (4).

### A.3 The reasoning for each decision

**`total_input` is its own function.** The lesson's most common mistake is reading `input_tokens` as the total. Giving the sum a name means the rest of the code never adds the fields by hand, and never forgets one. Check 3d shows the point: total input per question is the same before and after caching. Caching changed the price of the tokens, not the number of them.

**`or 0` on the cache fields.** A cache field can arrive empty. `None + 5` raises a `TypeError`, and `None * price` does too. The lesson calls this a defensive choice. Check 1i tests it.

**`cost_of` splits the writes.** A 1-hour write costs 2 times the base input price and a 5-minute write 1.25 times. The lesson's function priced all writes as 5-minute writes and said so. Here the 1-hour part comes from `usage.cache_creation.ephemeral_1h_input_tokens`, and the 5-minute part is the rest of `cache_creation_input_tokens`. The lesson states that the two parts add up to `cache_creation_input_tokens`, so subtracting is safe. `getattr(..., None)` means a usage object without the `cache_creation` object still works: `getattr(None, "ephemeral_1h_input_tokens", 0)` returns 0, so every write is priced as a 5-minute write.

**`cost_of` takes a price row, not a model name.** The function then has no hidden lookup. The caller decides which row applies, in one visible place: `PRICES[model]` inside `run_batch`. Check 4c confirms that the Haiku batch used the Haiku row.

**Prices and minimums live in two dictionaries with the date they were read.** They change often and differ per model. One place to update is safer than numbers spread through the code.

**An unknown model is refused before any request.** The tempting alternative is a default, such as "use the Sonnet row". That is lesson mistake 9: a cost off by a fixed ratio, with nothing to tell you. Raising first also means no money is spent on a batch that cannot be priced. The message names the model and says what to do.

**`build_request` makes a new block dictionary on every call.** If the runbook block were one module-level dictionary, `runbook_block["cache_control"] = ...` would change it for good, and every later "uncached" request would carry the breakpoint. Your "before" batch would then be cached, and the before and after numbers would look the same. Check 2e builds a cached request first and an uncached one after it to catch exactly this.

**Stable first, changing last.** The order the cache sees is tools, then system, then messages. The intro and the runbook never change, so they are the system blocks. The question changes on every call, so it is the user message, after the breakpoint. Check 2c compares the serialised `system` of two different questions and expects them to be identical.

**The breakpoint is on the runbook block, the last stable block.** Everything up to and including the marked block is the prefix. Marking the intro block would give a prefix of a few tens of tokens, below any model's minimum, and nothing would be cached.

**Explicit breakpoint, not automatic caching.** The questions differ. Automatic caching puts the breakpoint on the last cacheable block, which here is the question. The stable part we want to pin is the runbook, so we say so ourselves. Explicit breakpoints are also the Established form, and the only form that works on Amazon Bedrock.

**Count once, then decide.** A prompt below the model's minimum is processed without caching and no error is returned. The count turns that silent case into a decision the code makes on purpose. The count covers the whole request, so it is a little larger than the prefix. The guard is therefore one-sided: a count below the minimum proves the prefix cannot be cached. A count just above it does not prove the prefix can be. That is why the real evidence is still `cache_outcome` on the rows.

**`count_tokens` is called with `model`, `system` and `messages` only.** The lesson's call takes those inputs. `max_tokens` belongs to message creation, so the helper picks the three keys out and does not pass the whole request dictionary.

**Count once per batch.** Counting is free but has its own requests-per-minute limit. The prefix is the same for every question, so one count answers the question for the whole batch. Check 3j expects exactly one count for the cached batch and none for the uncached one.

**`run_batch` takes the client as an argument.** That makes it testable with the fake at no cost. It also means the function never touches the API key.

**Each row keeps the raw fields and the derived ones.** `input`, `write`, `read` and `output` are what the API reported. `total_input`, `outcome` and `cost` are what we worked out. Keeping both lets a reader check the arithmetic.

**`report` guards the division.** With an empty "before" batch the cost is 0, and a percentage of 0 is meaningless.

**The report never prints the runbook.** It prints numbers and, per row, the question. In a real system the cached document may be confidential, and a cost report is the kind of text that gets pasted into chat.

### A.4 What your `results.md` should say

Numbers are yours, so there is no reference table. The three answers should contain these points.

- **Why run 1 saves less.** In run 1 the first cached call is a write at 1.25 times the input price. In runs 2 and 3 the entry is still alive, because each use restarts the 5 minutes, so all five calls are reads. A saving quoted from one run depends on whether the cache was warm.
- **The most misleading single number.** `input_tokens` on a cached call. It is only the tokens after the breakpoint. Reported alone it looks like the prompt shrank by 99 percent. A fair second answer is the cost of the first cached call alone, which makes caching look more expensive than no caching.
- **Questions 10 minutes apart.** Each call arrives after the 5-minute entry has expired, so every call is a write and none is a read. The "after" batch costs more than the "before" batch. The fix inside this lesson is the 1-hour TTL, `{"type": "ephemeral", "ttl": "1h"}`, at 2 times the input price for the write, which pays for itself after two reads. If there would be fewer than two reads inside the hour, do not cache.

### A.5 Known limits of this answer

These are outside this topic, or left out to keep the exercise small. Do not fix them now.

- API errors are not handled. Topic 2.4 covers them.
- The guard counts the whole request, not the exact prefix.
- Each batch is one pass over five questions. That is enough to see a write and reads. It is not enough to quote a saving to anyone, which is why check 5 asks for three runs.
- The script only ever requests the 5-minute TTL. `cost_of` can price a 1-hour write, but `build_request` cannot ask for one.
- The fake's token numbers are not real token counts. Only the real runs in check 5 are measurements.

---

## Part B — Debug task: the release-notes cost report

### B.1 The three faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | A new request ID at the very start of the cached prefix on every call | `build_request`: `f"Request ID: {uuid.uuid4()}. You answer ..."` | 3 |
| 2 | `input_tokens` is treated as the whole input, in the cost and in the report | `cost_of`: no write term and no read term. `measure`: `"input": usage.input_tokens` under the heading "total input" | 1 |
| 3 | The price row belongs to another model | `PRICE = PRICES["claude-haiku-4-5-20251001"]` while `MODEL = "claude-sonnet-5-5"` | 9 |

### B.2 Why each symptom appears

**Symptom 1 — a write on every call, never a read.** A cache hit needs an exact match of all content up to the breakpoint. The breakpoint is on the notes block, so the prefix is the intro block plus the notes. The intro block starts with a fresh `uuid4()` on every call, so the prefix is never the same twice. Each call finds no entry and writes a new one. Running faster does not help, because this has nothing to do with the 5-minute lifetime.

**Symptom 2 — "under 100 input tokens" and "over 90 percent saved", while the bill went up.** Once a breakpoint is in place, `input_tokens` holds only the tokens after it: here, the question. The script prints that number under "total input", and `cost_of` prices only that number plus the output. The thousands of tokens written to the cache appear in the table's write column but are in neither the total nor the cost. So the report shows a tiny input and a tiny cost. The account tells the truth: every call paid for a cache write at 1.25 times the input price.

**Symptom 3 — exactly half, even with no caching.** `PRICE` is the Claude Haiku 4.5 row: input $1 and output $5. The calls go to Claude Sonnet 5.5: input $2 and output $10. Both prices are exactly half, so every uncached cost is exactly half. It is a fixed ratio, which is the sign the lesson gives for mistake 9. It probably came from an earlier version of the script that used the other model.

### B.3 The fixed code

Three places change. Everything else stays as it was. `import uuid` is no longer needed, so remove it.

```python
PRICE = PRICES[MODEL]                                   # fix 3: the row for the model in use
```

```python
def build_request(question, cached):
    notes_block = {"type": "text", "text": NOTES}
    if cached:
        notes_block["cache_control"] = {"type": "ephemeral"}
    return {
        "model": MODEL,
        "max_tokens": 200,
        "system": [
            {"type": "text",                            # fix 1: nothing that changes per request
             "text": "You answer questions about release notes. Use only the notes."},
            notes_block,
        ],
        "messages": [{"role": "user", "content": question}],
    }


def cost_of(usage, prices):
    """Cost in USD of one call. Treats every cache write as a 5-minute write."""
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    return (usage.input_tokens * prices["input"]
            + written * prices["write_5m"]              # fix 2: price the write bucket
            + read * prices["read"]                     # fix 2: price the read bucket
            + usage.output_tokens * prices["output"]) / 1_000_000


def measure(client, cached):
    rows = []
    for question in QUESTIONS:
        usage = client.messages.create(**build_request(question, cached)).usage
        written = usage.cache_creation_input_tokens or 0
        read = usage.cache_read_input_tokens or 0
        rows.append({
            "input": usage.input_tokens + written + read,   # fix 2: the real total input
            "write": written,
            "read": read,
            "output": usage.output_tokens,
            "cost": cost_of(usage, PRICE),
        })
    return rows
```

### B.4 Expected output after the fix

We did not run it, and the fake's token numbers depend on text lengths, so this is the shape and not the digits.

```text
BEFORE (no caching)
call | total input | cache write | cache read | output | cost USD
1 | <T1> | 0 | 0 | 40 | ...
2 | <T2> | 0 | 0 | 40 | ...
3 | <T3> | 0 | 0 | 40 | ...
total input: <T1+T2+T3> | total cost: ...
AFTER (caching)
call | total input | cache write | cache read | output | cost USD
1 | <T1> | <P> | 0 | 40 | ...        (the highest cost in the report)
2 | <T2> | 0 | <P> | 40 | ...
3 | <T3> | 0 | <P> | 40 | ...
total input: <T1+T2+T3> | total cost: ...
Saving: about 50 percent
metered total input, calls 1-3 BEFORE then 1-3 AFTER: [<T1>, <T2>, <T3>, <T1>, <T2>, <T3>]
```

`<P>` is the size of the prefix: the intro block plus the notes. `<T1>` to `<T3>` are a few thousand each and differ only by the length of the question. The "total input" column now matches the metered line, call for call.

The hand check for symptom 3: BEFORE call 1 cost = (`<T1>` x 2 + 40 x 10) / 1,000,000.

### B.5 The reasoning for each fix

**Fix 1: take the request ID out of the prefix.** The rule is: content that never changes first, content that changes last. If the team needs a request ID for tracing, the best place is the script's own log, next to the `usage` it recorded. It does not need to be sent to the model at all. If it must be in the request, put it after the breakpoint, for example at the end of the user message. A tempting wrong fix is to move the `cache_control` marker to the intro block, "so the breakpoint is before the notes". That makes the prefix end after a block that still changes on every call and is far below the minimum, so nothing is ever cached. Another wrong fix is the 1-hour TTL: lifetime is not the problem.

**Fix 2: add the three input fields for the total, and price each bucket.** Total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. The cost formula has four terms, one per usage field. The fix touches two lines because the same wrong idea was used twice: once in the money and once in the table. Fixing only `cost_of` leaves a report that still claims the prompt shrank. Fixing only the table leaves a cost that is still too good. The `or 0` guards are a defensive addition, as in the lesson.

**Fix 3: look the price row up by the model actually used.** `PRICES[MODEL]` cannot drift away from `MODEL`. A tempting wrong fix is to edit the numbers in the Haiku row until the output looks right. The rows were correct. The lookup was wrong.

**The written question in step 5.** Before the fixes, caching was costing the team money. Every cached call was a write, at 1.25 times the base input price for the whole prefix, and there was never a read at 0.1 times to earn it back. A 5-minute cache pays for itself after one read, and this code never got one. The report hid this twice over: fault 2 left the writes out of the cost, and fault 3 halved what was left.

**What was not a fault.** The breakpoint is on the right block: the last stable one. The notes text is built from a fixed formula, so it is identical on every call. A new `notes_block` dictionary is made on each call, so the uncached requests carry no marker. The prefix is far above the 512-token minimum for this model. The question is after the breakpoint. Three calls per batch is thin evidence (lesson mistake 11), but it is a limit of the measurement, not one of the three planted faults. If you "fixed" any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if `repro.py` gives every result in the "when all three are fixed" table in `debug.md`. If your "total input" column matches the metered line and your BEFORE cost matches the hand calculation, faults 2 and 3 are fixed, however you wrote the code.
