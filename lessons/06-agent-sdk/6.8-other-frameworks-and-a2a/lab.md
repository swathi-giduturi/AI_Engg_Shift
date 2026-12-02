Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.8 Guided lab — one workflow, two frameworks

**What you build:** the lesson's support-ticket workflow (read a ticket, classify it, escalate if urgent) as a LangGraph graph with plain-Python stub nodes. You break it on purpose three ways. Then you build the same job with the Claude Agent SDK, measure both, and fill in the comparison table. The last two steps are optional: a checkpointer, and reading a real A2A Agent Card.

**Time:** about 75 to 100 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.**
- Steps 1 to 5 use LangGraph with stub nodes. No API key, no model call, no cost.
- Steps 6 and 7 call the Claude API through the Agent SDK. Each run is a lead plus up to two workers on one tiny ticket, so a run should cost very little, but the content team did not check current prices and cannot give a figure. Every run sets `max_budget_usd=0.5`, which is a hard cap per run. Step 7 runs it 5 times, so the worst case is 5 times the cap. Set a spending limit on your key first, and check your account's usage page afterwards.
- If you do not want to spend anything, skip steps 6 and 7. Fill the table's SDK column from the lesson's reasoning only and mark the three measured SDK cells "not measured". You lose the real comparison, which is the point of the topic, so do it if you can.
- Steps 8 and 9 are free.

All data is synthetic.

---

## Step 0 — Setup

**Do this**

1. Check Python. LangGraph needs 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1).

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install LangGraph.

   ```bash
   pip install langgraph
   ```

4. For steps 6 and 7 only, also install the SDK and set the key in your shell as in topic 1.6. Never write the key into a file.

   ```bash
   pip install claude-agent-sdk
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** Python 3.10 or higher and an install with no errors. For step 4, `key set`.

**Why:** LangGraph runs graphs of plain Python functions with no key. Only the SDK side needs one. If an install or import fails, check the PyPI pages and docs in `resources.md`. The SDK is on a 0.x line, so names can change.

---

## Step 1 — The smallest graph

**Do this.** Create `step1.py`, then run `python step1.py`.

```python
from typing_extensions import TypedDict

from langgraph.graph import END, START, StateGraph


class State(TypedDict):
    text: str


def node_a(state: State):
    return {"text": state["text"] + "a"}


graph = (
    StateGraph(State)
    .add_node("node_a", node_a)
    .add_edge(START, "node_a")
    .add_edge("node_a", END)
    .compile()
)

print(graph.invoke({"text": ""}))
```

**You should see:** `{'text': 'a'}`

**Why:** `State` is the shared data. `node_a` returns a dict with only the key it changes, and that updates the state. `START` and `END` mark where a path begins and ends. `compile()` validates the graph and returns the runnable you call `invoke` on. The result is the final state.

---

## Step 2 — The ticket workflow

**Do this.** Create `triage_graph.py`.

```python
from typing_extensions import TypedDict

from langgraph.graph import END, START, StateGraph


class State(TypedDict):
    ticket: str
    label: str
    note: str


def read_ticket(state: State):
    return {"ticket": state["ticket"].strip()}


def classify(state: State):
    # Stub. In a real build, a model call goes here.
    urgent = "down" in state["ticket"].lower()
    return {"label": "urgent" if urgent else "normal"}


def escalate(state: State):
    return {"note": "Page the on-call engineer."}


def route(state: State):
    return "urgent" if state["label"] == "urgent" else "normal"


builder = StateGraph(State)
builder.add_node("read_ticket", read_ticket)
builder.add_node("classify", classify)
builder.add_node("escalate", escalate)
builder.add_edge(START, "read_ticket")
builder.add_edge("read_ticket", "classify")
builder.add_conditional_edges("classify", route, {"urgent": "escalate", "normal": END})
builder.add_edge("escalate", END)
graph = builder.compile()

TICKETS = [
    "  Site is down for all users  ",
    "How do I export my invoices?",
    "Login page is DOWN again",
]

if __name__ == "__main__":
    for t in TICKETS:
        print(graph.invoke({"ticket": t, "label": "", "note": ""}))
```

Run `python triage_graph.py`.

**You should see:** three dicts, each with `ticket`, `label` and `note`. Ticket 1: `ticket` trimmed, `label` `'urgent'`, `note` `'Page the on-call engineer.'`. Ticket 2: `label` `'normal'`, `note` `''`. Ticket 3: `label` `'urgent'` and the note set. Key order may differ.

**Why:** the ticket text is trimmed by the first node. `classify` sets the label. `route` returns a string, and the mapping `{"urgent": "escalate", "normal": END}` turns it into the next node. Ticket 2 ends at `END` without visiting `escalate`, so `note` keeps its starting value. Your code, not a model, decided that. Write down in one line who decided each step.

---

## Step 3 — Break it: invoke before compile

**Do this.** Make a copy: `cp triage_graph.py broken1.py`. In `broken1.py`, change `graph = builder.compile()` to `graph = builder`. Run `python broken1.py`.

**You should see:** an error saying the builder object has no attribute `invoke` (exact wording may differ by version).

**Why:** `StateGraph` is only the builder. `compile()` checks the graph and returns the runnable. This is common mistake 1 in the lesson. Delete `broken1.py` when done.

---

## Step 4 — Break it: a route name that is not in the mapping

**Do this.** `cp triage_graph.py broken2.py`. In `broken2.py`, change the `route` function so it returns `"high"` instead of `"urgent"`. Leave the mapping alone. Run it.

**You should see:** the run stops on ticket 1 (the urgent one) with an error at the conditional edge, because the loop has no `try/except`. Tickets 2 and 3 never run. Read the message and note how it names the unknown value. The content team expects an error here but did not confirm its wording, so record what you actually see.

Now show that normal tickets still pass. Add this at the bottom of `broken2.py`, and comment out the original `for` loop in the `__main__` block (or run it in a separate file that imports `graph`):

```python
print(graph.invoke({"ticket": TICKETS[1], "label": "", "note": ""}))
```

You should see ticket 2 print normally, with `label` `'normal'` and an empty `note`.

**Why:** the mapping is the only table between `route`'s return values and node names. The failure appears only when a path returns the bad name, so a test that runs only normal tickets would pass. This is common mistake 2. The fix is to make the mapping keys match every value `route` can return.

---

## Step 5 — Break it: return the whole state

**Do this.** `cp triage_graph.py broken3.py`. In `broken3.py`, replace `escalate` with a version that returns every key, copied from the defaults:

```python
def escalate(state: State):
    return {"ticket": state["ticket"], "label": "normal", "note": "Page the on-call engineer."}
```

Run it.

**You should see:** for urgent tickets, `note` is set but `label` now says `'normal'`. Nothing crashed.

**Why:** a node's returned dict updates the state, key by key. If you return keys you did not mean to change, you overwrite them. Here the label was reset to a stale default. Return only the keys the node changes. This is common mistake 3: no error, wrong data. Delete the broken copies.

Then do one more check on `triage_graph.py`: run the three tickets 5 times in a loop and confirm that the outputs are identical every time. Write down the result. This fills the "same answer on 5 runs" cell for LangGraph. (With stubs it is trivially identical. The cell becomes interesting only when you swap a model in.)

---

## Step 6 — The same job in the Agent SDK (costs money)

**Do this.** Create `ticket.txt` containing one line of synthetic text:

```
Site is down for all users
```

Create `sdk_triage.py`.

```python
import asyncio
import time

from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition, ResultMessage

WORKERS = {
    "classifier": AgentDefinition(
        description="Reads one support ticket and labels it urgent or normal.",
        prompt="Label the ticket. Reply with only: urgent or normal.",
        tools=["Read"],
        maxTurns=4,
    ),
    "escalator": AgentDefinition(
        description="Writes a one-line escalation note for an urgent ticket.",
        prompt="Write one line telling on-call what to do.",
        tools=[],
        maxTurns=4,
    ),
}

PROMPT = "Use the classifier on ./ticket.txt. Only if urgent, use the escalator. Reply with the label, and the note if there is one."

options = ClaudeAgentOptions(
    allowed_tools=["Read", "Agent"],
    agents=WORKERS,
    max_budget_usd=0.5,
)


async def run_once():
    start = time.perf_counter()
    cost = None
    result = None
    async for message in query(prompt=PROMPT, options=options):
        if isinstance(message, ResultMessage):
            cost = message.total_cost_usd
            result = message.result
    return result, cost, time.perf_counter() - start


if __name__ == "__main__":
    result, cost, seconds = asyncio.run(run_once())
    print(f"result: {result}")
    print(f"cost: ${cost}  time: {seconds:.1f}s")
```

Run `python sdk_triage.py`.

**You should see:** a short result that says the ticket is urgent and gives a one-line note, then a cost line. Wording differs between runs.

**Why:** the rule "only if urgent" is in the prompt, so the model applies it. In the graph it was in `route`, so your code applied it. The cost cap `max_budget_usd` is the spend guard. Write down the cost and the time. If the result shows the lead did the work itself without a worker, name the workers more firmly in the prompt. Field names inside `AgentDefinition` stay camelCase (`maxTurns`).

---

## Step 7 — Does the SDK give the same answer every time? (costs money)

**Do this.** Change `ticket.txt` to a normal ticket, `How do I export my invoices?`. Run it 5 times in a loop. Replace the existing `if __name__` block in `sdk_triage.py` with:

```python
if __name__ == "__main__":
    total = 0.0
    for i in range(5):
        result, cost, seconds = asyncio.run(run_once())
        total += cost or 0.0
        print(f"run {i + 1}: {seconds:.1f}s  ${cost}  {str(result)[:80]!r}")
    print(f"total cost: ${total:.4f}")
```

**You should see:** five lines. For a normal ticket the correct behaviour is: classifier used, escalator not used, and no note. Check whether all five results say the same thing, and whether any run called the escalator anyway. Wording will differ, so judge the label and the presence of a note, not exact text.

**Why:** the graph cannot escalate a normal ticket, because the only path to `escalate` goes through `route`. The model-led version usually behaves, but nothing in the code forces it. That difference is the whole comparison in one measurement. Count and record how many of 5 runs were correct.

---

## Step 8 — Optional: a checkpointer

**Do this.** In a copy of `triage_graph.py`, add the import (from the LangGraph persistence page in `resources.md`), compile with a checkpointer and invoke with a thread:

```python
from langgraph.checkpoint.memory import InMemorySaver

checkpointer = InMemorySaver()
graph = builder.compile(checkpointer=checkpointer)
config = {"configurable": {"thread_id": "thread-1"}}
print(graph.invoke({"ticket": "Site is down", "label": "", "note": ""}, config))
```

**You should see:** the same final state as before. The difference is that the thread's state is now saved as checkpoints.

**Why:** a checkpointer is the LangGraph answer to "resume after a crash". `InMemorySaver` keeps checkpoints in RAM, so a restart loses them. The page lists both under production checkpointers and describes `SqliteSaver` as local file-based storage for development; we recommend Postgres (`PostgresSaver` or `AsyncPostgresSaver`) for production. The SDK answer is `resume=session_id` from 6.6. Add one line to your notes about which you would trust after a server restart, and why.

---

## Step 9 — Optional: read an Agent Card

**Do this.** The a2a-python README (link in `resources.md`) points to a helloworld sample. It is started with `uv run .` in `samples/python/agents/helloworld`, and `uv run test_client.py` is the client. Read the sample's code before you run it, since it comes from a third-party repository. Start the server, then fetch the card:

```bash
curl http://localhost:PORT/.well-known/agent-card.json
```

Replace `PORT` with the port the sample prints when it starts. If you cannot run the sample, read the A2A key concepts page instead and answer from it.

**You should see:** a JSON document. Answer: what skills does it list, and what auth does it require? Write down the real field names you saw. The lesson did not list them.

**Why:** an Agent Card is how a client discovers a remote agent. It holds identity, endpoint, skills, capabilities and auth requirements. You see what the agent offers, not how it works inside. That is by design.

---

## Step 10 — Fill the comparison table

Fill this with your own numbers.

| Question | LangGraph | Agent SDK |
|---|---|---|
| Lines of code (count your files, no blanks or comments) | | |
| Who picks the next step | | |
| Where state lives | | |
| Resume after a crash | | |
| Cost per run | | |
| Correct on 5 runs (normal ticket) | | |
| One thing that was easier | | |

Then write three sentences: when you would pick each, and when neither (a plain loop from 2.2 or a fixed workflow from 6.5). Say these are trade-offs, not rankings. Keep this for the interview questions.

**You should see (the shape):** LangGraph has no model cost with stubs and gives the same output every run. The SDK costs money per run and its control flow is model-led. If your table says something else, check your measurement before you trust it.
