Try the exercise and debug task before reading this.
If a step fails, check the current official docs listed in resources.md.

What was and was not run (this replaces any blanket "not run" statement): the code check on 2026-11-27 ran the offline code here (`optimise_kit.py`, `scale_kit.py`, and the debug fixes) and the outputs stated matched. The API-calling parts (Part C and Part D of the exercise) have no reference code here and were not run by the content team.

# 11.3 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes `check_offline.py` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: `optimise_kit.py`

```python
import re
import statistics

BATCH_FORBIDDEN = ("stream", "speed", "fallbacks")
CUSTOM_ID = re.compile(r"^[a-zA-Z0-9_-]{1,64}$")


def cost_of(usage, prices):
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    total = (usage.input_tokens * prices["input"]
             + written * prices["write_5m"]
             + read * prices["read"]
             + usage.output_tokens * prices["output"])
    return total / 1_000_000


def batch_cost(usages, prices):
    # 0.5 = the batch discount: all usage at 50% of standard prices
    return 0.5 * sum(cost_of(u, prices) for u in usages)


def trim_hits(hits, fields, max_hits):
    if max_hits < 1:
        raise ValueError(f"max_hits must be at least 1, got {max_hits}. Ask for at least one hit.")
    if not fields:
        raise ValueError("fields is empty. Name the fields the model needs, for example ('id', 'title').")
    out = []
    for hit in hits[:max_hits]:
        missing = [f for f in fields if f not in hit]
        if missing:
            raise ValueError(f"hit {hit.get('id')!r} has no field(s) {missing}. "
                             f"Fields present: {sorted(hit)}. Fix the names in `fields`.")
        out.append({f: hit[f] for f in fields})      # a new dict: the input is untouched
    return out


def mechanism_ok(lever, rows):
    if lever == "caching":
        return any(r["cache_read"] > 0 for r in rows)
    if lever == "parallel":
        using = [r["tool_calls"] for r in rows if r["tool_calls"] > 0]
        return bool(using) and sum(using) / len(using) > 1.0
    raise ValueError(f"unknown lever {lever!r}. Use 'caching' or 'parallel'.")


def split_cold_warm(runs):
    cold, warm = [], []
    for rows in runs:
        first = min(rows, key=lambda r: r["step"])
        (warm if first["cache_read"] > 0 else cold).append(rows)
    return cold, warm


def _per_task(runs):
    tasks = {}
    for rows in runs:
        t = tasks.setdefault(rows[0]["task_id"], {"cost": [], "secs": []})
        t["cost"].append(sum(r["cost_usd"] for r in rows))
        t["secs"].append(sum(r["model_s"] + r["tool_s"] for r in rows))
    return tasks


def compare(before, after):
    if before["model"] != after["model"]:
        raise ValueError(f"different models: {before['model']!r} vs {after['model']!r}. "
                         "Re-run both variants with the same model.")
    if before["task_set"] != after["task_set"]:
        raise ValueError(f"different task sets: {before['task_set']!r} vs {after['task_set']!r}. "
                         "Re-run both variants on the same tasks.")
    b, a = _per_task(before["runs"]), _per_task(after["runs"])
    out = {}
    for task in b:
        if task not in a:
            raise ValueError(f"task {task!r} is missing from the after report.")
        c0, c1 = statistics.median(b[task]["cost"]), statistics.median(a[task]["cost"])
        s0, s1 = statistics.median(b[task]["secs"]), statistics.median(a[task]["secs"])
        if c0 == 0 or s0 == 0:
            raise ValueError(f"task {task!r} has a zero baseline median, so a percentage means nothing.")
        out[task] = {"n_before": len(b[task]["cost"]), "n_after": len(a[task]["cost"]),
                     "cost_pct": (c1 - c0) / c0, "secs_pct": (s1 - s0) / s0}
    return out


def verdict(cost_pct, secs_pct, pass_before, pass_after, mechanism):
    if not mechanism:
        return "REVERT"          # no proof the change did anything
    if pass_after < pass_before:
        return "REVERT"          # a saving bought with lost quality
    improved = cost_pct < 0 or secs_pct < 0
    no_big_loss = cost_pct <= 0.10 and secs_pct <= 0.10
    return "KEEP" if improved and no_big_loss else "REVERT"


def build_batch_requests(questions, model, max_tokens=300, prefix="question", **extra):
    if not questions:
        raise ValueError("questions is empty. A batch needs at least one request.")
    if max_tokens < 1:
        raise ValueError(f"max_tokens must be at least 1 in a batch, got {max_tokens}.")
    bad = [k for k in extra if k in BATCH_FORBIDDEN]
    if bad:
        raise ValueError(f"{bad} is not allowed in a batch request. Remove it.")
    requests = []
    for i, q in enumerate(questions):
        custom_id = f"{prefix}-{i}"
        if not CUSTOM_ID.match(custom_id):
            raise ValueError(f"custom_id {custom_id!r} must match ^[a-zA-Z0-9_-]{{1,64}}$. "
                             "Shorten the prefix and use only letters, digits, _ and -.")
        requests.append({"custom_id": custom_id,
                         "params": {"model": model, "max_tokens": max_tokens,
                                    "messages": [{"role": "user", "content": q}], **extra}})
    return requests


def triage_results(results):
    out = {"succeeded": [], "fix_first": [], "retry": [], "unsent": []}
    for r in results:
        kind = r["type"]
        if kind == "succeeded":
            out["succeeded"].append(r["custom_id"])
        elif kind == "errored":
            key = "fix_first" if r.get("error_type") == "invalid_request_error" else "retry"
            out[key].append(r["custom_id"])
        elif kind in ("expired", "canceled"):
            out["unsent"].append(r["custom_id"])
        else:
            raise ValueError(f"unknown result type {kind!r} for {r['custom_id']!r}.")
    return out
```

### Reasoning for each decision

- **`cost_of` prices three input buckets.** A cache read costs far less than a normal input token. Pricing total tokens at the input price would hide the saving (mistake 5). `or 0` handles `None` cache fields.
- **`batch_cost` multiplies by 0.5.** All batch usage is at 50% of standard prices. `cost_of` knows only standard prices, so the discount is applied once, in one place (mistake 14).
- **`trim_hits` copies instead of editing.** The caller may still need the full hits (for a log, or for the "full" variant). Slicing `hits[:max_hits]` and building new dicts leaves the input alone. The error names the missing fields and the fields present, so the fix is obvious. Trimming at the source means the prefix never changes after the fact, which is why it comes before server-side clearing.
- **`mechanism_ok` uses the API's own evidence.** Non-zero `cache_read` proves the cache was read. Average tool calls per tool-using message above 1.0 proves the model returned several calls to run together. The `bool(using) and` guard avoids a division by zero and returns `False` when no tool step exists. An unknown lever raises, so a typo cannot pass silently.
- **`split_cold_warm` uses the first step by `step` number, not by list position.** The check script shuffles the order on purpose. A trial is cold or warm by what its first step read, which is the thing the TTL rule changes (mistake 6).
- **`compare` refuses unfair comparisons.** Different model or task set means the two reports do not differ in one thing only (mistake 2). The zero-baseline guard avoids a division by zero and a meaningless percentage. It returns trial counts, because a median over 3 trials is weak.
- **`verdict` follows the cycle in the lesson.** No evidence, revert. Lost quality, revert (mistake 15). Otherwise keep only a real gain with no big loss on the other axis. The 10% limit is this exercise's own rule, not a source figure. A team picks its own. The point is that the rule is written down before the number is seen.
- **`build_batch_requests` fails before the wait.** Batch parameters are validated only when the batch ends, so an invalid request would show up an hour later (mistake 13). The function enforces `max_tokens` of at least 1, refuses `stream`, `speed` and `fallbacks`, and checks every `custom_id` against the documented pattern. `custom_id` is how a result is matched back to its question, so it must be unique and valid.
- **`triage_results` separates four fates.** Only a `succeeded` result is billed and carries a message. An `invalid_request_error` must be fixed before re-sending. Any other error can be retried directly. Expired and canceled requests were never sent and not billed. An unknown type raises instead of being ignored, so a count that does not add up is noticed.

### Part C — what a good `findings.md` looks like

There is no single right number. Your files decide it. The shape of a good answer:

- The table has trial counts, medians and a pass rate for both variants, and says the p95 over 3 trials is just the largest value.
- The mechanism evidence is the step 2 `input` column: it should be clearly smaller in `trimmed`, because step 2 resends the tool result from step 1. Step 1 input is the same in both variants, because the tool result is not in the prompt yet. If step 1 differs, something else changed.
- You expected a lower cost and a small latency gain. Latency may move little, because output tokens and network time are untouched. Report what you measured.
- A real risk the three questions could not detect: the trimmed version dropped `body`, so any question that needs the body text would now fail. The quality check only covers what your three questions ask.
- `compare` and `verdict` are called with the real numbers, and the verdict is `KEEP` only if the pass rate held.

### Part D — what to expect

The batch is cheaper by half and takes longer in wall-clock time than the one-by-one loop for any 10 small requests. Turnaround is only accurate to the polling interval. Report both. If your result differs, check that both runs used the same model, prompts and `max_tokens`.

---

## Part B — Debug task

### Fault 1: a per-request value before the cache breakpoint (mistake 4)

**Symptom:** writes on every step, never a read; the cached run costs more than the baseline; `prefix identical across requests:` prints `False`.

**Cause:** the first system block contains `datetime.now().isoformat()`. The cache covers everything up to the breakpoint, and the hierarchy is `tools`, then `system`, then `messages`. A change anywhere in the prefix means the 100% identical match fails, so each request writes (1.25x) and never reads.

**Fix:** remove the time from the cached part. If the model really needs it, put it after the breakpoint, for example in the user message.

```python
def system_blocks():
    return [
        {"type": "text", "text": "You are a calendar assistant."},
        {"type": "text", "text": POLICY, "cache_control": {"type": "ephemeral"}},
    ]
```

**Proof:** the demo prints `prefix identical across requests: True`. In a real run, `cache_read_input_tokens` is above 0 from the second request on. Rule to remember: put `cache_control` on the last block that stays identical across requests.

### Fault 2: one user message per tool result (mistake 8)

**Symptom:** `messages added: 3 ['user', 'user', 'user']`. Later turns stop being parallel.

**Cause:** the list comprehension builds one user message per result. The API wants all results of one assistant turn in one user message, matched by `tool_use_id`, with all `tool_result` blocks before any text. Separate messages are the documented wrong format and reduce future parallel calls.

**Fix:**

```python
def results_to_messages(tool_results):
    return [{"role": "user", "content": list(tool_results)}]
```

**Proof:** the demo prints `messages added: 1 ['user']`. In a real run, the average tool calls per tool-using message goes back above 1.0 on later steps.

### Fault 3: the cost report prices every input token at the base price (mistake 5)

**Symptom:** the cached run shows no saving on paper. The demo prints `reported cost: $0.007400`.

**Hand calculation (Sonnet 5.5 prices from the file):**

- Uncached input: 200 x $2 = 400
- Cache read: 3,000 x $0.10 = 300
- Output: 100 x $10 = 1,000
- Total: 1,700 in units of dollars per million tokens, so $0.001700.

The buggy function added the cache-read tokens to the input and priced them at $2: 3,200 x 2 + 1,000 = 7,400, so $0.007400. That is more than four times too high.

**Fix:** price the three input buckets separately.

```python
def call_cost(usage):
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    total = (usage.input_tokens * PRICES["input"]
             + written * PRICES["write_5m"]
             + read * PRICES["read"]
             + usage.output_tokens * PRICES["output"])
    return total / 1_000_000
```

**Proof:** the demo prints `reported cost: $0.001700`, equal to the hand calculation. Total input is the three fields added together, but cost is not total input times one price.

### The pattern across the three

Every fault would give a plausible-looking report. Only the evidence fields (`cache_read_input_tokens`, the shape of `messages`, a hand-priced step) expose them. That is why the lesson asks for the mechanism evidence next to every number.

---

## Part E — Exercise: `scale_kit.py` (added 2026-11, deepening)

Not run by the content team. Reference answer; yours can differ if it passes `check_scale.py`.

```python
import asyncio
import re

from optimise_kit import build_batch_requests, triage_results

CUSTOM_ID = re.compile(r"^[a-zA-Z0-9_-]{1,64}$")


def hit_rate(usages):
    read = total = 0
    for u in usages:
        r = u.cache_read_input_tokens or 0
        w = u.cache_creation_input_tokens or 0
        read += r
        total += r + w + u.input_tokens
    return read / total if total else 0.0


def max_calls_per_minute(itpm, uncached_per_call, headroom=0.8):
    if itpm < 1 or uncached_per_call < 1:
        raise ValueError(f"itpm ({itpm}) and uncached_per_call ({uncached_per_call}) must be at least 1. "
                         "Use your limit from the Console and your measured uncached tokens per call.")
    if not 0 < headroom <= 1:
        raise ValueError(f"headroom must be above 0 and at most 1, got {headroom}.")
    return max(1, int(itpm * headroom // uncached_per_call))


def effective_input_per_minute(itpm, hit_rate):
    if not 0 <= hit_rate < 1:
        raise ValueError(f"hit_rate must be at least 0 and below 1, got {hit_rate}. "
                         "At 1 the formula has no limit; use a measured rate.")
    return itpm / (1 - hit_rate)


async def run_fan_out(create, questions, k, warm_first=True):
    if not questions:
        raise ValueError("questions is empty. Pass at least one question.")
    if k < 1:
        raise ValueError(f"k must be at least 1, got {k}.")
    sem = asyncio.Semaphore(k)

    async def one(q):
        async with sem:
            return await create(q)

    results = [None] * len(questions)
    start = 0
    if warm_first:
        try:
            results[0] = await one(questions[0])      # alone: its response warms the cache
        except Exception as exc:
            results[0] = exc
        start = 1
    results[start:] = await asyncio.gather(*(one(q) for q in questions[start:]),
                                           return_exceptions=True)
    return results


def swap_compaction(history, response, n_summarised):
    if response.get("stop_reason") != "compaction":
        raise ValueError(f"stop_reason is {response.get('stop_reason')!r}, not 'compaction'. "
                         "No summary came back: keep the history and read the stop_reason.")
    blocks = [b for b in response.get("content", []) if b.get("type") == "compaction"]
    if len(blocks) != 1:
        raise ValueError(f"expected exactly one compaction block, got {len(blocks)}.")
    if not 1 <= n_summarised <= len(history):
        raise ValueError(f"n_summarised must be between 1 and {len(history)}, got {n_summarised}.")
    rest = history[n_summarised:]
    for m in rest:
        if isinstance(m["content"], list) and any(b.get("type") == "compaction" for b in m["content"]):
            raise ValueError("the messages that remain already hold a compaction block. "
                             "Include it in n_summarised: send exactly one block.")
    return [{"role": "assistant", "content": [dict(blocks[0])]}] + rest


def billed_tokens(usage):
    its = usage.get("iterations")
    if its:
        return sum(i["input_tokens"] + i["output_tokens"] for i in its)
    return usage["input_tokens"] + usage["output_tokens"]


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


def route(conv, wanted_model, escalate=False):
    if conv is None:
        return {"action": "new", "model": wanted_model}
    if escalate and wanted_model != conv["model"]:
        return {"action": "new", "model": wanted_model}      # a new prefix, on purpose
    return {"action": "continue", "model": conv["model"]}


def retry_requests(results, by_id, model, max_tokens=300):
    t = triage_results(results)
    wanted = set(t["retry"]) | set(t["unsent"])
    ids = [r["custom_id"] for r in results if r["custom_id"] in wanted]
    reqs = []
    for cid in ids:
        if cid not in by_id:
            raise ValueError(f"no question text saved for {cid!r}. Keep the custom_id map on disk.")
        if not CUSTOM_ID.match(cid):
            raise ValueError(f"custom_id {cid!r} must match ^[a-zA-Z0-9_-]{{1,64}}$.")
        req = build_batch_requests([by_id[cid]], model, max_tokens=max_tokens)[0]
        req["custom_id"] = cid                               # keep the ORIGINAL id
        reqs.append(req)
    return reqs, t["fix_first"]
```

### Reasoning for each decision

- **`hit_rate` sums first, then divides.** Averaging per-call rates would weight a tiny call like a huge one. The formula is `read / (read + write + input)`, the usual definition from lesson 3.3c. `or 0` handles `None` cache fields, and the empty case returns 0.0 so a report never divides by zero.
- **`max_calls_per_minute` counts only uncached tokens.** `input_tokens` and `cache_creation_input_tokens` count toward ITPM and `cache_read_input_tokens` does not, so you pass your uncached tokens per call. The minimum of 1 stops a huge prompt from giving 0 and a loop that never starts. Headroom 0.8 is our own choice, because the token bucket can reject a burst below the average. Print the cold-prefix figure and the warm figure, as in lab step 18: the cold one is the limit that binds.
- **`effective_input_per_minute` is the docs' own example as a function.** 2,000,000 ITPM at 80 percent hits is about 10,000,000. A hit rate of 1 would divide by zero, so it raises.
- **`run_fan_out` takes `create` as an argument.** That is what makes it testable offline, and it keeps the SDK client out of the function. The semaphore is made inside, so it belongs to the running event loop. `asyncio.run` appears only at the entry point, never inside an `async def`. The first call runs alone, because a cache entry is only readable after the first response starts (the concurrency trap, mistake 16). It is wrapped so a failure of that first call is kept like any other, and the function never raises for a failed call. `return_exceptions=True` keeps the other failures in place (mistake 20). The caller still has to look through the list. Slicing assignment keeps the order of the questions.
- **`swap_compaction` enforces the swap rules in code.** Wrong `stop_reason` raises, because a missing summary still returns 200 and the history must not be replaced by nothing. Exactly one block, first, unchanged (`dict(...)` is a copy with the signature kept). `n_summarised` must be in range, so you remove exactly the summarised messages and not zero (they would be sent again) or more (information would be lost). A leftover compaction block raises, because exactly one block is sent on every later request. It returns a new list and leaves `history` alone. What it cannot do is check the `signature`, or that the block is unaltered: the API rejects an altered block (`compaction_signature_invalid`, `compaction_content_mismatch`) and a block that is not first (`compaction_block_misplaced`). The function does place the block first. What neither the function nor the API detects is summarised messages left after the block, or the wrong messages removed: those pass silently, and only the caller's own bookkeeping (the `n_summarised` you track) catches them. That is the answer to written question 3.
- **`billed_tokens` sums `usage.iterations` when present.** The docs say to sum across `iterations`, not the top-level fields. A compaction response has top-level zeros. The fallback keeps it working on responses without the beta. The entry field names are an assumption, so a real run must print one entry first.
- **`check_deferred_tools` mirrors the lesson's three 400 rules before the request is sent.** A mistake then costs nothing and gives a clear message. It is our check, not the API's validator.
- **`route` never switches model inside a cached conversation.** The cache is per model, so a switch gives `model_changed` and the prefix is lost. Escalation starts a new conversation on purpose, with a new prefix, and the decision is visible in the return value. Route per conversation, not per request.
- **`retry_requests` keeps the original `custom_id`.** The id is how a result is matched back to its question and how the map on disk is read. Only the retryable results are rebuilt. `invalid_request_error` results go to `fix_first`, because sending the same body again fails again (mistake 27). It reuses `triage_results` and `build_batch_requests`, so the forbidden keys and `max_tokens` rules stay in one place. A missing text raises with advice, which is why the map must be on disk. Errored, expired and canceled requests were not billed, so resending does not pay twice.

### Part E written answers

1. Same 10 calls, same 3,000-token prefix. With `k=10` all 10 calls pay the write: written 30,000, read 0. With warm-first, one call pays it: written 3,000, read 27,000. At the lab's prices the totals are $0.086000 against $0.021200 (including 50 input and 100 output tokens per call). Wall-clock time can be about the same. Your own numbers decide; the lab prints them.
2. Switching model mid-conversation loses the cached prefix, because the cache is per model. Cache diagnostics would show `model_changed`. Instead, start a new conversation on the bigger model (a new prefix, perhaps with a short summary), or route per conversation from the start. `route(..., escalate=True)` makes that a deliberate step.
3. It cannot verify the `signature`, and it cannot know that the messages it removes are the ones that were summarised, or that the summary kept what you need. The API rejects an altered block (`compaction_signature_invalid` or `compaction_content_mismatch`) and a block that is not first (`compaction_block_misplaced`). It does NOT detect summarised messages left after the block, or the wrong messages removed: both are silent, and only your own bookkeeping (which messages the summary covered) catches them. Summary quality is only found by your quality check on the eval set.

---

## Part 2 of the debug task — answers (added 2026-11, deepening)

### Fault 4: a cold-cache fan-out (mistake 16)

**Symptom:** all calls write the prefix and none reads; no error; the bill is much higher than a cached run.

**Cause:** all 6 requests start together. A cache entry only becomes readable after the first response starts, so each request checks the cache while it is still empty and each pays the write price (1.25x). With `k=6` the semaphore does not hold any request back. The demo prints `fan-out: written 18000 read 0`.

**Fix:** send the first question alone, wait for its response, then fan out the rest. Keep failures in the list.

```python
async def fan_out(client, questions, k=6):
    sem = asyncio.Semaphore(k)

    async def one(q):
        async with sem:
            return await client.create(q)

    try:
        first = await one(questions[0])               # wait: warms the cache
    except Exception as exc:
        first = exc
    rest = await asyncio.gather(*(one(q) for q in questions[1:]), return_exceptions=True)
    return [first, *rest]
```

**Proof:** `fan-out: written 3000 read 15000`. In a real run, `cache_read_input_tokens` is above 0 on every call after the first. Hit rate rises from 0 percent to 15000 / 18300, about 82 percent (the 6 calls carry 50 uncached tokens each, so total input is 15000 + 3000 + 300 = 18300).

### Fault 5: the summarised messages were left in (mistake 22)

**Symptom:** the conversation did not shrink; no error; `messages after swap: 5 ['assistant', 'user', 'assistant', 'user', 'assistant']`.

**Cause:** `+ history` keeps every old message after the block. The docs call this a silent mistake: the summarised messages are sent again, so you pay for the summary and for the history.

**Fix:** remove exactly the summarised messages. The summary here covers all 4.

```python
def swap_in_summary(history, response, n_summarised):
    block = response["content"][0]                    # exactly as returned: type, content, signature
    return [{"role": "assistant", "content": [block]}] + history[n_summarised:]
```

Call it with `swap_in_summary(history, response, 4)`. **Proof:** `messages after swap: 1 ['assistant']`. In a real run, the next request's `input_tokens` falls to roughly the size of the summary plus the new turn. See `swap_compaction` in Part E for the checks a team would add.

### Fault 6: billed tokens read from the top-level fields (mistake 21)

**Symptom:** the compaction response shows zero tokens, `billed tokens: 0`, but the provider bills the summarising call.

**Cause:** the summarising call is billed and rate-limited like any request, and it appears in `usage.iterations`. The top-level `input_tokens` and `output_tokens` of that response are zero. The docs say to sum across `usage.iterations`, not the top-level fields.

**Fix:**

```python
def billed_tokens(response):
    u = response["usage"]
    its = u.get("iterations")
    if its:
        return sum(i["input_tokens"] + i["output_tokens"] for i in its)
    return u["input_tokens"] + u["output_tokens"]
```

**Proof:** `billed tokens: 41200` (40,000 + 1,200). In a real run, print one real `iterations` entry first, because the field names here are a stand-in.

### The pattern across the added three

All three give a working-looking run. They show only in numbers you have to go and read: the write and read totals, the length of `messages`, and the per-iteration usage.
