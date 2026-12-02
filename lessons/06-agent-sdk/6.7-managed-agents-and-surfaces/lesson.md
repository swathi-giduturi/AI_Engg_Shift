# 6.7 Managed Agents and choosing the right Claude surface

**Outcome:** you can run the Lab 6 task as a Managed Agent and write a decision record comparing it with the SDK version.

**Maturity: Emerging.** Managed Agents is in **beta**. Every endpoint needs a dated beta header, and the overview page says "Anthropic might refine behaviors between releases". Names, header dates and fields may change. Expect this lesson to age. Re-check every detail against the current docs before you rely on it. The reasoning about which surface to choose (who runs the loop, where state lives, data rules, cost model) is **Established**. The specific API is not. ([overview](https://platform.claude.com/docs/en/managed-agents/overview))

**Cost warning:** this topic calls a hosted service. You pay for tokens plus **$0.08 per session-hour** while a session is running. Put a `budget` on every session. Sessions persist until you delete them, so delete them at the end. Use synthetic (made-up) ticket data only, because Managed Agents is not eligible for Zero Data Retention or a HIPAA BAA. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing), [budgets](https://platform.claude.com/docs/en/managed-agents/budgets), [overview](https://platform.claude.com/docs/en/managed-agents/overview))

**A note on "the Lab 6 task":** this topic is built before Lab 6. So the lesson uses a **starter triage task**: one custom tool backed by a small in-memory list of fake tickets. If you already have your Lab 6 support-triage agent, use it as the SDK side of the comparison. If not, build the small SDK version from 6.1 and 6.3 with the same tool and the same input.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." Claude now has several ways to run an agent. An engineer must pick the right one for the job.
- **R9** — "Document patterns and mentor engineers on effective agentic development practices." The decision record you write here is that kind of document.

**In real systems**

Until now, every agent you built ran in a process you operate. Managed Agents is a different choice: Anthropic hosts the agent for you. The docs say it is "best for long-running tasks and asynchronous work". ([overview](https://platform.claude.com/docs/en/managed-agents/overview))

Where it fits, per the docs: tasks that run for minutes or hours, minimal infrastructure on your side, sessions with a persistent filesystem and history, scheduled runs, and self-hosted execution for compliance or data residency. ([overview](https://platform.claude.com/docs/en/managed-agents/overview))

Picking a surface is a design decision with real cost, data and operations effects. That is why it ends in a written decision record.

---

## 2. Prerequisites

- **6.3 Sessions and state.** You know the Agent SDK stores a session as a local file and that you can resume it. Here you compare that with server-side sessions. ([overview](https://code.claude.com/docs/en/agent-sdk/overview))
- **6.5 Choosing the architecture.** You know what a decision record is and the rule "pick the simplest design that works". Here you write a decision record about a surface rather than a design shape.

Through those, you also need the 6.1 basics: `query()`, `ClaudeAgentOptions`, and the cost field on the result. Nothing else is assumed beyond basic Python.

---

## 3. Concept in plain English

One idea at a time.

### 3.1 What a "surface" is

A **surface** here means a way of using Claude. The official chooser lists four. ([agent-sdk overview](https://code.claude.com/docs/en/agent-sdk/overview))

| You want to... | Use |
|---|---|
| Embed Claude Code's agent in your own Python or TypeScript app, in a process you operate | **Agent SDK** |
| Do interactive development or one-off terminal tasks | **Claude Code CLI** |
| Call the API directly (you write the tool loop, or use the beta tool runner) | **Client SDK** |
| Have Anthropic host the agent, configured through the API | **Managed Agents** |

The Agent SDK is "a library that runs the Claude Code binary", with built-in tools, permissions, sessions, hooks, subagents and MCP. ([agent-sdk overview](https://code.claude.com/docs/en/agent-sdk/overview))

The Messages API is "direct model prompting access", best for "custom agent loops and fine-grained control". Managed Agents is a "pre-built, configurable agent harness that runs in managed infrastructure". A **harness** is the loop and tool machinery around the model. ([overview](https://platform.claude.com/docs/en/managed-agents/overview))

The one-line difference from the migration page: "the SDK runs in a process you operate, whereas Managed Agents runs in Anthropic's infrastructure." ([migration](https://platform.claude.com/docs/en/managed-agents/migration))

### 3.2 The four core concepts

([overview](https://platform.claude.com/docs/en/managed-agents/overview))

- **Agent**: the model, system prompt, tools, MCP servers and skills. You create it once and refer to it by ID.
- **Environment**: where sessions run. Either an Anthropic-managed cloud sandbox or a self-hosted sandbox. A **sandbox** is an isolated box where the agent's commands run.
- **Session**: one running agent instance in an environment, doing one task.
- **Events**: messages exchanged between your app and the agent. These are user turns, tool results and status updates.

### 3.3 State lives on the server

Managed Agents is stateful by design. History, sandbox state and outputs are stored server-side. "Transcripts persist until you delete them." ([overview](https://platform.claude.com/docs/en/managed-agents/overview))

Compare 6.3: SDK sessions are local files. This is a real difference for data rules. Managed Agents is **not** eligible for Zero Data Retention (except self-hosted Managed Agents) or a HIPAA BAA. ([overview](https://platform.claude.com/docs/en/managed-agents/overview))

### 3.4 Session status

A session has one of four statuses. ([session-operations](https://platform.claude.com/docs/en/managed-agents/session-operations))

- `idle`: waiting for input. A new session without `initial_events` starts idle.
- `running`: actively working.
- `rescheduling`: a temporary error happened. It retries on its own.
- `terminated`: ended by an unrecoverable error or by archive.

Important: "A session that completes its work goes `idle`, not `terminated`." So you detect "done" by watching for idle, not terminated. One caveat from the same page: a session "can be idle while a workflow run is still open, so idle alone doesn't mean that the work is done". This does not affect our single-agent task. ([session-operations](https://platform.claude.com/docs/en/managed-agents/session-operations))

### 3.5 Tools: built-in, custom, MCP

- **Built-in toolset.** `{"type": "agent_toolset_20260401"}` gives the tools `bash`, `read`, `write`, `edit`, `glob`, `grep`, `web_fetch`, `web_search`. All are on by default. They run in the session sandbox against `/workspace`, not on your machine. ([tools](https://platform.claude.com/docs/en/managed-agents/tools), [migration](https://platform.claude.com/docs/en/managed-agents/migration))
- **Custom tool.** You declare `{"type": "custom", "name", "description", "input_schema"}` on the agent. Claude does not run it. Your client gets an `agent.custom_tool_use` event, runs the code, and replies with a `user.custom_tool_result` event. This is the same idea as the client tool in 2.2. ([tools](https://platform.claude.com/docs/en/managed-agents/tools))
- **MCP.** You declare servers on the agent in `mcp_servers` and add an `mcp_toolset` entry to `tools`. Managed Agents reaches remote MCP servers over an HTTP endpoint. Your laptop's local server is therefore **not reachable** unless you expose it at a URL. Private servers through MCP tunnels are a limited research preview. ([reference](https://platform.claude.com/docs/en/managed-agents/reference), [overview](https://platform.claude.com/docs/en/managed-agents/overview))

That is why the starter task uses a custom tool and no MCP server. If your Lab 5 server is hosted at a reachable URL, you may add it. Otherwise skip that part and say so in your record.

### 3.6 Permission policies

A **permission policy** decides whether a server-run tool may run without asking. It applies to the built-in toolset and MCP toolsets, **not** to custom tools. ([permission-policies](https://platform.claude.com/docs/en/managed-agents/permission-policies))

- `always_allow`: runs automatically.
- `always_ask`: the session pauses for approval.
- `auto`: the server judges each call (run, deny or pause).

Defaults: built-in toolset `always_allow`; MCP toolsets `always_ask`. Careful: `auto` "is not a human checkpoint". A call judged safe runs before anyone sees it. Use `always_ask` where a person must review. ([permission-policies](https://platform.claude.com/docs/en/managed-agents/permission-policies))

### 3.7 Budget

A **budget** is a hard spend cap you pass when you create a session, for example `{"type": "limit", "max_list_cost": {"amount": "125", "currency": "USD"}}`. The `amount` is whole US cents as a string: `"125"` means $1.25, and `"25.00"` is rejected. Only `USD` works. A budget can only be attached at creation. Adding one later returns a 400. An existing cap can be changed with `sessions.update`, or removed, and removal is one-way. At the cap the session goes `idle` with `stop_reason` `budget_reached`. The request already in flight finishes, so the final cost can land slightly past the cap. ([budgets](https://platform.claude.com/docs/en/managed-agents/budgets))

### 3.8 Cost model

Two parts. Tokens at normal model rates (caching applies). Plus **$0.08 per session-hour**, metered only while status is `running`. There is no Batch API discount. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) The docs give a worked example: a 1-hour Opus 5.5 session with 50k tokens in and 15k out costs $0.58. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

The model for this course, `claude-sonnet-5-5`, is on the supported list, at $2 in and $10 out per million tokens. ([overview](https://platform.claude.com/docs/en/managed-agents/overview), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

---

## 4. Architecture and execution flow

```mermaid
sequenceDiagram
    participant App as Your app (client)
    participant API as Managed Agents API
    participant Box as Cloud sandbox
    App->>API: create agent (once)
    App->>API: create environment
    App->>API: create session (agent + env + budget)
    App->>API: open event stream (SSE)
    App->>API: send user.message
    API->>Box: run agent loop
    API-->>App: agent.custom_tool_use
    App->>App: run your function
    App->>API: user.custom_tool_result
    API-->>App: agent.message
    API-->>App: session.status_idle (end_turn)
    App->>API: delete session (cleanup)
```

Step by step. ([overview](https://platform.claude.com/docs/en/managed-agents/overview), [events-and-streaming](https://platform.claude.com/docs/en/managed-agents/events-and-streaming))

1. Create the **agent** once. The server stores it and versions it. Each update that changes the agent makes a new version. ([migration](https://platform.claude.com/docs/en/managed-agents/migration))
2. Create an **environment**, for example a cloud one with limited networking.
3. Create a **session** that points at the agent and the environment. Add a `budget`.
4. **Open the event stream first.** "A stream delivers only the events emitted after it opens, so open the stream before you send events to avoid a race condition." The stream uses server-sent events (SSE): a one-way channel from server to client. ([events-and-streaming](https://platform.claude.com/docs/en/managed-agents/events-and-streaming))
5. **Send a `user.message` event.** The session goes `running`.
6. **Handle events as they arrive.** `agent.message` is text. `agent.custom_tool_use` means your client must run a function and reply.
7. **Stop at `session.status_idle`.** Its `stop_reason` tells you why: `end_turn` (finished its turn), `requires_action` (waiting for you), `budget_reached` (hit the cap). Those are the three values the docs showed; the full list was not confirmed. ([events-and-streaming](https://platform.claude.com/docs/en/managed-agents/events-and-streaming), [permission-policies](https://platform.claude.com/docs/en/managed-agents/permission-policies), [budgets](https://platform.claude.com/docs/en/managed-agents/budgets))
8. **Clean up.** `sessions.archive` stops new events and keeps history. `sessions.delete` is permanent. A `running` session cannot be archived or deleted: send `user.interrupt` and wait for `idle`. Deleting a session does not remove the agent, environment or vaults. ([session-operations](https://platform.claude.com/docs/en/managed-agents/session-operations))

Where did the loop go? In 2.2 you wrote it. In 6.1 the SDK ran it in your process. Here the server runs it. You only handle events.

**Mapping from the Agent SDK** ([migration](https://platform.claude.com/docs/en/managed-agents/migration)):

| Agent SDK | Managed Agents |
|---|---|
| `ClaudeAgentOptions(...)` each run | `client.beta.agents.create(...)` once; the server persists and versions it |
| `query(...)` / `ClaudeSDKClient` | `client.beta.sessions.create(...)` plus events |
| `@tool` functions | `{"type": "custom", ...}` tools your client handles |
| `cwd` / `add_dirs` | files uploaded or mounted as session resources |
| `system_prompt` and the `CLAUDE.md` hierarchy | one `system` string on the agent |
| `mcp_servers` | declared on the agent; credentials come from a vault on the session |
| `permission_mode` / `can_use_tool` | per-tool `permission_policy` |

---

## 5. Small working example

**Setup.** You need a Claude Console account and API key, set as `ANTHROPIC_API_KEY`. Install with `pip install anthropic`. Managed Agents is under `client.beta.*`, and the SDK sets the beta header `managed-agents-2026-04-01` for you. ([quickstart](https://platform.claude.com/docs/en/managed-agents/quickstart), [overview](https://platform.claude.com/docs/en/managed-agents/overview))

### 5.1 The triage task, as a Managed Agent

**Label: learning prototype.** Based on the migration-page reference code, with the model swapped to `claude-sonnet-5-5`, the tool swapped to a triage tool, and a budget and cleanup added.

```python
from anthropic import Anthropic

client = Anthropic()
TICKETS = {"T-1": "Login page returns 500 for all users", "T-2": "Typo in footer"}

def get_ticket(ticket_id: str) -> str:
    return TICKETS.get(ticket_id, "not found")

agent = client.beta.agents.create(
    name="triage-agent", model="claude-sonnet-5-5",
    system="You triage support tickets. Give a priority P1-P3 and one reason.",
    tools=[{"type": "custom", "name": "get_ticket",
            "description": "Fetch the text of one support ticket by its ID.",
            "input_schema": {"type": "object",
                "properties": {"ticket_id": {"type": "string"}},
                "required": ["ticket_id"]}}])
env = client.beta.environments.create(name="triage-env", config={
    "type": "cloud", "networking": {"type": "limited", "allow_package_managers": True}})
session = client.beta.sessions.create(
    agent={"type": "agent", "id": agent.id, "version": agent.version},
    environment_id=env.id,
    budget={"type": "limit", "max_list_cost": {"amount": "50", "currency": "USD"}})
try:
    with client.beta.sessions.events.stream(session.id) as stream:
        client.beta.sessions.events.send(session.id, events=[{
            "type": "user.message",
            "content": [{"type": "text", "text": "Triage tickets T-1 and T-2."}]}])
        for ev in stream:
            if ev.type == "agent.message":
                print("".join(b.text for b in ev.content if b.type == "text"))
            elif ev.type == "agent.custom_tool_use":
                client.beta.sessions.events.send(session.id, events=[{
                    "type": "user.custom_tool_result", "custom_tool_use_id": ev.id,
                    "content": [{"type": "text", "text": get_ticket(**ev.input)}]}])
            elif ev.type == "session.status_idle":
                if ev.stop_reason and ev.stop_reason.type in ("end_turn", "budget_reached"):
                    break
finally:
    client.beta.sessions.delete(session.id)
```

Not run by the content team — you will run and verify it in the lab.

**Explanation of the important parts**

- **`TICKETS` and `get_ticket`** are the in-memory fake data and the function your client runs. Claude never sees this function, only the tool definition. ([tools](https://platform.claude.com/docs/en/managed-agents/tools))
- **`agent=...create(...)`** runs once. The `tools` entry has `type: custom`, so Claude asks and your client answers. The tool name must not start with `mcp__` or `ant__` or match a built-in name, or you get a 400 error. ([tools](https://platform.claude.com/docs/en/managed-agents/tools))
- **`environments.create`** sets limited networking. With `limited` networking, `allowed_hosts` also applies to web search and fetch. ([quickstart](https://platform.claude.com/docs/en/managed-agents/quickstart))
- **`sessions.create`** pins the agent version and sets a 50-cent budget (`"50"` is cents, as a string).
- **Stream opened before send.** This avoids the race in step 4.
- **`agent.custom_tool_use` branch.** `ev.id` goes back as `custom_tool_use_id`. This is the pairing you learned in 2.2.
- **`session.status_idle` branch.** We stop on `end_turn` and also on `budget_reached`, so a capped session does not hang the loop.
- **`finally: delete`.** This keeps transcripts from piling up on the server. Deleting the session does not remove the agent or environment. The brief does not list calls to remove those, so check the docs and clean them up in the Console or API. ([session-operations](https://platform.claude.com/docs/en/managed-agents/session-operations))

### 5.2 Pausing for human approval on a built-in tool

**Label: learning prototype.** Copied from the permission-policies page; the two snippets are shown together. The IDs are the docs' placeholders. Use real IDs from `stop_reason.event_ids`. ([permission-policies](https://platform.claude.com/docs/en/managed-agents/permission-policies))

```python
tools = [
    {
        "type": "agent_toolset_20260401",
        "default_config": {
            "permission_policy": {"type": "always_allow"},
        },
        "configs": [
            {
                "name": "bash",
                "permission_policy": {"type": "always_ask"},
            },
        ],
    },
]

# Allow the tool to run
client.beta.sessions.events.send(
    "sesn_011CZkZAtmR3yMPDzynEDxu7",
    events=[
        {
            "type": "user.tool_confirmation",
            "tool_use_id": "sevt_011CZkZbMpR8aS3Wtv5Yq2Ln",
            "result": "allow",
        },
    ],
)
```

Not run by the content team — you will run and verify it in the lab.

**Explanation**

- Everything in the built-in toolset runs automatically, except `bash`, which is `always_ask`.
- When `bash` is called, the session pauses. You see `session.status_idle` with `stop_reason.type` of `requires_action`, and `stop_reason.event_ids` lists the blocking events.
- You reply with `user.tool_confirmation`. `result` is `"allow"` or `"deny"`, with an optional `deny_message`.
- Sending a confirmation for an event whose `evaluated_permission` is not `ask` returns a 400. Each `agent.tool_use` event carries `evaluated_permission` (`allow`, `ask` or `deny`). ([permission-policies](https://platform.claude.com/docs/en/managed-agents/permission-policies))
- This snippet does not appear in the 5.1 task, which has only a custom tool. Policies do not apply to custom tools.

### 5.3 The decision record (the real deliverable)

Run the same input through your SDK version and the Managed Agent. Record, for each run:

- **Cost.** SDK: the cost field on the final result message, as you saw in 6.1 (named `total_cost_usd` there; it may be empty, so check it. This topic's resources.md does not document the field, so confirm its name in the Agent SDK docs). Managed: `usage.list_cost` on the session. The `session.usage` event arrives just before idle. ([budgets](https://platform.claude.com/docs/en/managed-agents/budgets))
- **Wall time.**
- **Number of steps.**
- **Where state lives.**
- **What you had to write.**

Do not claim either surface is better in general. Compare on your measured numbers.

Suggested format: **Context, Options, Criteria, Decision, Consequences, Revisit when.** Criteria the docs support: who runs the loop, where state lives, data-retention eligibility, cost model, MCP reachability, approval model. "Revisit when" should name at least: the beta status ends, and pricing changes. (Format and criteria are team advice, not from the docs.)

---

## 6. Real-world use

How this looks in a production system, using only what the docs state:

- **Long or scheduled work.** The docs list long-running execution (minutes or hours) and scheduled execution ("scheduled deployments") as best-fit cases. ([overview](https://platform.claude.com/docs/en/managed-agents/overview))
- **Promote and roll back without a deploy.** Each agent update makes a new version. A session pins `{"type": "agent", "id": ..., "version": ...}`. ([migration](https://platform.claude.com/docs/en/managed-agents/migration))
- **Fixed after creation.** On a session, only `tools` and `mcp_servers` can change. `model`, `system` and `skills` are fixed; use overrides at create time. ([session-operations](https://platform.claude.com/docs/en/managed-agents/session-operations))
- **Compliance.** Hosted Managed Agents is not eligible for ZDR or HIPAA. Self-hosted execution exists for compliance or data residency. Pricing for self-hosted is by contacting Anthropic. ([overview](https://platform.claude.com/docs/en/managed-agents/overview), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **Rate limits per organization.** Create endpoints: 300 requests per minute. Read endpoints (retrieve, list, stream): 1,200 per minute. ([reference](https://platform.claude.com/docs/en/managed-agents/reference))
- **Webhooks.** Webhook event names differ from stream names. For example webhooks use `session.status_idled`, not `session.status_idle`. The webhook pages were not opened for this lesson, so read them before relying on them. ([events-and-streaming](https://platform.claude.com/docs/en/managed-agents/events-and-streaming))

---

## 7. Limits, alternatives and trade-offs

**Limits of Managed Agents**

- **Beta.** Fields and behaviour may change between releases. ([overview](https://platform.claude.com/docs/en/managed-agents/overview))
- **No ZDR or HIPAA** for the hosted version. Server-side transcripts persist until you delete them. ([overview](https://platform.claude.com/docs/en/managed-agents/overview))
- **Extra cost line.** A per-running-hour charge on top of tokens, and no Batch discount. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **MCP reach.** Your local MCP server is not reachable from the hosted sandbox. ([overview](https://platform.claude.com/docs/en/managed-agents/overview))
- **No local route.** The researcher found no local sandbox route for hosted Managed Agents (not confirmed by the docs). A self-hosted option exists, with pricing by contacting Anthropic. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **Budget overshoot.** The cap is hard but the in-flight request finishes, so the cost may pass it slightly. At the cap, `user.message` returns 400. ([budgets](https://platform.claude.com/docs/en/managed-agents/budgets))

**Alternatives** (from the chooser table in 3.1)

- **Agent SDK** when you want the agent inside your own process and your own infrastructure. The migration page says most of a move is mapping config objects to API-side equivalents. ([migration](https://platform.claude.com/docs/en/managed-agents/migration))
- **Claude Code CLI** for interactive work or one-off terminal tasks.
- **Client SDK** when you want full control of the loop.

**When not to use Managed Agents**

- The data must not leave your control and you cannot use the self-hosted option.
- You need ZDR or a HIPAA BAA.
- The task is short and runs inside a process you already operate. The hosted harness adds a session-hour cost and server-side state you may not want.
- The agent must call a private MCP server that cannot be exposed at a URL.

The rule from 6.5 still holds: choose the simplest option that meets the requirements. A newer, hosted option is not simpler by default.

---

## 8. Common mistakes

| Mistake | How to spot it | Fix |
|---|---|---|
| Sending the first `user.message` before opening the stream | The first events never appear; the loop waits forever | Open the stream first, then send ([events-and-streaming](https://platform.claude.com/docs/en/managed-agents/events-and-streaming)) |
| Waiting for `terminated` to know it is done | The loop never ends | Watch for `session.status_idle`; a finished session goes idle ([session-operations](https://platform.claude.com/docs/en/managed-agents/session-operations)) |
| Writing the budget as dollars (`"0.50"`, `"25.00"`) | A 400-type rejection at create time | Whole cents as a string: `"50"` ([budgets](https://platform.claude.com/docs/en/managed-agents/budgets)) |
| No budget on a learner session | The bill grows with running time and tokens | Always set `budget`. A budget can only be attached at creation; adding one later returns a 400. An existing cap can be changed with `sessions.update` or removed (removal is one-way) ([budgets](https://platform.claude.com/docs/en/managed-agents/budgets)) |
| Not stopping on `budget_reached` | The loop hangs after the cap | Break on that `stop_reason`, as in 5.1. Sending `user.message` at the cap gives a 400 ([budgets](https://platform.claude.com/docs/en/managed-agents/budgets)) |
| Expecting a custom tool to run on Anthropic's side | `agent.custom_tool_use` arrives and nothing answers; the session stays waiting | Run the function in your client and reply with `user.custom_tool_result` ([tools](https://platform.claude.com/docs/en/managed-agents/tools)) |
| Naming a custom tool `bash` or `mcp__x` | 400 error at agent create | Pick a name that is not built-in and does not start with `mcp__` or `ant__` ([tools](https://platform.claude.com/docs/en/managed-agents/tools)) |
| Trusting `auto` as a human check | A risky call ran before anyone saw it | Use `always_ask` for tools a person must review ([permission-policies](https://platform.claude.com/docs/en/managed-agents/permission-policies)) |
| Sending `user.tool_confirmation` for a call that did not need approval | 400 error | Check `evaluated_permission` is `ask` first ([permission-policies](https://platform.claude.com/docs/en/managed-agents/permission-policies)) |
| Deleting a `running` session | The delete is refused | Send `user.interrupt` alone, wait for `idle`, then delete ([session-operations](https://platform.claude.com/docs/en/managed-agents/session-operations)) |
| Believing session delete removes everything | Agents and environments still listed | They are separate resources; session deletion does not remove them ([session-operations](https://platform.claude.com/docs/en/managed-agents/session-operations)) |
| Pointing `mcp_servers` at a laptop server | Connection fails | Expose it at a reachable URL, or skip MCP ([reference](https://platform.claude.com/docs/en/managed-agents/reference)) |
| Real customer data in a test | Personal data held on a service without ZDR | Use synthetic tickets only ([overview](https://platform.claude.com/docs/en/managed-agents/overview)) |
| A decision record that says "Managed is better" | No numbers or criteria behind it | Compare cost, time, steps, state and effort on one input; add "revisit when" (team advice) |

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson.

1. **Who runs the loop?** Explain the difference between the Agent SDK and Managed Agents in terms of who runs the agent loop, where the session lives, and what your code has to do in each case. Use the words agent, environment, session and events.
2. **Why is a custom tool handled differently from a built-in one?** Describe what happens, event by event, when the agent wants `get_ticket`. Then say why a permission policy does not apply to it.
3. **Defend a choice.** A team has a nightly job that triages thousands of tickets containing real customer data. Which surface would you pick, and why? Name at least three criteria from your decision record, and one thing you would re-check because Managed Agents is in beta.

---

## 10. Sources

All opened by the researcher on 2026-11-26, from this topic's `resources.md`.

- Managed Agents overview: https://platform.claude.com/docs/en/managed-agents/overview
- Managed Agents quickstart: https://platform.claude.com/docs/en/managed-agents/quickstart
- Migration (Messages API loop and Agent SDK): https://platform.claude.com/docs/en/managed-agents/migration
- Tools: https://platform.claude.com/docs/en/managed-agents/tools
- Permission policies: https://platform.claude.com/docs/en/managed-agents/permission-policies
- Events and streaming: https://platform.claude.com/docs/en/managed-agents/events-and-streaming
- Session operations: https://platform.claude.com/docs/en/managed-agents/session-operations
- Budgets: https://platform.claude.com/docs/en/managed-agents/budgets
- Reference: https://platform.claude.com/docs/en/managed-agents/reference
- Pricing: https://platform.claude.com/docs/en/about-claude/pricing
- Agent SDK overview (surface chooser): https://code.claude.com/docs/en/agent-sdk/overview
