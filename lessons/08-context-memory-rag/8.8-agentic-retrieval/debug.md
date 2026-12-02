Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_compare.py`, `repro.py` and the outputs stated for them.

# 8.8 Debug task — the comparison that flattered the agent

A colleague wrote a harness that compares an agent with a search tool against a fixed pipeline, and says it is finished. It runs and prints numbers. It has **4 planted faults** (the fourth was added 2026-11, deepening). Fault 1 has two parts, and the offline repro tests both.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need an API key for it.

**Before you start.** Activate your lab virtual environment. `buggy_compare.py` imports `claude_agent_sdk` at the top, so the package must be installed even on the offline route.

All data is synthetic.

---

## The code

Save this as `buggy_compare.py`.

```python
"""Agent vs fixed pipeline, one question at a time. Learning prototype."""
import copy
import json
from typing import Annotated, Any

from claude_agent_sdk import (
    tool, create_sdk_mcp_server, query, ClaudeAgentOptions, ResultMessage,
)

CHUNKS = {  # synthetic
    "refund-01": "Refunds are available within 30 days of purchase.",
    "refund-02": "Digital goods can be refunded only if they were not downloaded.",
    "ship-01": "Standard shipping takes five working days.",
}
SEARCH_LOG = []
CAP_SUBTYPES = {"error_max_turns", "error_max_budget_usd"}
SERVER_KEY = "docs"
TOOL_NAME = "search_docs"
SEARCHES_ALLOWED = 3   # the most searches one question may use
INSTRUCTIONS = (
    "Answer using only the search_docs tool. Start with a short, broad query, then "
    "narrow it. Cite the chunk_id of every chunk you used. If the documents do not "
    "contain the answer, say so.\n\nQuestion: "
)


def retrieve(question, k=2):
    words = set(question.lower().split())
    ranked = sorted(CHUNKS, key=lambda cid: -len(words & set(CHUNKS[cid].lower().split())))
    return [{"chunk_id": cid, "text": CHUNKS[cid]} for cid in ranked[:k]]


async def search_impl(args):
    try:
        hits = retrieve(args["query"])
        SEARCH_LOG.append({"query": args["query"], "chunk_ids": [h["chunk_id"] for h in hits]})
        return {"content": [{"type": "text", "text": json.dumps(hits)}]}
    except Exception as e:
        return {"content": [{"type": "text", "text": f"Search failed: {e}. Try a shorter query."}],
                "is_error": True}


@tool(
    TOOL_NAME,
    "Search the policy documents. Returns the best-matching chunks, each with a "
    "chunk_id and its text. Use short queries of a few key words. Call it again "
    "with different words if the first results do not answer the question.",
    {"query": Annotated[str, "A few key words, not a full sentence"]},
)
async def search_docs(args: dict[str, Any]) -> dict[str, Any]:
    return await search_impl(args)


docs_server = create_sdk_mcp_server(name=SERVER_KEY, version="1.0.0", tools=[search_docs])


def turn_budget(searches_allowed):
    """Turn cap for an agent that may use this many searches."""
    return searches_allowed


def agent_options():
    return ClaudeAgentOptions(
        mcp_servers={SERVER_KEY: docs_server},
        allowed_tools=["mcp__docs__search"],
        tools=[],
        max_turns=turn_budget(SEARCHES_ALLOWED),
        max_budget_usd=0.50,
        model="sonnet",
    )


def pipeline_options():
    return ClaudeAgentOptions(tools=[], max_budget_usd=0.50, model="sonnet")


def fill_row(row, message):
    usage = message.usage or {}
    row.update(
        subtype=message.subtype, answer=message.result, cost_usd=message.total_cost_usd,
        turns=message.num_turns, seconds=message.duration_ms / 1000,
        tokens=sum(usage.get(k) or 0 for k in
                   ("input_tokens", "output_tokens",
                    "cache_creation_input_tokens", "cache_read_input_tokens")),
    )


def new_row(question):
    return {"question": question, "subtype": "no_result", "answer": None,
            "cost_usd": None, "turns": None, "seconds": None, "tokens": 0, "searches": []}


async def ask_agent(question, query_fn=query, result_type=ResultMessage):
    SEARCH_LOG.clear()
    row = new_row(question)
    async for message in query_fn(prompt=INSTRUCTIONS + question, options=agent_options()):
        if isinstance(message, result_type) and message.subtype == "success":
            fill_row(row, message)
    row["searches"] = copy.deepcopy(SEARCH_LOG)
    return row


async def ask_pipeline(question, query_fn=query, result_type=ResultMessage):
    hits = retrieve(question, k=4)
    context = "\n".join(f"[{h['chunk_id']}] {h['text']}" for h in hits)
    prompt = ("Answer using only the documents below. Cite the chunk_id of every chunk "
              "you used.\n\nDocuments:\n" + context + "\n\nQuestion: " + question)
    row = new_row(question)
    async for message in query_fn(prompt=prompt, options=pipeline_options()):
        if isinstance(message, result_type):
            fill_row(row, message)
    row["searches"] = [{"query": question, "chunk_ids": [h["chunk_id"] for h in hits]}]
    return row


def mean(values):
    values = [v for v in values if v is not None]
    return sum(values) / len(values) if values else None


def summarise(rows):
    out = {}
    for system in ("pipeline", "agent"):
        group = [r for r in rows if r["system"] == system]
        if group:
            out[system] = {
                "n": len(group),
                "cost_usd": mean(r["cost_usd"] for r in group),
                "seconds": mean(r["seconds"] for r in group),
                "capped": sum(r["subtype"] in CAP_SUBTYPES for r in group),
            }
    return out
```

---

## The symptoms

These are written as bug reports. They describe what was seen, not the cause.

**Symptom 1.** The team ran each question three times on the real SDK. The colleague's batch loop wraps each `await ask_agent(...)` in a try/except and, on any exception, appends a `new_row`-style placeholder row (subtype `no_result`, no cost) so the batch keeps going. The agent's summary shows an average cost per question that is lower than the pipeline's, and `capped` is 0. But the account's usage page shows several agent runs that stopped at their turn limit, and the raw rows for those runs show a `subtype` of `no_result` and no cost. The offline repro's scripted `query` yields the error result and then raises, as the docs say a single-shot `query()` can. The repro's batch loop catches that raise the way the colleague's does, and it shows the same lost row.

**Symptom 2.** On every real run, the agent's `searches` list is empty, yet the answers read fluently. The agent's recall is zero everywhere, and its cost per question is close to the pipeline's. Nobody can tell from the answers alone that anything is wrong.

**Symptom 3.** On a question whose two needed chunks rank third and fourth for the question's own words, the pipeline reaches both chunks with its one search, while the agent's tool reaches neither, even for identical query words. A reviewer says the two systems are not being compared like for like.

**Symptom 4 (added 2026-11, deepening).** On the real SDK, questions that need all three allowed searches keep ending with `subtype` `error_max_turns` and no answer text. The raw rows show three successful searches in `searches` for each of them, and the tool never errored. Questions that need one or two searches finish normally. The team lead says the turn limit "matches the search limit exactly", so it cannot be the problem.

---

## Reproduce the symptoms offline (free)

Save this as `repro.py`. It scripts the SDK's `query` with a stand-in, so nothing is paid for.

```python
"""Reproduces the four symptoms without the real SDK call. No API calls, no cost."""
import asyncio
import sys

import buggy_compare as b


class ResultMessage:
    def __init__(self, subtype="success", cost=0.02):
        self.subtype = subtype
        self.result = "answer [refund-01]"
        self.num_turns = 3
        self.duration_ms = 4000
        self.total_cost_usd = cost
        self.usage = {"input_tokens": 100, "output_tokens": 50}
        self.is_error = subtype != "success"


async def scripted_query(*, prompt, options):
    index = scripted_query.calls
    scripted_query.calls += 1
    message = scripted_query.script[index]
    yield message
    if message.subtype != "success":      # a single-shot query() can raise after an error result
        raise RuntimeError("Reached maximum number of turns")


scenario = sys.argv[1]

if scenario == "1":
    # Three agent runs for one question. The second one hits the turn limit.
    scripted_query.calls = 0
    scripted_query.script = [ResultMessage(), ResultMessage("error_max_turns", 0.09), ResultMessage()]
    rows = []
    for _ in range(3):
        try:
            row = asyncio.run(b.ask_agent("q", scripted_query, ResultMessage))
        except Exception:                 # the colleague's batch loop: keep going with a placeholder
            row = b.new_row("q")
        row["system"] = "agent"
        rows.append(row)
    print("rows:", len(rows))
    print(b.summarise(rows))

elif scenario == "2":
    options = b.agent_options()
    print("tool name:      ", b.TOOL_NAME)
    print("server key:     ", b.SERVER_KEY)
    print("registered keys:", list(options.mcp_servers))
    print("allowed_tools:  ", options.allowed_tools)

elif scenario == "3":
    ranked = [{"chunk_id": f"c-0{i}", "text": f"text {i}"} for i in range(1, 7)]
    b.retrieve = lambda question, k=2: ranked[:k]
    scripted_query.calls = 0
    scripted_query.script = [ResultMessage()]
    pipe_row = asyncio.run(b.ask_pipeline("same words", scripted_query, ResultMessage))
    result = asyncio.run(b.search_impl({"query": "same words"}))
    print("pipeline chunk ids:", pipe_row["searches"][0]["chunk_ids"])
    print("tool result chunks:", len(__import__("json").loads(result["content"][0]["text"])))

elif scenario == "4":
    options = b.agent_options()
    print("searches allowed:", b.SEARCHES_ALLOWED)
    print("max_turns:       ", options.max_turns)
    print("tool-call turns in a run that uses every search:", b.SEARCHES_ALLOWED)

else:
    raise SystemExit("Usage: python repro.py 1|2|3|4")
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
python repro.py 4
```

**With the code as given:** each scenario runs without error and prints its values. Read them, and decide for yourself what is wrong.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the four faults in `buggy_compare.py`. Change as little as you can. Do not rewrite the tool or the summary.
3. Prove each fix by running the four scenarios again.

**When all four are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | `rows: 3`, and a summary for `agent` with `n` equal to 3, `capped` equal to the number of scripted capped runs, and `cost_usd` equal to the mean of the three scripted costs |
| 2 | `allowed_tools` is correct for this server |
| 3 | Both systems see the same number of chunks |
| 4 | `max_turns` is enough for a run with that many tool-call turns, by the counting rule in lesson 3.6 |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Explain in one sentence why the offline repro for symptom 2 cannot show the missing searches, and what a real run would show in its place.

**Optional, small cost:** after fixing, run one real question through `ask_agent` and print the row's `searches` and `subtype`.

Then compare your work with `solution.md`.
