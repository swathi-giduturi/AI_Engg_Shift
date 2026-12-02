# 6.8 Other agent frameworks and A2A: reading them, comparing them

**Outcome:** you can rebuild one small workflow in LangGraph, compare it with the Agent SDK version, and explain in interview terms when each fits.

**Maturity:** LangGraph is **Established** (version 1.x, `langgraph` 1.2.24 on PyPI, checked 2026-11-26). This is the content team's judgement. No adoption data was opened. A2A is **Emerging**: the spec is at 1.0.0 with a neutral foundation home and official SDKs, but no interoperability or adoption evidence was opened. Comparing frameworks is a judgement skill, not a documented practice. ([pypi-langgraph](https://pypi.org/project/langgraph/), [a2a-spec](https://a2a-protocol.org/latest/specification/))

**Cost note:** the main example uses plain-Python stub nodes. It needs no API key and costs nothing. Only the optional step, swapping in a Claude model, bills your key.

**Language note:** Python.

**Scope note:** this topic teaches you to read and compare. LangGraph is the one framework you rebuild. The others are named only.

---

## 1. Why this matters

**In the job description**

- **R1**: "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." Interviewers often ask why you chose the SDK over another framework. This lesson gives you that answer.
- **R9**: the framework-awareness line of the job description. Check its exact words in `curriculum/JD.md`. Content team's reading: it asks you to follow and judge the wider agent tool landscape.

**In real systems**

Teams meet agents built in other frameworks. You will review them, extend them, or connect to them. LangGraph describes itself as "a low-level orchestration framework and runtime for long-running, stateful agents." ([langgraph-overview](https://docs.langchain.com/oss/python/langgraph/overview))

A2A (Agent2Agent) is an open protocol for "communication and interoperability between opaque agentic applications." ([a2a-home](https://a2a-protocol.org/latest/))

---

## 2. Prerequisites

- **6.6 Multi-agent orchestration.** You know the lead and worker pattern, `query()`, `ClaudeAgentOptions`, and `AgentDefinition`. The SDK side of every comparison here is that lesson.
- Through 6.6 you also have 6.4 (workflow patterns such as chaining and routing), 6.5 (choosing an architecture), and 2.2 (the hand-written loop).

Setup for the example: Python 3.10 or later and `pip install langgraph` (or `uv add langgraph`). ([pypi-langgraph](https://pypi.org/project/langgraph/))

---

## 3. Concept in plain English

### 3.1 Two ways to control an agent

In 6.6, you gave workers a `description` and the model decided who to call. The SDK docs say the model picks a worker from its `description`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

LangGraph works the other way. You, the developer, draw the steps and the arrows. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api)) This mapping is the content team's conclusion, not a statement in the docs.

So the core question is: **who decides what happens next, the model or your code?**

### 3.2 LangGraph terms

LangGraph lets you define workflows as graphs of shared state, nodes and edges. They can mix fixed steps and model-driven steps. ([langgraph-overview](https://docs.langchain.com/oss/python/langgraph/overview))

- **State** is the shared data that nodes read and update. It is usually a `TypedDict`. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
- A **node** is a function you register with `add_node`. It returns a dict that updates the state. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
- An **edge** joins nodes. `add_edge` makes a fixed transition. `add_conditional_edges` picks the next node from the return value of a function. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
- `START` is the virtual entry point. `END` ends a path. Both come from `langgraph.graph`. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
- `StateGraph` is the builder class. You give it a state schema, then add nodes and edges. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
- `compile()` checks the graph and returns a runnable graph. You must call it before you invoke or stream. You run it with `graph.invoke({...})`. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
- A **reducer** says how a node's update merges into an existing state key. You attach one with `Annotated`. `add_messages` is the prebuilt reducer for message lists. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
- `Command` returns a state update and a routing choice together. It is also used to resume after an interrupt. `Send` runs a node once per item, each with its own input (map-reduce). ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))

LangGraph does not require LangChain. It works on its own. ([langgraph-overview](https://docs.langchain.com/oss/python/langgraph/overview))

### 3.3 What LangGraph adds beyond a loop

The overview lists these benefits ([langgraph-overview](https://docs.langchain.com/oss/python/langgraph/overview)):

- **Durable execution**: "Checkpoint state and resume after failures or pauses."
- **Human-in-the-loop**: pause, inspect or edit state, then continue.
- Short-term thread memory plus longer-term memory.

A **checkpointer** saves a thread's state as checkpoints. You attach it with `builder.compile(checkpointer=checkpointer)` and pick the thread with `{"configurable": {"thread_id": "thread-1"}}`. `InMemorySaver` keeps checkpoints in RAM, so they are lost on restart. Import it with `from langgraph.checkpoint.memory import InMemorySaver`. The page lists both `SqliteSaver` and `PostgresSaver` (or `AsyncPostgresSaver`) under production checkpointers and describes `SqliteSaver` as local file-based storage for development. We recommend Postgres for production. ([langgraph-persistence](https://docs.langchain.com/oss/python/langgraph/persistence))

### 3.4 A2A terms

The SDK and LangGraph build one agent application. A2A is about two separate applications talking. Think of the difference this way:

- "MCP is vertical. It deepens a single agent."
- "A2A is horizontal. It connects agents across that boundary."
- "A2A is about agents partnering on tasks; MCP is more about agents using capabilities."

([a2a-and-mcp](https://a2a-protocol.org/latest/topics/a2a-and-mcp/))

You know MCP from module 5. A2A does not replace it. The page says they are used together.

The actors ([a2a-key-concepts](https://a2a-protocol.org/latest/topics/key-concepts/)):

- **User**: the person or system with a goal.
- **A2A Client** (Client Agent): acts for the user and starts the conversation.
- **A2A Server** (Remote Agent): exposes an HTTP endpoint that implements A2A. Its internals stay hidden. Agents collaborate without sharing internal memory, tools or logic. ([a2a-home](https://a2a-protocol.org/latest/))

The building blocks ([a2a-key-concepts](https://a2a-protocol.org/latest/topics/key-concepts/)):

- **Agent Card**: JSON metadata about an agent. It holds identity, endpoint, skills, capabilities and auth requirements.
- **Task**: a stateful unit of work with a unique ID and a lifecycle.
- **Message**: one turn, with role "user" or "agent".
- **Part**: a content container. It holds text, a file (by URL or inline bytes) or structured data.
- **Artifact**: the tangible output of a task.

A Message is a stateless, self-contained reply for simple exchanges. A Task is stateful, reports progress, can pause, ends in a terminal state and can produce artifacts. ([a2a-life-of-a-task](https://a2a-protocol.org/latest/topics/life-of-a-task/))

Note on state lists: the life-of-a-task page introduces its task states with "such as", so the lists in this lesson (including the four terminal states in section 4) may not be complete. The full enum is in the spec. ([a2a-life-of-a-task](https://a2a-protocol.org/latest/topics/life-of-a-task/), [a2a-spec](https://a2a-protocol.org/latest/specification/))

### 3.5 How to read the other frameworks

Name them and know the unit each one uses. Nothing more is needed here.

| Framework | The unit you work with | One-line description | Source |
|---|---|---|---|
| LangGraph | A graph node with shared state | Low-level orchestration and runtime for stateful agents | [langgraph-overview](https://docs.langchain.com/oss/python/langgraph/overview) |
| OpenAI Agents SDK | An agent, with agents-as-tools or handoffs, and guardrails | "Lightweight Python framework ... minimal abstractions" | [openai-agents](https://openai.github.io/openai-agents-python/) |
| CrewAI | A crew of role-playing agents with tasks, inside a Flow | Flows hold steps, state and execution control. Crews are teams inside a Flow. | [crewai](https://docs.crewai.com/introduction) |
| Google ADK | An agent, in Python, TypeScript, Go, Java or Kotlin | Open-source toolkit to build and deploy agents. Its site has an A2A section. | [adk](https://adk.dev/) |
| Claude Agent SDK | An agent plus `AgentDefinition` workers | What you used in 6.1 to 6.6 | [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents) |

When you meet a new framework, ask three questions. What is the unit (agent, crew, node)? Who decides the next step? Where does state live?

---

## 4. Architecture and execution flow

### Diagram: the workflow as a LangGraph

```mermaid
flowchart LR
    S([START]) --> R[read_ticket]
    R --> C[classify]
    C -->|urgent| E[escalate]
    C -->|normal| N[(END)]
    E --> N
```

In the SDK version of the same job, there is no drawn graph. The lead model reads worker descriptions and decides.

```text
SDK:        your prompt -> lead (model) --decides--> worker(s) -> reports -> lead -> result
LangGraph:  START -> node -> node -> (your function picks a branch) -> node -> END
```

### Step by step (one `graph.invoke`)

1. **You build the graph.** `StateGraph(State)` gets the state schema, then `add_node` and `add_edge` calls. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
2. **You call `compile()`.** It validates the graph and returns a runnable. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
3. **You call `invoke` with the starting state.** Execution enters through `START`.
4. **A node runs.** It receives the state and returns a dict. That dict updates the state. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
5. **An edge picks the next node.** A fixed edge always goes to the same node. A conditional edge calls your function and maps its return value to a node name. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
6. **The path reaches `END`.** `invoke` returns the final state.
7. **With a checkpointer**, the state is saved for the thread, so a paused or failed run can resume. ([langgraph-persistence](https://docs.langchain.com/oss/python/langgraph/persistence))

### Diagram: one A2A exchange

```mermaid
sequenceDiagram
    participant C as A2A Client agent
    participant S as A2A Server (remote agent)
    C->>S: HTTP GET /.well-known/agent-card.json
    S-->>C: Agent Card (identity, endpoint, skills, auth)
    C->>S: SendMessage
    S-->>C: Task (stateful) or Message (simple reply)
    Note over S: internals stay hidden
    S-->>C: state changes, then a terminal state and Artifacts
```

Walk through it:

1. The client fetches the Agent Card with HTTP GET from `https://{agent-server-domain}/.well-known/agent-card.json`. ([a2a-discovery](https://a2a-protocol.org/latest/topics/agent-discovery/))
2. Other discovery routes exist: curated registries, and direct or private configuration such as config files and env vars. ([a2a-discovery](https://a2a-protocol.org/latest/topics/agent-discovery/))
3. The client sends work with an operation such as `SendMessage` (or `SendStreamingMessage` for a stream). The full list also has `GetTask`, `ListTasks`, `CancelTask` and `SubscribeToTask`, plus push-notification and extended-card operations. ([a2a-spec](https://a2a-protocol.org/latest/specification/))
4. For simple exchanges the server replies with a Message. For longer work it creates a Task. ([a2a-life-of-a-task](https://a2a-protocol.org/latest/topics/life-of-a-task/))
5. The Task moves through states. `input-required` means the agent needs more input from the client. `auth-required` means it paused until authentication. ([a2a-life-of-a-task](https://a2a-protocol.org/latest/topics/life-of-a-task/))
6. It ends in a terminal state: `completed`, `canceled` (stopped before finishing), `rejected` (the agent declined) or `failed` (ended with an error). ([a2a-life-of-a-task](https://a2a-protocol.org/latest/topics/life-of-a-task/))
7. A completed task cannot restart. A follow-up needs a new task in the same context. ([a2a-life-of-a-task](https://a2a-protocol.org/latest/topics/life-of-a-task/))

The spec latest released version is 1.0.0. Clients send an `A2A-Version` header (for example `1.0`), and compatibility is Major.Minor only. Bindings are JSON-RPC, gRPC and HTTP+JSON/REST. `spec/a2a.proto` is the normative source. ([a2a-spec](https://a2a-protocol.org/latest/specification/))

---

## 5. Small working example

The workflow: read a support ticket, classify it, and if it is urgent, add an escalation note. This is a prompt chain with a gate, the same shape as 6.4. Nodes are plain Python stubs, so you can compare structure with no spend. That is the no-API fallback.

### Part 1 — the LangGraph version (learning prototype)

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

print(graph.invoke({"ticket": "Site is down for all users"}))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the minimal graph in the Graph API page and the conditional gate in the workflows page. What we changed: three nodes instead of one, a three-key state, and a `route` function. Source: [langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api), [langgraph-workflows](https://docs.langchain.com/oss/python/langgraph/workflows-agents)

**What each important part does**

- `State` is the shared data. Every node reads it and returns a dict that updates it. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
- Each node returns only the keys it changes, as in the reference example (`{"text": ...}`).
- `classify` is a stub with fixed rules. Later you replace its body with a model call. The graph shape does not change.
- `route` returns a string. The dict `{"urgent": "escalate", "normal": END}` maps that string to the next node. This is the same form as the docs gate: `{"Fail": "improve_joke", "Pass": END}`. ([langgraph-workflows](https://docs.langchain.com/oss/python/langgraph/workflows-agents))
- `compile()` must run before `invoke`. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))
- The expected output is a dict holding all three keys. In the reference example, `graph.invoke({"text": ""})` returns `{'text': 'a'}`, the final state. Check the real output in the lab.

### Part 2 — the same job in the SDK (learning prototype)

Reusing the 6.6 pattern, the SDK version defines workers and lets the lead decide:

```python
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition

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

options = ClaudeAgentOptions(
    allowed_tools=["Read", "Agent"],
    agents=WORKERS,
    max_budget_usd=0.5,
)
# prompt: "Use the classifier on ./ticket.txt. Only if urgent, use the escalator."
# async for message in query(prompt=PROMPT, options=options): ...
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the 6.6 lesson's `WORKERS` and options, which came from the SDK subagents docs. What we changed: two new workers, a smaller budget, and the loop is left as a comment. Source: [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)

**What to notice**

- The "only if urgent" rule is in the prompt. The model applies it. In LangGraph it is in `route`, so your code applies it. This is the content team's comparison.
- `max_budget_usd` is the spend guard. The LangGraph stub version has no model, so it needs none until you add one. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- Field names inside `AgentDefinition` stay camelCase (`maxTurns`), as in 6.6.
- `"Agent"` in `allowed_tools` is needed because Claude invokes subagents through the `Agent` tool. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `ResultMessage` is the final message of `query()`. It carries `total_cost_usd`, an estimate that includes subagent requests. In Python use `message.total_cost_usd or 0`. ([sdk-cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- To resume, capture `session_id` from the first query and pass `resume=session_id` in `ClaudeAgentOptions`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

### Part 3 — swap a stub for Claude (optional, costs money)

Install `pip install langchain_core langchain-anthropic langgraph`. Use `ChatAnthropic(model="claude-sonnet-4-6")`. It reads `ANTHROPIC_API_KEY`. That model ID comes from the docs example. Current Claude IDs were not verified, so use the ID from your SDK lessons if it differs. ([langgraph-workflows](https://docs.langchain.com/oss/python/langgraph/workflows-agents))

The brief gives only the constructor, not the call syntax. Open the workflows page and copy how its example nodes call the model. Then put that call inside `classify` and return `{"label": ...}`. Set a spending limit on your key first.

### Part 4 — compare (your task in the lab)

Fill a table like this for both versions, with numbers you measure.

| Question | LangGraph | Agent SDK |
|---|---|---|
| Lines of code | measure | measure |
| Who picks the next step | your `route` function | the lead model |
| Where state lives | the `State` dict | the lead and worker contexts |
| Resume after a crash | a checkpointer on `compile()` | `resume=session_id` (6.6 section 6) |
| Cost per run | zero with stubs, then measure | `total_cost_usd` |
| Same answer on 5 runs? | measure | measure |

The row entries for LangGraph and the SDK come from sections 3.2, 3.3 and 6.6. The last three rows are measurements you take yourself.

### Part 5 — read an Agent Card (no code)

An Agent Card is JSON. The docs say it carries identity, endpoint, skills, capabilities and auth requirements. ([a2a-key-concepts](https://a2a-protocol.org/latest/topics/key-concepts/)) The exact field names were not in the brief. So find a real card in the lab: use the A2A docs, or the helloworld sample, which is started with `uv run .` in `samples/python/agents/helloworld`. Then run `uv run test_client.py`. ([a2a-python](https://github.com/a2aproject/a2a-python)) Fetch the card with HTTP GET from `/.well-known/agent-card.json` and answer: what skills does it list, and what auth does it require?

Optional install: `pip install a2a-sdk` (1.3.1, Python 3.10+), with extras such as `"a2a-sdk[http-server]"`. ([pypi-a2a](https://pypi.org/project/a2a-sdk/)) The brief does not name the SDK's classes, so this lesson does not teach building a server.

---

## 6. Real-world use

**A graph for auditable flow.** A team that needs every step visible and fixed draws it as a graph. Durable execution and human approval steps are named LangGraph benefits. ([langgraph-overview](https://docs.langchain.com/oss/python/langgraph/overview))

**Checkpoints in a real database.** In production, use a database-backed checkpointer, not `InMemorySaver`. The page lists both under production checkpointers and describes `SqliteSaver` as local file-based storage for development; we recommend Postgres for production. ([langgraph-persistence](https://docs.langchain.com/oss/python/langgraph/persistence)) The reference fragment is:

```python
from langgraph.checkpoint.memory import InMemorySaver

checkpointer = InMemorySaver()
graph = builder.compile(checkpointer=checkpointer, store=store)

result = graph.invoke(
    {"messages": [{"role": "user", "content": "Hi, my name is Bob."}]},
    {"configurable": {"thread_id": "thread-1"}},
)
```

Not run by the content team — you will run and verify it in the lab.

This is a learning prototype fragment. `builder` and `store` come from earlier on the persistence page. For production, swap `InMemorySaver` for `PostgresSaver`.

**Fan-out.** `Send` lets a node start one worker per item. The docs example is `[Send("llm_call", {"section": s}) for s in state["sections"]]`, imported from `langgraph.types`. ([langgraph-workflows](https://docs.langchain.com/oss/python/langgraph/workflows-agents)) This is the graph form of the orchestrator-worker pattern you built in 6.6.

**A2A across a boundary.** One team's agent calls another team's or vendor's agent. The remote agent stays opaque: you see its card, tasks and artifacts, not its tools or memory. ([a2a-home](https://a2a-protocol.org/latest/), [a2a-key-concepts](https://a2a-protocol.org/latest/topics/key-concepts/)) Inside the remote agent, each side may use MCP for its tools. ([a2a-and-mcp](https://a2a-protocol.org/latest/topics/a2a-and-mcp/))

**Governance.** A2A is shown as part of the Agentic AI Foundation with Linux Foundation neutral governance, under the Apache 2.0 license. ([a2a-home](https://a2a-protocol.org/latest/))

---

## 7. Limits, alternatives and trade-offs

**Fit rules (content team's opinion, not from the docs)**

State these as trade-offs, not rankings.

- **Agent SDK** fits when the task is open-ended and Claude's built-in tools, sessions and hooks matter.
- **LangGraph** fits when you need explicit, auditable control flow, checkpoints, human approval steps, or more than one model vendor.
- **Neither** fits when a plain loop (2.2) or a fixed workflow is enough. See 6.5.
- **A2A** fits when you cross team or vendor boundaries between opaque agents. Inside one app, subagents (6.6) are simpler.

**Limits**

- LangGraph is low level. You write the nodes and edges yourself. That is more code than an SDK that supplies the loop. ([langgraph-overview](https://docs.langchain.com/oss/python/langgraph/overview) for "low-level"; the code comparison is the content team's reading.)
- A graph fixes the paths in advance. It only does what you drew. This is the same trade-off as code orchestration in 6.6.
- `InMemorySaver` loses state on restart. ([langgraph-persistence](https://docs.langchain.com/oss/python/langgraph/persistence))
- A2A is Emerging. Adoption was not checked. Only ADK was seen to mention A2A, and other frameworks were not checked.
- A2A gives you no view inside the remote agent. That is by design. ([a2a-home](https://a2a-protocol.org/latest/))
- Fetched summaries of the doc pages came from a page-summarising tool. Re-check wording on the pages before quoting.

**Not assessed:** Microsoft Agent Framework, AutoGen and LlamaIndex were not opened. CrewAI's install command was not opened.

**Alternatives**

| Alternative | Gives you | Trade-off |
|---|---|---|
| Plain loop (2.2) | Full control, no dependency | You build resume, state and routing yourself |
| Claude Agent SDK | Built-in tools, sessions, subagents | Model-led control, 0.x version line |
| OpenAI Agents SDK, CrewAI, ADK | Their own units: agents and handoffs, crews, agents | Read them with the three questions in 3.5. Not assessed in depth. |

---

## 8. Common mistakes

**1. Calling `invoke` before `compile()`**

- *How to spot it:* an error that the builder object has no `invoke`.
- *How to fix it:* call `.compile()` and invoke the result. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))

**2. A routing function that returns a name missing from the mapping**

- *How to spot it:* an error at run time on the conditional edge. (Content team's expectation. Confirm in the lab.)
- *How to fix it:* make the mapping keys match every value `route` can return.

**3. Returning the whole state instead of the changed keys**

- *How to spot it:* extra code and confusion about what each node changes.
- *How to fix it:* return only the keys the node updates, as the reference example does. ([langgraph-graph-api](https://docs.langchain.com/oss/python/langgraph/graph-api))

**4. Using `InMemorySaver` and expecting resume after a restart**

- *How to spot it:* the thread's state is gone after the process restarts.
- *How to fix it:* the page lists both `PostgresSaver` (or `AsyncPostgresSaver`) and `SqliteSaver` under production checkpointers and describes `SqliteSaver` as local file-based storage for development; we recommend Postgres for production. ([langgraph-persistence](https://docs.langchain.com/oss/python/langgraph/persistence))

**5. Comparing frameworks on features instead of one real workflow**

- *How to spot it:* your comparison is a list of buzzwords with no numbers.
- *How to fix it:* build the same job both ways and fill the measured table in Part 4.

**6. Thinking A2A replaces MCP**

- *How to spot it:* you plan to use A2A to give an agent a database tool.
- *How to fix it:* tools are MCP's job. Agent-to-agent tasks are A2A's job. They are used together. ([a2a-and-mcp](https://a2a-protocol.org/latest/topics/a2a-and-mcp/))

**7. Restarting a completed A2A task**

- *How to spot it:* you send follow-up work to a task in `completed` state.
- *How to fix it:* start a new task in the same context. ([a2a-life-of-a-task](https://a2a-protocol.org/latest/topics/life-of-a-task/))

**8. Ignoring `input-required` and `auth-required`**

- *How to spot it:* your client waits forever on a task that is paused.
- *How to fix it:* treat these as states that need action. `input-required` needs more input from the client. `auth-required` needs authentication. ([a2a-life-of-a-task](https://a2a-protocol.org/latest/topics/life-of-a-task/))

**9. Treating A2A as production-proven**

- *How to spot it:* a design that depends on many third-party A2A agents being available.
- *How to fix it:* label it Emerging in your design, and keep a fallback. No adoption evidence was checked.

**10. Adding a framework when 6.5 says a plain workflow is enough**

- *How to spot it:* a graph with three nodes and one edge path that a function would do.
- *How to fix it:* go back to your 6.5 decision record.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You rebuilt one workflow in LangGraph and in the SDK. Who decides the next step in each, what is the state, and what happens after a crash? Give the one table row you found most surprising and the number behind it.
2. An interviewer asks: "When would you pick LangGraph over the Claude Agent SDK, and when neither?" Answer in three or four sentences. Say that these are trade-offs, and name one case where a plain loop is enough.
3. A teammate says "A2A replaces MCP, so we can drop our MCP servers." Explain what is wrong. Describe how a client finds a remote agent, the difference between a Message and a Task, and the four terminal task states.

---

## 10. Sources

All taken from this topic's `resources.md`.

- LangGraph overview — https://docs.langchain.com/oss/python/langgraph/overview
- LangGraph Graph API — https://docs.langchain.com/oss/python/langgraph/graph-api
- LangGraph workflows and agents — https://docs.langchain.com/oss/python/langgraph/workflows-agents
- LangGraph persistence — https://docs.langchain.com/oss/python/langgraph/persistence
- A2A home — https://a2a-protocol.org/latest/
- A2A key concepts — https://a2a-protocol.org/latest/topics/key-concepts/
- A2A life of a task — https://a2a-protocol.org/latest/topics/life-of-a-task/
- A2A agent discovery — https://a2a-protocol.org/latest/topics/agent-discovery/
- A2A and MCP — https://a2a-protocol.org/latest/topics/a2a-and-mcp/
- A2A specification — https://a2a-protocol.org/latest/specification/
- a2a-python README — https://github.com/a2aproject/a2a-python
- langgraph on PyPI — https://pypi.org/project/langgraph/
- a2a-sdk on PyPI — https://pypi.org/project/a2a-sdk/
- OpenAI Agents SDK — https://openai.github.io/openai-agents-python/
- CrewAI introduction — https://docs.crewai.com/introduction
- Google ADK — https://adk.dev/
- Subagents in the SDK — https://code.claude.com/docs/en/agent-sdk/subagents
- Agent SDK cost tracking — https://code.claude.com/docs/en/agent-sdk/cost-tracking

**Not verified in the brief — check in the lab before relying on it**

- The example code was adapted from the docs and has not been run. The `route` function and three-node graph are the content team's own composition.
- The `ChatAnthropic` call syntax and the current Claude model IDs.
- Agent Card field names and A2A Python SDK class names.
- Exact JSON-RPC names for push-notification config methods (the last 157,757 characters of the spec were not read).
- The fit rules in section 7 and the SDK-to-LangGraph mapping are the content team's opinion.
- The exact wording of JD line R9 (check `curriculum/JD.md`).
