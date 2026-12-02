Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.8 Solutions

All code is a learning prototype, not production.

---

## Part 1 — Exercise: `review_graph.py`

```python
from typing_extensions import TypedDict

from langgraph.graph import END, START, StateGraph

MAX_ATTEMPTS = 3


class State(TypedDict):
    request: str
    category: str
    reply: str
    attempts: int
    status: str


def normalise(state: State):
    return {"request": state["request"].strip()}


def classify(state: State):
    text = state["request"].lower()
    if "refund" in text or "charged" in text:
        category = "billing"
    elif "password" in text or "login" in text:
        category = "account"
    else:
        category = "other"
    return {"category": category}


def route_category(state: State):
    return state["category"]


def draft(state: State):
    base = {
        "billing": "We are looking into the charge.",
        "account": "Please use the reset email.",
    }[state["category"]]
    reply = base
    if state["attempts"] >= 1 and "stubborn" not in state["request"].lower():
        reply += f" Ref: R-{state['category']}"
    return {"reply": reply, "attempts": state["attempts"] + 1}


def route_after_draft(state: State):
    # Every pass through draft adds 1 to attempts, so after MAX_ATTEMPTS
    # passes this function can no longer return "retry". The loop must end.
    if "Ref:" in state["reply"]:
        return "ok"
    if state["attempts"] >= MAX_ATTEMPTS:
        return "give_up"
    return "retry"


def send(state: State):
    return {"status": "sent"}


def handoff(state: State):
    return {"status": "handed_off"}


builder = StateGraph(State)
builder.add_node("normalise", normalise)
builder.add_node("classify", classify)
builder.add_node("draft", draft)
builder.add_node("send", send)
builder.add_node("handoff", handoff)
builder.add_edge(START, "normalise")
builder.add_edge("normalise", "classify")
builder.add_conditional_edges(
    "classify", route_category,
    {"billing": "draft", "account": "draft", "other": "handoff"},
)
builder.add_conditional_edges(
    "draft", route_after_draft,
    {"ok": "send", "retry": "draft", "give_up": "handoff"},
)
builder.add_edge("send", END)
builder.add_edge("handoff", END)
graph = builder.compile()
```

### Reasoning for each decision

- **Only changed keys are returned.** `draft` returns `reply` and `attempts`, nothing else. Returning the whole state is common mistake 3 and can overwrite values by accident.
- **The routing function and its mapping agree.** `route_category` can return three names and the mapping has three keys. `route_after_draft` can return three names and has three keys. This avoids common mistake 2.
- **Two category names go to one node.** The mapping may send several keys to the same node, so `draft` serves both billing and account.
- **The retry limit is in code.** `attempts` is state, `MAX_ATTEMPTS` is a named constant, and the routing function checks it. A model-led loop has no such guarantee unless you add a budget or turn cap. The "stubborn" case proves it: three drafts, then `handoff`.
- **The check comes before the limit in `route_after_draft`.** A reply with `Ref:` on the last allowed attempt still gets sent. If you test the limit first, a good third draft would be thrown away. Trace attempt 3 of a normal case to see why order matters.
- **`compile()` is called once and `graph` is the compiled result**, so `check_graph.py` can call `invoke` (mistake 1).
- **Trace of the check cases.** Billing, normal: draft 1 has no `Ref:` (attempts 0 to 1), route says retry, draft 2 adds `Ref:` (attempts 1 to 2), route says ok, status `sent`, attempts 2. Stubborn: three drafts with no `Ref:`, attempts reaches 3, `give_up`, status `handed_off`. Other: `handoff` directly, attempts stays 0, reply stays empty.
- **Do not add a framework for this unless you need one.** Honestly, this desk is small enough for a 20-line function with a `for` loop. A graph earns its place when you need checkpoints, a human approval step or an auditable drawn flow (6.5). Say that in your comparison.

### Sample `comparison.md` (yours will differ, but check each point)

1. **Lines and SDK sketch.** The graph is roughly 55 non-blank code lines (count yours). The SDK version would be two or three `AgentDefinition` workers (a classifier, a drafter, a checker) plus a lead prompt. The category rule, the "other goes to a person" rule, the retry rule and the `Ref:` check would all move into prompts. The code would be shorter, and the rules would be requests, not guarantees.
2. **What a model-led version cannot guarantee.** All four of (a) to (d) are instructions in a prompt there. The graph guarantees them: (a) by `MAX_ATTEMPTS` in `route_after_draft`, (b) by the only path to `send` going through the `Ref:` check, (c) by the mapping `"other": "handoff"`, (d) by the fixed edges. You can still add a turn limit or a hook in the SDK, but you would be re-adding control by hand.
3. **Where the model goes.** In `draft` (writing the reply). Maybe also in `classify`. Each retry is one more model call, so the worst case is `MAX_ATTEMPTS` calls per request. The retry cap is therefore also a cost cap. The SDK version would also need `max_budget_usd`.
4. **Fit.** LangGraph if the desk must follow fixed, auditable steps with a human handoff. The Agent SDK if requests are open-ended and need Claude's built-in tools. Neither if a plain function with a loop does the job, which at this size it does. These are trade-offs, not rankings.

### Sample Part D (A2A mapping)

- **Where the client learns skills:** from the Agent Card, fetched with HTTP GET from `/.well-known/agent-card.json`.
- **`sent`:** the work needed more than one step, so reply with a Task that ends in `completed`, with the reply text as an artifact. A Message would also be acceptable if the exchange were treated as simple and stateless. Say which you chose and why.
- **`handed_off`:** two states could fit. `rejected` (the agent declined, because it cannot handle this category) or `input-required` (the agent needs more from the client). Which is right depends on whether the human handoff is a decline from the client's view, or a pause that a person will resolve and the client can wait for. `failed` is wrong, because nothing errored. Remember that a `completed` task cannot restart, so a follow-up would be a new task in the same context.

### Stretch

The checkpointer import comes from the persistence page. With a `thread_id` in the config, a second invoke on the same thread has saved state to work from. `InMemorySaver` loses it on restart, so we recommend `PostgresSaver` (or `AsyncPostgresSaver`) in production. The persistence page lists both under production checkpointers and describes `SqliteSaver` as local file-based storage for development.

---

## Part 2 — Debug task: `buggy_triage.py`

### Fault 1 — `add_edge("read_ticket", "classifier")`: node name mismatch

- **Line:** `builder.add_edge("read_ticket", "classifier")`.
- **Why it fails:** the node was added as `"classify"`. An edge must use the exact name given to `add_node`. The content team's expectation, not confirmed by a source in resources.md, is that the graph reports the unknown node as an error, at the edge or at `compile()` or when the first ticket runs, depending on version. Confirm what you see and trust it.
- **Fix:** `builder.add_edge("read_ticket", "classify")`.
- **Proof:** the program now gets as far as running the first ticket.
- **How to catch it earlier:** run the file once before handing it over. Keep node names in one place (constants) so the same string is not typed twice.

### Fault 2 — `classify` returns a key that is not in `State`

- **Line:** `return {"urgency": ...}` in `classify`.
- **Why it fails:** a node's returned dict updates state keys. `State` has `label`, not `urgency`, so the update does not match the state schema. Unconfirmed: resources.md does not say whether LangGraph raises an error for an unknown key or silently drops it. If it raises, you see an error on the first ticket. If it drops the key, `label` stays `""`, `route` sees `""` and sends every ticket down the `normal` path, so urgent tickets end with `label` `""`. Either way the symptom is that urgent tickets never get label `urgent`. Record what your version does.
- **Fix:** return `{"label": "urgent" if urgent else "normal"}`. Then `route`, which reads `state["label"]`, sees the value.
- **Proof:** no error in `classify`, and urgent tickets now show `label` `urgent`.
- **How to catch it earlier:** run one ticket end to end. In review, check every key a node returns against `State`.

### Fault 3 — the mapping sends `"normal"` to `"escalate"`

- **Line:** `{"urgent": "escalate", "normal": "escalate"}` in `add_conditional_edges`.
- **Why it fails:** `route` returns the right names and every name is in the mapping, so nothing crashes. But the mapping sends normal tickets to `escalate`, which adds the page note. The label is right and the note is wrong. This is the quiet kind of fault: no error, wrong behaviour.
- **Fix:** `{"urgent": "escalate", "normal": END}`.
- **A test that catches it** (no human needed):

  ```python
  def test_normal_ticket_is_not_escalated():
      out = graph.invoke({"ticket": "How do I export my invoices?", "label": "", "note": ""})
      assert out["label"] == "normal"
      assert out["note"] == ""
  ```

  Also test an urgent ticket, so you check both branches.

### Expected final output

```text
{'ticket': 'How do I export my invoices?', 'label': 'normal', 'note': ''}
{'ticket': 'Site is down for all users', 'label': 'urgent', 'note': 'Page the on-call engineer.'}
{'ticket': 'Payment outage on checkout', 'label': 'urgent', 'note': 'Page the on-call engineer.'}
```

Key order may differ.

### Lesson across the three

Names in `add_edge` must match `add_node`, keys a node returns must match `State`, and a mapping is a table that you must check value by value. The third fault gave no error at all, so a framework that draws the flow for you still needs end-to-end tests of every branch.
