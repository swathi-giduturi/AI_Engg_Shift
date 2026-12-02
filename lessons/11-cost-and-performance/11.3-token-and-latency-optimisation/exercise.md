If a step fails, check the current official docs listed in resources.md.

What was and was not run (this replaces any blanket "not run" statement): the code check on 2026-11-27 ran `check_offline.py` and `check_scale.py` against the reference kits in `solution.md`; all lines passed (42 of 42 for `check_scale.py`). The API-calling parts (Part C and Part D) were not run by the content team; you run and verify them. If a check looks wrong, read the spec line for that function before you change your code.

# 11.3 Exercise — an optimisation kit, and a measured trimming change

Work from a blank file. The solution is in `solution.md`. Do not open it until you have graded yourself with `rubric.md`.

**Time:** about 2 to 3 hours.

**Code quality:** learning prototype, not production.

**Cost.** Parts A and B are offline and free. Part C calls the Claude API: a small agent, 3 questions x 3 trials x 2 variants, 2 to 3 requests each, with small prompts. Expect cents. Part D (optional stretch) sends a small batch and costs cents. Use `claude-sonnet-5-5` and synthetic data only. Never put a real secret in a file. Use `ANTHROPIC_API_KEY` from the environment.

**Fallback:** if you did not finish the lab, you only need `common.py` from lab step 2 (the prices and `cost_of`) for Part C. You can write Part A and Part B without any earlier work.

---

## The goal

Build `optimise_kit.py`: nine small, testable functions that turn the lesson's rules into code. Then use it to apply one optimisation (trimming at the source) to a new agent and report the measured effect.

This is different from the lab. In the lab you ran caching and parallel tools and read the numbers. Here you write the code that enforces the method: fair comparison, evidence that the mechanism ran, a keep-or-revert decision, safe batch requests, and a trimmer.

---

## Part A — the kit (offline, free)

Write these functions in `optimise_kit.py`. Row dictionaries have the shape of the lab's step rows: `task_id`, `trial`, `step`, `input`, `cache_write`, `cache_read`, `output`, `cost_usd`, `model_s`, `tool_s`, `tool_calls`, `stop_reason`. A "report" is a dictionary `{"model": ..., "task_set": ..., "runs": [rows_of_trial_1, rows_of_trial_2, ...]}`, where each trial is a list of step rows.

1. `cost_of(usage, prices)` — USD cost of one call. `usage` has `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens` and `output_tokens`; either cache field may be `None`. `prices` has keys `input`, `write_5m`, `read`, `output` in USD per million tokens. Price each input bucket separately.
2. `batch_cost(usages, prices)` — USD cost of a list of `usage` objects when sent as a batch.
3. `trim_hits(hits, fields, max_hits)` — given a list of search-hit dictionaries, return a new list of at most `max_hits` hits, in the original order, each holding only the named `fields`. It must not change the input list or its dictionaries. Raise `ValueError` with a message that says what to do if `max_hits` is below 1, if `fields` is empty, or if a hit lacks one of the fields.
4. `mechanism_ok(lever, rows)` — `rows` is a flat list of step rows. Return `True` only if there is API evidence that the lever actually ran. For `"caching"`: some row has `cache_read` above 0. For `"parallel"`: the average of `tool_calls` over the rows that made at least one tool call is above 1.0 (return `False` if there are no such rows). Raise `ValueError` for any other lever name.
5. `split_cold_warm(runs)` — `runs` is a list of trials. Return `(cold, warm)`, two lists of trials. A trial is warm if its first step (lowest `step`) has `cache_read` above 0, and cold otherwise.
6. `compare(before, after)` — two reports. Raise `ValueError` if the models differ or the task sets differ, or if a task in `before` is missing from `after`. For each task, return a dictionary with `n_before`, `n_after`, `cost_pct` and `secs_pct`. `cost_pct` is `(median cost after - median cost before) / median cost before` where a trial's cost is the sum of `cost_usd` over its rows; `secs_pct` is the same for the sum of `model_s + tool_s`. A negative value is a saving.
7. `verdict(cost_pct, secs_pct, pass_before, pass_after, mechanism)` — return `"KEEP"` or `"REVERT"`. Rule for this exercise: revert if the mechanism evidence is `False`; revert if `pass_after` is lower than `pass_before`; otherwise keep only if at least one of `cost_pct` and `secs_pct` is below 0 and neither is above `+0.10`; otherwise revert.
8. `build_batch_requests(questions, model, max_tokens=300, prefix="question", **extra)` — return a list of `{"custom_id": ..., "params": {...}}` dictionaries for the Message Batches API. The ids are `prefix-0`, `prefix-1` and so on. `params` holds `model`, `max_tokens`, a one-message `messages` list, and anything in `extra`. Raise `ValueError` for: no questions; `max_tokens` below 1; any `extra` key that a batch does not allow (`stream`, `speed`, `fallbacks`); and any generated `custom_id` that does not match `^[a-zA-Z0-9_-]{1,64}$`.
9. `triage_results(results)` — `results` is a list of `{"custom_id": ..., "type": ..., "error_type": ...}` dictionaries (`error_type` only on errored results). Return a dictionary of four lists of `custom_id`: `succeeded`; `fix_first` (errored with `error_type` equal to `invalid_request_error`, which must be fixed before re-sending); `retry` (any other errored result, which can be retried directly); `unsent` (expired or canceled, which were not billed). Raise `ValueError` for an unknown `type`.

### Check it

Save this as `check_offline.py` next to your file and run `python check_offline.py`. Every line must start with `PASS`.

```python
import json
from types import SimpleNamespace

import optimise_kit as k

PRICES = {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00}


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)


def close(a, b, tol=1e-6):
    return abs(a - b) <= tol


def raises_value_error(fn, *args, **kwargs):
    try:
        fn(*args, **kwargs)
    except ValueError:
        return True
    except Exception:
        return False
    return False


def usage(i, w, r, o):
    return SimpleNamespace(input_tokens=i, cache_creation_input_tokens=w,
                           cache_read_input_tokens=r, output_tokens=o)


def row(task, trial, step, cost, model_s, tool_s, read=0, write=0, calls=0):
    return {"task_id": task, "trial": trial, "step": step, "input": 0, "cache_write": write,
            "cache_read": read, "output": 0, "cost_usd": cost, "model_s": model_s,
            "tool_s": tool_s, "tool_calls": calls, "stop_reason": "end_turn"}


def trial(task, t, cost, secs):
    return [row(task, t, 1, cost / 2, secs / 2, 0.0), row(task, t, 2, cost / 2, secs / 2, 0.0)]


# 1, 2: cost
u1, u2 = usage(1000, 0, 10000, 100), usage(1000, None, None, 100)
check("1a cost_of prices each bucket", close(k.cost_of(u1, PRICES), 0.004))
check("1b cost_of handles None cache fields", close(k.cost_of(u2, PRICES), 0.003))
check("2 batch_cost is half price", close(k.batch_cost([u1, u2], PRICES), 0.0035))

# 3: trim_hits
hits = [{"id": i, "title": f"t{i}", "status": "open", "body": "x" * 800} for i in range(5)]
out = k.trim_hits(hits, ("id", "title"), 3)
check("3a keeps 3 hits in order", [h["id"] for h in out] == [0, 1, 2])
check("3b keeps only named fields", all(set(h) == {"id", "title"} for h in out))
check("3c does not mutate the input", len(hits) == 5 and "body" in hits[0])
check("3d output is much smaller", len(json.dumps(out)) < 0.2 * len(json.dumps(hits)))
check("3e bad max_hits", raises_value_error(k.trim_hits, hits, ("id",), 0))
check("3f empty fields", raises_value_error(k.trim_hits, hits, (), 3))
check("3g missing field", raises_value_error(k.trim_hits, hits, ("id", "nope"), 3))

# 4: mechanism_ok
check("4a caching evidence", k.mechanism_ok("caching", [row("a", 0, 1, 0, 0, 0, read=500)]))
check("4b no caching evidence", not k.mechanism_ok("caching", [row("a", 0, 1, 0, 0, 0, write=500)]))
check("4c parallel evidence", k.mechanism_ok("parallel", [row("a", 0, 1, 0, 0, 0, calls=2),
                                                           row("a", 0, 2, 0, 0, 0, calls=1),
                                                           row("a", 0, 3, 0, 0, 0, calls=0)]))
check("4d one call per step is not parallel", not k.mechanism_ok("parallel", [row("a", 0, 1, 0, 0, 0, calls=1),
                                                                             row("a", 0, 2, 0, 0, 0, calls=1)]))
check("4e no tool steps", not k.mechanism_ok("parallel", [row("a", 0, 1, 0, 0, 0, calls=0)]))
check("4f unknown lever", raises_value_error(k.mechanism_ok, "magic", []))

# 5: split_cold_warm
t0 = [row("a", 0, 1, 0, 0, 0, write=1000), row("a", 0, 2, 0, 0, 0, read=1000)]
t1 = [row("a", 1, 2, 0, 0, 0, read=1000), row("a", 1, 1, 0, 0, 0, read=1000)]   # step order shuffled
cold, warm = k.split_cold_warm([t0, t1])
check("5 cold and warm", cold == [t0] and warm == [t1])

# 6: compare
before = {"model": "m", "task_set": "s",
          "runs": [trial("a", 0, 0.010, 6.0), trial("a", 1, 0.012, 6.5), trial("a", 2, 0.011, 7.0)]}
after = {"model": "m", "task_set": "s",
         "runs": [trial("a", 0, 0.006, 3.0), trial("a", 1, 0.007, 3.5), trial("a", 2, 0.005, 4.0)]}
res = k.compare(before, after)["a"]
check("6a trial counts", res["n_before"] == 3 and res["n_after"] == 3)
check("6b cost_pct", close(res["cost_pct"], (0.006 - 0.011) / 0.011, 1e-6))
check("6c secs_pct", close(res["secs_pct"], (3.5 - 6.5) / 6.5, 1e-6))
check("6d different model", raises_value_error(k.compare, before, dict(after, model="other")))
check("6e different task set", raises_value_error(k.compare, before, dict(after, task_set="t")))
check("6f missing task", raises_value_error(k.compare, before, dict(after, runs=[trial("b", 0, 1, 1)])))

# 7: verdict
check("7a keep", k.verdict(-0.4, -0.1, 1.0, 1.0, True) == "KEEP")
check("7b keep, one better one flat", k.verdict(-0.4, 0.0, 1.0, 1.0, True) == "KEEP")
check("7c revert on quality loss", k.verdict(-0.4, -0.4, 1.0, 0.9, True) == "REVERT")
check("7d revert on no evidence", k.verdict(-0.4, -0.4, 1.0, 1.0, False) == "REVERT")
check("7e revert on a big loss", k.verdict(-0.2, 0.15, 1.0, 1.0, True) == "REVERT")
check("7f revert on no gain", k.verdict(0.0, 0.0, 1.0, 1.0, True) == "REVERT")

# 8: build_batch_requests
reqs = k.build_batch_requests(["q0", "q1", "q2"], "m", system="be brief")
check("8a ids", [r["custom_id"] for r in reqs] == ["question-0", "question-1", "question-2"])
check("8b params", reqs[1]["params"]["max_tokens"] == 300 and reqs[1]["params"]["model"] == "m"
      and reqs[1]["params"]["messages"] == [{"role": "user", "content": "q1"}])
check("8c extra passes through", reqs[0]["params"]["system"] == "be brief")
check("8d stream refused", raises_value_error(k.build_batch_requests, ["q"], "m", stream=True))
check("8e speed refused", raises_value_error(k.build_batch_requests, ["q"], "m", speed="fast"))
check("8f fallbacks refused", raises_value_error(k.build_batch_requests, ["q"], "m", fallbacks=["x"]))
check("8g max_tokens 0", raises_value_error(k.build_batch_requests, ["q"], "m", max_tokens=0))
check("8h no questions", raises_value_error(k.build_batch_requests, [], "m"))
check("8i bad prefix", raises_value_error(k.build_batch_requests, ["q"], "m", prefix="bad id"))
check("8j id too long", raises_value_error(k.build_batch_requests, ["q"], "m", prefix="a" * 70))

# 9: triage_results
results = [{"custom_id": "q-0", "type": "succeeded"},
           {"custom_id": "q-1", "type": "errored", "error_type": "invalid_request_error"},
           {"custom_id": "q-2", "type": "errored", "error_type": "api_error"},
           {"custom_id": "q-3", "type": "expired"},
           {"custom_id": "q-4", "type": "canceled"}]
t = k.triage_results(results)
check("9a lists", t == {"succeeded": ["q-0"], "fix_first": ["q-1"], "retry": ["q-2"],
                        "unsent": ["q-3", "q-4"]})
check("9b unknown type", raises_value_error(k.triage_results, [{"custom_id": "x", "type": "weird"}]))
```

---

## Part B — constraints for the kit

- No new libraries: the standard library only (`json`, `re`, `statistics` are enough).
- No function may call the API or read the environment.
- Error messages must say what is wrong and what to do. "invalid" alone is not enough.
- Do not hard-code the numbers of the check script.

---

## Part C — measure one optimisation on a new agent (costs cents)

Build a second agent in `ticket_agent.py`, starting from the loop and report code of your lab (`agent.py`). Copy what you need. Do not edit the lab files.

**The agent.** One tool, `search_tickets`, that takes a `query` string and returns a JSON list of 5 synthetic hits. Each hit has `id`, `title`, `status` (`open` or `closed`) and `body` (800 characters of filler text). The same 5 hits come back every time, whatever the query. Use a fixed system prompt of two sentences. Cache nothing.

**The tasks (task set `tickets-v1`).** Three questions that can be answered from `id`, `title` and `status` alone, for example "Which of the matching tickets are open?". Write your own 5 hits so that the answers are fixed, and write a keyword check per task (like `answer_ok` in the lab) as your quality check. Write the hits so that every task's answer can be derived from the `id`, `title` and `status` of the first 3 hits alone. Hits 4 and 5 must not change any answer. Then a pass-rate drop can only come from the trimming, not from dropped hits.

**The one change.** Variant `trimmed` passes the tool result through `trim_hits(hits, ("id", "title", "status"), 3)` before it is sent to the model. Variant `full` returns all 5 hits with their bodies. This is one lever, "trim the tool result at the source", applied as dropping bodies and dropping hits 4 and 5. Your findings must name both parts (fields and hit count). Nothing else may differ: same model, same prompts, same trials.

**Run.** 3 trials per task per variant. Save `full_report.json` and `trimmed_report.json` in the report shape from Part A. Run each variant straight after the other.

**Report.** Write `findings.md` with:

1. A table: variant, trials, median cost, median latency, pass rate, evidence.
2. The `compare(...)` output and the `verdict(...)` result, with the numbers you used.
3. The evidence that the mechanism ran. For trimming this is the `input` column at step 2: show the step 2 input tokens for both variants.
4. Three sentences: what you expected before you ran it, what happened, and one risk of the trimming that your three questions could not detect.

You may not claim a saving unless your own files show it. If the result is "no change" or "worse", report that.

---

## Part D (optional stretch) — a batch of the same questions

Use `build_batch_requests` to send your 3 ticket questions, repeated until you have 10 requests, as a batch. Before sending, run one request through the normal Messages API to check the shape. Use `triage_results` on the results and `batch_cost` for the cost. Compare with sending the same 10 one by one. Report cost and wait time for both.

---

## Part E (added 2026-11, deepening) — the scale kit: fan-out, compaction, deferred tools, routing, retries (offline, free)

Write `scale_kit.py`. It is different from the lab: the lab showed each mechanism once with a stand-in. Here you write the code with the error handling a team would need. Offline and free: no function calls the API or reads the environment. Standard library only. Part E may import `triage_results` and `build_batch_requests` from your `optimise_kit.py`.

1. `hit_rate(usages)` — `usages` is a list of `usage` objects (fields `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`; either cache field may be `None`). Return reads divided by (reads + writes + uncached input), summed over all calls. Return `0.0` for an empty list or a zero total.
2. `max_calls_per_minute(itpm, uncached_per_call, headroom=0.8)` — how many calls per minute fit under an input-tokens-per-minute limit, using only uncached tokens (cache reads do not count toward ITPM). Return `int(itpm * headroom // uncached_per_call)`, but never less than 1. Raise `ValueError` if `itpm` or `uncached_per_call` is below 1, or if `headroom` is not in the range above 0 up to and including 1. The headroom of 0.8 is this exercise's own safety choice, not a documented figure.
3. `effective_input_per_minute(itpm, hit_rate)` — total input tokens per minute you can process when `hit_rate` of input is read from the cache: `itpm / (1 - hit_rate)`. This is the docs' own example (2,000,000 ITPM at an 80 percent hit rate gives about 10,000,000). Raise `ValueError` if `hit_rate` is below 0 or 1 or above.
4. `async run_fan_out(create, questions, k, warm_first=True)` (this uses `async def`, `await`, `asyncio.gather` and `asyncio.Semaphore`; read the "Async from zero" block in lesson section 3.5b first, and lab Steps 13 and 14 show a working version of the pattern) — `create` is an async function that takes one question string and returns a result or raises. Run all questions with at most `k` in flight. If `warm_first`, finish the first question alone before the rest start. Return a list in question order, where each item is what `create` returned or the exception it raised, including for the first question. The function must never raise because a call failed. Raise `ValueError` for no questions or `k` below 1. Create the semaphore inside the function. Do not call `asyncio.run` in it.
5. `swap_compaction(history, response, n_summarised)` — `history` is a list of message dicts. `response` is a dictionary with `stop_reason` and `content` (a list of block dicts). Return a new list: one assistant message holding the single `compaction` block, unchanged, followed by `history[n_summarised:]`. Do not change `history`. Raise `ValueError` (message says what to do) if `stop_reason` is not `"compaction"`; if the content does not hold exactly one `compaction` block; if `n_summarised` is below 1 or above `len(history)`; or if the messages that would remain already hold a `compaction` block (exactly one block may be sent on a request).
6. `billed_tokens(usage)` — `usage` is a dictionary. If it has a non-empty `iterations` list, return the sum of `input_tokens + output_tokens` over its entries (ignore the top-level fields). Otherwise return the top-level `input_tokens + output_tokens`. Cache fields are ignored in this exercise. The entry field names are an assumption of this exercise, as in the lab.
7. `check_deferred_tools(tools)` — return a list of problem strings (empty if none) for a `tools` list. Three rules: no tool lacking `defer_loading: true` means the problem text must contain `at least one`; a tool with `defer_loading: true` that also has `cache_control` gives a problem containing `cache_control` and the tool name; a tool whose `type` starts with `tool_search_tool` and has `defer_loading: true` gives a problem containing `search tool`.
8. `route(conv, wanted_model, escalate=False)` — cache-aware routing. `conv` is `None` (no conversation yet) or a dictionary with a `model` key. Return `{"action": ..., "model": ...}`. No conversation: `new` with `wanted_model`. Same model, or a different model without `escalate`: `continue` with the conversation's own model (never switch model inside a cached conversation). A different model with `escalate`: `new` with `wanted_model` (a new prefix).
9. `retry_requests(results, by_id, model, max_tokens=300)` — `results` has the shape used by `triage_results` in Part A. `by_id` maps each `custom_id` to the question text. Return `(requests, fix_first)`. `requests` is a list of batch request dictionaries for every result that can be retried unchanged (non-validation errored, expired, canceled), in the order of `results`, **keeping the original `custom_id`**. `fix_first` is the list of `custom_id`s that need a fixed body. Raise `ValueError` if a retry `custom_id` is missing from `by_id`, or does not match `^[a-zA-Z0-9_-]{1,64}$`.

### Check it

Save as `check_scale.py` and run `python check_scale.py`. Every line must start with `PASS`.

```python
import asyncio
from types import SimpleNamespace

import scale_kit as s


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)


def close(a, b, tol=1e-6):
    return abs(a - b) <= tol


def raises_value_error(fn, *args, **kwargs):
    try:
        fn(*args, **kwargs)
    except ValueError:
        return True
    except Exception:
        return False
    return False


def usage(i, w, r, o):
    return SimpleNamespace(input_tokens=i, cache_creation_input_tokens=w,
                           cache_read_input_tokens=r, output_tokens=o)


class Mock:
    """Stand-in: a cache entry is readable only after the first call finishes."""
    def __init__(self, fail=()):
        self.warm, self.now, self.peak, self.fail = False, 0, 0, set(fail)

    async def create(self, q):
        self.now += 1
        self.peak = max(self.peak, self.now)
        hit = self.warm
        await asyncio.sleep(0.01)
        self.now -= 1
        self.warm = True
        if q in self.fail:
            raise RuntimeError("mock failure " + q)
        return usage(50, 0 if hit else 3000, 3000 if hit else 0, 100)


QS = [f"q{i}" for i in range(10)]

# 1 hit_rate
us = [usage(50, 3000, 0, 100), usage(50, 0, 3000, 100), usage(50, None, 3000, 100)]
check("1a hit_rate", close(s.hit_rate(us), 6000 / 9150))
check("1b hit_rate empty", s.hit_rate([]) == 0.0)

# 2 max_calls_per_minute
check("2a calls", s.max_calls_per_minute(1_000_000, 5000, headroom=0.5) == 100)
check("2b never below 1", s.max_calls_per_minute(1000, 5000) == 1)
check("2c bad itpm", raises_value_error(s.max_calls_per_minute, 0, 100))
check("2d bad uncached", raises_value_error(s.max_calls_per_minute, 1000, 0))
check("2e headroom 0", raises_value_error(s.max_calls_per_minute, 1000, 10, headroom=0))
check("2f headroom above 1", raises_value_error(s.max_calls_per_minute, 1000, 10, headroom=1.5))

# 3 effective_input_per_minute
check("3a docs example", close(s.effective_input_per_minute(2_000_000, 0.8), 10_000_000))
check("3b no hits", close(s.effective_input_per_minute(2_000_000, 0.0), 2_000_000))
check("3c hit rate 1", raises_value_error(s.effective_input_per_minute, 1000, 1.0))
check("3d hit rate negative", raises_value_error(s.effective_input_per_minute, 1000, -0.1))

# 4 run_fan_out
m = Mock()
res = asyncio.run(s.run_fan_out(m.create, QS, 3, True))
check("4a warm first: one write", close(s.hit_rate(res), 27000 / 30500) and m.peak <= 3)
m = Mock()
res = asyncio.run(s.run_fan_out(m.create, QS, 10, False))
check("4b cold burst: no reads", s.hit_rate(res) == 0.0 and m.peak == 10)
m = Mock(fail={"q0"})
res = asyncio.run(s.run_fan_out(m.create, QS, 3, True))
check("4c first call may fail", isinstance(res[0], RuntimeError) and len(res) == 10)
m = Mock(fail={"q4"})
res = asyncio.run(s.run_fan_out(m.create, QS, 3, True))
check("4d failure kept in place", isinstance(res[4], RuntimeError)
      and sum(isinstance(r, Exception) for r in res) == 1)
check("4e no questions", raises_value_error(lambda: asyncio.run(s.run_fan_out(Mock().create, [], 3))))
check("4f k below 1", raises_value_error(lambda: asyncio.run(s.run_fan_out(Mock().create, ["q"], 0))))

# 5 swap_compaction
history = [{"role": "user", "content": "Q1"},
           {"role": "assistant", "content": [{"type": "text", "text": "A1"}]},
           {"role": "user", "content": "Q2"},
           {"role": "assistant", "content": [{"type": "text", "text": "A2"}]},
           {"role": "user", "content": "Q3"}]
block = {"type": "compaction", "content": "S", "signature": "sig1"}
resp = {"stop_reason": "compaction", "content": [block]}
new = s.swap_compaction(history, resp, 4)
check("5a swap", len(new) == 2 and new[0]["role"] == "assistant"
      and new[0]["content"] == [block] and new[1] == history[4])
check("5b history untouched", len(history) == 5)
check("5c wrong stop_reason", raises_value_error(s.swap_compaction, history,
                                                 {"stop_reason": "max_tokens", "content": []}, 4))
check("5d no block", raises_value_error(s.swap_compaction, history,
                                        {"stop_reason": "compaction", "content": []}, 4))
check("5e two blocks", raises_value_error(s.swap_compaction, history,
                                          {"stop_reason": "compaction", "content": [block, block]}, 4))
check("5f n too small", raises_value_error(s.swap_compaction, history, resp, 0))
check("5g n too big", raises_value_error(s.swap_compaction, history, resp, 99))
again = [{"role": "user", "content": "Q1"}, {"role": "assistant", "content": [block]},
         {"role": "user", "content": "Q2"}]
check("5h leftover block", raises_value_error(s.swap_compaction, again, resp, 1))

# 6 billed_tokens
u1 = {"input_tokens": 0, "output_tokens": 0,
      "iterations": [{"type": "compaction", "input_tokens": 40000, "output_tokens": 1200},
                     {"type": "message", "input_tokens": 8000, "output_tokens": 300}]}
check("6a sums iterations", s.billed_tokens(u1) == 49500)
check("6b falls back", s.billed_tokens({"input_tokens": 100, "output_tokens": 20}) == 120)
check("6c empty iterations", s.billed_tokens({"input_tokens": 100, "output_tokens": 20,
                                              "iterations": []}) == 120)

# 7 check_deferred_tools
SEARCH = {"type": "tool_search_tool_regex_20251119", "name": "tool_search_tool_regex"}
check("7a good", s.check_deferred_tools([SEARCH, {"name": "a", "defer_loading": True}, {"name": "b"}]) == [])
p = s.check_deferred_tools([{"name": "a", "defer_loading": True}])
check("7b all deferred", any("at least one" in x.lower() for x in p))
p = s.check_deferred_tools([SEARCH, {"name": "w", "defer_loading": True,
                                     "cache_control": {"type": "ephemeral"}}])
check("7c cache_control", any("cache_control" in x and "w" in x for x in p))
p = s.check_deferred_tools([dict(SEARCH, defer_loading=True), {"name": "b"}])
check("7d search deferred", any("search tool" in x.lower() for x in p))

# 8 route
check("8a new", s.route(None, "a") == {"action": "new", "model": "a"})
check("8b stay on conversation model", s.route({"model": "a"}, "b") == {"action": "continue", "model": "a"})
check("8c escalate starts new prefix", s.route({"model": "a"}, "b", escalate=True) == {"action": "new", "model": "b"})
check("8d same model", s.route({"model": "a"}, "a", escalate=True) == {"action": "continue", "model": "a"})

# 9 retry_requests
results = [{"custom_id": "q-0", "type": "succeeded"},
           {"custom_id": "q-1", "type": "errored", "error_type": "invalid_request_error"},
           {"custom_id": "q-2", "type": "errored", "error_type": "api_error"},
           {"custom_id": "q-3", "type": "expired"},
           {"custom_id": "q-4", "type": "canceled"}]
by_id = {f"q-{i}": f"text {i}" for i in range(5)}
reqs, fix = s.retry_requests(results, by_id, "m")
check("9a ids kept in order", [r["custom_id"] for r in reqs] == ["q-2", "q-3", "q-4"])
check("9b params", reqs[0]["params"]["messages"] == [{"role": "user", "content": "text 2"}]
      and reqs[0]["params"]["model"] == "m" and reqs[0]["params"]["max_tokens"] == 300)
check("9c fix first", fix == ["q-1"])
check("9d missing text", raises_value_error(s.retry_requests, results,
                                            {k: v for k, v in by_id.items() if k != "q-3"}, "m"))
bad = [{"custom_id": "bad id", "type": "expired"}]
check("9e bad custom_id", raises_value_error(s.retry_requests, bad, {"bad id": "x"}, "m"))
```

### Part E written answer

In `scale_notes.md`, three short answers. Use only the numbers from your own check runs or the lesson. (1) A fan-out of 10 calls with a 3,000-token prefix, with `k` equal to 10 and with warm-first: which `usage` numbers differ, and what does that cost on Sonnet 5.5 at the prices in `common.py`? (2) A colleague wants the router to switch from a small model to a big model on a hard turn in the middle of a cached conversation. What happens to the cache, which diagnostics label would you see, and what do you do instead? (3) Name one limit of `swap_compaction` as written: one thing it cannot detect, and say whether the API would catch it or not (the API rejects an altered block and a block that is not first, but not summarised messages left in or the wrong messages removed).

---

## How to check it works

- `check_scale.py` (added 2026-11, deepening): every line `PASS`.
- `check_offline.py`: every line `PASS`.
- `findings.md` exists, and each number in it can be traced to a line in your report files.
- You can answer: which of the two reports would you refuse to compare, and why? (Answer in your own words in `findings.md`; the `compare` function must already refuse it.)
- No API key appears in any file. Search for the text `ANTHROPIC_API_KEY` and for any string passed to `Anthropic(...)`. Do not type part of your real key into a search command.

Then grade yourself with `rubric.md`. Part E also adds about 60 to 90 minutes and no cost.
