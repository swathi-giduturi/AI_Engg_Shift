Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_triage.py` and the outputs stated for it.

# 6.8 Debug task — the ticket graph that "works"

A colleague rebuilt the support-ticket workflow in LangGraph and says it is finished. It has **3 planted faults**. Each one matches a kind of mistake in `lesson.md` section 8 (names and mappings that do not agree, and state updates that do not match the state). They are not the same edits you made in the lab, so read the code carefully.

This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 30 minutes.

**Cost:** none. No model and no API key. Use the lab's virtual environment with `langgraph` installed. All data is synthetic.

---

## The code

Save as `buggy_triage.py`.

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
    text = state["ticket"].lower()
    urgent = "down" in text or "outage" in text
    return {"urgency": "urgent" if urgent else "normal"}


def escalate(state: State):
    return {"note": "Page the on-call engineer."}


def route(state: State):
    return "urgent" if state["label"] == "urgent" else "normal"


builder = StateGraph(State)
builder.add_node("read_ticket", read_ticket)
builder.add_node("classify", classify)
builder.add_node("escalate", escalate)
builder.add_edge(START, "read_ticket")
builder.add_edge("read_ticket", "classifier")
builder.add_conditional_edges("classify", route, {"urgent": "escalate", "normal": "escalate"})
builder.add_edge("escalate", END)
graph = builder.compile()

TICKETS = [
    "How do I export my invoices?",
    "  Site is down for all users  ",
    "Payment outage on checkout",
]

for t in TICKETS:
    print(graph.invoke({"ticket": t, "label": "", "note": ""}))
```

## What it should do

| Ticket | Expected final state |
|---|---|
| `How do I export my invoices?` | label `normal`, note empty |
| `  Site is down for all users  ` | ticket trimmed, label `urgent`, note `Page the on-call engineer.` |
| `Payment outage on checkout` | label `urgent`, note `Page the on-call engineer.` |

## Symptoms (as you will meet them)

1. The file does not run cleanly. The content team expects an error that mentions a node name the graph does not know, before or while the first ticket runs, but did not confirm when it appears in your version. Confirm what you see.
2. After you fix the first problem, the urgent tickets do not come out as `urgent`: either the program stops with an error inside a node (the message talks about a state update and a key), or it finishes and the urgent tickets end with `label` still `""`. The content team did not confirm which one your version does, so record what you see.
3. After you fix the second problem, the program finishes with no error. But the normal ticket (`How do I export my invoices?`) now ends with the note `Page the on-call engineer.`, and its label is `normal`.

(The exact error wording depends on your LangGraph version, so read the message and trust what you see.)

## Your job

For each fault: say which line is wrong, fix it, and show the output that proves the fix. Then write one test, a few lines, that would have caught fault 3 without a human reading the output. Finally, say in one sentence each how you would catch faults 1 and 2 before a colleague hands you the file.

Done when your output matches the table above for all three tickets.
