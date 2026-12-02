# Resources for 6.7 Managed Agents and choosing the right Claude surface (Emerging)

Researched 2026-11-26. Outcome: run the Lab 6 task as a Managed Agent and write a decision record comparing it with the SDK version. Prerequisites: 6.3, 6.5. JD IDs: R1, R9.
Status: the product is in BETA. Every page below was opened this run. Expect names, header dates and fields to change.

## 1. Key facts

1. Managed Agents is a "pre-built, configurable agent harness that runs in managed infrastructure. Best for long-running tasks and asynchronous work." The Messages API is "direct model prompting access", best for "custom agent loops and fine-grained control". https://platform.claude.com/docs/en/managed-agents/overview
2. Four core concepts. Agent = model, system prompt, tools, MCP servers, skills. Environment = where sessions run (Anthropic-managed cloud sandbox, or self-hosted sandbox). Session = a running agent instance in an environment doing a specific task. Events = messages exchanged between your app and the agent (user turns, tool results, status updates). https://platform.claude.com/docs/en/managed-agents/overview
3. Flow: create an agent once and reference it by ID; create an environment; start a session that references both; send user events and stream replies over server-sent events (SSE); steer or interrupt by sending more events. https://platform.claude.com/docs/en/managed-agents/overview
4. Endpoints: `/v1/agents`, `/v1/sessions`, `/v1/environments`. All need the beta header `managed-agents-2026-04-01`; "The SDK sets the beta header automatically." Memory store endpoints use a different header (`agent-memory-2026-07-22`, seen only in a search result summary, not opened on a page). https://platform.claude.com/docs/en/managed-agents/overview
5. Stateful by design: history, sandbox state and outputs are stored server-side. Not eligible for Zero Data Retention (except self-hosted Managed Agents) or HIPAA BAA. "transcripts persist until you delete them." https://platform.claude.com/docs/en/managed-agents/overview
6. Agent SDK vs Managed Agents: "the SDK runs in a process you operate, whereas Managed Agents runs in Anthropic's infrastructure." Most of migration is mapping SDK config objects to API-side equivalents. https://platform.claude.com/docs/en/managed-agents/migration
7. Surface chooser (official table): embed Claude Code's agent in your own Python/TypeScript app in a process you operate = Agent SDK; interactive dev or one-off terminal tasks = Claude Code CLI; call the API directly = Client SDK (you write the tool loop, or use the beta tool runner); have Anthropic host the agent, configured through the API = Managed Agents. https://code.claude.com/docs/en/agent-sdk/overview
8. Managed Agents "best for" list: long-running execution (minutes or hours), cloud infrastructure, self-hosted execution (compliance/data residency), minimal infrastructure, stateful sessions (persistent filesystem and history), scheduled execution (cron "scheduled deployments"). https://platform.claude.com/docs/en/managed-agents/overview
9. Mapping table, Agent SDK to Managed Agents: `ClaudeAgentOptions(...)` per run becomes `client.beta.agents.create(...)` once (server persists and versions the agent); `ClaudeSDKClient`/`query(...)` becomes `client.beta.sessions.create(...)` plus events; `@tool` functions become `{"type": "custom", ...}` tools handled by your client; `cwd`/`add_dirs` become uploaded or mounted files as session resources; `system_prompt` and the `CLAUDE.md` hierarchy become one `system` string on the agent; `mcp_servers` are declared on the agent with credentials from a vault on the session; `permission_mode`/`can_use_tool` become per-tool `permission_policy`. https://platform.claude.com/docs/en/managed-agents/migration
10. Built-in tools: SDK tools run in your process on your filesystem; in Managed Agents `{"type": "agent_toolset_20260401"}` runs the same kind of tools in the session sandbox against `/workspace`. https://platform.claude.com/docs/en/managed-agents/migration
11. Toolset tool names: `bash` (run shell commands), `read`, `write`, `edit` (string replacement), `glob`, `grep`, `web_fetch`, `web_search`. All enabled by default. Disable one with a `configs` entry `{"name": "web_fetch", "enabled": false}`; start from nothing with `default_config: {"enabled": false}` then enable named tools. https://platform.claude.com/docs/en/managed-agents/tools
12. Custom tools: declared on the agent as `{"type": "custom", "name", "description", "input_schema"}`. Claude does not run them. Your client receives an `agent.custom_tool_use` event, runs the code, and replies with `user.custom_tool_result` (fields `custom_tool_use_id`, `content`). New custom tool names cannot start with `mcp__` or `ant__` or match a built-in tool name (400 error). https://platform.claude.com/docs/en/managed-agents/tools and https://platform.claude.com/docs/en/managed-agents/migration
13. Session statuses: `idle` (waiting for input, including user messages or tool confirmations; new sessions without `initial_events` start idle), `running` (actively executing), `rescheduling` (transient error, retrying automatically), `terminated` (ended by unrecoverable error or archive). "A session that completes its work goes `idle`, not `terminated`." https://platform.claude.com/docs/en/managed-agents/session-operations
14. Stream events you will handle: `agent.message`, `agent.tool_use`, `agent.tool_result`, `agent.mcp_tool_use`, `agent.custom_tool_use`, `session.status_running`, `session.status_idle` (carries `stop_reason`), `session.status_rescheduled`, `session.status_terminated`, `session.error`, `session.usage`, `span.model_request_start/end`. Persisted events follow a `{domain}.{action}` naming convention. User events: `user.message`, `user.interrupt`, `user.custom_tool_result`, `user.tool_confirmation`. https://platform.claude.com/docs/en/managed-agents/reference
15. "A stream delivers only the events emitted after it opens, so open the stream before you send events to avoid a race condition." The agent is done with its turn when the stream shows `session.status_idle`; stop_reason types seen in docs: `end_turn`, `requires_action`, `budget_reached`. https://platform.claude.com/docs/en/managed-agents/events-and-streaming , https://platform.claude.com/docs/en/managed-agents/permission-policies , https://platform.claude.com/docs/en/managed-agents/budgets
16. Webhook event names differ from stream names, e.g. webhooks use `session.status_idled` rather than `session.status_idle`. https://platform.claude.com/docs/en/managed-agents/events-and-streaming
17. Permission policies apply to server-executed tools (agent toolset, MCP toolsets), not custom tools. `always_allow` = runs automatically; `always_ask` = session pauses for approval; `auto` = server evaluates each call (run, deny, or pause). Defaults: agent toolset `always_allow`, MCP toolsets `always_ask`. https://platform.claude.com/docs/en/managed-agents/permission-policies
18. Approval flow: a call that evaluates to `ask` pauses the session with `session.status_idle` whose `stop_reason.type` is `requires_action` and `stop_reason.event_ids` lists blocking events. Reply with `user.tool_confirmation` (`tool_use_id`, `result` = `"allow"` or `"deny"`, optional `deny_message`). Sending one for an event whose `evaluated_permission` is not `ask` returns a 400. https://platform.claude.com/docs/en/managed-agents/permission-policies
19. `auto` "is not a human checkpoint": a call judged safe runs before anyone sees it; use `always_ask` on tools where a person must review. Each `agent.tool_use` event carries `evaluated_permission` (`"allow"`, `"ask"`, `"deny"`). https://platform.claude.com/docs/en/managed-agents/permission-policies
20. MCP: declare servers on the agent in `mcp_servers` (e.g. `{"type": "url", "name": "github", "url": "..."}`) and add `{"type": "mcp_toolset", "mcp_server_name": "github"}` to `tools`. Managed Agents connects to remote MCP servers over an HTTP endpoint (streamable HTTP preferred; SSE falls back) or private servers through MCP tunnels (limited research preview). A server on the learner's laptop is therefore not reachable unless exposed at a URL. https://platform.claude.com/docs/en/managed-agents/reference and https://platform.claude.com/docs/en/managed-agents/overview
21. Pricing has two dimensions: tokens (normal model rates, caching applies, web search $10 per 1,000) and session runtime `$0.08 USD per session-hour`, metered only while status is `running` (not idle, rescheduling or terminated). No Batch API discount. Worked example in docs: 1-hour Opus 5.5 session, 50k in / 15k out = $0.58. https://platform.claude.com/docs/en/about-claude/pricing
22. Session budget (hard cap): pass `budget` at session creation: `{"type": "limit", "max_list_cost": {"amount": "125", "currency": "USD"}}`. `amount` is whole US cents as a string ("125" = $1.25; "25.00" rejected); only `USD`. Can only be set at creation. At the cap the session goes `idle` with `stop_reason` `budget_reached`; the in-flight request finishes so cost can land slightly past the cap. Only `user.tool_confirmation`, `user.tool_result`, `user.custom_tool_result`, `user.interrupt` are accepted at the cap; `user.message` returns 400. https://platform.claude.com/docs/en/managed-agents/budgets
23. Budget can be raised/lowered via `client.beta.sessions.update(session.id, budget=...)` (new cap must exceed consumed cost) or removed with `budget=None`; removal is one-way. Read spend from `session.usage.list_cost` and `usage.active_seconds`; `session.usage` event arrives just before idle. https://platform.claude.com/docs/en/managed-agents/budgets
24. Cleanup: `client.beta.sessions.archive(session.id)` stops new events and keeps history; `client.beta.sessions.delete(session.id)` is permanent (record, events, sandbox). A `running` session cannot be archived or deleted: send `user.interrupt` alone and wait for `idle`. Agents, environments, vaults are separate resources not removed by session deletion. https://platform.claude.com/docs/en/managed-agents/session-operations
25. Agent versioning: each update that changes the agent produces a new server-side version; sessions can pin `{"type": "agent", "id": agent.id, "version": agent.version}` to promote or roll back without a deploy. Only `tools` and `mcp_servers` can change on a session after creation; `model`, `system`, `skills` are fixed (use overrides at create time). https://platform.claude.com/docs/en/managed-agents/migration and https://platform.claude.com/docs/en/managed-agents/session-operations
26. Rate limits per organization: create endpoints 300 requests/minute; read endpoints (retrieve, list, stream) 1,200 requests/minute. https://platform.claude.com/docs/en/managed-agents/reference
27. Environment config example: `config={"type": "cloud", "networking": {"type": "limited", "allow_package_managers": True}}`. With `limited` networking, `allowed_hosts` also applies to web search/fetch; with no hosts listed they return nothing. https://platform.claude.com/docs/en/managed-agents/quickstart
28. Agent SDK side of the comparison (for the decision record): Agent SDK is "A library that runs the Claude Code binary" with built-in tools, permissions, sessions, hooks, subagents, MCP; its sessions are stored locally as files (see 6.3 brief). Managed Agents sessions are server-side. https://code.claude.com/docs/en/agent-sdk/overview

## 2. Setup facts

- Account: Claude Console account and API key. Managed Agents is "enabled by default for all API accounts". https://platform.claude.com/docs/en/managed-agents/overview and https://platform.claude.com/docs/en/managed-agents/quickstart
- Env var: `export ANTHROPIC_API_KEY="your-api-key-here"` (SDKs and CLI read it). Alternative: `ant auth login` after installing the CLI. https://platform.claude.com/docs/en/managed-agents/quickstart
- Install Python SDK: `pip install anthropic` (Managed Agents is under `client.beta.*`). The Agent SDK for the comparison: `pip install claude-agent-sdk`. https://platform.claude.com/docs/en/managed-agents/quickstart ; https://pypi.org/project/claude-agent-sdk/
- Optional CLI: macOS `brew install anthropics/tap/ant`; Go `go install github.com/anthropics/anthropic-cli/v2/cmd/ant@latest`. https://platform.claude.com/docs/en/managed-agents/quickstart
- Model ID for the course: `claude-sonnet-5-5` is on the supported-models list. Price $2 in / $10 out per MTok; cache hit $0.10. Other listed IDs include `claude-opus-5-5`, `claude-haiku-5-5`, `claude-haiku-4-5-20251001`. https://platform.claude.com/docs/en/managed-agents/overview ; https://platform.claude.com/docs/en/about-claude/pricing
- Cost warning (TOPICS note): runs bill tokens plus $0.08 per running session-hour. Set a `budget` on every session. Sessions persist until deleted, so delete them at the end. https://platform.claude.com/docs/en/about-claude/pricing ; https://platform.claude.com/docs/en/managed-agents/budgets
- Not eligible for ZDR/HIPAA, so use only synthetic ticket data. https://platform.claude.com/docs/en/managed-agents/overview
- Free tier: "New users receive free credits to test the API." https://platform.claude.com/docs/en/about-claude/pricing
- No local sandbox route found for hosted Managed Agents; self-hosted sandbox/service exists but pricing is by contacting Anthropic (see Could not verify).

## 3. Reference code

### A. Agent SDK versus Managed Agents, the "After" side with a custom tool (Python)
Source: https://platform.claude.com/docs/en/managed-agents/migration (section "From the Claude Agent SDK", code comparison)

```python
from anthropic import Anthropic

client = Anthropic()

agent = client.beta.agents.create(
    name="weather-agent",
    model="claude-opus-5-5",
    system="You are a concise weather assistant.",
    tools=[
        {
            "type": "custom",
            "name": "get_weather",
            "description": "Get the current weather for a city.",
            "input_schema": {
                "type": "object",
                "properties": {"city": {"type": "string"}},
                "required": ["city"],
            },
        }
    ],
)
environment = client.beta.environments.create(
    name="weather-env",
    config={
        "type": "cloud",
        "networking": {"type": "limited", "allow_package_managers": True},
    },
)

session = client.beta.sessions.create(
    agent={"type": "agent", "id": agent.id, "version": agent.version},
    environment_id=environment.id,
)


def get_weather(city: str) -> str:
    return f"{city}: 18°C, clear"


with client.beta.sessions.events.stream(session.id) as stream:
    client.beta.sessions.events.send(
        session.id,
        events=[
            {
                "type": "user.message",
                "content": [{"type": "text", "text": "What's the weather in Tokyo?"}],
            }
        ],
    )
    for event in stream:
        match event.type:
            case "agent.message":
                print(
                    "".join(
                        block.text for block in event.content if block.type == "text"
                    )
                )
            case "agent.custom_tool_use":
                result = get_weather(**event.input)
                client.beta.sessions.events.send(
                    session.id,
                    events=[
                        {
                            "type": "user.custom_tool_result",
                            "custom_tool_use_id": event.id,
                            "content": [{"type": "text", "text": result}],
                        }
                    ],
                )
            case "session.status_idle":
                if event.stop_reason and event.stop_reason.type == "end_turn":
                    break
```
Changes: Unchanged (copied exactly). Lesson writers should swap `claude-opus-5-5` to `claude-sonnet-5-5` and `get_weather` to a triage tool; that is a lesson change, not part of this copy.

### B. Session with a hard budget (Python)
Source: https://platform.claude.com/docs/en/managed-agents/budgets

```python
session = client.beta.sessions.create(
    agent=agent.id,
    environment_id=environment.id,
    budget={
        "type": "limit",
        "max_list_cost": {"amount": "125", "currency": "USD"},
    },
)
print(session.id, session.budget.max_list_cost.amount)  # sesn_01... 125
```
Changes: Unchanged.

### C. Pause for approval on bash, then allow (Python)
Sources: https://platform.claude.com/docs/en/managed-agents/permission-policies (tools config and confirmation reply, combined from two separate snippets)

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
Changes: none to the code text; the two snippets are shown together. The IDs are the docs' placeholders; use real IDs from `stop_reason.event_ids`.

## 4. Versions (checked 2026-11-26)

- Beta header: `managed-agents-2026-04-01`. https://platform.claude.com/docs/en/managed-agents/overview
- `anthropic-version` header shown in curl examples: `2026-10-21`. https://platform.claude.com/docs/en/managed-agents/quickstart
- Toolset type string: `agent_toolset_20260401`. https://platform.claude.com/docs/en/managed-agents/tools
- Python `anthropic` package: 2.14.0, released 2026-11-24. https://pypi.org/project/anthropic/
- Python `claude-agent-sdk`: 0.2.189, released 2026-11-25. https://pypi.org/project/claude-agent-sdk/
- `ant` CLI: VERSION=2.14.0 in the quickstart's Linux install snippet. https://platform.claude.com/docs/en/managed-agents/quickstart
- Status of Managed Agents: beta on Claude API, Claude Platform on AWS, Claude Models on Google Cloud (Anthropic managed). https://platform.claude.com/docs/en/managed-agents/overview

## 5. Resources

| Title | URL | Covers | Prereqs | Time | Rating |
|---|---|---|---|---|---|
| Claude Managed Agents overview | https://platform.claude.com/docs/en/managed-agents/overview | Concepts, when to use, beta, ZDR/HIPAA, availability | 6.5 | 15 min | Essential |
| Managed Agents quickstart | https://platform.claude.com/docs/en/managed-agents/quickstart | Create agent, environment, session, stream | API key | 30 min | Essential |
| Migration (Messages API loop and Agent SDK) | https://platform.claude.com/docs/en/managed-agents/migration | SDK-to-Managed-Agents mapping table and code comparison | 6.1, 6.3 | 25 min | Essential |
| Agent SDK overview (compare surfaces table) | https://code.claude.com/docs/en/agent-sdk/overview | Official surface chooser: Agent SDK, CLI, Client SDK, Managed Agents | none | 10 min | Essential |
| Session budgets + Pricing (Managed Agents section) | https://platform.claude.com/docs/en/managed-agents/budgets and https://platform.claude.com/docs/en/about-claude/pricing | Hard spend cap, runtime rate, worked cost example | none | 20 min | Essential |
| Permission policies; Tools; Events reference | https://platform.claude.com/docs/en/managed-agents/permission-policies , .../tools , .../reference | Approval flow, tool names, event catalogue, rate limits | quickstart | 40 min | Optional |

## 6. Maturity

Emerging. The docs label Managed Agents "beta"; every endpoint needs a dated beta header, and the overview says "Anthropic might refine behaviors between releases." Some sub-features (MCP tunnels, dreaming) are in a narrower research preview. The choice-of-surface reasoning (who runs the loop, state, cost, data rules) is Established; the specific API is not.

## 7. Team advice, not from the docs

- Teach the decision record around criteria the docs support (who runs the loop, where state lives, data-retention eligibility, cost model, MCP reachability, approval model) and tell learners to re-check them against current docs when they apply the record.
- Use the starter triage task with one custom tool backed by in-memory fake tickets, so no local MCP server needs exposing. State plainly that the Lab 5 MCP server can only be used if the learner has hosted it at a reachable URL; skip that part otherwise.
- Always put a small budget (e.g. "50" cents) on every learner session, and have them run archive or delete in a `finally` block.
- Compare the two runs on the same input: cost (SDK `total_cost_usd` vs Managed `usage.list_cost`), wall time, number of steps, where state lives, what the learner had to write. Do not claim either is better in general.
- Suggest a decision-record format: context, options, criteria, decision, consequences, "revisit when" (beta status ends, pricing changes).

## 8. Could not verify

- Memory store header `agent-memory-2026-07-22`: only in a search-result summary; no page opened.
- Page for creating sessions with `initial_events` and agent overrides (`/managed-agents/sessions`), agent-setup, environments, vaults, webhooks, scheduled deployments, self-hosted pages: not opened.
- Exact `stop_reason` value list for `session.status_idle`: only `end_turn`, `requires_action`, `budget_reached` seen; full list not confirmed. Event-stream page was saved to disk and only its first part was read.
- Pricing for self-hosted Managed Agents: the pricing page says to contact the Anthropic account team.
- Whether the learner's account has free credits left; no check possible.
- Existing 6.1 to 6.6 lesson text and the Lab 6 starter were not read for naming; use TOPICS.md and the 6.3 brief.
