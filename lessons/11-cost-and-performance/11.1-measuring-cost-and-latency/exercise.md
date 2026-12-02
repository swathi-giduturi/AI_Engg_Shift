Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers check_offline.py and the values it asserts.

# 11.1 Solo exercise — a testable cost and latency reporter

**Time:** about 90 to 120 minutes. **Code quality:** learning prototype.

**Cost:** the whole exercise is free. All checks use a fake client and a fake clock. There is an optional live run at the end that costs cents.

## Goal

Write `task_report.py` from a blank file. It is a cost and latency reporter that takes its model client, its tool runner and its clock as arguments, so that you can test it with no API call and no waiting. It does the three levels of the lesson (step row, task roll-up, across trials), prices two models correctly, handles failed and unfinished runs, and shows the Agent SDK dedupe rule on fake messages.

This is different from the lab. In the lab your loop used a global client and the real clock, and you could only test it by paying. Here the design must make the checks possible, and you must price Haiku 5.5 by prompt length.

## Requirements

Put these in `task_report.py`. Names and signatures matter, because `check_offline.py` calls them.

1. **Prices.** A constant `PRICES_READ` holding a `YYYY-MM-DD` date string, and a `PRICES` table for `claude-sonnet-5-5` and `claude-haiku-5-5`. Take the numbers from lesson section 3.4 and re-check them on the pricing page. Haiku 5.5 has two rows: prompt up to 100,000 tokens, and over 100,000.
2. **`cost_usd(model, usage)`.** Cost of one call. `usage` has four fields: `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`. The last three may be `None`. Treat every cache write as a 5-minute write. For Haiku 5.5, the prompt length is the sum of the three input fields, and the row is chosen per call. An unknown model raises `ValueError`.
3. **`run_task(client, run_tool, clock, task_id, trial, prompt, model, tools, max_turns=5)`.** The hand-written tool loop from 2.2, instrumented as in the lesson. It calls `client.messages.create(model=..., max_tokens=1024, tools=tools, messages=messages)`. It reads time with `clock()` (a function that returns seconds). It returns a list of step rows, one per model call, including the last one. Each row is a dict with exactly these keys: `task_id`, `trial`, `step` (starting at 1), `model`, `input`, `cache_write`, `cache_read`, `output`, `cost_usd`, `model_s`, `tool_s`, `stop_reason`.
   - `model_s` is the clock difference around the model call alone. `tool_s` is the clock difference around all the tool work of that step together, and 0.0 when no tools ran.
   - Run every `tool_use` block in a response. Each gets one `tool_result` with the matching `tool_use_id`. If `run_tool(name, input)` raises, send back that error text with `is_error` set to true and keep going.
   - Append the assistant message as `response.content` unchanged, then one `user` message holding all the results. Send `tools` on every request.
   - Stop when `stop_reason` is not `tool_use`, or after `max_turns` requests.
4. **`p95(values)`.** The 9.3 definition: sort, then take index `ceil(0.95 * n) - 1`.
5. **`summarise(rows)`.** One trial's rows into one dict with: `task_id`, `steps`, `cost_usd`, `seconds`, `model_seconds`, `tool_seconds`, `cache_read_share`, `finished`. `cache_read_share` is cache-read tokens divided by all input tokens (the three input fields) over the trial. `finished` is true only if the last row's `stop_reason` is `end_turn`.
6. **`task_stats(summaries)`.** Takes a list of summaries from many tasks and trials. Returns a dict keyed by `task_id`. Each value is a dict with: `trials`, `finished`, `cost_median`, `cost_p95`, `seconds_median`, `seconds_p95`.
7. **`format_report(runs)`.** Returns a string. One line per step row, then one line per task. The task line contains the text `"<n> trials, <k> finished"`, followed by the medians and p95 values.
8. **`save_report(path, model, task_set, runs)`.** Writes JSON with the keys `model`, `prices_read`, `task_set` and `runs`. `prices_read` comes from `PRICES_READ`.
9. **`dedupe_steps(messages)`.** Route B on fake data. `messages` is a list of objects that each have `message_id` and `usage` (a dict or `None`). Return one row per distinct `message_id`, in first-seen order: `{"step", "input", "cache_write", "cache_read"}`. Missing keys and a `None` usage count as 0. Do not include output tokens. Skip any message whose `parent_tool_use_id` is set (a subagent message, lesson Part 6): it produces no row and does not use up a step number. A message without that attribute counts as a main-loop message.
10. **`sum_known_costs(costs)`.** Takes a list of floats and `None`s. Returns `(total_of_known, unknown_count)`. A `None` is unknown, never zero.

## Constraints

- Only the standard library (`json`, `math`, `statistics`, `time`). No `anthropic` import at the top of `task_report.py`, and no client created at import time. The checks remove `ANTHROPIC_API_KEY` from the environment before importing your file.
- No API key, and no real secret, in any file.
- Do not read the real clock inside `run_task` except through the `clock` argument. Do not call `time.sleep`.
- The loop must not assume how many tool calls the model makes or in what order.
- Failed and unfinished runs stay in the report. Do not filter them out.
- Keep each function short enough to read on one screen.

## How to check it works

Save this as `check_offline.py` next to `task_report.py`, and run `python check_offline.py`. Every line must start with `PASS`.

```python
import os
import re
import json
import tempfile
from types import SimpleNamespace as NS

os.environ.pop("ANTHROPIC_API_KEY", None)   # no client may be built at import
import task_report as tr


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)


def close(a, b, tol=1e-9):
    return abs(a - b) <= tol


def U(i=0, w=0, r=0, o=0):
    return NS(input_tokens=i, cache_creation_input_tokens=w,
              cache_read_input_tokens=r, output_tokens=o)


class Clock:
    def __init__(self):
        self.t = 0.0
    def now(self):
        return self.t
    def advance(self, s):
        self.t += s


class FakeClient:
    def __init__(self, clock, script):
        self.clock, self.script = clock, list(script)
        self.kwargs, self.calls = [], []
        self.messages = self            # so client.messages.create works
    def create(self, **kw):
        self.kwargs.append(kw)
        self.calls.append(list(kw["messages"]))
        if not self.script:
            raise AssertionError("more model calls than scripted")
        resp, delay = self.script.pop(0)
        self.clock.advance(delay)
        return resp


def resp(stop, usage, *blocks):
    return NS(stop_reason=stop, usage=usage, content=list(blocks))

def tu(id_, name="calendar_list"):
    return NS(type="tool_use", id=id_, name=name, input={})

TEXT = NS(type="text", text="done")
TOOLS = [{"name": "calendar_list"}]
SONNET, HAIKU = "claude-sonnet-5-5", "claude-haiku-5-5"


def make_tool_runner(clock):
    def run_tool(name, tool_input):
        clock.advance(0.1)
        if name == "bad":
            raise ValueError("bad tool input: try again")
        return {"ok": True}
    return run_tool


def go(script, max_turns=5, task="t", trial=0):
    clock = Clock()
    client = FakeClient(clock, script)
    rows = tr.run_task(client, make_tool_runner(clock), clock.now, task, trial,
                       "hello", SONNET, TOOLS, max_turns=max_turns)
    return rows, client


# ---- 1. prices and cost_usd
check("1a PRICES_READ is a date",
      bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}", tr.PRICES_READ)))
check("1b sonnet cache read 40,000 = 0.004",
      close(tr.cost_usd(SONNET, U(r=40_000)), 0.004))
check("1c sonnet mixed = 0.003450",
      close(tr.cost_usd(SONNET, U(100, 900, 0, 100)), 0.003450))
check("1d None cache fields count as 0",
      close(tr.cost_usd(SONNET, NS(input_tokens=700,
            cache_creation_input_tokens=None, cache_read_input_tokens=None,
            output_tokens=60)), 0.002))
check("1e haiku low tier = 0.0055",
      close(tr.cost_usd(HAIKU, U(50_000, 0, 0, 1000)), 0.0055))
check("1f haiku at exactly 100,000 uses the low tier = 0.01",
      close(tr.cost_usd(HAIKU, U(100_000)), 0.01))
check("1g haiku prompt incl. cache over 100,000 uses the high tier = 0.035",
      close(tr.cost_usd(HAIKU, U(60_000, 0, 50_000, 1000)), 0.035))
try:
    tr.cost_usd("claude-unknown", U(1))
    check("1h unknown model raises ValueError", False)
except ValueError:
    check("1h unknown model raises ValueError", True)

# ---- 2. the instrumented loop, three steps with parallel tool calls and cache
script = [
    (resp("tool_use", U(100, 900, 0, 100), tu("t1"), tu("t2")), 2.0),
    (resp("tool_use", U(100, 0, 900, 50), tu("t3")), 1.0),
    (resp("end_turn", U(150, 0, 900, 80), TEXT), 1.5),
]
rows, client = go(script)
keys = {"task_id", "trial", "step", "model", "input", "cache_write", "cache_read",
        "output", "cost_usd", "model_s", "tool_s", "stop_reason"}
check("2a three rows, last step included", len(rows) == 3)
check("2b rows have exactly the required keys", all(set(r) == keys for r in rows))
check("2c step numbers 1..3", [r["step"] for r in rows] == [1, 2, 3])
check("2d step costs", all(close(a, b["cost_usd"]) for a, b in
      zip([0.003450, 0.000790, 0.001190], rows)))
check("2e model seconds", all(close(a, b["model_s"]) for a, b in
      zip([2.0, 1.0, 1.5], rows)))
check("2f tool seconds (two tools in step 1 timed together)",
      all(close(a, b["tool_s"]) for a, b in zip([0.2, 0.1, 0.0], rows)))
check("2g stop reasons", [r["stop_reason"] for r in rows] ==
      ["tool_use", "tool_use", "end_turn"])
check("2h token columns are separate",
      (rows[0]["input"], rows[0]["cache_write"], rows[1]["cache_read"],
       rows[2]["output"]) == (100, 900, 900, 80))
check("2i tools sent on every request",
      len(client.kwargs) == 3 and all(k["tools"] is TOOLS for k in client.kwargs))
m = client.calls[1]
check("2j second request: user, assistant, user",
      [x["role"] for x in m] == ["user", "assistant", "user"])
check("2k assistant content appended unchanged", m[1]["content"] == script[0][0].content)
check("2l one result per tool_use, matching ids, in one user message",
      [b["tool_use_id"] for b in m[2]["content"]] == ["t1", "t2"]
      and all(b["type"] == "tool_result" for b in m[2]["content"]))

# ---- 3. a failing tool
rows, client = go([
    (resp("tool_use", U(10, 0, 0, 5), tu("x1", "bad")), 0.5),
    (resp("end_turn", U(20, 0, 0, 5), TEXT), 0.5),
])
last = client.calls[1][-1]["content"][0]
check("3a failed tool returns is_error and the loop continues",
      len(rows) == 2 and last.get("is_error") is True and last["tool_use_id"] == "x1")
check("3b the failed tool's time is still counted", close(rows[0]["tool_s"], 0.1))

# ---- 4. turn cap and truncation
capped, client = go([
    (resp("tool_use", U(10, 0, 0, 5), tu("a")), 1.0),
    (resp("tool_use", U(20, 0, 0, 5), tu("b")), 1.0),
], max_turns=2)
check("4a turn cap: exactly max_turns requests", len(client.calls) == 2 and len(capped) == 2)
check("4b capped run is not finished", tr.summarise(capped)["finished"] is False)
cut, _ = go([(resp("max_tokens", U(10, 0, 0, 1024), TEXT), 0.2)])
check("4c max_tokens row kept, not finished",
      cut[0]["stop_reason"] == "max_tokens" and tr.summarise(cut)["finished"] is False)

# ---- 5. roll-up
rows, _ = go(script)
s = tr.summarise(rows)
check("5a steps and finished", s["steps"] == 3 and s["finished"] is True)
check("5b cost is the sum", close(s["cost_usd"], 0.005430))
check("5c seconds, model and tool", close(s["seconds"], 4.8)
      and close(s["model_seconds"], 4.5) and close(s["tool_seconds"], 0.3))
check("5d cache read share = 1800 / 3050",
      close(s["cache_read_share"], 1800 / 3050, 1e-6))
check("5e p95 of 3 values is the max", tr.p95([3, 1, 2]) == 3)
check("5f p95 of 10 values is the max", tr.p95(list(range(1, 11))) == 10)

summ = [{"task_id": "a", "cost_usd": c, "seconds": float(i + 1), "finished": f}
        for i, (c, f) in enumerate([(0.01, True), (0.02, True), (0.03, False), (0.04, True)])]
summ += [{"task_id": "b", "cost_usd": 0.001 * i, "seconds": float(i), "finished": True}
         for i in range(1, 11)]
st = tr.task_stats(summ)
check("5g task a stats", st["a"]["trials"] == 4 and st["a"]["finished"] == 3
      and close(st["a"]["cost_median"], 0.025) and close(st["a"]["cost_p95"], 0.04)
      and close(st["a"]["seconds_median"], 2.5) and close(st["a"]["seconds_p95"], 4.0))
check("5h task b stats", st["b"]["trials"] == 10 and close(st["b"]["seconds_median"], 5.5)
      and close(st["b"]["seconds_p95"], 10.0))

# ---- 6. report text and saved file
runs = [go(script)[0], capped, cut]
text = tr.format_report(runs)
check("6a report is a string with the trial line",
      isinstance(text, str) and "3 trials, 1 finished" in text)
check("6b a line for every step row", len(text.splitlines()) >= 6 + 1)
with tempfile.TemporaryDirectory() as d:
    path = os.path.join(d, "r.json")
    tr.save_report(path, SONNET, "calendar-v1", runs)
    saved = json.load(open(path))
check("6c saved file is labelled",
      saved["model"] == SONNET and saved["task_set"] == "calendar-v1"
      and saved["prices_read"] == tr.PRICES_READ and len(saved["runs"]) == 3)

# ---- 7. Route B on fake messages
def am(mid, usage, parent=None):
    return NS(message_id=mid, usage=usage, parent_tool_use_id=parent)
msgs = [am("a", {"input_tokens": 10, "cache_read_input_tokens": 500, "output_tokens": 1}),
        am("a", {"input_tokens": 10, "cache_read_input_tokens": 500, "output_tokens": 1}),
        am("b", None),
        am("c", {"input_tokens": 30, "cache_creation_input_tokens": 200}),
        am("c", {"input_tokens": 30, "cache_creation_input_tokens": 200}),
        am("c", {"input_tokens": 30, "cache_creation_input_tokens": 200})]
steps = tr.dedupe_steps(msgs)
check("7a one row per message id", [r["step"] for r in steps] == [1, 2, 3])
check("7b values and defaults", steps[0] == {"step": 1, "input": 10, "cache_write": 0, "cache_read": 500}
      and steps[1] == {"step": 2, "input": 0, "cache_write": 0, "cache_read": 0}
      and steps[2] == {"step": 3, "input": 30, "cache_write": 200, "cache_read": 0})
sub = tr.dedupe_steps(msgs + [am("d", {"input_tokens": 99, "cache_read_input_tokens": 99}, parent="tu1")])
check("7d subagent message (parent_tool_use_id set) produces no row",
      len(sub) == 3 and all(r["input"] != 99 for r in sub))
total, unknown = tr.sum_known_costs([0.01, None, 0.02])
check("7c unknown cost is not zero", close(total, 0.03) and unknown == 1)
```

If a check fails, fix your code, not the check. A `FAIL` line names the requirement. An `AttributeError` means a required function is missing.

## Optional live run (costs cents)

Only after every line says `PASS`. Write a small `live.py` that imports `task_report`, builds `anthropic.Anthropic()` (key from the environment), and runs `run_task` with `time.perf_counter` as the clock and your 2.2 `tools` and `run_tool`, one trial of one task. Print `format_report([rows])`. If the real run disagrees with the fake runs on something, your checks missed a case. Write it down.

## Hints, if you are stuck

- The loop is the 2.2 loop with two clock reads around the model call and two around the tool work. Compare it with Part 3 of the lesson. The difference here is that the client, tool runner and clock come in as arguments.
- Put the Haiku tier choice in one small function that returns a price row, and call it from `cost_usd`.
- `dedupe_steps` needs a set of IDs already seen (and a filter on `parent_tool_use_id` before it; use `getattr(m, "parent_tool_use_id", None)`), and `u.get(key, 0)` on a dict you made safe against `None`.
- If check 2f fails, you put a clock around each tool instead of around all the tool work of the step.

---

## Part B — speed, thinking, search, budget, economics and load (added 2026-11, deepening)

**Time:** about 60 to 90 minutes. **Cost:** free. Everything uses fake usage objects, a fake token counter and recorded numbers. No API call, no key, no network.

### Goal

Write `deep_report.py` from a blank file. It is a set of small pure functions that cover lesson sections 3.8 to 3.15: price a step by speed with thinking and search handled correctly, gate a call with a pre-flight estimate, compute unit economics and attribution, check token totals against a second source, report percentiles honestly, time a tool-loop task, and split latency into with and without retry waits. Part A is about the loop. Part B has no loop: it is about getting each number and each caveat right.

### Requirements

Names and signatures matter, because `check_deep.py` calls them. Only the standard library (`math`, `statistics`). No `anthropic` import, no client, no key.

1. **Prices.** `PRICES_READ_V2` (a `YYYY-MM-DD` string) and `PRICES_V2`, a dict keyed by `(model, speed)`. Rows: `claude-sonnet-5-5` standard ($2 input, $2.50 5-minute write, $0.10 read, $10 output), `claude-opus-5-5` standard ($4, $5, $0.20, $20) and `claude-opus-5-5` fast ($8 input, $40 output). Per million tokens. The fast row has **no cache prices**, because the lesson does not state them. Also `SEARCH_USD_EACH` for web search ($10 per 1,000).
2. **`cost_usd_v2(model, usage)`.** `usage` is an object whose fields may be missing or `None`: `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`, `speed`, `output_tokens_details` (with `thinking_tokens`), `server_tool_use` (with `web_search_requests`).
   - A missing or `None` `speed` means `"standard"`.
   - Price from `output_tokens` only. Thinking tokens are already inside it. Never add them.
   - Add `SEARCH_USD_EACH` for each web search.
   - An unknown `(model, speed)` raises `ValueError`. Cache tokens on a row with no cache prices raise `ValueError` too. Never price an unknown as zero.
3. **`preflight(count_tokens, model, messages, budget_usd)`.** `count_tokens` is a function called as `count_tokens(model=model, messages=messages)` that returns an integer. Return `(estimated_tokens, estimated_usd, within_budget)`, priced at the standard input price of that model. The same `model` is passed to the counter.
4. **`cost_per_success(summaries)`.** Each summary has `cost_usd`, optional `search_usd`, and `passed`. Return a dict with `n`, `passed`, `per_attempt` and `per_success`. Every run is in the cost total, passed or not. `per_success` is `None` when nothing passed. An empty list raises `ValueError`.
5. **`group_cost(rows, key)`.** Sum `cost_usd` per value of `row[key]` (for example `tenant`). A row with the key missing or empty goes under `"untagged"`.
6. **`token_gap(own, theirs)`.** Two dicts of tokens per model. Return a dict of `own - theirs` for every model in either, with a missing model counted as 0.
7. **`percentile_report(values)`.** Return `{"n", "p50", "p95", "max"}`. `p95` is `None` unless `n` is at least 50, and uses the 9.3 index rule when it is given. An empty list raises `ValueError`.
8. **`ttft_report(steps)`.** Each step is a dict with `sent`, `first_delta` and `first_text` (all clock readings in seconds, `first_text` is `None` for a step with no text). Return `(per_step_ttft_list, time_to_first_visible_token)`. The second is the first text of the **last** step minus the `sent` of the **first** step, or `None` if the last step has no text.
9. **`retry_split(tasks)`.** Each task is `{"waits": [retry-after seconds, ...], "call_s": seconds}`. Return `{"n_429", "with_wait", "without_wait"}`: the total number of waits, and two lists with one latency per task.

### Constraints

- No real key and no secret in any file.
- `thinking_tokens` is never added to cost, and never read for pricing at all.
- Do not use `time`. All clock values are arguments.
- Each function fits on one screen and prints nothing.

### How to check it works

Save this as `check_deep.py` next to `deep_report.py` and run `python check_deep.py`. Every line must start with `PASS`.

```python
import re
from types import SimpleNamespace as NS

import deep_report as d


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)


def close(a, b, tol=1e-9):
    return abs(a - b) <= tol


def U(i=0, w=0, r=0, o=0, speed=None, think=None, search=None):
    return NS(input_tokens=i, cache_creation_input_tokens=w, cache_read_input_tokens=r,
              output_tokens=o, speed=speed,
              output_tokens_details=NS(thinking_tokens=think) if think is not None else None,
              server_tool_use=NS(web_search_requests=search) if search is not None else None)


OPUS, SONNET = "claude-opus-5-5", "claude-sonnet-5-5"


def raises(fn):
    try:
        fn()
    except ValueError:
        return True
    return False


# ---- B1 pricing
check("B1a PRICES_READ_V2 is a date", bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}", d.PRICES_READ_V2)))
check("B1b opus standard = 0.016", close(d.cost_usd_v2(OPUS, U(3000, 0, 0, 200)), 0.016))
check("B1c opus fast = 0.032", close(d.cost_usd_v2(OPUS, U(3000, 0, 0, 200, speed="fast")), 0.032))
check("B1d thinking is not added = 0.016", close(d.cost_usd_v2(OPUS, U(3000, 0, 0, 200, think=150)), 0.016))
check("B1e two searches add 0.02 = 0.027", close(d.cost_usd_v2(OPUS, U(1500, 0, 0, 50, search=2)), 0.027))
check("B1f cache on standard = 0.0045", close(d.cost_usd_v2(OPUS, U(200, 500, 4000, 20)), 0.0045))
check("B1g None cache fields count as 0",
      close(d.cost_usd_v2(SONNET, NS(input_tokens=900, cache_creation_input_tokens=None,
            cache_read_input_tokens=None, output_tokens=40)), 0.0022))
check("B1h cache tokens on the fast row raise ValueError",
      raises(lambda: d.cost_usd_v2(OPUS, U(0, 0, 100, 0, speed="fast"))))
check("B1i unknown model raises ValueError", raises(lambda: d.cost_usd_v2("claude-unknown", U(1))))
check("B1j unknown speed raises ValueError", raises(lambda: d.cost_usd_v2(OPUS, U(1, speed="turbo"))))

# ---- B2 pre-flight
seen = []
def fake_count(model, messages):
    seen.append(model)
    return {OPUS: 120_000, SONNET: 80_000}[model]

est, usd, ok = d.preflight(fake_count, SONNET, [], 0.25)
check("B2a sonnet estimate", est == 80_000 and close(usd, 0.16) and ok is True)
est, usd, ok = d.preflight(fake_count, OPUS, [], 0.30)
check("B2b opus estimate and refusal", est == 120_000 and close(usd, 0.48) and ok is False)
check("B2c the model passed to the counter is the model priced", seen == [SONNET, OPUS])

# ---- B3 unit economics and attribution
runs = [
    {"tenant": "acme", "feature": "chat", "cost_usd": 0.015, "passed": True},
    {"tenant": "acme", "feature": "chat", "cost_usd": 0.005, "passed": True},
    {"tenant": "beta", "feature": "chat", "cost_usd": 0.040, "passed": False},
    {"tenant": "beta", "feature": "report", "cost_usd": 0.025, "passed": True},
    {"tenant": "gamma", "feature": "report", "cost_usd": 0.010, "passed": False},
    {"tenant": "acme", "feature": "report", "cost_usd": 0.005, "passed": True},
]
e = d.cost_per_success(runs)
check("B3a counts", e["n"] == 6 and e["passed"] == 4)
check("B3b failed runs are in the cost", close(e["per_attempt"], 0.1 / 6) and close(e["per_success"], 0.025))
check("B3c nothing passed gives None",
      d.cost_per_success([{"cost_usd": 0.01, "passed": False}])["per_success"] is None)
check("B3d search_usd is included",
      close(d.cost_per_success([{"cost_usd": 0.02, "search_usd": 0.05, "passed": True}])["per_attempt"], 0.07))
check("B3e empty list raises ValueError", raises(lambda: d.cost_per_success([])))
g = d.group_cost(runs, "tenant")
check("B3f by tenant", close(g["acme"], 0.025) and close(g["beta"], 0.065)
      and close(g["gamma"], 0.010) and len(g) == 3)
g = d.group_cost(runs, "feature")
check("B3g by feature", close(g["chat"], 0.060) and close(g["report"], 0.040))
untagged = d.group_cost([{"cost_usd": 0.004}, {"tenant": "", "cost_usd": 0.006}], "tenant")
check("B3h missing tag goes to untagged", close(untagged.get("untagged", -1), 0.010))

# ---- B4 reconciliation
HAIKU = "claude-haiku-5-5"
gap = d.token_gap({SONNET: 98765, OPUS: 2500}, {SONNET: 101000, HAIKU: 400})
check("B4a token gaps", gap == {OPUS: 2500, SONNET: -2235, HAIKU: -400})
check("B4b a model only in theirs", d.token_gap({}, {OPUS: 7}) == {OPUS: -7})

# ---- B5 percentiles
r = d.percentile_report([10, 20, 30, 40, 50, 60])
check("B5a n=6 has no p95", r["n"] == 6 and r["p50"] == 35 and r["p95"] is None and r["max"] == 60)
r = d.percentile_report(list(range(1, 101)))
check("B5b n=100 has p95 = 95", r["n"] == 100 and r["p50"] == 50.5 and r["p95"] == 95 and r["max"] == 100)
check("B5c empty raises ValueError", raises(lambda: d.percentile_report([])))

# ---- B6 TTFT in a tool loop
steps = [{"sent": 0.0, "first_delta": 1.4, "first_text": None},
         {"sent": 3.0, "first_delta": 3.5, "first_text": None},
         {"sent": 6.2, "first_delta": 7.0, "first_text": 7.0}]
per, visible = d.ttft_report(steps)
check("B6a per-step TTFT", len(per) == 3 and close(per[0], 1.4) and close(per[1], 0.5) and close(per[2], 0.8))
check("B6b first visible token of the task", close(visible, 7.0))
per, visible = d.ttft_report([{"sent": 0.0, "first_delta": 0.9, "first_text": None}])
check("B6c no text in the last step gives None", visible is None)

# ---- B7 retry split
res = d.retry_split([{"waits": [], "call_s": 3.0},
                     {"waits": [1.0, 2.0], "call_s": 3.0},
                     {"waits": [4.0], "call_s": 1.5}])
check("B7a count of 429s", res["n_429"] == 3)
check("B7b with and without the wait",
      all(close(a, b) for a, b in zip(res["with_wait"], [3.0, 6.0, 5.5]))
      and res["without_wait"] == [3.0, 3.0, 1.5])
```

If a check fails, fix your code, not the check.

### Hints, if you are stuck

- Look the row up with `PRICES_V2.get((model, speed))`, and raise when it is `None`.
- `getattr(obj, "name", None)` is safe on a missing field. A field can be present and `None`, so test the value as well.
- For `preflight`, the counter is a plain function, so it needs no client at all.
- `percentile_report` calls your 9.3 `p95` only when `n >= 50`.
