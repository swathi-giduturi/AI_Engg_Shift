# 6.8 Rubric — grade your own exercise

Use this on `review_graph.py` and `comparison.md` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of code or output that proves it. If you cannot, the item is not met.

---

## 1. Must-have items

All must be met.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_graph.py` runs to the end and all four case lines start with `PASS` | Run it |
| M2 | `review_graph.py` exposes `graph`, and it is the result of `compile()` | Read the last line |
| M3 | Only plain Python and `langgraph`. No model call, no LangChain | Read your imports |
| M4 | State has the five required keys and is a `TypedDict` | Read `State` |
| M5 | Each node returns only the keys it changes | Read every node's `return` |
| M6 | Both routing functions return only names that are keys in their mapping | List each return value next to its mapping |
| M7 | The retry limit is a named constant `MAX_ATTEMPTS = 3`, checked in a routing function | Stubborn case in `check_graph.py` ends with attempts 3 |
| M8 | The loop always ends, with a comment saying why | Read the comment |
| M9 | The `other` category never reaches `draft` | Case 3 shows `attempts` 0 and empty `reply` |
| M10 | `comparison.md` answers all four Part C questions and Part D | Read it |
| M11 | No key or secret in any file | Search your folder. Do not type any real key into a search command |

---

## 2. Quality items

Score each 0 (missing), 1 (partly), 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Routing order | The `Ref:` check runs before the attempt limit, and you can say why |
| Q2 | Clear names | Nodes and routes have names that say what they do (`route_after_draft`, not `r2`) |
| Q3 | Small nodes | One job per node, no node reaches into another's keys |
| Q4 | Measured, not guessed | `comparison.md` gives a real line count, not "about" |
| Q5 | Honest comparison | It names what the graph guarantees and what a prompt can only request |
| Q6 | Cost reasoning | It says each retry is one more model call and that the cap bounds cost |
| Q7 | Trade-off wording | Uses "fits when" language, not "better than" |
| Q8 | "Neither" case | It notes that at this size a plain function could do the job (6.5) |
| Q9 | A2A mapping | Says Message or Task for each outcome, names a state, and justifies it. Notes `handed_off` could be `rejected` or `input-required` |
| Q10 | Discovery | Names the Agent Card and the well-known path |

**Passing:** all must-haves and at least 14 of 20. Below that, re-read lesson sections 3.2 and 8 and redo the weak items.

---

## 3. Gaps to look for

### Architecture

- Is a graph the right tool here, or did you add a framework a function would handle? Did you say so?
- Where does each rule live (edge, node, prompt)? Could a reader see the control flow without running it?
- Would the design survive adding a real model in `draft`? What changes, and what stays?
- Did you confuse A2A with MCP? A2A connects agents. MCP gives one agent tools.
- Did you label A2A as Emerging in the comparison, rather than as proven?

### Code

- Does any node return the whole state or a stale copy of another key?
- Does any route return a name missing from its mapping, for a case your checks do not run?
- Is `compile()` called once, and are you invoking the compiled graph?
- Are branch cases all covered by tests, not only the happy path?
- Did you hard-code numbers (3) in two places instead of using `MAX_ATTEMPTS`?

### Security

- No real key in code. This exercise needs none. If you added a model, is the key read from the environment only?
- Request text is untrusted input. In the stub it is only searched for words. Once a model reads it, say where it could try to steer the model, and which node would see it.
- Is the full request text printed or stored, and could it hold personal data? Real tickets might.
- Does the `handed_off` path send the case to a person, or does it quietly drop it?

### Performance

- Is the loop bounded, so one bad request cannot run forever or spend without limit?
- With a model, the worst case is `MAX_ATTEMPTS` calls per request. Did you state that number?
- Would the SDK version need `max_budget_usd`? Did you mention a cap?
- Is `InMemorySaver` used anywhere you expect state to survive a restart? It loses state on restart. For production the fix is `PostgresSaver`; `SqliteSaver` is for local development.
