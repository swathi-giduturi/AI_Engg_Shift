# 6.8 Quiz — other agent frameworks and A2A

10 questions, from easy to hard. Write your answers down before you look at the answers at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** In LangGraph, what are the three things you define a workflow from? Which method must you call before `invoke`?

**2. (easy)** What does a node return, and how does that affect the state?

**3. (easy)** What is the difference between `add_edge` and `add_conditional_edges`?

**4. (easy)** In one sentence: what is the main difference between how the Claude Agent SDK and LangGraph decide the next step?

**5. (medium)** A2A and MCP are both protocols. Say what each connects, and why a team cannot drop MCP because it adopted A2A.

**6. (medium)** Name the five A2A building blocks from the lesson, and say what an Agent Card holds. At what URL path does a client fetch it by default?

**7. (medium)** What is the difference between an A2A Message and a Task? When would the server use each?

**8. (medium)** You see this code. What is wrong, and when would the error appear?

```python
def route(state):
    return "high" if state["label"] == "urgent" else "normal"

builder.add_conditional_edges("classify", route, {"urgent": "escalate", "normal": END})
```

**9. (hard)** A task is in state `input-required`, another in `auth-required`, another in `completed`. For each, say what the client must do next. Name the four terminal states.

**10. (hard)** Your teammate proposes LangGraph for a two-step job: call the model, validate the output with a function. They also say "we will use `InMemorySaver` so we can resume after deploys". Give two things wrong with the plan. Then say when LangGraph would fit.

---

## Answers

**1.** State, nodes and edges (lesson 3.2). You must call `compile()` first, then `invoke` on the result.

**2.** A dict with the keys it changes. That dict updates the state. Return only the changed keys (lesson 3.2 and mistake 3).

**3.** `add_edge` is a fixed transition, always to the same next node. `add_conditional_edges` calls your function, takes its return value and maps it to the next node name through a mapping (lesson 3.2).

**4.** In the SDK the model decides who to call, from the worker descriptions. In LangGraph the developer draws the steps and arrows, so code decides (lesson 3.1). The lesson says this mapping is the content team's conclusion, not a doc statement.

**5.** MCP is vertical: it deepens one agent with tools and capabilities. A2A is horizontal: it connects agents as partners on tasks across a boundary. They are used together, so A2A does not replace MCP servers. Giving an agent a database tool is MCP's job (lesson 3.4 and mistake 6).

**6.** Agent Card, Task, Message, Part and Artifact. The card is JSON metadata with identity, endpoint, skills, capabilities and auth requirements. It is fetched with HTTP GET from `/.well-known/agent-card.json` on the agent server's domain (lesson 3.4 and section 4).

**7.** A Message is a stateless, self-contained reply for simple exchanges. A Task is stateful, reports progress, can pause, ends in a terminal state and can produce artifacts. Use a Message for a simple one-shot reply and a Task for longer work (lesson 3.4).

**8.** `route` can return `"high"`, which is not a key in the mapping. The error appears at run time on the conditional edge, only when an urgent ticket takes that path. Normal tickets still work. Make the return values match the mapping keys (mistake 2; the lesson says to confirm the exact error in the lab).

**9.** `input-required`: the agent needs more input, so the client must send it. `auth-required`: the agent paused until authentication, so the client must authenticate. `completed` is terminal: the client reads the artifacts. A completed task cannot restart, so a follow-up needs a new task in the same context. The four terminal states are `completed`, `canceled`, `rejected` and `failed` (lesson section 4 and mistakes 7 and 8).

**10.** First, a plain function (or the 2.2 loop) is enough for two steps, so a graph adds a dependency for no gain (mistake 10, section 7, and 6.5). Second, `InMemorySaver` keeps checkpoints in RAM, so they are lost when the process restarts. A deploy restarts it. Use `PostgresSaver` (or `AsyncPostgresSaver`) for production; `SqliteSaver` is local file-based storage for development (mistake 4). LangGraph fits when you need explicit, auditable control flow, checkpoints, human approval steps or more than one model vendor. These fit rules are the content team's opinion, so state them as trade-offs.
