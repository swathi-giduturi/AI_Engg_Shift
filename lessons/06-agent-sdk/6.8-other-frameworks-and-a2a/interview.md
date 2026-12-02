# 6.8 Interview questions — other frameworks and A2A

Five questions an interviewer may ask for an agent engineering role. They map to JD lines R1 (design and develop agents with Claude Code, the Agent SDK and the Claude API) and R9 (check its exact words in `curriculum/JD.md`; the content team reads it as following and judging the wider agent tool landscape).

**How to use this file.** Answer each aloud in under two minutes, or in writing in under 150 words, before you read the notes. Use your own lab table: "in my triage workflow I measured ..." is stronger than a general claim. Remember that the fit rules are opinion, so frame them as trade-offs.

---

## Question 1 — Why did you choose the Claude Agent SDK over LangGraph (or the other way round)?

**A strong answer contains**

- It starts with the core question: who decides the next step, the model or your code?
- SDK: model-led, with built-in tools, sessions and hooks. It fits open-ended tasks.
- LangGraph: developer-drawn nodes and edges, with checkpoints and human-in-the-loop. It fits explicit, auditable flow, approval steps, or more than one model vendor.
- "Neither" when a plain loop (2.2) or a fixed workflow (6.5) is enough.
- A measured example from the lab: lines of code, cost per run, and how many of 5 runs were correct.
- It says these are trade-offs, not rankings, and names a downside of the chosen tool (LangGraph is low level, so more code; the SDK is 0.x and model-led).

**A common weak answer**

"LangGraph is more powerful" or "the SDK is simpler". These are rankings with no decision rule and no evidence. An interviewer hears a feature list, not a judgement.

---

## Question 2 — You rebuilt a workflow in LangGraph. Walk me through it.

**A strong answer contains**

- State as a `TypedDict`, nodes as functions that return only the keys they change, fixed edges, and a conditional edge whose function returns a name that a mapping turns into a node.
- `compile()` before `invoke`; the result is the final state.
- Where the control rule lives: in `route`, so code enforces it. In the SDK it is in a prompt.
- The stub-first approach: plain Python nodes first, a model call later, with the graph shape unchanged.
- A mistake you hit on purpose in the lab (invoke before compile, a missing mapping name, or whole-state return) and how you spotted it.

**A common weak answer**

"You connect nodes with edges and run it." It names no concrete parts, no state handling, no failure you saw. It sounds like a docs summary.

---

## Question 3 — A job needs to survive a crash and wait for a human approval. How do the two frameworks handle that?

**A strong answer contains**

- LangGraph: a checkpointer passed to `compile(checkpointer=...)`, a `thread_id` in the config, and the stated benefits of durable execution and human-in-the-loop (pause, inspect or edit state, continue).
- `InMemorySaver` loses state on restart; production needs `PostgresSaver` (or `AsyncPostgresSaver`); `SqliteSaver` is local file-based storage for development. The persistence page lists both under production checkpointers, so this is our recommendation.
- SDK: `resume=session_id` from 6.6, and approvals through the permission or hook features covered earlier in the module.
- Honesty about what you tested: you verified the checkpoint call in the lab, or you say you have only read about it.

**A common weak answer**

"Just use a database." It misses the thread and checkpoint idea, ignores `InMemorySaver`'s limit, and says nothing about how the human step pauses the run.

---

## Question 4 — What is A2A, and how is it different from MCP?

**A strong answer contains**

- A2A (Agent2Agent) is an open protocol for communication between opaque agentic applications. Agents collaborate without sharing memory, tools or logic.
- MCP is vertical (it gives one agent tools and context). A2A is horizontal (it connects agents). They are used together.
- Discovery by an Agent Card fetched with GET from `/.well-known/agent-card.json`. Other routes: registries, private configuration.
- A Message for simple replies, a Task for stateful work with states like `input-required` and `auth-required`, and the terminal states `completed`, `canceled`, `rejected`, `failed`.
- A label of Emerging and a note that you have not seen adoption evidence.
- A2A is for crossing team or vendor boundaries. Inside one app, subagents are simpler.

**A common weak answer**

"A2A is the new MCP" or "it lets agents talk to each other" with nothing more. This confuses the two protocols and gives no concrete mechanism.

---

## Question 5 — A colleague wants to adopt a new agent framework you have never used. How do you evaluate it in a day?

**A strong answer contains**

- The three reading questions: what is the unit (agent, crew, node)? Who decides the next step? Where does state live?
- Examples: OpenAI Agents SDK (agents with handoffs and guardrails), CrewAI (crews inside Flows), Google ADK (agents, with an A2A section), LangGraph (graph nodes with shared state). Say they are named from their docs and that you have not used them in depth.
- Rebuild one small real workflow, not a toy list of features, and measure lines, cost, repeatability and resume.
- Check the 6.5 decision first: does a plain loop do the job?
- Check maturity: version line, docs, who maintains it. Say what you could not verify.
- Keep a fallback and avoid locking the design to one vendor.

**A common weak answer**

"I would read the docs and try the quick start." It has no measurement, no comparison workflow, no decision rule, and no sign that the person would notice when a framework is not needed.
