Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_server_agent.py`, `repro.py`, `buggy_ptc.py`, `repro_ptc.py` and the outputs stated for them.

# 2.8 Debug task — the note-taking research agent

A colleague wrote this agent and says it is finished. It answers simple search questions correctly. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8. A second program, in Part 2 at the end of this file (added 2026-11, deepening), has **2 more planted faults** in a programmatic tool calling loop. Do Part 1 first.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need the real API or an API key.

**Before you start.** Activate your lab virtual environment. `buggy_server_agent.py` imports `anthropic`, so the package must be installed even offline. You also need `fake_client.py`: copy the file of that name from `exercise.md` (check kit, part 1) into the same folder. Do not change it.

All data is synthetic.

---

## The code

Save this as `buggy_server_agent.py`.

```python
"""Research agent with web search and a notes tool. Learning prototype."""
import json

import anthropic

MODEL = "claude-sonnet-5-5"
MAX_TURNS = 8

NOTES = []  # synthetic in-memory store

CLIENT_TOOLS = [
    {
        "name": "notes_save_note",
        "description": (
            "Save one short research note and return its title. Use it after you have "
            "found a fact worth keeping. Do not use it for questions you can answer "
            "without saving anything. title is a short name for the note and text is the "
            "note body. Saving cannot be undone."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"title": {"type": "string"}, "text": {"type": "string"}},
            "required": ["title", "text"],
        },
    },
]
SERVER_TOOLS = [{"type": "web_search_20250305", "name": "web_search", "max_uses": 2}]
ALL_TOOLS = CLIENT_TOOLS + SERVER_TOOLS


def run_tool(name, tool_input):
    if name == "notes_save_note":
        title = tool_input.get("title", "")
        text = tool_input.get("text", "")
        if not isinstance(title, str) or not title.strip():
            raise ValueError("title must be a non-empty string. Send a short title.")
        NOTES.append({"title": title, "text": text})
        return {"saved": title}
    raise ValueError(f"Unknown tool: {name}")


def run_agent(task, client):
    messages = [{"role": "user", "content": task}]
    tools = ALL_TOOLS
    response = None
    for turn in range(MAX_TURNS):
        response = client.messages.create(
            model=MODEL, max_tokens=2048, tools=tools, messages=messages
        )
        if response.stop_reason != "tool_use":
            break
        results = []
        for block in response.content:
            if block.type in ("tool_use", "server_tool_use"):
                try:
                    out = run_tool(block.name, block.input)
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": json.dumps(out)})
                except Exception as exc:
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": str(exc), "is_error": True})
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
        tools = CLIENT_TOOLS  # the search already ran, so we only need our own tool now
    return "".join(b.text for b in response.content if b.type == "text")
```

Save this as `repro.py`.

```python
"""Offline repro for buggy_server_agent.py. No API calls, no cost."""
import buggy_server_agent as agent
from fake_client import FakeClient, call, reply, search_result, server_call, text

SAVE = "notes_save_note"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def same_tools(fake):
    log = fake.messages.tools_log
    return len(log) > 0 and all(t == log[0] for t in log)


# Scenario A: a search and a note call in the same turn (a mixed turn)
agent.NOTES.clear()
fake = FakeClient([
    reply("tool_use", text("Searching and saving."),
          server_call("srvtoolu_1", "web_search", query="python"),
          call("toolu_1", SAVE, title="Python", text="latest version noted")),
    reply("end_turn", text("Saved the note.")),
])
try:
    answer = agent.run_agent("task A", fake)
    check("A returns the final text", answer == "Saved the note.")
    check("A saved one note", len(agent.NOTES) == 1)
except RuntimeError as exc:
    print("FAIL  A crashed:", exc)

# Scenario B: a long search turn that pauses, then finishes
fake = FakeClient([
    reply("pause_turn", text("Looking."), server_call("srvtoolu_2", "web_search", query="python"),
          search_result("srvtoolu_2")),
    reply("end_turn", text("Final answer.")),
])
try:
    answer = agent.run_agent("task B", fake)
    check("B returns the final answer, not the partial text", answer == "Final answer.")
    check("B made 2 requests", fake.messages.calls == 2)
except RuntimeError as exc:
    print("FAIL  B crashed:", exc)

# Scenario C: one note call, then the answer
agent.NOTES.clear()
fake = FakeClient([
    reply("tool_use", call("toolu_2", SAVE, title="Rust", text="edition noted")),
    reply("end_turn", text("Done.")),
])
try:
    answer = agent.run_agent("task C", fake)
    check("C returns the final text", answer == "Done.")
    check("C sent the same tools on every request", same_tools(fake))
except RuntimeError as exc:
    print("FAIL  C crashed:", exc)
```

Run it:

```bash
python repro.py
```

---

## Symptoms

The faults can hide each other. Fix one, run `repro.py` again, and expect a different line to change. Do not look for a fix in `fake_client.py`: it is the stand-in for the API and it is right.

1. **Scenario A.** The script does not print `PASS` lines for A. It prints `FAIL  A crashed:` with a `Simulated 400` message. Read the message you get, fix what it names, and run again: a second, different `Simulated 400` may appear behind it. The first message names a tool that was used but is missing from the request. The user sees an error instead of an answer whenever Claude searches and saves a note in the same turn.
2. **Scenario B.** No crash, but `FAIL  B returns the final answer, not the partial text`, and `FAIL  B made 2 requests`. The agent returns "Looking." Users report that long research questions come back half-finished, with no error, and that the same question sometimes works and sometimes does not.
3. **Scenario C.** The agent returns the right text, but `FAIL  C sent the same tools on every request`. Users report that research runs sometimes fail with a 400 error on a later request when a search and a note save happen in the same turn. Think about what the later request no longer contains, and compare the `tools` of the first and second request.

## How to prove each fix

- All lines of `repro.py` print `PASS`.
- For each of the three faults, write down in one sentence: what the symptom was, which line of the code caused it, what rule from `lesson.md` it broke, and which `repro.py` line proves your fix.
- Add one more scenario to `repro.py` of your own. For example: a run where a `pause_turn` comes first, then a client tool call, then the end. Check the final text and the number of requests.
- Check that you did not edit `fake_client.py`.

---

## Part 2: a programmatic tool calling loop with 2 planted faults (added 2026-11, deepening)

**Time:** about 30 minutes. **Cost:** none. Offline only.

A colleague ported the 2.2 loop to programmatic tool calling (lesson 3.12). The first request works. Both faults match mistakes that lesson 3.12 and lab Step 13 warn about. This part needs `ptc_fake.py` from lab Step 13 in the same folder. Do not change it. Part 1's `fake_client.py` is not used here.

All data is synthetic.

### The code

Save this as `buggy_ptc.py`.

```python
"""Programmatic tool calling loop. Learning prototype."""
import json

MODEL = "claude-sonnet-5-5"
TOOLS = [
    {"type": "code_execution_20260120", "name": "code_execution"},
    {"name": "query_database",
     "description": ("Run a SELECT query on the sales table. Returns a JSON list of rows such as "
                     '[{"region": "West", "revenue": 120}]. Use only SELECT statements.'),
     "input_schema": {"type": "object", "properties": {"sql": {"type": "string"}},
                      "required": ["sql"]},
     "allowed_callers": ["code_execution_20260120"]},
]
DATA = {"West": 120, "East": 90, "Central": 75}     # synthetic


def query_database(tool_input):
    sql = tool_input.get("sql")
    if not isinstance(sql, str) or not sql.strip().lower().startswith("select"):
        raise ValueError("Only SELECT queries are allowed. Send a SELECT statement.")
    rows = [{"region": r, "revenue": v} for r, v in DATA.items() if r.lower() in sql.lower()]
    return json.dumps(rows)


def run_ptc(client, task, max_round_trips=6):
    messages = [{"role": "user", "content": task}]
    container_id = None
    for n in range(1, max_round_trips + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=4096, messages=messages, tools=TOOLS
        )
        if response.container:
            container_id = response.container.id
        messages.append({"role": "assistant", "content": response.content})
        if response.stop_reason == "pause_turn":
            continue
        if response.stop_reason != "tool_use":
            return "".join(b.text for b in response.content if b.type == "text")
        results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            try:
                content = query_database(block.input)
            except Exception as exc:
                content = f"Error: {exc}"
            results.append({"type": "tool_result", "tool_use_id": block.id, "content": content})
        results.append({"type": "text", "text": "Use the results above to answer the user."})
        messages.append({"role": "user", "content": results})
    return None
```

Save this as `repro_ptc.py`.

```python
"""Offline repro for buggy_ptc.py. No API calls, no cost."""
import buggy_ptc as agent
from ptc_fake import FakePTCClient, code_result, ptc_call, reply, server_code, text


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


SQL = "SELECT revenue FROM sales WHERE region = '{}'"

# Scenario D: the code makes two calls at once, then finishes
fake = FakePTCClient([
    reply("tool_use", server_code("srvtoolu_1", "code"),
          ptc_call("toolu_1", "query_database", "srvtoolu_1", sql=SQL.format("West")),
          ptc_call("toolu_2", "query_database", "srvtoolu_1", sql=SQL.format("East")),
          container="container_1"),
    reply("end_turn", code_result("srvtoolu_1", "West 120"), text("West is highest."),
          container="container_1"),
])
try:
    answer = agent.run_ptc(fake, "task D")
    check("D returns the final text", answer == "West is highest.")
    check("D made 2 requests", fake.calls == 2)
    check("D sent the container id on the continuation", fake.containers_sent == [None, "container_1"])
    check("D the results message holds only tool_result blocks",
          all(b["type"] == "tool_result" for b in fake.last_messages[-1]["content"]))
except RuntimeError as exc:
    print("FAIL  D crashed:", exc)
```

Run it:

```bash
python repro_ptc.py
```

### Symptoms

4. **Scenario D, first run.** The script prints `FAIL  D crashed:` with a `Simulated 400` message. It names what the user message that answers the paused response is allowed to hold. The first request worked and the tool code ran without error. Users of the real service would see the same kind of 400 on the first reply to a paused response, every time Claude's code calls a tool. The same loop handled ordinary client tools in 2.2 without any error.
5. **Scenario D, after you fix symptom 4.** A different `Simulated 400` appears. It names something from the paused response that the next request does not carry, and it appears on the same request as before. The code does read that item from the response. Do not look for a fix in `ptc_fake.py`: it is the stand-in for the API and it is right.

### How to prove each fix

- All four lines of `repro_ptc.py` print `PASS`.
- For each fault, write one sentence: the symptom, the line that caused it, the rule from lesson 3.12 it broke, and the `repro_ptc.py` line that proves your fix.
- Add one scenario of your own: three parallel calls in the first paused response, where your handler raises for one of them. Check that all three results come back in one message, that the failed one is an error string, and that the run still finishes.
- Check that you did not edit `ptc_fake.py`.
