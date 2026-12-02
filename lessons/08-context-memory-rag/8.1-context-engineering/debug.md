# 8.1 Debug task — the docs agent that fails on long runs

The code below looks finished, and short runs work. A colleague wrote it from the lesson's example. It has **3 faults in `docs_agent.py`, plus a fourth in a separate file (Part 2, added 2026-11)**. Your job is to find and fix all of them by changing the code, using the symptoms below. Do not open `solution.md` until you have fixed all of them, or you have been stuck for 30 minutes on one.

**Time:** about 45 to 60 minutes.

**Cost.** Nothing. This task runs against the scripted fake client from `exercise.md`. It needs no API key and makes no network calls.

**Not run by the content team.** The check script and the outputs described here were written without running them. If a check crashes in a way these notes do not explain, read the error message first.

---

## Setup

1. Work in the same folder as your exercise, with the lab's virtual environment active. You need `ctx_fake.py`, copied unchanged from `exercise.md` (check kit, part 1).
2. Save the code below as `docs_agent.py`.
3. Save the check script below as `check_debug.py`.
4. Run `python check_debug.py`.

---

## The code — `docs_agent.py`

```python
import json
import sys

import anthropic

MODEL = "claude-sonnet-5-5"
COMPACT_BETA = "compact-2026-09-04"
SYSTEM = "You answer questions about a small set of product guides. Use the tools. Keep answers short."
MAX_TURNS = 15
BUDGET = 2500
COMPACT_MAX_TOKENS = 300


def make_docs(size):
    filler = "Setup notes for the product, step after step. " * 100
    return {
        f"DOC-{n:02d}": {"title": f"Guide {n}", "text": f"Document {n}. " + filler[:size]}
        for n in range(1, 13)
    }


DOCS = make_docs(3000)

TOOLS = [
    {
        "name": "docs_list",
        "description": (
            "List every guide with its ID and title. Use this first to find IDs. "
            "It does not return guide text."
        ),
        "input_schema": {"type": "object", "properties": {}},
    },
    {
        "name": "docs_read",
        "description": (
            "Return the text of one guide. doc_id is an ID from docs_list. "
            "Use it when you need the contents of a guide."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"doc_id": {"type": "string"}},
            "required": ["doc_id"],
        },
    },
]


def context_tokens(usage):
    """Tokens this call used."""
    return usage.input_tokens + usage.output_tokens


def docs_list():
    return {"docs": [{"id": k, "title": v["title"]} for k, v in DOCS.items()]}


def docs_read(doc_id):
    if doc_id not in DOCS:
        raise ValueError(f"Unknown doc_id {doc_id!r}. Call docs_list to see valid IDs.")
    return {"id": doc_id, "title": DOCS[doc_id]["title"], "text": DOCS[doc_id]["text"]}


def run_tool(name, tool_input):
    if name == "docs_list":
        return docs_list()
    if name == "docs_read":
        return docs_read(tool_input.get("doc_id"))
    raise ValueError(f"Unknown tool {name!r}. Use docs_list or docs_read.")


def compact(client, messages):
    summary = client.beta.messages.create(
        model=MODEL, max_tokens=COMPACT_MAX_TOKENS, system=SYSTEM, tools=TOOLS,
        messages=messages, betas=[COMPACT_BETA], compaction={"type": "summarize"},
    )
    print("Compacted.")
    return [
        {"role": "assistant", "content": summary.content},
        {"role": "user", "content": "Continue the task from the summary."},
    ]


def describe_end(response):
    reason = response.stop_reason
    final = next((b.text for b in response.content if b.type == "text"), "")
    if reason == "end_turn":
        return final
    if reason == "max_tokens":
        return f"[cut off by max_tokens] {final}"
    if reason == "refusal":
        return f"[refused] {final}"
    if reason == "tool_use":
        return f"[stopped after {MAX_TURNS} turns without a final answer]"
    return f"[stopped: stop_reason={reason}] {final}"


def run_agent(task, client, budget=BUDGET):
    messages = [{"role": "user", "content": f"TASK: {task}"}]
    response = None
    for turn in range(1, MAX_TURNS + 1):
        response = client.beta.messages.create(
            model=MODEL, max_tokens=1024, system=SYSTEM, tools=TOOLS,
            messages=messages, betas=[COMPACT_BETA],
        )
        used = context_tokens(response.usage)
        print(f"turn {turn}: {used} tokens, {used / budget:.0%} of budget, "
              f"stop_reason={response.stop_reason}")
        if response.stop_reason != "tool_use":
            break
        results = []
        for block in response.content:
            if block.type == "tool_use":
                try:
                    result = run_tool(block.name, block.input)
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": json.dumps(result)})
                except Exception as exc:
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": str(exc), "is_error": True})
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
        if used > budget:
            messages = compact(client, messages)
    return describe_end(response)


if __name__ == "__main__":
    print(run_agent(sys.argv[1], anthropic.Anthropic()))
```

## The check script — `check_debug.py`

This script reports what happens. It does not say what is wrong.

```python
"""Symptom report for docs_agent.py. No API calls, no cost."""
import io
from contextlib import redirect_stdout

import docs_agent as agent
from ctx_fake import OUTPUT_TOKENS, FakeClient, call, reply, text

FINAL = "Setup is described in Guide 3."


def script(rounds):
    steps = [reply("tool_use", call(f"toolu_{i}", "docs_read", doc_id=f"DOC-{i:02d}"))
             for i in range(1, rounds + 1)]
    steps.append(reply("end_turn", text(FINAL)))
    return steps


def run(rounds, budget):
    fake = FakeClient(script(rounds))
    buffer = io.StringIO()
    try:
        with redirect_stdout(buffer):
            answer = agent.run_agent("where is setup described", fake, budget)
    except Exception as exc:
        answer = f"CRASH: {exc}"
    return answer, fake.beta.messages, buffer.getvalue()


def label(name, ok):
    print(("PASS  " if ok else "FAIL  ") + name)


# Scenario 1: small guides, budget 300
agent.DOCS = agent.make_docs(300)
answer, api, out = run(8, 300)
totals = [size + OUTPUT_TOKENS for size in api.true_tokens]
print("S1 true total per request:", totals)
print("S1 what the agent printed:", [line for line in out.splitlines() if line.startswith("turn")][:4])
first_over = next((i for i, t in enumerate(totals) if t > 300), None)
first_compaction = next((i for i, r in enumerate(api.requests) if "compaction" in r), None)
print("S1 first over budget at request", first_over, "; first compaction request at", first_compaction)
label("S1 compaction starts right after the first over-budget response",
      first_over is not None and first_compaction == first_over + 1)

# Scenario 2: large guides, huge budget so that compaction is not involved
agent.DOCS = agent.make_docs(3000)
answer, api, out = run(10, 10**9)
print("S2 answer:", answer)
sizes = [len(b["content"]) for r in api.requests for m in r["messages"]
         if m["role"] == "user" and isinstance(m["content"], list)
         for b in m["content"] if isinstance(b, dict) and b.get("type") == "tool_result"]
print("S2 largest tool_result sent, in characters:", max(sizes) if sizes else None)
label("S2 the run finishes", answer == FINAL)

# Scenario 3: small guides, tiny budget so that compaction happens early
agent.DOCS = agent.make_docs(300)
answer, api, out = run(8, 150)
print("S3 answer:", answer)
print("S3 compaction requests:", api.compactions)
label("S3 the run finishes with the scripted answer", answer == FINAL)
label("S3 at least one compaction produced a real summary", api.summary_content is not None)
```

---

## Symptoms

Run `python check_debug.py`. With the code as given you will see these problems.

1. **S1: the budget alarm is late or silent.** By about the third request the simulated context is already above the budget of 300, but the agent prints small percentages of the budget, and it sends its first compaction request many requests late, or never. To investigate, print `response.usage` inside the loop.
2. **S2: the run dies on an easy task.** The task is simple and the budget is so large that compaction is not involved. Yet around the ninth request the run crashes with `Simulated 400 invalid_request_error: prompt is too long`. The line `S2 largest tool_result sent` shows a very large number.
3. **S3: the agent forgets what it was doing.** Once the line `Compacted.` appears, the next answer is `I do not see any task. What would you like me to do?` instead of the real answer.

**Pass mark:** all four `label` lines print `PASS`. Fix one fault at a time and re-run after each, so that you know which change fixed which symptom. When a symptom is hidden behind another one, fix the one you can see first and look again.

Write down for each fault: the line you changed, what you changed it to, and which lesson section 8 mistake it matches. Then compare with `solution.md`.

---

## Part 2 — the notes file that drifts (added 2026-11)

This is a fourth, separate fault in a different file. The three faults above are in `docs_agent.py`. This one is in `notes_debug.py`. It needs no `ctx_fake.py`, no API key and no cost.

A colleague wrote a small store for an agent's feature list, as in the harness article's pattern. The agent's tool calls `update_feature`. The agent was told: "You may change only `passes`."

Save this as `notes_debug.py`:

```python
import json
from pathlib import Path


def init_features(path, descriptions):
    entries = [
        {"category": "diagnosis", "description": d, "steps": ["Do it", "Test it"], "passes": False}
        for d in descriptions
    ]
    Path(path).write_text(json.dumps(entries, indent=2))


def read_features(path):
    return json.loads(Path(path).read_text())


def update_feature(path, index, changes):
    """Tool handler. `changes` is the dictionary the model sent."""
    entries = read_features(path)
    entries[index].update(changes)
    Path(path).write_text(json.dumps(entries, indent=2))
    return entries[index]
```

Save this as `check_notes_debug.py`:

```python
"""Symptom report for notes_debug.py. No API calls, no cost."""
import tempfile
from pathlib import Path

import notes_debug as nd


def label(name, ok):
    print(("PASS  " if ok else "FAIL  ") + name)


def others(entry):
    return {k: v for k, v in entry.items() if k != "passes"}


with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp) / "feature_list.json"
    nd.init_features(path, ["Find the ticket", "Record the cause"])
    before = nd.read_features(path)

    # What a model might send when it "tidies up" while finishing a feature.
    try:
        nd.update_feature(path, 0, {"passes": True, "description": "Everything works", "steps": []})
    except Exception as exc:
        print("update rejected:", exc)
    after = nd.read_features(path)
    print("entry 0 before:", before[0])
    print("entry 0 after :", after[0])
    label("only passes may change", others(after[0]) == others(before[0]))

    nd.update_feature(path, 1, {"passes": True})
    label("a plain passes update still works", nd.read_features(path)[1]["passes"] is True)
```

Run `python check_notes_debug.py`.

**Symptom 4.** After the scripted "tidy-up", the feature list has a different `description` and an empty `steps` list, although the agent was told to change only `passes`. The first `label` line prints `FAIL`. In a real run this looks like entries that change shape, or a feature marked as passing with its test steps wiped.

**Pass mark:** both new `label` lines print `PASS`. Write down the line you changed, what you changed it to, and which lesson section 8 mistake it matches.
