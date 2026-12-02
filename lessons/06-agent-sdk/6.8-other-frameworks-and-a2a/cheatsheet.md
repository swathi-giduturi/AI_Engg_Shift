# Cheat sheet 6.8: Other agent frameworks and A2A

**What it is:** LangGraph (developer draws the flow) and A2A (agent-to-agent protocol) are the two things to read and compare against the Claude Agent SDK (model decides the flow). Maturity: LangGraph **Established** (content team's judgement, `langgraph` 1.2.24, checked 2026-11-26). A2A **Emerging** (spec 1.0.0, no adoption evidence opened). Code here is a learning prototype, "not run by the content team".

## Key terms

| Term | Meaning |
|---|---|
| State | Shared data nodes read and update; usually a `TypedDict` |
| Node | Function added with `add_node`; returns a dict that updates state |
| Edge | `add_edge` = fixed transition; `add_conditional_edges` = next node picked by a function's return value |
| `START` / `END` | Virtual entry point / path terminator, from `langgraph.graph` |
| `StateGraph` | Builder class; takes the state schema |
| `compile()` | Validates graph, returns runnable; required before `invoke`/stream |
| Reducer | How a node's update merges into a state key (`Annotated`; `add_messages` for message lists) |
| `Command` / `Send` | State update + routing together (also resume after interrupt) / run a node once per item (map-reduce) |
| Checkpointer | Saves a thread's state as checkpoints; enables resume and human-in-the-loop |
| A2A | Open protocol for communication between opaque agentic applications |
| A2A Client / Server | Client agent acts for the user and starts talks / Remote agent exposes an HTTP endpoint, internals hidden |
| Agent Card | JSON: identity, endpoint, skills, capabilities, auth requirements |
| Task / Message | Stateful unit of work with ID and lifecycle / one turn, role "user" or "agent"; stateless reply for simple exchanges |
| Part / Artifact | Content container (text, file, structured data) / tangible output of a task |

## How it works

LangGraph, one `graph.invoke`:
1. Build `StateGraph(State)`, then `add_node` and `add_edge` calls.
2. Call `compile()` (validates, returns runnable).
3. `invoke` with starting state; execution enters through `START`.
4. A node runs, returns a dict, state updates.
5. Fixed edge goes to same node; conditional edge maps your function's return value to a node name.
6. Path reaches `END`; `invoke` returns final state.
7. With a checkpointer, state is saved per thread so a paused or failed run can resume.

```text
SDK:        your prompt -> lead (model) --decides--> worker(s) -> reports -> lead -> result
LangGraph:  START -> node -> node -> (your function picks a branch) -> node -> END
```

A2A exchange: GET `/.well-known/agent-card.json` -> Agent Card -> `SendMessage` -> Task or Message -> state changes -> terminal state + Artifacts. Internals stay hidden.

## Syntax and commands

```python
builder = StateGraph(State)
builder.add_node("classify", classify)
builder.add_edge(START, "read_ticket")
builder.add_conditional_edges("classify", route, {"urgent": "escalate", "normal": END})
graph = builder.compile()
print(graph.invoke({"ticket": "Site is down for all users"}))
```
```python
from langgraph.checkpoint.memory import InMemorySaver
checkpointer = InMemorySaver()
graph = builder.compile(checkpointer=checkpointer, store=store)
graph.invoke({...}, {"configurable": {"thread_id": "thread-1"}})
```
```python
from langgraph.types import Send
return [Send("llm_call", {"section": s}) for s in state["sections"]]
```
```python
options = ClaudeAgentOptions(
    allowed_tools=["Read", "Agent"], agents=WORKERS, max_budget_usd=0.5)
# resume: ClaudeAgentOptions(resume=session_id); cost: message.total_cost_usd or 0
```
- Install: `pip install langgraph` (Python 3.10+). Claude from LangGraph: `pip install langchain_core langchain-anthropic langgraph`; `ChatAnthropic(model="claude-sonnet-4-6")` (ID from docs example, current IDs not verified).
- A2A: `pip install a2a-sdk` (extras e.g. `"a2a-sdk[http-server]"`). Sample: `uv run .` in `samples/python/agents/helloworld`, then `uv run test_client.py`.
- A2A operations: `SendMessage`, `SendStreamingMessage`, `GetTask`, `ListTasks`, `CancelTask`, `SubscribeToTask`, plus push-notification and `GetExtendedAgentCard`.
- Header `A2A-Version` (e.g. `1.0`). Bindings: JSON-RPC, gRPC, HTTP+JSON/REST. `spec/a2a.proto` is normative.

## Decision rules (content team's opinion, trade-offs not rankings)

- Agent SDK when the task is open-ended and Claude's built-in tools, sessions and hooks matter.
- LangGraph when you need explicit auditable flow, checkpoints, human approval or more than one model vendor; it is low level, so you write the nodes and edges yourself (more code than an SDK).
- Neither when a plain loop (2.2) or fixed workflow is enough (see 6.5).
- A2A when crossing team or vendor boundaries between opaque agents; not inside one app (subagents, 6.6, are simpler).
- Message for simple one-shot replies; Task for longer, pausable work.
- Reading any new framework: what is the unit (agent, crew, node)? Who decides the next step? Where does state live?

| Framework | Unit |
|---|---|
| LangGraph | Graph node with shared state |
| OpenAI Agents SDK | Agent, handoffs or agents-as-tools, guardrails |
| CrewAI | Crew of role-playing agents with tasks, inside a Flow |
| Google ADK | Agent (has an A2A section) |

## Common mistakes

- `invoke` before `compile()` -> call `.compile()`, invoke the result.
- `route` returns a name not in the mapping -> make mapping keys match every return value (expected run-time error; confirm in lab).
- Returning whole state -> return only changed keys.
- `InMemorySaver` and expecting resume after restart -> use `PostgresSaver`/`AsyncPostgresSaver` for production (our recommendation); `SqliteSaver` is local file storage for development.
- Comparing on features, not one real workflow -> build same job both ways, measure.
- Thinking A2A replaces MCP -> tools are MCP, agent-to-agent tasks are A2A; used together.
- Restarting a `completed` A2A task -> start a new task in the same context.
- Ignoring `input-required` / `auth-required` -> client must send input / authenticate.
- Treating A2A as production-proven -> label Emerging, keep a fallback.
- Adding a framework when 6.5 says plain is enough -> revisit the 6.5 decision record.

## Numbers and limits

- `langgraph` 1.2.24, `langchain-anthropic` 1.7.13, `a2a-sdk` 1.3.1, A2A spec 1.0.0; Python 3.10+ for `langgraph` and `a2a-sdk` (no Python requirement given for `langchain-anthropic`) (resources.md section 4, checked 2026-11-26).
- Four terminal states: `completed`, `canceled`, `rejected`, `failed`. Lists may be incomplete (page says "such as"); full enum is in the spec.
- Unverified: error vs silent drop for a node returning an unknown key; when an unknown-node edge errors.

## Interview one-liners

- **SDK or LangGraph?** Who decides the next step: model (SDK) or your code (LangGraph). Trade-offs, and neither if a plain loop works.
- **A2A vs MCP?** MCP is vertical (tools for one agent); A2A is horizontal (agents as partners). Used together.
- **How does a client find a remote agent?** GET `/.well-known/agent-card.json`; or registries, or private config.
- **Message vs Task?** Message: stateless simple reply. Task: stateful, pausable, terminal state, artifacts.
- **Survive a crash and wait for approval?** Checkpointer on `compile()` plus `thread_id`; `InMemorySaver` loses state on restart, so Postgres in production (our recommendation). SDK: `resume=session_id`.

## Links

- LangGraph Graph API: https://docs.langchain.com/oss/python/langgraph/graph-api
- LangGraph workflows and agents: https://docs.langchain.com/oss/python/langgraph/workflows-agents
- A2A key concepts (also /topics/life-of-a-task/, /topics/a2a-and-mcp/): https://a2a-protocol.org/latest/topics/key-concepts/
