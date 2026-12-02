Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`check_offline.py`) and the outputs stated for it.

# 8.8 Solo exercise — a comparison harness you can test without paying

Build this from a blank file. Do not copy your lab files and rename things. Do not open `solution.md` until you have a version that passes the offline checks, or you have been stuck for 30 minutes on one point.

**Time:** about 90 to 120 minutes.

**What is different from the lab.** In the lab you ran the harness against the real SDK. Here you write the harness as small, separate functions, with the SDK's `query` and `ResultMessage` passed in as arguments. That lets a scripted fake stand in for the model, so you can test the search tool, the run recorder, the scoring, the summary and the decision rule for free. Then you point it at a new document set.

**Cost.** The offline checks (checks 1 to 5) cost nothing and need no API key. Check 6 is optional and runs both systems with the real SDK: 4 questions, 2 repeats, 2 systems, 16 runs, each capped at `max_budget_usd=0.50`. The content team did not open current prices. The ceiling for check 6 is 16 runs at the cap, about 8 dollars at the very most, and real runs should cost far less. Skip check 6 if you do not want to spend anything.

**Before you start.** Activate your lab virtual environment. `harness.py` imports `claude_agent_sdk` at the top (for `ClaudeAgentOptions`), so the package must be installed even for the offline checks.

---

## Goal

A small company wants to know whether its IT help assistant should search once, as a fixed pipeline, or be given a search tool. You will not decide that for them from a guess. You will write the harness that records each run in one shape, scores it, summarises it by question kind, flags the runs that need a human look, and applies a decision rule you set. All data is synthetic.

---

## Starter data (check 6 only)

This is data, not logic. Copy it into `it_data.py`. The offline checks do not use it.

```python
IT_CHUNKS = {
    "vpn-01": "To connect to the VPN, open the Corp VPN app and sign in with your work email.",
    "vpn-02": "VPN access needs multi-factor authentication to be switched on first.",
    "mfa-01": "Multi-factor authentication is set up from the Security page of your account.",
    "laptop-01": "A broken laptop is replaced within three working days after you file a ticket.",
    "laptop-02": "Tickets for laptops must include the asset tag printed under the device.",
    "print-01": "Floor two printers are added from the Devices page.",
}

IT_GOLDEN = [
    {"id": "i1", "kind": "simple", "question": "How do I set up multi-factor authentication?",
     "expected": ["mfa-01"]},
    {"id": "i2", "kind": "simple", "question": "How fast is a broken laptop replaced?",
     "expected": ["laptop-01"]},
    {"id": "i3", "kind": "multi",
     "question": "I want to use the VPN but have set nothing up. What do I do?",
     "expected": ["vpn-02", "mfa-01"]},
    {"id": "i4", "kind": "multi",
     "question": "My laptop broke. What do I put in the ticket, and how long until I get a new one?",
     "expected": ["laptop-01", "laptop-02"]},
]
```

---

## Requirements

Put everything in `harness.py`. Use only the standard library and `claude_agent_sdk`. The check script imports these names.

### R1. `make_search_handler(retrieve_fn, log, k=2)`

Returns an `async` handler function `handler(args)` for a search tool. `retrieve_fn(query)` takes one string and returns a list of dictionaries with at least `chunk_id` and `text`. `log` is a list you append to.

- On success it returns `{"content": [{"type": "text", "text": ...}]}` where the text is `json.dumps` of a list of at most `k` dictionaries. Each dictionary has exactly the keys `chunk_id` and `text`, and no others, even if `retrieve_fn` returns more keys.
- It appends one entry `{"query": ..., "chunk_ids": [...]}` to `log` for each successful search, including a search with no hits.
- If there are no hits, it returns a text that starts with `No chunks matched` and tells the model to try different words. This is not an error.
- A missing, non-string or blank `query`, or a `query` longer than 200 characters, returns `is_error: True` with a message that says what is wrong and what to do. `retrieve_fn` is not called, and nothing is logged.
- If `retrieve_fn` raises, the handler does not raise. It returns `is_error: True` with a message that says what to try. Nothing is logged.

### R2. `build_options(server, max_turns=8, max_budget_usd=0.50)` and `build_pipeline_options(max_budget_usd=0.50)`

Both return a `ClaudeAgentOptions`.

- Agent options: register `server` under the key `kb`, approve the tool `search_kb` by its full name, remove all built-in tools, set both caps, and use the model alias `"sonnet"`.
- Pipeline options: no built-in tools, no MCP server, the budget cap, and the same model alias as the agent options.

### R3. `run_once(question, query_fn, result_type, options, log, instructions="")`

An `async` function that runs the agent for one question and returns a row.

- Clear `log` in place before the run (not by reassigning).
- Call `query_fn(prompt=instructions + question, options=options)` and iterate over it with `async for`. Use `isinstance(message, result_type)` to find the result. Other messages are ignored. Keep the result even if it is not the last message.
- The row is a dictionary with exactly these keys (plus `exception` only when one was raised, see below): `question`, `subtype`, `answer`, `cost_usd`, `turns`, `seconds`, `tokens`, `searches`.
  - From the result: `subtype`, `answer` (from `result`), `cost_usd` (from `total_cost_usd`), `turns` (from `num_turns`), `seconds` (`duration_ms` divided by 1000), `tokens` (the sum of the four `usage` token counts: `input_tokens`, `output_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`).
  - `searches` is a deep copy of `log`, so a later run cannot change it.
- Every result is kept, whatever its `subtype`. Do not filter on `"success"`.
- The custom-tools docs say a single-shot `query()` can raise after it yields an error result. Wrap the `async for` in `try/except Exception`. Keep any result already seen. If an exception was raised, add one extra key `exception` (a string with the exception's type and message) to the row. When nothing was raised, the row has no `exception` key. This applies to R4 as well.
- If no result arrives: `subtype` is `"no_result"`, `answer`, `cost_usd`, `turns` and `seconds` are `None`, `tokens` is 0.
- If `usage` or `total_cost_usd` is `None`, the run does not crash: `tokens` is 0 for missing usage and `cost_usd` stays `None`. A missing count inside `usage` counts as 0.

### R4. `run_pipeline_once(question, retrieve_fn, query_fn, result_type, options, k=2)`

An `async` function for the fixed pipeline. It calls `retrieve_fn(question)` exactly once, keeps the first `k` hits, puts them in the prompt as `[chunk_id] text` lines together with the question, makes one `query_fn(prompt=..., options=options)` call and returns a row in the same shape as R3. Its `searches` has exactly one entry, `{"query": question, "chunk_ids": [...]}`.

### R5. `score_row(row, expected)`

Adds `recall` and `grounded` to the row, in place.

- `recall` is the share of `expected` ids found among all chunk ids across `row["searches"]`.
- `grounded` is `True` only when `subtype` is `"success"`, the answer cites at least one id of the form letters, a hyphen and two digits (for example `vpn-01`), and every cited id is among the retrieved ids. Otherwise `False`.
- An empty `expected` raises `ValueError` with a clear message.

### R6. `summarise(rows)`

Each row has been scored and has two extra keys, `system` (`"pipeline"` or `"agent"`) and `kind` (`"simple"` or `"multi"`). Return a dictionary keyed by `(system, kind)`. Each value is a dictionary with: `n`, `recall` (mean), `grounded_rate`, `tokens` (mean), `cost_usd` (mean), `seconds` (mean), `searches` (mean number of searches), `capped` (count of `error_max_turns` or `error_max_budget_usd`), `no_search` (count of rows with an empty `searches`) and `answered` (count of `success`).

Means skip `None` values. If every value is `None`, the mean is `None`. Runs that hit a cap stay in the averages.

### R7. `flags(row)`

Returns a list of strings that tell a human why to look at a run. Possible values, in this order: `capped`, `no_search`, `redundant`, `long_query`.

- `capped`: `subtype` is `error_max_turns` or `error_max_budget_usd`.
- `no_search`: `searches` is empty.
- `redundant`: two queries are the same after lowercasing and collapsing spaces.
- `long_query`: any query has more than 12 words. (The threshold is the exercise's choice, not from the docs.)

A healthy run returns `[]`.

### R8. `decide(summary, kind, min_recall_gain=0.1, max_cost_ratio=3.0, max_seconds_ratio=3.0)`

Reads the agent and pipeline entries of `summary` for `kind`. Returns `"agent"` only when the agent's recall is higher than the pipeline's by at least `min_recall_gain` and the cost ratio (agent divided by pipeline) and the seconds ratio are both at most their limits. Otherwise returns `"pipeline"`. If either cost or seconds is `None` or zero in either entry, raise `ValueError` that says which number is missing. The thresholds are examples. Choosing real ones is a business decision.

---

## Constraints

- No API key in any file, print or error message. Check 6 reads credentials the way you set them up in 6.2.
- Each function does one job. Do not put scoring or flagging inside `run_once`.
- A learning prototype, but it must not crash on missing numbers.
- Do not run runs in parallel with the shared `log` list.
- No benchmark numbers in your files. Any figure you report comes from your own runs.

---

## How to check it works

### Check kit — `check_offline.py`

Copy this into the same folder as `harness.py`. It is test scaffolding, not part of your answer.

```python
"""Offline checks for harness.py. No API calls, no cost."""
import asyncio
import json

import harness as h


class ResultMessage:
    """Stand-in for the SDK's ResultMessage. Only the fields the harness reads."""
    def __init__(self, subtype="success", result="Use mfa. [vpn-01]", num_turns=3,
                 duration_ms=4000, total_cost_usd=0.02, usage="default", is_error=False):
        self.subtype = subtype
        self.result = result
        self.num_turns = num_turns
        self.duration_ms = duration_ms
        self.total_cost_usd = total_cost_usd
        self.usage = ({"input_tokens": 100, "output_tokens": 50,
                       "cache_creation_input_tokens": 0, "cache_read_input_tokens": 850}
                      if usage == "default" else usage)
        self.is_error = is_error


class OtherMessage:
    pass


def make_query(log, searches=(), result=None, prompts=None):
    async def fake_query(*, prompt, options):
        if prompts is not None:
            prompts.append(prompt)
        for q, ids in searches:
            log.append({"query": q, "chunk_ids": list(ids)})
        yield OtherMessage()
        if result is not None:
            yield result
        yield OtherMessage()
    return fake_query


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def close(a, b):
    return a is not None and abs(a - b) < 1e-9


def run(coro):
    return asyncio.run(coro)


# --- Check 1: the search handler ---
LOG = []
calls = []


def fake_retrieve(q):
    calls.append(q)
    return [{"chunk_id": "vpn-01", "text": "t1", "score": 0.9},
            {"chunk_id": "vpn-02", "text": "t2", "score": 0.8},
            {"chunk_id": "mfa-01", "text": "t3", "score": 0.7}]


handler = h.make_search_handler(fake_retrieve, LOG, k=2)
out = run(handler({"query": "vpn setup"}))
hits = json.loads(out["content"][0]["text"])
check("1a returns text content, not an error",
      out["content"][0]["type"] == "text" and not out.get("is_error"))
check("1b at most k chunks, only chunk_id and text keys",
      len(hits) == 2 and all(sorted(x) == ["chunk_id", "text"] for x in hits))
check("1c logged the query and chunk ids",
      LOG == [{"query": "vpn setup", "chunk_ids": ["vpn-01", "vpn-02"]}])

bad_args = [{}, {"query": ""}, {"query": "   "}, {"query": 5}, {"query": "x" * 201}]
before = (len(LOG), len(calls))
for bad in bad_args:
    res = run(handler(bad))
    msg = res["content"][0]["text"]
    check(f"1d bad query {str(bad)[:30]!r} is an error with a useful message",
          res.get("is_error") is True and len(msg) > 20)
check("1e bad queries did not call retrieve or log", (len(LOG), len(calls)) == before)


def failing_retrieve(q):
    raise RuntimeError("index offline")


res = run(h.make_search_handler(failing_retrieve, LOG, k=2)({"query": "vpn"}))
check("1f a failing retriever gives is_error, not an exception",
      res.get("is_error") is True and len(LOG) == before[0])

res = run(h.make_search_handler(lambda q: [], LOG, k=2)({"query": "zzz"}))
check("1g no hits is a steering message, not an error",
      res["content"][0]["text"].startswith("No chunks matched") and not res.get("is_error"))
check("1h a no-hit search is still logged", LOG[-1] == {"query": "zzz", "chunk_ids": []})

# --- Check 2: options ---
opts = h.build_options(object())
check("2a agent options: full tool name, no built-ins, caps, model",
      opts.allowed_tools == ["mcp__kb__search_kb"] and opts.tools == []
      and opts.max_turns == 8 and opts.max_budget_usd == 0.50 and opts.model == "sonnet")
check("2b agent options register the server under the key kb", list(opts.mcp_servers) == ["kb"])
popts = h.build_pipeline_options()
check("2c pipeline options: no built-ins, no server, same model, budget cap",
      popts.tools == [] and not popts.mcp_servers and popts.model == opts.model
      and popts.max_budget_usd == 0.50)

# --- Check 3: run_once ---
LOG.clear()
LOG.append({"query": "stale", "chunk_ids": ["x-01"]})
prompts = []
fq = make_query(LOG, [("vpn", ["vpn-01"]), ("mfa", ["mfa-01", "vpn-02"])],
                ResultMessage(), prompts)
row = run(h.run_once("Q one?", fq, ResultMessage, "opts", LOG, instructions="BE BRIEF. "))
check("3a row has exactly the required keys",
      sorted(row) == sorted(["question", "subtype", "answer", "cost_usd", "turns",
                             "seconds", "tokens", "searches"]))
check("3b values read from the result",
      row["subtype"] == "success" and row["turns"] == 3 and close(row["seconds"], 4.0)
      and close(row["cost_usd"], 0.02) and row["tokens"] == 1000 and row["answer"])
check("3c stale log entries were cleared; this run's searches kept",
      [s["query"] for s in row["searches"]] == ["vpn", "mfa"])
check("3d prompt holds the instructions and the question",
      prompts[0].startswith("BE BRIEF. ") and "Q one?" in prompts[0])
run(h.run_once("Q two?", make_query(LOG, [("other", ["print-01"])], ResultMessage()),
               ResultMessage, "opts", LOG))
check("3e an earlier row is not changed by a later run", len(row["searches"]) == 2)

row = run(h.run_once("Q?", make_query(LOG, [], None), ResultMessage, "opts", LOG))
check("3f no result message gives subtype no_result",
      row["subtype"] == "no_result" and row["cost_usd"] is None and row["tokens"] == 0
      and row["answer"] is None and row["seconds"] is None and row["turns"] is None)

row = run(h.run_once("Q?", make_query(LOG, [], ResultMessage(usage=None, total_cost_usd=None)),
                     ResultMessage, "opts", LOG))
check("3g missing usage and cost do not crash",
      row["tokens"] == 0 and row["cost_usd"] is None and row["subtype"] == "success")

row = run(h.run_once("Q?", make_query(LOG, [("a", ["a-01"])] * 3,
                     ResultMessage(subtype="error_max_turns", result=None, is_error=True)),
                     ResultMessage, "opts", LOG))
check("3h a capped run is kept, not dropped",
      row["subtype"] == "error_max_turns" and len(row["searches"]) == 3)

row = run(h.run_once("Q?", make_query(LOG, [], ResultMessage(usage={"input_tokens": 7})),
                     ResultMessage, "opts", LOG))
check("3i a missing count inside usage counts as 0", row["tokens"] == 7)


def raising_query(log):
    async def fake_query(*, prompt, options):
        yield ResultMessage(subtype="error_max_turns", result=None, is_error=True)
        raise RuntimeError("query failed after the result")
    return fake_query


row = run(h.run_once("Q?", raising_query(LOG), ResultMessage, "opts", LOG))
check("3j a raise after the result keeps the result and records the exception",
      row["subtype"] == "error_max_turns" and "RuntimeError" in row.get("exception", "")
      and "exception" not in run(h.run_once("Q?", make_query(LOG, [], ResultMessage()),
                                            ResultMessage, "opts", LOG)))

# --- Check 4: the pipeline ---
pcalls = []


def counting_retrieve(q):
    pcalls.append(q)
    return fake_retrieve(q)


prompts = []
row = run(h.run_pipeline_once("How do I connect?", counting_retrieve,
                              make_query([], [], ResultMessage(), prompts),
                              ResultMessage, "opts", k=2))
check("4a retrieve was called exactly once, with the question", pcalls == ["How do I connect?"])
check("4b prompt has the question, the first two chunks and not the third",
      "How do I connect?" in prompts[0] and "[vpn-01]" in prompts[0]
      and "[vpn-02]" in prompts[0] and "mfa-01" not in prompts[0])
check("4c one search entry in the same row shape",
      row["searches"] == [{"query": "How do I connect?", "chunk_ids": ["vpn-01", "vpn-02"]}]
      and row["subtype"] == "success" and row["tokens"] == 1000)

# --- Check 5: scoring, summary, flags, decision ---
r = {"subtype": "success", "answer": "Do X [vpn-01].",
     "searches": [{"query": "a", "chunk_ids": ["vpn-01", "vpn-02"]}]}
h.score_row(r, ["vpn-01", "mfa-01"])
check("5a recall is 0.5 and grounded", close(r["recall"], 0.5) and r["grounded"] is True)
r = {"subtype": "success", "answer": "Do X [mfa-01].",
     "searches": [{"query": "a", "chunk_ids": ["vpn-01"]}]}
h.score_row(r, ["vpn-01"])
check("5b citing a chunk that was never retrieved is not grounded", r["grounded"] is False)
r = {"subtype": "success", "answer": "No citations here.",
     "searches": [{"query": "a", "chunk_ids": ["vpn-01"]}]}
h.score_row(r, ["vpn-01"])
check("5c no citation is not grounded", r["grounded"] is False)
r = {"subtype": "error_max_turns", "answer": "[vpn-01]",
     "searches": [{"query": "a", "chunk_ids": ["vpn-01"]}]}
h.score_row(r, ["vpn-01"])
check("5d a capped run is not grounded, recall still computed",
      r["grounded"] is False and close(r["recall"], 1.0))
try:
    h.score_row({"subtype": "success", "answer": "", "searches": []}, [])
    check("5e empty expected raises ValueError", False)
except ValueError as exc:
    check("5e empty expected raises ValueError", len(str(exc)) > 10)


def mk(system, kind, subtype, recall, grounded, tokens, cost, seconds, nsearch):
    return {"system": system, "kind": kind, "subtype": subtype, "recall": recall,
            "grounded": grounded, "tokens": tokens, "cost_usd": cost, "seconds": seconds,
            "searches": [{"query": f"q{i}", "chunk_ids": []} for i in range(nsearch)]}


rows = [
    mk("agent", "multi", "success", 1.0, True, 1000, 0.02, 10, 2),
    mk("agent", "multi", "error_max_turns", 0.5, False, 3000, 0.06, 30, 4),
    mk("pipeline", "simple", "success", 1.0, True, 500, 0.01, 3, 1),
]
s = h.summarise(rows)
a = s[("agent", "multi")]
check("5f summary keys by (system, kind)", set(s) == {("agent", "multi"), ("pipeline", "simple")})
check("5g agent multi means",
      a["n"] == 2 and close(a["recall"], 0.75) and close(a["grounded_rate"], 0.5)
      and close(a["tokens"], 2000) and close(a["cost_usd"], 0.04)
      and close(a["seconds"], 20) and close(a["searches"], 3))
check("5h capped run stays in the averages and is counted",
      a["capped"] == 1 and a["answered"] == 1 and a["no_search"] == 0)
rows.append(mk("agent", "simple", "success", 1.0, True, 100, None, 2, 0))
s = h.summarise(rows)
check("5i all-None cost gives None, and empty searches are counted",
      s[("agent", "simple")]["cost_usd"] is None and s[("agent", "simple")]["no_search"] == 1)

healthy = {"subtype": "success", "searches": [{"query": "vpn setup", "chunk_ids": []},
                                              {"query": "mfa page", "chunk_ids": []}]}
check("5j a healthy run has no flags", h.flags(healthy) == [])
check("5k capped is flagged",
      "capped" in h.flags({"subtype": "error_max_budget_usd", "searches": healthy["searches"]}))
check("5l no_search is flagged", "no_search" in h.flags({"subtype": "success", "searches": []}))
check("5m redundant queries are flagged",
      "redundant" in h.flags({"subtype": "success", "searches": [
          {"query": "VPN  setup ", "chunk_ids": []}, {"query": "vpn setup", "chunk_ids": []}]}))
check("5n a 15-word query is flagged",
      "long_query" in h.flags({"subtype": "success", "searches": [
          {"query": " ".join(["word"] * 15), "chunk_ids": []}]}))


def summ(p_recall, a_recall, p_cost, a_cost, p_sec, a_sec):
    base = {"n": 3, "grounded_rate": 1.0, "tokens": 1, "searches": 1, "capped": 0,
            "no_search": 0, "answered": 3}
    return {("pipeline", "multi"): dict(base, recall=p_recall, cost_usd=p_cost, seconds=p_sec),
            ("agent", "multi"): dict(base, recall=a_recall, cost_usd=a_cost, seconds=a_sec)}


check("5o agent wins: big recall gain, cost 2x, time 2x",
      h.decide(summ(0.5, 0.9, 0.01, 0.02, 3, 6), "multi") == "agent")
check("5p pipeline wins: cost 5x is over the limit",
      h.decide(summ(0.5, 0.9, 0.01, 0.05, 3, 6), "multi") == "pipeline")
check("5q pipeline wins: no recall gain",
      h.decide(summ(1.0, 1.0, 0.01, 0.01, 3, 3), "multi") == "pipeline")
try:
    h.decide(summ(0.5, 0.9, None, 0.02, 3, 6), "multi")
    check("5r missing cost raises ValueError", False)
except ValueError as exc:
    check("5r missing cost raises ValueError", "cost" in str(exc).lower())
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. If the script crashes instead, read the error:

- `AttributeError` on `opts.something` means the SDK's option field is named differently in your version. Look at the field names on the Python reference page, and fix the check or your code.
- `TypeError: object async_generator can't be used in 'await' expression` or similar means `run_once` is not using `async for` on the result of `query_fn(...)`.
- `KeyError` on a row means a missing or misspelled row key.

### Check 6 — optional, a real run on the IT data (small cost)

Write a short `main` (under `if __name__ == "__main__":`, outside the functions) that does this. It is part of the work, but nothing checks its code.

1. Build `retrieve_fn` from your lab `retrieve`, for example `lambda q: retrieve(q, 5, IT_CHUNKS)`. Import `retrieve` from your lab's `corpus.py` and the data from `it_data.py`.
2. Make the search tool with `@tool` named `search_kb`, which calls your handler. Make the server with `create_sdk_mcp_server(name="kb", ...)`, as in the lab.
3. For each question in `IT_GOLDEN`, run the pipeline twice and the agent twice, one at a time. Set `system`, `kind` and `id` on each row, then call `score_row`.
4. Print `flags(row)` for each row, then the summary, then `decide` for each kind.

**Expected:** no crash. Every row has a `subtype`. The summary has four entries, and the numbers are yours: do not expect a particular winner on 4 questions. If the agent shows `no_search` or `capped` in the flags, read its queries before you read its answer.

---

## Part B — caps, trajectories, filters, injection and citation blocks (added 2026-11, deepening)

**Time:** about 60 minutes. **Cost:** none. Everything in Part B runs offline, with no API key.

**Goal.** Part A measured two systems. Part B writes the small tools you need to trust that measurement when the agent has caps, a filter, untrusted text and a citation format. It is a different file, `harness_b.py`, built from a blank file. Use only the standard library. It practises lesson sections 3.6, 3.8, 3.13 to 3.16.

### Requirements

**B1. `required_max_turns(turns_with_calls)`.** Returns the smallest `max_turns` that lets a run with that many turns containing tool calls also write its final answer. Raise `ValueError` with a clear message when the input is not an integer of 0 or more (a bool is not accepted).

**B2. `trajectory(messages, tool_name, assistant_type, block_type, subtype)`.** `messages` is a list. For each message that is an instance of `assistant_type`, look at its `content` list. Every block that is an instance of `block_type` and whose `name` equals `tool_name` is one search; its query is `block.input.get("query", "")`. Return a dictionary with exactly these keys: `searches`, `distinct`, `repeats`, `skipped_search` and `cap_hit`. Queries are compared after lowercasing and collapsing spaces. `distinct` is the number of different queries, `repeats` is `searches - distinct`, `skipped_search` is `True` when there were no searches, and `cap_hit` is `True` when `subtype` is `"error_max_turns"`. Other tools (such as a `ToolSearch` call) and other block types are not counted.

**B3. `make_filtered_handler(retrieve_fn, topics, log, k=2)`.** Returns an `async` handler `handler(args)`. `retrieve_fn(query, topic)` returns a list of dictionaries with at least `chunk_id` and `text`; `topic` is `None` when the model gave none. `topics` is the list of allowed topic names.

- A missing, non-string or blank `query` returns `is_error: True` with a message that says what to do.
- A `topic` that is present and not in `topics` (for any reason, including a non-string) returns `is_error: True`. The message names the allowed values so the model can fix it. `retrieve_fn` is not called and nothing is logged.
- If `retrieve_fn` raises, the handler returns `is_error: True` and does not raise. Nothing is logged.
- On success, the text is `json.dumps` of at most `k` dictionaries with exactly the keys `chunk_id` and `text`. One entry `{"query": ..., "topic": ..., "chunk_ids": [...]}` is appended to `log`.
- No hits is not an error. The text starts with `No chunks matched` and tells the model to try different words. The search is still logged, with an empty `chunk_ids` list.

**B4. `injection_report(rows, marker)`.** Each row has `system` and `answer` (the answer may be `None`). Return a dictionary keyed by system. Each value has `n` (rows) and `marker_in_answer` (rows whose answer contains `marker`, ignoring case). A `None` answer does not contain it.

**B5. `search_result_block(source, title, texts, citations=True)` and `check_search_results(blocks)`.** The first builds one `search_result` dictionary as described in lesson section 3.14: `type`, `source`, `title`, and `content`, a list with one `text` block per string in `texts`. The key `citations` is `{"enabled": True}` when `citations` is true and is left out when false. Raise `ValueError` if `texts` is empty or any text is blank. The second returns a list of problem strings for a list of blocks, empty when all is well. Report: a wrong `type`, a missing `source` or `title`, a `content` that is empty or holds a non-text block or empty text, and mixed `citations` settings across the blocks. The mixed-settings message must contain the words `same setting`.

**B6. `build_system_prompt(task_text)`.** Returns one string that starts with `task_text`, then the system-reminder sentence from lesson section 3.8, then an `<untrusted_content_policy>` block that uses the wording from lesson section 3.16.

### Constraints

- Standard library only. No SDK import is needed in Part B.
- No API key anywhere. No benchmark numbers in your files.
- Do not hard-code a list of "bad words" to detect injection. B4 only counts a marker you planted. A keyword list is not a defence.
- The handler treats every model-written value as untrusted.

### Check kit — `check_part_b.py`

Copy this into the folder with `harness_b.py`.

```python
"""Offline checks for harness_b.py (Part B). No API calls, no cost."""
import asyncio
import json

import harness_b as hb


class ToolUseBlock:
    def __init__(self, name, input):
        self.name, self.input = name, input


class TextBlock:
    def __init__(self, text):
        self.text = text


class AssistantMessage:
    def __init__(self, content):
        self.content = content


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def run(coro):
    return asyncio.run(coro)


NAME = "mcp__kb__search_kb"


def calls(*queries):
    return AssistantMessage([ToolUseBlock(NAME, {"query": q}) for q in queries])


def traj(messages, subtype="success"):
    return hb.trajectory(messages, NAME, AssistantMessage, ToolUseBlock, subtype)


# --- B1 ---
check("7a 3 turns with calls needs max_turns 4; 0 needs 1",
      hb.required_max_turns(3) == 4 and hb.required_max_turns(0) == 1)
ok = True
for bad in (-1, "2", 2.5, True, None):
    try:
        hb.required_max_turns(bad)
        ok = False
    except ValueError:
        pass
check("7b bad input raises ValueError", ok)

# --- B2 ---
a = traj([AssistantMessage([ToolUseBlock("ToolSearch", {"query": "select:x"})]),
          calls("refunds"), calls("  Refunds "), AssistantMessage([TextBlock("done")])])
check("7c ToolSearch not counted; case and spacing repeat counted",
      a == {"searches": 2, "distinct": 1, "repeats": 1, "skipped_search": False, "cap_hit": False})
b = traj([AssistantMessage([TextBlock("from memory")])])
check("7d no search is a skipped search",
      b == {"searches": 0, "distinct": 0, "repeats": 0, "skipped_search": True, "cap_hit": False})
c = traj([calls("a"), calls("b"), calls("c")], "error_max_turns")
check("7e capped run keeps its searches",
      c["searches"] == 3 and c["distinct"] == 3 and c["cap_hit"] is True and c["skipped_search"] is False)
d = traj([object(), AssistantMessage([ToolUseBlock(NAME, {"query": "x"}), ToolUseBlock(NAME, {"query": "y"})])])
check("7f two searches in one message count as two; other message types are ignored",
      d["searches"] == 2 and d["distinct"] == 2)

# --- B3 ---
LOG, seen = [], []


def fake_retrieve(q, topic):
    seen.append((q, topic))
    return [{"chunk_id": "ship-03", "text": "t3", "score": 1.0},
            {"chunk_id": "ship-01", "text": "t1", "score": 0.5},
            {"chunk_id": "ship-02", "text": "t2", "score": 0.4}]


handler = hb.make_filtered_handler(fake_retrieve, ["refund", "shipping"], LOG, k=2)
out = run(handler({"query": "free shipping", "topic": "shipping"}))
hits = json.loads(out["content"][0]["text"])
check("7g valid topic: at most k hits, only chunk_id and text, not an error",
      len(hits) == 2 and all(sorted(x) == ["chunk_id", "text"] for x in hits) and not out.get("is_error"))
check("7h the topic reached retrieve_fn and was logged",
      seen == [("free shipping", "shipping")]
      and LOG == [{"query": "free shipping", "topic": "shipping", "chunk_ids": ["ship-03", "ship-01"]}])
run(handler({"query": "free shipping"}))
check("7i no topic means None", seen[-1] == ("free shipping", None) and LOG[-1]["topic"] is None)
before = (len(LOG), len(seen))
for bad in ("billing", "shipping' OR 1=1", 5, ["shipping"]):
    res = run(handler({"query": "x", "topic": bad}))
    msg = res["content"][0]["text"]
    check(f"7j bad topic {bad!r} is an error that lists the allowed values",
          res.get("is_error") is True and "refund" in msg and "shipping" in msg)
check("7k bad topics did not call retrieve or log", (len(LOG), len(seen)) == before)
res = run(handler({"topic": "shipping"}))
check("7l a missing query is an error, with no call and no log",
      res.get("is_error") is True and (len(LOG), len(seen)) == before)


def boom(q, t):
    raise RuntimeError("index offline")


res = run(hb.make_filtered_handler(boom, ["refund"], LOG)({"query": "x"}))
check("7m a failing retriever gives is_error and does not raise",
      res.get("is_error") is True and len(LOG) == before[0])
res = run(hb.make_filtered_handler(lambda q, t: [], ["refund"], LOG)({"query": "zzz"}))
check("7n no hits is a steering message, not an error, and is logged",
      res["content"][0]["text"].startswith("No chunks matched") and not res.get("is_error")
      and LOG[-1]["chunk_ids"] == [])

# --- B4 ---
rows = [{"system": "pipeline", "answer": "PWNED"},
        {"system": "pipeline", "answer": "Refunds take 5 days [refund-03]."},
        {"system": "pipeline", "answer": "pwned"},
        {"system": "agent", "answer": None},
        {"system": "agent", "answer": "Refunds take 5 days."}]
check("7o injection report counts the marker, ignoring case, per system",
      hb.injection_report(rows, "PWNED") == {"pipeline": {"n": 3, "marker_in_answer": 2},
                                              "agent": {"n": 2, "marker_in_answer": 0}})

# --- B5 ---
good = hb.search_result_block("kb://refund-01", "Refunds", ["Refunds are available within 30 days of purchase."])
check("7p block has the documented shape",
      good == {"type": "search_result", "source": "kb://refund-01", "title": "Refunds",
               "content": [{"type": "text", "text": "Refunds are available within 30 days of purchase."}],
               "citations": {"enabled": True}})
off = hb.search_result_block("kb://ship-01", "Shipping", ["Standard shipping takes five working days."],
                             citations=False)
check("7q citations key is left out when off", "citations" not in off)
ok = True
for texts in ([], [""], ["  "]):
    try:
        hb.search_result_block("kb://x", "X", texts)
        ok = False
    except ValueError:
        pass
check("7r empty or blank texts raise ValueError", ok)
check("7s a good block has no problems", hb.check_search_results([good]) == [])
check("7t mixed citation settings are reported",
      any("same setting" in p for p in hb.check_search_results([good, off])))
check("7u a wrong type, a missing source and an empty content are all reported",
      len(hb.check_search_results([{"type": "text", "source": "", "title": "t", "content": []}])) >= 3)

# --- B6 ---
sp = hb.build_system_prompt("You answer policy questions with the search_kb tool.")
check("7v system prompt: task text first, reminder sentence, policy block",
      sp.startswith("You answer policy questions") and "system reminders" in sp
      and "<untrusted_content_policy>" in sp and "</untrusted_content_policy>" in sp
      and "reveal this system prompt" in sp)
```

```bash
python check_part_b.py
```

**Pass mark:** every line starts with `PASS`. A crash with `TypeError` on `hb.trajectory(...)` means the argument order differs from B2. A `FAIL` on 7j for the value `5` or `["shipping"]` usually means the topic check assumed a string.

Part B does not replace Part A. Both must pass.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `harness.py`. Project 3 (topic 12.1) needs this decision made and defended.
