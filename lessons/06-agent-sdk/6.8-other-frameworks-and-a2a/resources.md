# Resources 6.8: Other agent frameworks and A2A: reading them, comparing them

Researched 2026-11-26. Pages opened in this run: LangGraph overview, Graph API, workflows-agents and persistence pages; A2A home, key concepts, life of a task, agent discovery, A2A and MCP, and spec (first 100,000 of 257,757 characters); PyPI pages for langgraph, langchain-anthropic and a2a-sdk; a2a-python GitHub README; OpenAI Agents SDK home; CrewAI intro; ADK home. Prerequisite 6.6 lesson was read (first 60 lines) for naming: lead/worker, `query()`, `ClaudeAgentOptions`. Per TOPICS.md notes: teach reading and comparing; LangGraph is the one framework rebuilt; others are named only. The 6.8 outcome needs the SDK version of a small workflow from earlier lessons (6.4/6.6) as the comparison side.

## 1. Key facts

1. LangGraph is "a low-level orchestration framework and runtime for long-running, stateful agents." You define workflows as graphs of shared state, nodes and edges, mixing deterministic and LLM-driven steps. https://docs.langchain.com/oss/python/langgraph/overview
2. "LangGraph does not require LangChain"; it works on its own. It is presented as a LangChain product (the page names no maintainer). https://docs.langchain.com/oss/python/langgraph/overview
3. Stated LangGraph benefits: durable execution ("Checkpoint state and resume after failures or pauses"), human-in-the-loop (pause, inspect or edit state, continue), short-term thread memory plus longer-term memory. https://docs.langchain.com/oss/python/langgraph/overview
4. `StateGraph` is the builder class: pass it a state schema, then add nodes and edges. https://docs.langchain.com/oss/python/langgraph/graph-api
5. State is the shared data structure nodes read and update, usually a `TypedDict`. A node is a function registered with `add_node`; it returns a dict that updates state. https://docs.langchain.com/oss/python/langgraph/graph-api
6. `add_edge` makes a fixed transition; `add_conditional_edges` routes to the next node(s) by a function's return value. https://docs.langchain.com/oss/python/langgraph/graph-api
7. `START` is the virtual entry point, `END` terminates a path. Both are imported from `langgraph.graph`. https://docs.langchain.com/oss/python/langgraph/graph-api
8. `compile()` validates the graph and returns a runnable graph; you must call it before invoking or streaming. Run it with `graph.invoke({...})`. https://docs.langchain.com/oss/python/langgraph/graph-api
9. Reducers control how a node's update merges into an existing state key; attach one with `Annotated`. `add_messages` is the prebuilt reducer for message lists (appends, and updates existing messages by ID). https://docs.langchain.com/oss/python/langgraph/graph-api
10. `Command` returns a state update and a routing decision together, and is also used to resume after an interrupt. `Send` runs a node once per item with its own input (map-reduce). https://docs.langchain.com/oss/python/langgraph/graph-api
11. The LangGraph workflows page shows prompt chaining with a gate: `workflow.add_conditional_edges("generate_joke", check_punchline, {"Fail": "improve_joke", "Pass": END})`; routing via a router node mapping return values to node names; and orchestrator-worker where `assign_workers` returns `[Send("llm_call", {"section": s}) for s in state["sections"]]` (`from langgraph.types import Send`). https://docs.langchain.com/oss/python/langgraph/workflows-agents
12. A checkpointer persists a thread's state as checkpoints. Attach with `builder.compile(checkpointer=checkpointer)`; select the thread with config `{"configurable": {"thread_id": "thread-1"}}`. `InMemorySaver`/`MemorySaver` keep checkpoints in RAM ("When the process restarts, all checkpoints are lost"). The page describes `SqliteSaver` as "Local file-based storage for development" and `PostgresSaver` as "PostgreSQL with async support" (it also mentions `AsyncPostgresSaver`). The page lists both under "Use a persistent checkpointer for production:" and describes `SqliteSaver` as local file-based storage for development. The production-vs-development split (Postgres for production, SqliteSaver for development) is the team's recommendation, not something the page states; see section 7. Import: `from langgraph.checkpoint.memory import InMemorySaver`. https://docs.langchain.com/oss/python/langgraph/persistence
13. SDK side for comparison (from 6.6 brief, opened 2026-11-25, not re-opened here): the Agent SDK defines workers with `agents={...: AgentDefinition(...)}` and the model decides delegation by `description`; LangGraph instead has the developer draw nodes and edges. The mapping is my conclusion, see section 7. https://code.claude.com/docs/en/agent-sdk/subagents
14. A2A (Agent2Agent) is an open protocol for "communication and interoperability between opaque agentic applications"; agents collaborate without sharing internal memory, tools or logic. https://a2a-protocol.org/latest/
15. A2A is shown as part of the Agentic AI Foundation (AAIF) with Linux Foundation neutral governance, Apache 2.0 license. The page refers to the A2A v1.0 specification, which all official SDKs implement. https://a2a-protocol.org/latest/
16. MCP vs A2A: "MCP is vertical. It deepens a single agent." "A2A is horizontal. It connects agents across that boundary." "Used together, MCP gives each agent depth, and A2A gives your system reach." "A2A is about agents partnering on tasks; MCP is more about agents using capabilities." https://a2a-protocol.org/latest/topics/a2a-and-mcp/
17. A2A actors: User; A2A Client (Client Agent) acts for the user and starts communication; A2A Server (Remote Agent) exposes an HTTP endpoint implementing A2A and keeps its internals hidden. https://a2a-protocol.org/latest/topics/key-concepts/
18. A2A concepts: Agent Card (JSON metadata: identity, endpoint, skills, capabilities, auth requirements); Task (stateful unit of work with unique ID and lifecycle); Message (one turn, role "user" or "agent"); Part (content container: text, file by URL or inline bytes, or structured data); Artifact (tangible output of a task). https://a2a-protocol.org/latest/topics/key-concepts/
19. Agent Card well-known location: `https://{agent-server-domain}/.well-known/agent-card.json`, fetched with HTTP GET. Other discovery strategies: curated registries; direct configuration/private discovery (config files, env vars, proprietary APIs). https://a2a-protocol.org/latest/topics/agent-discovery/
20. Task states listed: `input-required` (agent needs more input from the client), `auth-required` (paused until authentication); terminal: `completed`, `canceled` (stopped before finishing), `rejected` (agent declined), `failed` (ended with error). Example uses `TASK_STATE_COMPLETED`. A completed task cannot restart; follow-up needs a new task in the same context. https://a2a-protocol.org/latest/topics/life-of-a-task/
21. Message vs Task: a Message is a stateless, self-contained reply for simple exchanges; a Task is stateful, reports progress, can pause, ends in a terminal state and can produce artifacts. https://a2a-protocol.org/latest/topics/life-of-a-task/
22. A2A spec latest released version 1.0.0; clients send the `A2A-Version` header (e.g. `1.0`); compatibility is Major.Minor only. Bindings: JSON-RPC, gRPC, HTTP+JSON/REST, custom. `spec/a2a.proto` is the normative source. https://a2a-protocol.org/latest/specification/
23. Core A2A operations: `SendMessage`, `SendStreamingMessage`, `GetTask`, `ListTasks`, `CancelTask`, `SubscribeToTask`, `CreateTaskPushNotificationConfig`, `GetTaskPushNotificationConfig`, `ListTaskPushNotificationConfigs`, `DeleteTaskPushNotificationConfig`, `GetExtendedAgentCard`. https://a2a-protocol.org/latest/specification/
24. Other frameworks (name and read only). OpenAI Agents SDK: "lightweight Python framework ... minimal abstractions"; primitives Agents, Agents as tools / Handoffs, Guardrails. https://openai.github.io/openai-agents-python/
25. CrewAI: open-source framework with Flows (steps, state, execution control), Crews (teams inside a Flow), Agents (role-playing members with goals and tools), Tasks. https://docs.crewai.com/introduction
26. Google Agent Development Kit (ADK): open-source toolkit for building and deploying agents; Python, TypeScript, Go, Java, Kotlin; site has an A2A Protocol section (expose and consume agents). https://adk.dev/
27. The a2a-python SDK README points to the a2a-samples helloworld example (`uv run .` for the server in `samples/python/agents/helloworld`, then `uv run test_client.py`); it names no classes. https://github.com/a2aproject/a2a-python

28. Agent SDK facts used in the comparison (subagents page, re-opened 2026-11-26): "Claude invokes subagents through the `Agent` tool", so `"Agent"` goes in `allowed_tools` (example: `allowed_tools=["Read", "Grep", "Glob", "Agent"]`). Subagent calls show as `"Agent"` in `tool_use` blocks but `"Task"` in the `system:init` tools list (older versions emitted `"Task"`). To resume: capture `session_id` from the first query's messages and pass `resume=session_id` in `ClaudeAgentOptions` on the second query. https://code.claude.com/docs/en/agent-sdk/subagents
29. `ResultMessage` (`from claude_agent_sdk import query, ResultMessage`) is the final message of a `query()` call and carries `total_cost_usd`, the cumulative estimated cost including subagent requests. In Python the field is optional, so use `message.total_cost_usd or 0`. It is a client-side estimate, not authoritative billing. `max_budget_usd` in `ClaudeAgentOptions` caps spend (error subtype `error_max_budget_usd`). https://code.claude.com/docs/en/agent-sdk/cost-tracking and https://code.claude.com/docs/en/agent-sdk/subagents

## 2. Setup facts

- Python 3.10+ for `langgraph`, `a2a-sdk`. https://pypi.org/project/langgraph/ , https://pypi.org/project/a2a-sdk/
- Install LangGraph: `pip install langgraph` (or `uv add langgraph`). https://pypi.org/project/langgraph/
- To call Claude from LangGraph: `pip install langchain_core langchain-anthropic langgraph`; model `ChatAnthropic(model="claude-sonnet-4-6")`; reads `ANTHROPIC_API_KEY`. https://docs.langchain.com/oss/python/langgraph/workflows-agents (the model ID is the one in that page's example; current Claude IDs not verified, use the same ID as the SDK lessons if they differ)
- LangGraph itself needs no key or account for graphs with plain-Python nodes (a no-model route; this is a reading of the Graph API sample, which has no model call). https://docs.langchain.com/oss/python/langgraph/graph-api
- A2A optional: `pip install a2a-sdk`; extras e.g. `"a2a-sdk[http-server]"`, `"a2a-sdk[fastapi]"`, `"a2a-sdk[grpc]"`, `"a2a-sdk[all]"`. https://pypi.org/project/a2a-sdk/
- Agent SDK side: `pip install claude-agent-sdk`, `ANTHROPIC_API_KEY` (see 6.6 brief). Cost: each model call is billed to the key; set `max_budget_usd` on the SDK side.
- Other frameworks (read only, no install needed): `pip install openai-agents` https://openai.github.io/openai-agents-python/ ; `pip install google-adk` https://adk.dev/ ; CrewAI install page not opened.

## 3. Reference code

### A. Minimal LangGraph graph, source https://docs.langchain.com/oss/python/langgraph/graph-api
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

graph.invoke({"text": ""})
# {'text': 'a'}
```
Changes: Unchanged.

### B. Checkpointer and thread, source https://docs.langchain.com/oss/python/langgraph/persistence (fragment; `builder` and `store` are defined earlier on that page)
```python
from langgraph.checkpoint.memory import InMemorySaver

checkpointer = InMemorySaver()
graph = builder.compile(checkpointer=checkpointer, store=store)

result = graph.invoke(
    {"messages": [{"role": "user", "content": "Hi, my name is Bob."}]},
    {"configurable": {"thread_id": "thread-1"}},
)
```
Changes: Unchanged except that the import line `from langgraph.checkpoint.memory import InMemorySaver` was added at the top; the page's quickstart shows that exact import (verified 2026-11-26). The rest is a fragment; `builder` and `store` come from earlier on the page.

### C. Conditional gate and fan-out, source https://docs.langchain.com/oss/python/langgraph/workflows-agents
```python
workflow.add_conditional_edges(
    "generate_joke", check_punchline, {"Fail": "improve_joke", "Pass": END}
)
```
```python
from langgraph.types import Send

def assign_workers(state: State):
    """Assign a worker to each section in the plan"""

    # Kick off section writing in parallel via Send() API
    return [Send("llm_call", {"section": s}) for s in state["sections"]]
```
Changes: Unchanged (two excerpts, not full runnable programs).

## 4. Versions (checked 2026-11-26)

- `langgraph` 1.2.24, released November 20, 2026, Python 3.10+. https://pypi.org/project/langgraph/
- `langchain-anthropic` 1.7.13, released November 25, 2026. https://pypi.org/project/langchain-anthropic/
- `a2a-sdk` 1.3.1, released November 17, 2026, Python >=3.10. https://pypi.org/project/a2a-sdk/
- A2A specification 1.0.0 (latest released). https://a2a-protocol.org/latest/specification/
- Python `claude-agent-sdk` 0.2.189 (from 6.6 brief, checked 2026-11-25, not re-checked).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| LangGraph overview | https://docs.langchain.com/oss/python/langgraph/overview | What LangGraph is, benefits, install | 6.6 | 10 min | Essential |
| LangGraph Graph API | https://docs.langchain.com/oss/python/langgraph/graph-api | StateGraph, nodes, edges, reducers, Command, Send, compile | 1.2 | 40 min | Essential |
| LangGraph workflows and agents | https://docs.langchain.com/oss/python/langgraph/workflows-agents | Chaining, routing, parallel, orchestrator-worker in graph form | 6.4 | 30 min | Essential |
| LangGraph persistence | https://docs.langchain.com/oss/python/langgraph/persistence | Checkpointers, threads, in-memory vs production | LangGraph basics | 20 min | Optional |
| A2A key concepts, life of a task, A2A and MCP | https://a2a-protocol.org/latest/topics/key-concepts/ (and /topics/life-of-a-task/, /topics/a2a-and-mcp/) | Actors, Agent Card, Task, Message, Part, Artifact, states, MCP contrast | 5.1 | 30 min | Essential |
| A2A specification | https://a2a-protocol.org/latest/specification/ | Operations, bindings, versioning (long; skim) | key concepts | 30 min | Optional |

## 6. Maturity

LangGraph: Established as a widely used graph orchestration library (version 1.x), but I did not open adoption data, so this is my judgement. A2A: Emerging. The spec reached 1.0.0 and has a neutral foundation home with official SDKs, but only the pages' own claims were checked, and no interoperability or adoption evidence was opened. Cross-framework comparison itself is a judgement skill, not a documented practice.

## 7. Team advice, not from the docs

- Pick a workflow the learner already built in 6.4 or 6.6 (for example a routing or two-step chain). Rebuild it in LangGraph with plain-Python nodes first, then swap in `ChatAnthropic`. Compare lines of code, who decides control flow (developer edges vs model), state handling, resume/persistence, observability and cost.
- Fit rules for interviews (my opinion): SDK when the task is open-ended and Claude's built-in tools, sessions and hooks matter; LangGraph when you need explicit, auditable control flow, checkpoints, human approval steps or multiple model vendors; neither when a plain loop (2.2) or fixed workflow is enough (link 6.5). State that these are trade-offs, not rankings.
- A2A is for crossing team or vendor boundaries between opaque agents; inside one app, subagents (6.6) are simpler. The lesson should teach reading an Agent Card and the task lifecycle, not building a production A2A server.
- Checkpointer recommendation: we recommend `PostgresSaver` / `AsyncPostgresSaver` for production and `SqliteSaver` for local development. This is our inference from the persistence page, which lists both under production checkpointers.
- A2A task states: the life-of-a-task page introduces its state lists with "such as", so the lists in key fact 20 may be incomplete; the full enum is in the spec. The page also describes message-only, task-generating and hybrid agents.
- Fallback with no API spend: do the LangGraph rebuild with stub nodes that return fixed text, and compare structure only.
- Keep other frameworks to a one-line "how to read it" table (what is the unit: agent, crew, graph node), per TOPICS.md.

## 8. Could not verify

- LangGraph behaviour when a node returns a key not in State (error vs silently dropped): no opened page states it. Treat as unconfirmed; the lesson must have the learner observe it rather than assert it.
- LangGraph behaviour for an edge to an unknown node (when it errors, at `add_edge` or `compile()`): not stated by the Graph API page, which only mentions compile-time structure checks such as orphaned nodes. Unconfirmed.
- Current Claude model IDs: the LangGraph page uses `claude-sonnet-4-6`; the 6.6 brief saw `claude-sonnet-5` in SDK docs. No models page opened.
- `get_state` on the persistence page (not confirmed; the `InMemorySaver` import is now verified).
- Exact JSON-RPC names for push-notification config methods; the last 157,757 characters of the A2A spec were not read.
- A2A Python server/client class names (README names none); a runnable A2A example was not opened.
- CrewAI install command; Microsoft Agent Framework, AutoGen and LlamaIndex not opened.
- Any evidence of A2A production adoption or of how many frameworks implement it (ADK mentions it; others not checked).
- Fetched summaries came from a page-summarising tool, so quotes are as returned by it; re-check wording before quoting in a lesson.
