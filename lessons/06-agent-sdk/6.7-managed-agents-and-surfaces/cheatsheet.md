# Cheat sheet 6.7: Managed Agents and choosing the right Claude surface

**Maturity: Emerging (beta).** Beta header `managed-agents-2026-04-01`; names, dates and fields may change. Re-check the docs. The surface-choice reasoning (who runs the loop, state, data rules, cost) is Established; the API is not.

**What it is:** Managed Agents is a pre-built agent harness that Anthropic hosts, so you send and receive events instead of running the loop yourself. This topic is about picking it (or not) over the Agent SDK, CLI or Client SDK, and recording why.

## 1. Key terms

| Term | Meaning |
|---|---|
| Surface | A way of using Claude: Agent SDK, Claude Code CLI, Client SDK, Managed Agents |
| Harness | The loop and tool machinery around the model |
| Agent | Model, system prompt, tools, MCP servers, skills. Created once, versioned, referenced by ID |
| Environment | Where sessions run: Anthropic cloud sandbox or self-hosted |
| Session | One running agent instance in an environment, doing one task |
| Events | Messages between your app and the agent (user turns, tool results, status updates) |
| SSE | Server-sent events: one-way stream from server to client |
| Custom tool | Declared on the agent; your client runs it and replies |
| Permission policy | `always_allow` / `always_ask` / `auto` for server-run tools only |
| Budget | Hard spend cap set at session creation |

## 2. How it works

```mermaid
sequenceDiagram
    App->>API: create agent (once), environment, session (+budget)
    App->>API: open event stream (SSE)
    App->>API: user.message
    API-->>App: agent.custom_tool_use
    App->>API: user.custom_tool_result
    API-->>App: agent.message
    API-->>App: session.status_idle (end_turn)
    App->>API: delete session
```

1. Create the agent once (server versions it).
2. Create an environment.
3. Create a session pointing at agent + environment, with a `budget`.
4. Open the stream first (it only delivers events emitted after it opens).
5. Send `user.message`; session goes `running`.
6. Handle events: `agent.message` is text; `agent.custom_tool_use` means your client runs the function and replies.
7. Stop at `session.status_idle`; read `stop_reason`.
8. Clean up: `archive` keeps history, `delete` is permanent.

Session status: `idle` (waiting; a finished session goes idle, not terminated), `running`, `rescheduling` (auto-retry), `terminated` (unrecoverable error or archive).

## 3. Syntax and commands

Install and setup (from the lesson and resources.md):

```bash
pip install anthropic          # Managed Agents is under client.beta.*
export ANTHROPIC_API_KEY="your-api-key-here"
```

Custom tool on the agent (lesson 5.1):

```python
agent = client.beta.agents.create(
    name="triage-agent", model="claude-sonnet-5-5",
    system="You triage support tickets. Give a priority P1-P3 and one reason.",
    tools=[{"type": "custom", "name": "get_ticket",
            "description": "Fetch the text of one support ticket by its ID.",
            "input_schema": {"type": "object",
                "properties": {"ticket_id": {"type": "string"}},
                "required": ["ticket_id"]}}])
```

Environment, session with budget (50 = 50 cents, a string):

```python
env = client.beta.environments.create(name="triage-env", config={
    "type": "cloud", "networking": {"type": "limited", "allow_package_managers": True}})
session = client.beta.sessions.create(
    agent={"type": "agent", "id": agent.id, "version": agent.version},
    environment_id=env.id,
    budget={"type": "limit", "max_list_cost": {"amount": "50", "currency": "USD"}})
```

Stream first, then send, then answer tool calls:

```python
with client.beta.sessions.events.stream(session.id) as stream:
    client.beta.sessions.events.send(session.id, events=[{
        "type": "user.message", "content": [{"type": "text", "text": "Triage tickets T-1 and T-2."}]}])
    for ev in stream:
        if ev.type == "agent.custom_tool_use":
            client.beta.sessions.events.send(session.id, events=[{
                "type": "user.custom_tool_result", "custom_tool_use_id": ev.id,
                "content": [{"type": "text", "text": get_ticket(**ev.input)}]}])
```

Stop condition and cleanup:

```python
elif ev.type == "session.status_idle":
    if ev.stop_reason and ev.stop_reason.type in ("end_turn", "budget_reached"):
        break
...
finally:
    client.beta.sessions.delete(session.id)
```

Approval on a built-in tool (lesson 5.2):

```python
tools = [{"type": "agent_toolset_20260401",
          "default_config": {"permission_policy": {"type": "always_allow"}},
          "configs": [{"name": "bash", "permission_policy": {"type": "always_ask"}}]}]
# reply when stop_reason.type == "requires_action":
{"type": "user.tool_confirmation", "tool_use_id": "<id from stop_reason.event_ids>", "result": "allow"}  # or "deny"; optional "deny_message" with deny
```

Other names to know:
- Built-in tools: `bash`, `read`, `write`, `edit`, `glob`, `grep`, `web_fetch`, `web_search` (run in the sandbox against `/workspace`).
- MCP: `mcp_servers` on the agent plus `{"type": "mcp_toolset", "mcp_server_name": "..."}` in `tools`.
- Budget change: `client.beta.sessions.update(session.id, budget=...)`; remove with `budget=None` (one-way).
- Cost fields: Managed `usage.list_cost` (and `usage.active_seconds`); SDK cost field on the result (named `total_cost_usd` in 6.1, confirm in docs).
- Endpoints: `/v1/agents`, `/v1/sessions`, `/v1/environments`.
- Interrupt a running session: `user.interrupt`, wait for `idle`, then delete.

Agent SDK to Managed Agents mapping:

| Agent SDK | Managed Agents |
|---|---|
| `ClaudeAgentOptions(...)` per run | `agents.create(...)` once, versioned |
| `query()` / `ClaudeSDKClient` | `sessions.create(...)` plus events |
| `@tool` | `{"type": "custom", ...}` handled by your client |
| `cwd` / `add_dirs` | files as session resources |
| `system_prompt`, `CLAUDE.md` | one `system` string |
| `mcp_servers` | on the agent; credentials from a vault |
| `permission_mode` / `can_use_tool` | per-tool `permission_policy` |

## 4. Decision rules

- Use **Agent SDK** when the agent should run inside your own process and infrastructure.
- Use **Claude Code CLI** for interactive development or one-off terminal tasks.
- Use **Client SDK** when you want full control of the loop.
- Use **Managed Agents** for long-running (minutes to hours), async, scheduled work with minimal infrastructure; not when you need ZDR or a HIPAA BAA, data must stay in your control (and no self-hosted option), the task is short and already runs in a process you operate, or you need a private MCP server that cannot be put at a URL.
- Use `always_ask` when a person must review a call; not `auto` (it is not a human checkpoint).
- Pick the simplest option that meets the requirements (6.5). Newer and hosted is not simpler by default.
- Decision record format (team advice): Context, Options, Criteria, Decision, Consequences, Revisit when. Compare on measured numbers from the same input: cost, wall time, steps, state location, what you wrote.

## 5. Common mistakes

- Send before opening the stream -> open the stream first, send inside the `with`.
- Wait for `terminated` -> break on `session.status_idle`.
- Budget in dollars (`"0.50"`, `"25.00"`) -> whole cents as a string (`"50"`).
- No budget -> always set one at creation (adding later returns 400).
- Not stopping on `budget_reached` -> break on it; `user.message` at the cap returns 400.
- Expecting Anthropic to run a custom tool -> run it in your client and reply with `user.custom_tool_result`.
- Custom tool named `bash` or `mcp__x` -> avoid built-in names and `mcp__` / `ant__` prefixes (400).
- `user.tool_confirmation` for a call that needed none -> check `evaluated_permission` is `ask`.
- Delete a `running` session -> `user.interrupt`, wait for `idle`, then delete.
- Assume session delete removes everything -> agents, environments, vaults remain; clean them separately.
- `mcp_servers` pointing at a laptop -> expose at a URL or skip MCP.
- Real customer data in tests -> synthetic tickets only.
- "Managed is better" with no numbers -> compare measured results and add "revisit when".

## 6. Numbers and limits

- $0.08 per session-hour, metered only while `running`; plus tokens at normal rates; no Batch discount (pricing page).
- Docs example: 1-hour Opus 5.5 session, 50k in / 15k out = $0.58 (pricing page).
- `claude-sonnet-5-5`: $2 in / $10 out per million tokens (overview, pricing).
- Budget: whole US cents as a string, USD only; set at creation; in-flight request finishes so cost can pass the cap slightly (budgets page).
- Rate limits per organization: create 300 requests/min; read (retrieve, list, stream) 1,200/min (reference page).
- Not eligible for ZDR (except self-hosted) or HIPAA BAA; transcripts persist until deleted (overview).
- Only `end_turn`, `requires_action`, `budget_reached` were seen as `stop_reason` types; the full list is not confirmed (resources.md).
- Only `tools` and `mcp_servers` can change on a session after creation; `model`, `system`, `skills` are fixed (session-operations).

## 7. Interview one-liners

1. **Who runs the loop?** Client SDK: you. Agent SDK: a library, in your process. Managed Agents: Anthropic; you handle events.
2. **What criteria matter when moving an SDK agent to Managed?** Data rules (no ZDR/HIPAA, transcripts persist), MCP reachability, cost (tokens plus $0.08/hour), config mapping, beta risk.
3. **How do you cap spend?** `budget` at creation, whole cents as a string, hard cap with slight overshoot; break on `budget_reached`; delete sessions.
4. **How does human approval work?** `always_ask` pauses with `requires_action`; reply `user.tool_confirmation` allow or deny. Not for custom tools; `auto` is not a human check.
5. **What goes in a surface decision record?** Context, options, criteria, decision, consequences, revisit when, with measured numbers, and revisit when beta status ends or pricing changes.

## 8. Explain it back

Answer in your own words before checking the lesson (lesson section 9):

1. Who runs the loop in the Agent SDK versus Managed Agents (agent, environment, session, events)?
2. Why is a custom tool handled differently from a built-in one, event by event, and why does a permission policy not apply to it?
3. Defend a surface choice for a nightly job triaging real customer data: three criteria and one beta re-check.

## 9. Links

- Overview: https://platform.claude.com/docs/en/managed-agents/overview
- Migration (SDK mapping): https://platform.claude.com/docs/en/managed-agents/migration
- Budgets: https://platform.claude.com/docs/en/managed-agents/budgets

Code here is a learning prototype, not run by the content team. Verify in the lab against current docs.
