# 6.8 Exercise — a refund-desk graph with a retry loop

**Time:** about 60 to 90 minutes.

**Cost:** none. No model, no API key. All nodes are plain Python stubs. All data is synthetic.

**You need:** the lab's virtual environment with `langgraph` installed.

---

## Goal

Build, from a blank file, a LangGraph workflow for a refund desk. It reads a customer request, classifies it, drafts a reply, checks the reply, retries the draft a limited number of times, and then either sends the reply or hands the case to a person. Then compare it with how you would build it in the Agent SDK, and map its outcomes to A2A task states.

This differs from the lab: the lab graph is a straight line with one branch. Yours has two branches and a loop with a hard stop.

---

## Part A — the graph (`review_graph.py`)

Create `review_graph.py` that exposes one name, `graph`, a compiled LangGraph graph.

### State

A `TypedDict` named `State` with these keys:

- `request: str`
- `category: str`
- `reply: str`
- `attempts: int`
- `status: str`

### Nodes (stub rules, exact)

1. `normalise`: trims whitespace from `request`.
2. `classify`: lowercases the request. If it contains `refund` or `charged`, category is `billing`. Else if it contains `password` or `login`, category is `account`. Else `other`.
3. `draft`: builds `reply`. Base text is `We are looking into the charge.` for billing and `Please use the reset email.` for account. If `attempts` is 1 or more, and the lowercased request does not contain `stubborn`, append ` Ref: R-<category>` (for example ` Ref: R-billing`). Then increase `attempts` by 1.
4. `send`: sets `status` to `sent`.
5. `handoff`: sets `status` to `handed_off`.

### Edges

- `START` to `normalise` to `classify`.
- After `classify`: billing and account go to `draft`. Other goes to `handoff`.
- After `draft`, a routing function decides:
  - if `Ref:` is in the reply, go to `send`;
  - else if `attempts` has reached `MAX_ATTEMPTS`, go to `handoff`;
  - else go back to `draft`.
- `send` and `handoff` go to `END`.

Set `MAX_ATTEMPTS = 3` as a named constant.

### Constraints

- Plain Python and `langgraph` only. No model call, no LangChain.
- Every node returns only the keys it changes.
- The graph must be compiled before it is used.
- Every value a routing function can return must be in its mapping.
- The loop must always end. Show why in a comment of one or two lines.

---

## Part B — check it

Save this as `check_graph.py`. It uses only the interface above.

```python
from review_graph import graph

START_STATE = {"request": "", "category": "", "reply": "", "attempts": 0, "status": ""}

CASES = [
    # (request, category, status, attempts)
    ("I was charged twice for order 12", "billing", "sent", 2),
    ("  I forgot my password  ", "account", "sent", 2),
    ("What are your opening hours?", "other", "handed_off", 0),
    ("I was charged twice, STUBBORN case", "billing", "handed_off", 3),
]

failed = 0
for request, category, status, attempts in CASES:
    out = graph.invoke({**START_STATE, "request": request})
    checks = {
        "category": out["category"] == category,
        "status": out["status"] == status,
        "attempts": out["attempts"] == attempts,
        "ref present only when sent": ("Ref:" in out["reply"]) == (status == "sent"),
        "request trimmed": out["request"] == out["request"].strip(),
    }
    for name, ok in checks.items():
        if not ok:
            failed += 1
            print(f"FAIL {request!r}: {name}  got {out}")
    print(("PASS" if all(checks.values()) else "FAIL"), request)

print("all passed" if failed == 0 else f"{failed} check(s) failed")
```

Run `python check_graph.py`. All four lines must start with `PASS`.

---

## Part C — compare (`comparison.md`)

Write a short file, 250 words at most, that answers:

1. Count the lines in `review_graph.py` (no blanks, no comments). Sketch, in plain words or pseudo-code (do not run it), how you would build the same desk in the Agent SDK with `AgentDefinition` workers. Which of your graph's rules would move into prompts?
2. Which of these four things can the model-led version not guarantee, and how does your graph guarantee them? (a) The retry limit. (b) No reply reaches `send` without a `Ref:`. (c) The `other` category never gets a draft. (d) The order of steps.
3. Where would a model call go in this graph, and what would each retry then cost? Name the node.
4. In one sentence each: when would you choose LangGraph for this desk, the Agent SDK, or neither?

## Part D — A2A mapping (add to `comparison.md`)

Suppose this desk were a remote agent behind A2A. For each final outcome of your graph (`sent` and `handed_off`), say whether you would reply with a Message or a Task, and which task state fits best. If two states could fit, name both and say what you would need to know to choose. Also say where the client would learn about this agent's skills.

---

## Stretch (optional)

Add a checkpointer with a `thread_id`. Find the import on the LangGraph persistence page. Run one request twice on the same thread and describe what you see. State what you would use in production instead of `InMemorySaver` (the page names a database-backed saver for production, and a file-based one for local development).

---

## Done when

- `check_graph.py` prints four `PASS` lines.
- `comparison.md` answers all four questions in Part C and Part D.
- You graded yourself with `rubric.md` before opening `solution.md`.
