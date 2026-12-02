# Resources 6.6: Multi-agent orchestration: a lead agent with workers, handoffs, parallel work

Researched 2026-11-25. Pages opened in this run: the SDK subagents page, the Claude Code subagents page (first 100,000 of 114,792 characters), the Python SDK reference (first 100,000 of 165,705 characters), PyPI, and Anthropic's multi-agent research system article. Terms (decision record from 6.5, hook names from 6.2) are aligned with the existing 6.2 and 6.5 lessons.

## 1. Key facts

1. Subagents are "separate agent instances that your main agent can spawn to handle focused subtasks." Use them to isolate context, run analyses in parallel and apply specialized instructions. https://code.claude.com/docs/en/agent-sdk/subagents
2. Three ways to create subagents: programmatically with the `agents` parameter of `query()` options (recommended for SDK apps), as markdown files in `.claude/agents/`, or the built-in `general-purpose` subagent Claude can call without any definition. Programmatic agents take precedence over filesystem agents with the same name. https://code.claude.com/docs/en/agent-sdk/subagents
3. Claude invokes a subagent through the `Agent` tool (the docs' examples all list `"Agent"` in `allowed_tools`). Listing it is NOT required: the permissions page (opened 2026-12-01) says "Calls that need no approval in `default` mode run whether or not you list them. These include read-only Bash commands, tools like `Agent` that don't ask before running, and file reads inside your working directories." In `dontAsk` mode, "Calls that need no approval in `default` mode also run as normal, such as file reads inside your working directories and calls to `Agent`." To block delegation, use `disallowed_tools=["Agent"]`; to block only forks, `disallowed_tools=["Agent(fork)"]` (fact 36). https://code.claude.com/docs/en/agent-sdk/permissions and https://code.claude.com/docs/en/agent-sdk/subagents
4. Python field: `agents: dict[str, AgentDefinition] | None = None` on `ClaudeAgentOptions`. The dict key is the subagent name. https://code.claude.com/docs/en/agent-sdk/python
5. `AgentDefinition` fields: `description` (required, "when to use this agent"), `prompt` (required, the subagent's system prompt), `tools` (allowed tool names; omit to inherit every tool available to subagents; listing a tool does not pre-approve it), `disallowedTools`, `model`, `skills`, `memory`, `mcpServers`, `initialPrompt`, `maxTurns`, `background`, `effort`, `permissionMode`. https://code.claude.com/docs/en/agent-sdk/subagents and https://code.claude.com/docs/en/agent-sdk/python
6. In Python, `AgentDefinition` fields such as `disallowedTools`, `mcpServers`, `maxTurns`, `permissionMode` keep camelCase; passing a snake_case keyword raises a `TypeError`. Top-level `ClaudeAgentOptions` fields stay snake_case. https://code.claude.com/docs/en/agent-sdk/python
7. `description` is what Claude uses to pick a worker automatically. To force one, name it in the prompt: "Use the code-reviewer agent to check the authentication module". If Claude does the work itself instead of delegating, use explicit prompting and a clearer description. https://code.claude.com/docs/en/agent-sdk/subagents
8. Context isolation: a non-fork subagent starts fresh. "The only content you pass from parent to subagent is the Agent tool's prompt string, so include any file paths, error messages, or decisions the subagent needs directly in that prompt." Intermediate tool calls stay in the subagent; only its final message returns to the parent. https://code.claude.com/docs/en/agent-sdk/subagents
9. Subagent receives: its own `AgentDefinition.prompt` plus the Agent tool's prompt, project CLAUDE.md (via `settingSources`), and its tool definitions. It does not receive: the parent's conversation history or tool results, the parent's system prompt, or preloaded skill content unless listed in `skills`. https://code.claude.com/docs/en/agent-sdk/subagents
10. The parent "may summarize" the subagent's final report. To keep it verbatim, say so in the main prompt or system prompt. https://code.claude.com/docs/en/agent-sdk/subagents
11. Parallelism: "multiple subagents can run concurrently, so independent subtasks finish in the time of the slowest one rather than the sum of all of them." https://code.claude.com/docs/en/agent-sdk/subagents
12. By default a spawned subagent runs in the background: the Agent tool result has `status: "async_launched"` and the report arrives in a later turn. Claude waits (`status: "completed"`) when its next action needs the report. To choose yourself: ask in the prompt ("run the test-runner agent and wait for it"), or "In the definition: set `background` to `true` to keep that agent in the background" (AgentDefinition field: "Run this agent as a non-blocking background task when invoked"). So `background: true` forces background running; it does not make the lead wait. https://code.claude.com/docs/en/agent-sdk/subagents
13. Tool restriction: read-only worker uses `tools=["Read", "Grep", "Glob"]`; test worker `["Bash", "Read", "Grep"]`; code modification `["Read", "Edit", "Write", "Grep", "Glob"]`. https://code.claude.com/docs/en/agent-sdk/subagents
14. Tools removed from every subagent even if listed in `tools`: `AskUserQuestion`, `EndConversation`, `EnterPlanMode`, `ExitPlanMode` (unless `permissionMode` is `plan`), `propose_skills`, `ScheduleWakeup`, `WaitForMcpServers`, `Workflow`, and `Agent` at the depth limit. https://code.claude.com/docs/en/sub-agents
15. Model choice per worker: `model` accepts an alias (`sonnet`, `opus`, `haiku`, `fable`), a full model ID (docs example: `claude-opus-5-5`, `claude-sonnet-5`) or `inherit`. Order of precedence: per-invocation `model` parameter, definition `model`, env `CLAUDE_CODE_SUBAGENT_MODEL`, then the main conversation's model. https://code.claude.com/docs/en/sub-agents
16. Detecting a handoff: look for `tool_use` blocks whose `name` is `"Agent"` (older versions and the `system:init` tools list use `"Task"`; match both). `block.input.get('subagent_type')` names the worker. Messages produced inside a subagent carry `parent_tool_use_id`. https://code.claude.com/docs/en/agent-sdk/subagents
17. Nesting: by default a subagent can spawn subagents up to 3 layers deep. `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` stops subagents spawning their own. At the limit the subagent does the work itself. https://code.claude.com/docs/en/agent-sdk/subagents and https://code.claude.com/docs/en/sub-agents
18. Concurrency cap: default 20 running subagents (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`). Past it the Agent tool returns `Concurrent subagent limit reached` and refuses the spawn "until the running count drops below the limit"; sessions with ultracode active are never refused (agent-sdk/subagents page). The sub-agents page, section "Concurrent subagent limit" (re-opened 2026-12-01), adds: "spawning another with the Agent tool fails with `Concurrent subagent limit reached`, and the error tells Claude not to retry. Spawning succeeds again when the running count drops below the limit." The "do not retry" wording is on the sub-agents page only, not on the SDK subagents page. https://code.claude.com/docs/en/agent-sdk/subagents and https://code.claude.com/docs/en/sub-agents
19. Spend cap: `max_budget_usd` counts subagent requests too. At the cap Claude Code refuses to spawn more subagents (`Budget limit reached`), stops running background subagents, and ends the query with subtype `error_max_budget_usd`. A single-shot `query()` then raises, so wrap it in try/except. Default is no limit. https://code.claude.com/docs/en/agent-sdk/subagents
20. Worker turn limit: `maxTurns` on the definition. When reached, the output is returned marked as partial (needs Claude Code v2.1.246+) and the subagent can be resumed. https://code.claude.com/docs/en/agent-sdk/subagents
21. Worker failure by API error: foreground subagent that already produced text returns that partial output with a note it "was cut off and didn't finish"; one that produced nothing (or only tool calls) fails with `Agent terminated early due to an API error` plus detail. Background: marked failed, and the message to Claude names the error and includes the last output. A final-message API error is never delivered as the worker's normal result. https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/agent-sdk/subagents
22. After the API error clears, ask Claude to retry the task or resume the subagent. Resume: capture `session_id` from the first query, parse `agentId: <id>` from the Agent tool result text, then pass `resume=session_id` in a second `query()` with the same `agents` and put the agent ID in the prompt. A resumed subagent keeps its full history. https://code.claude.com/docs/en/agent-sdk/subagents
23. Background task messages (Python): `TaskStartedMessage`, `TaskProgressMessage`, `TaskNotificationMessage` (all `SystemMessage` subclasses). `TaskNotificationMessage.status` is `"completed"`, `"failed"` or `"stopped"`; it also has `task_id`, `output_file`, `summary`. `TaskProgressMessage.usage` is a `TaskUsage` with `total_tokens`, `tool_uses`, `duration_ms`. https://code.claude.com/docs/en/agent-sdk/python
24. `ResultMessage` carries `subtype`, `is_error`, `num_turns`, `total_cost_usd` (may be `None`), `result`, `permission_denials`, `errors`, `api_error_status`, `terminal_reason`, `session_id`, `model_usage`. https://code.claude.com/docs/en/agent-sdk/python
25. Anthropic's research system uses an "orchestrator-worker pattern, where a lead agent coordinates the process" and delegates to subagents in parallel; subagents return condensed findings. https://www.anthropic.com/engineering/multi-agent-research-system
26. Contract for a worker task brief, per Anthropic: "Each subagent needs an objective, an output format, guidance on the tools and sources to use, and clear task boundaries." Vague briefs ("research the semiconductor shortage") caused duplicated work or misread tasks. https://www.anthropic.com/engineering/multi-agent-research-system
27. Cost and fit, per Anthropic: agents use about 4x more tokens than chat, multi-agent systems about 15x. Poor fit: tasks needing all agents to share the same context, or with many inter-agent dependencies; coding has fewer parallelizable subtasks than research. https://www.anthropic.com/engineering/multi-agent-research-system
28. Failure practice, per Anthropic: errors compound in stateful agents, so use "deterministic safeguards like retry logic and regular checkpoints", resume from the point of failure, and tell the agent when a tool is failing so it can adapt. Their lead launched 3-5 subagents in parallel; this and parallel tool use cut research time by up to 90% for complex queries. https://www.anthropic.com/engineering/multi-agent-research-system
29. Dynamic agent definitions: a factory function can return an `AgentDefinition` at query time (e.g. `model="opus" if is_strict else "sonnet"`). https://code.claude.com/docs/en/agent-sdk/subagents
30. For dozens to hundreds of agents the docs point to the `Workflow` tool (TypeScript SDK v0.3.149+), not turn-by-turn subagents. https://code.claude.com/docs/en/agent-sdk/subagents

### 1.A Handoff (transfer of control) versus delegate-and-return (added 2026-11, deepening)

31. Claude Agent SDK subagents are delegate-and-return: "Subagents report results back to the main agent"; the parent gets the final message only, and "Subagents report results back to the conversation that spawned them". The Agent SDK has no swarm-style transfer-of-control primitive on the pages read. https://code.claude.com/docs/en/agent-teams.md and https://code.claude.com/docs/en/agents.md
32. Transfer-of-control handoffs exist in another vendor's SDK (OpenAI Agents SDK, maintainer docs, used here only as a contrast): "Handoffs allow an agent to delegate tasks to another agent"; to the model each handoff is a tool, default name `transfer_to_<agent_name>` (for example `transfer_to_refund_agent`). The `handoff()` helper "always transfers control to the specific `agent` you passed in", so the receiving agent now owns the conversation. https://openai.github.io/openai-agents-python/handoffs/
33. `handoff()` parameters (OpenAI Agents SDK): `agent`, `tool_name_override`, `tool_description_override`, `on_handoff` (callback when invoked), `input_type` (schema for handoff tool-call arguments, passed to `on_handoff`), `input_filter` (filters history the next agent sees; receives `HandoffInputData` and "must return a new `HandoffInputData`"), `is_enabled`, `nest_handoff_history`. By default the new agent sees the full prior conversation. https://openai.github.io/openai-agents-python/handoffs/
34. The same page contrasts the two: for structured input to a nested specialist "without transferring the conversation", use `Agent.as_tool(parameters=...)` instead of a handoff. This is the OpenAI equivalent of delegate-and-return. https://openai.github.io/openai-agents-python/handoffs/
35. Peer-to-peer inside Claude Code is agent teams (experimental, off by default; enable with `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`): "Teammates message each other directly", versus subagents which "Return a result to the caller". Agent teams are not available from the SDK: "In non-interactive mode with the `-p` flag, including Agent SDK sessions, Claude doesn't spawn teammates, and a subagent that Claude names runs as an ordinary subagent". https://code.claude.com/docs/en/agent-teams.md
36. Named SDK subagents can message each other: a subagent with the `SendMessage` tool "starts with a list of the other named agents running in the session"; Claude resumes a subagent via `SendMessage` with the agent's ID or name in `to`. A fork (`subagent_type: "fork"`, from Claude Code v2.1.302) copies the conversation so far; deny it with `disallowed_tools=["Agent(fork)"]`. https://code.claude.com/docs/en/agent-sdk/subagents and https://code.claude.com/docs/en/sub-agents
37. Selection guide from Anthropic's docs: "Who coordinates the work?" Claude inside one conversation (subagents); Claude planning and supervising peers (agent teams); a script (dynamic workflows). "Do the workers need to talk to each other?" subagents only report back. https://code.claude.com/docs/en/agents.md

### 1.B Shared state patterns (added 2026-11, deepening)

38. Anthropic's research system: subagents "store their work in external systems, then pass lightweight references back to the coordinator", reducing "token overhead from copying large outputs"; the lead saves its plan "to Memory to persist the context" because context beyond 200,000 tokens gets truncated; for long runs agents can "spawn fresh subagents with clean contexts". https://www.anthropic.com/engineering/multi-agent-research-system
39. Agent teams use a shared task list plus a mailbox. Tasks have three states: pending, in progress, completed; a task can depend on others and shows as blocked. "Task claiming uses file locking to prevent race conditions". Each agent's mailbox is a JSON file at `~/.claude/teams/{team-name}/inboxes/{agent-name}.json`; the task list lives in `~/.claude/tasks/{team-name}/`. https://code.claude.com/docs/en/agent-teams.md
40. Shared-file hazard stated by the docs: "Two teammates editing the same file leads to overwrites. Break the work so each teammate owns a different set of files." For subagents, `isolation: worktree` in the frontmatter runs the subagent "in a temporary git worktree, giving it an isolated copy of the repository"; the copy "branches from your default branch rather than the parent session's HEAD". Agent teams do not isolate teammates in worktrees. https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/agents.md
41. In dynamic workflows the intermediate results live in script variables, not in Claude's context ("Where intermediate results live: Script variables"), versus subagents where results live in Claude's context window. https://code.claude.com/docs/en/workflows.md
42. The docs name no "blackboard" pattern. Only the mechanisms above (external memory references, task list, mailbox, script variables, shared filesystem with ownership partitioning) are documented. See section 7 for the blackboard framing, which is judgement.

### 1.C Conflict resolution and synthesis when workers disagree (added 2026-11, deepening)

43. Anthropic's research article describes one synthesis step: the CitationAgent, to which the system "passes all findings" so claims are attributed to sources. It gives no method for resolving conflicting subagent findings (checked by reading the evaluation, state and synthesis passages). https://www.anthropic.com/engineering/multi-agent-research-system
44. Sub-agents docs on synthesis: after parallel research "Each subagent explores its area independently, then Claude synthesizes the findings." Warning: "Running many subagents that each return detailed results can consume significant context". https://code.claude.com/docs/en/sub-agents
45. Sequential chaining: "Each subagent completes its task and returns results to Claude, which then passes relevant context to the next subagent" (example: code-reviewer finds issues, then optimizer fixes them). https://code.claude.com/docs/en/sub-agents
46. Documented disagreement mechanisms: (a) Anthropic building-blocks "Voting: Running the same task multiple times to get diverse outputs" and "Sectioning", outputs "aggregated programmatically" https://www.anthropic.com/engineering/building-effective-agents ; (b) agent teams "Investigate with competing hypotheses": teammates "talk to each other to try to disprove each other's theories", because "sequential investigation suffers from anchoring" https://code.claude.com/docs/en/agent-teams.md ; (c) workflows can "have independent agents adversarially review each other's findings before they're reported" and the bundled `/deep-research` "votes on each claim" and filters claims that "didn't survive cross-checking"; a claim the verifiers could not check (rate limit, API error) is listed "as unverified instead of counting it as refuted" https://code.claude.com/docs/en/workflows.md
47. Orchestrator-workers definition: "a central LLM dynamically breaks down tasks, delegates them to worker LLMs, and synthesizes their results"; "subtasks aren't pre-defined, but determined by the orchestrator". https://www.anthropic.com/engineering/building-effective-agents

### 1.D Evaluating multi-agent systems (added 2026-11, deepening)

48. From Anthropic's research system: start with "about 20 queries representing real usage patterns" and test small right away; "a single LLM call with a single prompt outputting scores from 0.0-1.0 and a pass-fail grade" was the most consistent LLM judge; "Instead of judging whether the agent followed a specific process, evaluate whether it achieved the correct final state", with "discrete checkpoints" for complex workflows; "People testing agents find edge cases that evals miss." https://www.anthropic.com/engineering/multi-agent-research-system
49. Same article: "small changes to the lead agent can unpredictably change how subagents behave", and early runs "duplicated work" when tasks were not clearly divided, so evaluate the lead's task division as well as the final answer. https://www.anthropic.com/engineering/multi-agent-research-system
50. Which SDK fields support trajectory-level checks: tool_use blocks named `Agent` with `input.subagent_type`, `parent_tool_use_id` on messages from inside a subagent, `ResultMessage.num_turns`, `subtype`, `model_usage` (see facts 16, 24, 52). Whole-agent grading (9.x) is covered in module 9; this brief gives only the signals. https://code.claude.com/docs/en/agent-sdk/subagents and https://code.claude.com/docs/en/agent-sdk/cost-tracking
51. Anthropic on cost in evaluation: tracing let the team "diagnose why agents failed"; they monitor "agent decision patterns and interaction structures" but not "the contents of individual conversations", for user privacy. https://www.anthropic.com/engineering/multi-agent-research-system

### 1.E Per-worker cost attribution, timeouts, retry and idempotency (added 2026-11, deepening)

52. Which result fields count subagents: `usage` EXCLUDES subagents ("Counts only the top-level agent loop"); `total_cost_usd` INCLUDES them; `modelUsage` / `model_usage` INCLUDES them, split by model. "Use `modelUsage`, or `model_usage` in Python, for whole-tree token accounting; the `usage` field undercounts as soon as nesting occurs." https://code.claude.com/docs/en/agent-sdk/cost-tracking
53. The SDK gives no per-subagent dollar field on `ResultMessage`. Per-step usage: Python `AssistantMessage.usage` and `AssistantMessage.message_id`; parallel tool calls in one turn share one message id, so deduplicate by id. Per-step `output_tokens` is "a placeholder"; read output tokens from the result message. Filter subagent messages with `parent_tool_use_id`. https://code.claude.com/docs/en/agent-sdk/cost-tracking
54. `total_cost_usd` is "a client-side estimate, not authoritative billing data"; "Don't bill end users or trigger financial decisions from these fields." Success and error results both carry it; `error_max_budget_usd` results leave the final response out of `usage` but include it in `total_cost_usd` and `model_usage`. https://code.claude.com/docs/en/agent-sdk/cost-tracking
55. Backend attribution via OpenTelemetry metrics: `claude_code.token.usage` and `claude_code.cost.usage` carry `query_source` (`"main"`, `"subagent"`, `"auxiliary"`, `"plugin_model_complete"`, `"plugin_model_classify"`) and `agent.name`; user-defined agent names are replaced with `"custom"` unless `OTEL_LOG_TOOL_DETAILS=1`. https://code.claude.com/docs/en/monitoring-usage.md and https://code.claude.com/docs/en/agent-sdk/observability
56. Timeouts available: `maxTurns` on the definition (partial output, resumable). For dynamic-workflow agents only (section "When an agent stalls and restarts"): a stalled workflow agent, "An agent whose output stops arriving for long enough starts over from the same prompt", at most five restarts (the sixth attempt failing fails the `agent()` call), tuned per call by `stallMs` or globally by `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS`. For ordinary subagents (the lesson's workers), the only documented part is that the env var "also applies to subagents outside workflows"; the page does not say ordinary subagents restart from the same prompt or are capped at five restarts, and that is not documented on the pages read (the tail of the sub-agents page, from character 100,000 onward, was read on 2026-12-01 and has no stall or restart text for ordinary subagents). The docs read give no per-subagent wall-clock timeout field in `AgentDefinition`. https://code.claude.com/docs/en/workflows.md and https://code.claude.com/docs/en/agent-sdk/subagents
57. Retry facts: the concurrency error (per the sub-agents page) "tells Claude not to retry", and per the SDK subagents page the spawn is refused until the running count drops below the limit; an API error at the end of a subagent is never delivered as its normal result; a foreground subagent with partial text returns it with a "cut off" note; a foreground one with none fails with `Agent terminated early due to an API error`; a background one is marked failed with the last output included; a report may open with `⚠ This agent switched to <model> because its earlier model could not be used.` when it finished on a fallback model. https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/agent-sdk/subagents
58. Resume keeps work: a resumed subagent "retains its full conversation history, including all previous tool calls, results, and reasoning" (subagents page). For dynamic-workflow agents only: "Files the stalled attempt already changed stay changed, and the tokens it spent stay in the run's total", and the new attempt "starts without the stalled attempt's transcript", so a workflow restart can repeat side effects. That "stay changed" statement is made only for workflow agents. For ordinary subagents neither page says a resume or retry repeats side effects; that a retried or resumed ordinary worker may repeat a write is the content team's inference (section 7). The docs read state no idempotency guarantee for tool side effects. https://code.claude.com/docs/en/agent-sdk/subagents and https://code.claude.com/docs/en/workflows.md
59. Anthropic: errors compound in stateful agents; use "deterministic safeguards like retry logic and regular checkpoints" (see fact 28) and rainbow deployments "to avoid disrupting running agents" while shifting traffic from old to new versions. https://www.anthropic.com/engineering/multi-agent-research-system
60. SubagentStart and SubagentStop hooks (matcher is the agent's frontmatter `name`, or `my-plugin:db-agent` for plugin subagents) run when a subagent begins or completes; the doc's example uses `./scripts/setup-db-connection.sh` and `./scripts/cleanup-db-connection.sh`. Use them for per-worker logging or setup and cleanup. https://code.claude.com/docs/en/sub-agents

### 1.F OpenTelemetry for subagent trees (added 2026-11, deepening)

61. The SDK emits no telemetry itself: it "runs the Claude Code CLI as a child process"; the CLI exports "directly to your collector". Three signals: metrics (`OTEL_METRICS_EXPORTER`), log events (`OTEL_LOGS_EXPORTER`), traces (`OTEL_TRACES_EXPORTER` plus `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`). Telemetry is off until `CLAUDE_CODE_ENABLE_TELEMETRY=1` and an exporter are set. https://code.claude.com/docs/en/agent-sdk/observability
62. Span names: `claude_code.interaction` (one turn), `claude_code.llm_request`, `claude_code.tool` (children `claude_code.tool.blocked_on_user` and `claude_code.tool.execution`), `claude_code.hook` (needs `ENABLE_BETA_TRACING_DETAILED=1` and `BETA_TRACING_ENDPOINT`). "Tracing is in beta. Span names and attributes may change between releases." https://code.claude.com/docs/en/agent-sdk/observability
63. Subagent nesting: "When the agent spawns a subagent through the Agent tool, the subagent's `llm_request` and `tool` spans nest under the parent agent's `claude_code.tool` span, so the full delegation chain appears as one trace." Spans and events carry `agent_id` and `parent_agent_id` (Claude Code v2.1.310+; absent on main session), and `claude_code.tool` has `subagent_type` when `OTEL_LOG_TOOL_DETAILS=1`. https://code.claude.com/docs/en/agent-sdk/observability and https://code.claude.com/docs/en/monitoring-usage.md
64. Link to your app's trace: with an active OTel span in your app, the SDK injects `TRACEPARENT` and `TRACESTATE` into the child process so `claude_code.interaction` becomes a child of your span. Auto-injection is skipped if you set `TRACEPARENT` in `options.env`. Only Agent SDK and `claude -p` runs honor inbound `TRACEPARENT`. Spans also carry `session.id`. https://code.claude.com/docs/en/agent-sdk/observability
65. Config quirks: Python `env` merges into the inherited environment, TypeScript `env` replaces it (spread `process.env`). Do not use the `console` exporter (stdout is the SDK message channel). Export errors fail silently unless `CLAUDE_CODE_OTEL_DIAG_STDERR=1` (v2.1.179+) and the `stderr` callback are used. Defaults: metrics every 60 s, traces and logs every 5 s; set `OTEL_METRIC_EXPORT_INTERVAL`, `OTEL_LOGS_EXPORT_INTERVAL`, `OTEL_TRACES_EXPORT_INTERVAL` to `1000` for short runs. https://code.claude.com/docs/en/agent-sdk/observability
66. Tag and audit: `OTEL_SERVICE_NAME` (default `claude-code`), `OTEL_RESOURCE_ATTRIBUTES` (for example `enduser.id=...,tenant.id=...`, percent-encode values). Events `tool_decision`, `tool_result`, `mcp_server_connection`, `permission_mode_changed` export as log records prefixed `claude_code.`. Content is opt-in only: `OTEL_LOG_USER_PROMPTS=1`, `OTEL_LOG_TOOL_DETAILS=1`, `OTEL_LOG_TOOL_CONTENT=1`, `OTEL_LOG_RAW_API_BODIES`. https://code.claude.com/docs/en/agent-sdk/observability

### 1.G Workflow tool and dynamic workflows (added 2026-11, deepening)

67. A dynamic workflow is "a JavaScript script that orchestrates many subagents at once. Claude writes the script for the task you describe, and a runtime executes it in the background". Difference from subagents: "who holds the plan"; with a workflow "the script holds the loop, the branching, and the intermediate results itself, so Claude's context holds only the final answer". https://code.claude.com/docs/en/workflows.md
68. Script API: `export const meta = { name, description }` as first statement, then `agent(prompt, options)` (spawn one subagent), `pipeline(items, fn)` (one per item), `parallel(...)` (run set at once, wait for all), `phase()`, `log()`, global `args`. `agent()` accepts `schema` (subagent returns JSON matching it; contradictory schemas fail before start; output failing validation after five attempts fails the call, tune with `MAX_STRUCTURED_OUTPUT_RETRIES`), `label`, `stallMs`. https://code.claude.com/docs/en/workflows.md
69. Failure behaviour: an `agent()` call resolves to `null` if stopped or on an unrecoverable API error; `pipeline()` keeps each `null`, hence `.filter(Boolean)`. Inside `parallel()` or `pipeline()` a failed agent gives `null` and the run carries on; awaited directly the run ends with the error. Error strings: `agent stalled on all 6 attempts`, `agent lost its reply on all 6 attempts`, `agent abandoned after 6 attempts`. https://code.claude.com/docs/en/workflows.md
70. Limits: up to 16 concurrent agents by default, "fewer when Claude Code has fewer CPUs available, including inside a CPU-limited container" (`CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS`, 1 to 256, v2.1.269+); 4,096 items per `parallel()` or `pipeline()`; 1,000 agents per run; no mid-run user input; no `import()`; `Date.now()`, `Math.random()` and no-argument `new Date()` throw so a relaunch repeats the same calls. A `Large workflow` warning shows above 25 agents or 1.5 million projected tokens (advisory only). https://code.claude.com/docs/en/workflows.md
71. Resume: the runtime tracks each agent's result; relaunch replays in start order. Completed agents return saved results until the first whose prompt differs; a Failed agent reruns and so does every agent started after it. The workflows page says the run continues only "when Claude relaunches it with a `Workflow` call". The TypeScript reference (Tool Input Types, opened 2026-12-01) defines `type WorkflowInput = { script?: string; name?: string; scriptPath?: string; args?: unknown; resumeFromRunId?: string; title?: string; description?: string }` (at least one of `script`, `name`, `scriptPath` required; `title` and `description` ignored because the script's `meta` block sets them). `resumeFromRunId` is the "Run ID of a prior `Workflow` invocation to resume"; completed `agent()` calls with unchanged inputs usually return cached results and the rest run live; same session only; the output field `runId` is the value to pass. Relaunch of unavailable results fails with `nothing to resume`. https://code.claude.com/docs/en/workflows.md and https://code.claude.com/docs/en/agent-sdk/typescript.md
72. Using it from the SDK: include `Workflow` in `allowedTools` to auto-approve; the tool is in TypeScript Agent SDK v0.3.149+. In `claude -p` and the SDK there is no prompt: add `Workflow` or `Workflow(<name>)` to allow rules, or use auto/bypass mode, a `PreToolUse` hook returning `"allow"`, `--permission-prompt-tool`, or a `canUseTool` callback. The `ultracode` keyword does not start a workflow from `-p` or an unstamped SDK prompt. Disable with `"disableWorkflows": true` or `CLAUDE_CODE_DISABLE_WORKFLOWS=1`. https://code.claude.com/docs/en/agent-sdk/subagents and https://code.claude.com/docs/en/workflows.md
73. Workflows share prompt cache across agents with identical model, effort, agent type, tools, schema and working directory; matching agents started together are held up to `CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS` (default 5000) so they read the first agent's cache. Workflow agents' cache TTL is 5 minutes unless `subagentPromptCacheTtl` is `1h`. Workflow runs are file-based: scripts save to `.claude/workflows/` or `~/.claude/workflows/`. https://code.claude.com/docs/en/workflows.md
74. Python SDK support: the `Workflow` tool docs list TypeScript only; the Python SDK reference was not searched for it. Treat Python as unsupported until verified (see section 8). https://code.claude.com/docs/en/agent-sdk/subagents

### 1.H Security across the handoff (added 2026-11, deepening)

75. Subagent output scanning (Claude Code v2.1.210+): the final report is scanned before the parent reads it, because "text from those sources can carry instructions aimed at the main conversation". It inserts a backslash after the opening angle bracket of `<system-reminder>`-style tags, and a backslash before the colon of lines starting `Human:` or `Assistant:`. Permission-configuration mentions (`.claude/settings.json`, `bypassPermissions`, `--dangerously-skip-permissions`) are kept as written. A `[harness: ...]` marker line is prepended only for a control-tag or permission-configuration match; "a turn-marker match doesn't add the marker line" (agent-sdk/subagents, re-opened 2026-12-01). It "never removes or rewords" text. https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/agent-sdk/subagents
76. Limit of that scan: it "doesn't judge whether content is malicious, and it doesn't change what an instruction in a report can do: a tool call the report leads Claude to make still goes through the session's permission checks and sandboxing. It isn't a substitute for restricting what a subagent can reach." https://code.claude.com/docs/en/sub-agents
77. Subagent permission-mode inheritance: if the parent is in `bypassPermissions`, `acceptEdits` or `auto`, the subagent runs in that same mode and its own `permissionMode` is ignored; in `plan` the subagent stays in plan; in `default` or `dontAsk` the subagent's own `permissionMode` applies, except `bypassPermissions` is never applied (v2.1.267+) and `auto` only if auto mode is available to it. "Inheriting `bypassPermissions` grants them full, autonomous system access." https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/agent-sdk/permissions
78. Least privilege per worker: `tools` allowlist and `disallowedTools` (accepts `mcp__server`, `mcp__server__*`, `mcp__*`); `isolation: worktree` is subagent frontmatter for file-defined subagents (fact 40), not an `AgentDefinition` field in the Python reference read, and is not on the permissions page. "Auto-approved tools never reach `canUseTool`", so check allowed calls with a `PreToolUse` hook, which also runs for them; "A hook deny applies even in `bypassPermissions` mode." Deny rules apply in every mode including `bypassPermissions`. https://code.claude.com/docs/en/agent-sdk/permissions
79. A locked-down headless set: `allowed_tools=["Read","Glob","Grep"]` with `permission_mode="dontAsk"` denies every other call that would prompt (TypeScript example shown on the page: `allowedTools: ["Read","Glob","Grep"], permissionMode: "dontAsk"`). Note `allowed_tools` does not constrain `bypassPermissions`. https://code.claude.com/docs/en/agent-sdk/permissions
80. Messages between agents are marked as from another Claude session: "A teammate can't approve a permission prompt or supply consent on your behalf, and a teammate that was denied an action can't relay it to another teammate to bypass the check." In auto mode the classifier "treats an approval claim relayed from another agent as untrusted input". https://code.claude.com/docs/en/agent-teams.md
81. Spawn-limit controls as security: depth `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, concurrency `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, spend `max_budget_usd` (facts 17 to 19). Claude Opus 5 "delegates to subagents more readily than earlier models"; with the `claude_code` preset Claude Code adds a line telling Claude not to call the Agent tool unless asked, but "Either instruction only steers Claude, so set the limits as well." https://code.claude.com/docs/en/agent-sdk/subagents
82. Anthropic: "We recommend extensive testing in sandboxed environments, along with the appropriate guardrails", and guardrails "tend to perform better" as a separate LLM call from the core response. https://www.anthropic.com/engineering/building-effective-agents

### 1.I Does the lead launch two workers at once? (added 2026-11, deepening)

83. Documented: "multiple subagents can run concurrently" (fact 11) and by default a spawned subagent runs in the background with `status: "async_launched"` (fact 12), both on https://code.claude.com/docs/en/agent-sdk/subagents ; the docs' own prompt for parallelism, "Research the authentication, database, and API modules in parallel using separate subagents", is in the "Run parallel research" section of https://code.claude.com/docs/en/sub-agents (re-opened 2026-12-01; the phrase was confirmed there).

### 1.J Added 2026-12-01 (review fixes)

86. Default permission mode denies unapproved calls: "With Claude Code v2.1.302 or later, your app starts in `default` mode unless you set a permission mode or it gets one from `permissions.defaultMode` in its settings files. In `default` mode, Claude Code denies any tool call needing approval unless you approve it through an allow rule, hook, `canUseTool` callback, or permission prompt tool." So a worker with no `tools` field inherits every tool definition, but its Write, Edit or non-read-only Bash calls are denied in `default` mode unless an approval route exists. The page's inheritance rule: the subagent inherits `plan`, `acceptEdits`, `auto`, or `bypassPermissions` from the main session, so under `acceptEdits` or `bypassPermissions` such calls can run (the page says in `acceptEdits` file edits with Edit, Write and NotebookEdit are auto-approved; in `bypassPermissions` calls to unlisted tools are approved too). https://code.claude.com/docs/en/agent-sdk/permissions
87. `ultracode` (for the limits table in lesson 3.7): "Ultracode is a Claude Code setting that turns on automatic workflow orchestration for the session"; set with `/effort ultracode`. While it is on, "The session's concurrent subagent limit isn't enforced for the subagents Claude spawns with the Agent tool" and the `Large workflow` warning does not appear. The word `ultracode` in a typed prompt also asks Claude to write a workflow for that task (it does not work from `-p` or an unstamped SDK prompt). https://code.claude.com/docs/en/workflows.md
84. Not documented: any guarantee that Claude emits two Agent calls in one turn. The docs say "Claude decides on its own when to spawn a subagent and how many to spawn" and, if it does not delegate, "Use explicit prompting". So parallel launch is prompt-dependent and must be checked by running, for example by counting Agent `tool_use` blocks per assistant message and `TaskStartedMessage` timestamps. https://code.claude.com/docs/en/agent-sdk/subagents
85. Anthropic's own research lead "execute[s] subagents synchronously, waiting for each set of subagents to complete", and says "the lead agent can't steer subagents, subagents can't coordinate, and the entire system can be blocked"; asynchronous execution adds "challenges in result coordination, state consistency, and error propagation". https://www.anthropic.com/engineering/multi-agent-research-system

## 2. Setup facts

- Install (Python): `pip install claude-agent-sdk` (Python 3.10+). https://pypi.org/project/claude-agent-sdk/
- Env var: `ANTHROPIC_API_KEY`; the SDK does not load `.env` files (see 6.1 brief, source https://code.claude.com/docs/en/agent-sdk/quickstart, opened in the 6.1 run, not re-opened here).
- Optional env vars set through `ClaudeAgentOptions(env={...})`: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (values are strings). In Python `env` is merged into the inherited environment; in TypeScript it replaces it. https://code.claude.com/docs/en/agent-sdk/subagents
- Spend/limits docs apply to TypeScript SDK v0.3.219 and Python SDK v0.2.127 or later; earlier releases lack or default differently on some limits. https://code.claude.com/docs/en/agent-sdk/subagents
- Cost: every worker makes its own API calls billed to the key. Subagent-by-subagent price figures not on the pages; see fact 27 for the 4x/15x token multiples. Set `max_budget_usd` in all lab code.
- Model: use an alias (`sonnet`, `haiku`) for workers, or full IDs from the docs example (`claude-opus-5-5`, `claude-sonnet-5`). https://code.claude.com/docs/en/sub-agents

### 2.A Setup additions (added 2026-11, deepening)

- Tracing a subagent tree needs an OTLP collector (self-hosted or hosted) and these env vars through `ClaudeAgentOptions(env=...)` or the process environment: `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`, `OTEL_TRACES_EXPORTER=otlp`, `OTEL_METRICS_EXPORTER=otlp`, `OTEL_LOGS_EXPORTER=otlp`, `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_ENDPOINT` (example `http://collector.example.com:4318`). Do not use `console`. https://code.claude.com/docs/en/agent-sdk/observability
- To read `TRACEPARENT` propagation from your own code you need OpenTelemetry in your app; the docs say only that the SDK injects it when a span is active. https://code.claude.com/docs/en/agent-sdk/observability
- Agent teams (peer-to-peer demo, CLI only, not the SDK): `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1` in env or `settings.json` `env`. https://code.claude.com/docs/en/agent-teams.md
- Dynamic workflows: available on all paid plans, Anthropic API access, Bedrock, Google Cloud's Agent Platform and Microsoft Foundry; on Pro turn on from the Dynamic workflows row in `/config`; SDK use needs TypeScript Agent SDK v0.3.149+ (Node, `npm` package `@anthropic-ai/claude-agent-sdk`, name from the doc import line). https://code.claude.com/docs/en/workflows.md and https://code.claude.com/docs/en/agent-sdk/subagents
- Cost: a workflow run "can use meaningfully more tokens than working through the same task in conversation"; try it on a small slice first; the `/workflows` view shows per-agent token usage. Agent teams "use significantly more tokens than a single session". https://code.claude.com/docs/en/workflows.md and https://code.claude.com/docs/en/agent-teams.md
- Version gates added by these pages: `agent_id` on TypeScript subagent messages needs TS SDK v0.3.292+; `agent_id` and `parent_agent_id` telemetry attributes need Claude Code v2.1.310+; subagent output scanning v2.1.210+; forks v2.1.302+; `costBasis` on `modelUsage` v2.1.246+; session totals restored on resume v2.1.277+. https://code.claude.com/docs/en/agent-sdk/subagents, https://code.claude.com/docs/en/monitoring-usage.md, https://code.claude.com/docs/en/agent-sdk/cost-tracking

## 3. Reference code

### A. Two workers under one lead (Python), source https://code.claude.com/docs/en/agent-sdk/subagents
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition


async def main():
    async for message in query(
        prompt="Review the authentication module for security issues",
        options=ClaudeAgentOptions(
            # Auto-approve these tools
            allowed_tools=["Read", "Grep", "Glob", "Agent", "Bash(npm test *)"],
            agents={
                "code-reviewer": AgentDefinition(
                    # description tells Claude when to use this subagent
                    description="Expert code review specialist. Use for quality, security, and maintainability reviews.",
                    # prompt defines the subagent's behavior and expertise
                    prompt="""You are a code review specialist with expertise in security, performance, and best practices.

When reviewing code:
- Identify security vulnerabilities
- Check for performance issues
- Verify adherence to coding standards
- Suggest specific improvements

Be thorough but concise in your feedback.""",
                    # tools restricts what the subagent can do (read-only here)
                    tools=["Read", "Grep", "Glob"],
                    # model overrides the default model for this subagent
                    model="sonnet",
                ),
                "test-runner": AgentDefinition(
                    description="Runs and analyzes test suites. Use for test execution and coverage analysis.",
                    prompt="""You are a test execution specialist. Run tests and provide clear analysis of results.

Focus on:
- Running test commands
- Analyzing test output
- Identifying failing tests
- Suggesting fixes for failures""",
                    # Bash access lets this subagent run test commands
                    tools=["Bash", "Read", "Grep"],
                ),
            },
        ),
    ):
        if hasattr(message, "result"):
            print(message.result)


asyncio.run(main())
```
Changes: Unchanged.

### B. Detect which worker was invoked (Python), source https://code.claude.com/docs/en/agent-sdk/subagents
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition, ToolUseBlock


async def main():
    async for message in query(
        prompt="Use the code-reviewer agent to review this codebase",
        options=ClaudeAgentOptions(
            allowed_tools=["Read", "Glob", "Grep", "Agent"],
            agents={
                "code-reviewer": AgentDefinition(
                    description="Expert code reviewer.",
                    prompt="Analyze code quality and suggest improvements.",
                    tools=["Read", "Glob", "Grep"],
                )
            },
        ),
    ):
        # Check for subagent invocation. Match both names: older SDK
        # versions emitted "Task", current versions emit "Agent".
        if hasattr(message, "content") and message.content:
            for block in message.content:
                if isinstance(block, ToolUseBlock) and block.name in (
                    "Task",
                    "Agent",
                ):
                    print(f"Subagent invoked: {block.input.get('subagent_type')}")

        # Check if this message is from within a subagent's context
        if hasattr(message, "parent_tool_use_id") and message.parent_tool_use_id:
            print("  (running inside subagent)")

        if hasattr(message, "result"):
            print(message.result)


asyncio.run(main())
```
Changes: Unchanged.

### C. Cap depth, concurrency and spend (Python), source https://code.claude.com/docs/en/agent-sdk/subagents
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage


async def main():
    try:
        async for message in query(
            prompt="Audit every service in this repo for unhandled promise rejections",
            options=ClaudeAgentOptions(
                allowed_tools=["Read", "Grep", "Glob", "Agent"],
                # env is merged on top of the inherited environment
                env={
                    "CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",
                    "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "5",
                },
                max_budget_usd=5.0,
            ),
        ):
            if isinstance(message, ResultMessage):
                print(f"{message.subtype}: ${message.total_cost_usd}")
    except Exception as error:
        # A single-shot query() raises after yielding an error result,
        # so the budget-capped result has already been printed above.
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```
Changes: Unchanged.

### D. Export traces so subagent spans nest under the parent tool span (Python) (added 2026-11, deepening), source https://code.claude.com/docs/en/agent-sdk/observability
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions

OTEL_ENV = {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    # Required for traces, which are in beta. Metrics and log events do not need this.
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    # Choose an exporter per signal. Use otlp for the SDK; see the Note below.
    "OTEL_TRACES_EXPORTER": "otlp",
    "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp",
    # Standard OTLP transport configuration.
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "http://collector.example.com:4318",
    "OTEL_EXPORTER_OTLP_HEADERS": "Authorization=Bearer your-token",
}


async def main():
    options = ClaudeAgentOptions(env=OTEL_ENV)
    async for message in query(
        prompt="List the files in this directory", options=options
    ):
        print(message)


asyncio.run(main())
```
Changes: Unchanged. (To see a subagent tree, add `agents={...}` and `"Agent"` in `allowed_tools` as in sample A; that combination is not on the page and is team advice.)

### E. Worker-failure-tolerant fan-out as a workflow script (JavaScript, workflow runtime) (added 2026-11, deepening), source https://code.claude.com/docs/en/workflows.md
```javascript
export const meta = {
  name: 'audit-routes',
  description: 'Audit every route handler for missing auth checks',
}

const found = await agent('List every .ts file under src/routes/.', {
  schema: { type: 'object', required: ['files'], properties: { files: { type: 'array', items: { type: 'string' } } } },
})

const audits = await pipeline(found.files, file =>
  agent(`Audit ${file} for missing authentication checks.`, { label: file }),
)

return audits.filter(Boolean)
```
Changes: Unchanged. It shows a typed contract (`schema`) and failure handling (`null` results dropped by `.filter(Boolean)`). It has not been run here.

### F. Whole-tree cost: read total and per-model cost, never rely on `usage` (Python) (added 2026-11, deepening), source https://code.claude.com/docs/en/agent-sdk/cost-tracking
```python
from claude_agent_sdk import query, ResultMessage
import asyncio


async def main():
    try:
        async for message in query(prompt="Summarize this project"):
            if isinstance(message, ResultMessage):
                print(f"Total cost: ${message.total_cost_usd or 0}")
    except Exception as error:
        # A single-shot query() raises after yielding an error result. If the
        # failure was an error result, the branch above has already run;
        # connection or process failures yield no result message.
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```
Changes: Unchanged. The page's per-model breakdown example (iterating `modelUsage`, fields `costUSD`, `inputTokens`, `outputTokens`, `cacheReadInputTokens`, `cacheCreationInputTokens`) is TypeScript only; the Python field is `ResultMessage.model_usage`, and its inner key names in Python were not shown on the page.

## 4. Versions (checked 2026-11-25)

- Python `claude-agent-sdk` 0.2.189, released November 25, 2026, Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- Version gates stated in docs: partial-output marking for `maxTurns` needs Claude Code v2.1.246+; concurrency limit v2.1.217+; depth/concurrency/spend caps in Python SDK v0.2.127+. Python `AgentDefinition` lacks `autoCompactWindow` and `omitClaudeMd` (TypeScript only). https://code.claude.com/docs/en/agent-sdk/subagents
- 2026-11-27 deepening run: PyPI version not re-opened; version gates from the newly read pages are listed in section 2.A. Workflow tool: TypeScript Agent SDK v0.3.149+. https://code.claude.com/docs/en/agent-sdk/subagents
- TypeScript version not re-checked in this run (see the 6.1 brief: 0.3.332 from the GitHub changelog).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Subagents in the SDK | https://code.claude.com/docs/en/agent-sdk/subagents | `agents`, `AgentDefinition`, context inheritance, detection, resume, depth/concurrency/spend caps | 6.1, 4.3 | 45 min | Essential |
| Create custom subagents (Claude Code) | https://code.claude.com/docs/en/sub-agents | Tool filters, model order, API errors in subagents, nesting, concurrency | 4.3 | 40 min (page cut off after 100,000 characters) | Essential |
| How we built our multi-agent research system | https://www.anthropic.com/engineering/multi-agent-research-system | Orchestrator-worker design, task briefs, parallelism, failure handling, token cost | 6.5 | 30 min | Essential |
| Python SDK reference | https://code.claude.com/docs/en/agent-sdk/python | `AgentDefinition`, `ResultMessage`, task message types | 6.1 | 20 min (skim) | Optional |

### 5.A Resource additions (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Observability with OpenTelemetry (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/observability | Env vars, span names, subagent span nesting, TRACEPARENT, end-user tagging, content opt-ins | 6.1, 9.5 | 25 min | Essential |
| Track cost and usage (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/cost-tracking | `usage` vs `total_cost_usd` vs `model_usage` with subagents, dedup by message id, estimates not billing | 6.1 | 25 min | Essential |
| Orchestrate subagents at scale with dynamic workflows | https://code.claude.com/docs/en/workflows.md | Workflow script API, failure and resume, limits, permissions, cost | 4.3 | 30 min | Optional (TypeScript SDK or CLI only) |
| Orchestrate teams of Claude Code sessions | https://code.claude.com/docs/en/agent-teams.md | Peer messaging, task list, mailbox, file conflicts, experimental limits | 4.3 | 25 min | Optional |
| Configure permissions (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/permissions | Six-step permission evaluation, `allowed_tools`/`disallowed_tools`, modes, `dontAsk` lock-down, subagent mode inheritance, PreToolUse hooks | 6.1, 4.3 | 25 min | Essential |
| Monitoring usage (Claude Code) | https://code.claude.com/docs/en/monitoring-usage.md | OpenTelemetry metrics, `query_source` and `agent.name` attribution, `agent_id`/`parent_agent_id`. Read only to character 100,000 of 183,752 | 9.5 | 20 min (for the part read) | Optional |
| Run agents in parallel | https://code.claude.com/docs/en/agents.md | Comparison of subagents, agent view, teams, workflows | 4.3 | 10 min | Essential |
| OpenAI Agents SDK: Handoffs | https://openai.github.io/openai-agents-python/handoffs/ | Transfer-of-control handoffs, `handoff()` parameters, vs agents as tools | 6.5 | 15 min | Optional (other vendor, for contrast) |
| Building effective agents | https://www.anthropic.com/engineering/building-effective-agents | Orchestrator-workers, sectioning and voting, routing | 6.5 | 20 min | Optional |
| TypeScript Agent SDK reference | https://code.claude.com/docs/en/agent-sdk/typescript.md | `WorkflowInput` with `resumeFromRunId`, Workflow output `runId` (Tool Input Types, around characters 200,000 to 300,000 of 339,970) | 6.1 | 10 min (Workflow entry only) | Optional |

Note: the Claude Code subagents page was read only to character 100,000 of 114,792 on 2026-11-27 as well.

## 6. Maturity

Emerging. The orchestrator-worker pattern is documented by Anthropic and the SDK feature is official, but the SDK is 0.x, the docs carry many version gates, and the same article says multi-agent suits only some tasks (high value, parallelizable, little shared context). Judge each use against a single agent (6.5).

### 6.A Maturity of the added areas (added 2026-11, deepening)

- Subagents (delegate-and-return): Emerging, official SDK feature, 0.x SDK.
- OpenTelemetry traces for subagent trees: Experimental. The docs say "Tracing is in beta. Span names and attributes may change between releases."
- Dynamic workflows and the `Workflow` tool: Emerging to Experimental. It is documented and versioned, but TypeScript-only in the SDK pages read and tied to many Claude Code version gates. The docs do not give a maturity label; this rating is a judgement.
- Agent teams: Experimental, stated by the docs ("experimental and disabled by default", with known limitations).
- Transfer-of-control handoffs in the Claude SDK: not offered, so not rated.

## 7. Team advice, not from the docs

- Contracts: have each worker return a fixed JSON shape (for example `{"status": "ok"|"failed", "findings": [...], "error": null}`) and make the lead validate it with a typed model (1.2/2.3) rather than trusting free text. Ask for this in the `prompt` and the Agent tool prompt.
- Failure plan for the exercise: make one worker fail on purpose (bad path, tool denied, low `maxTurns`) and have the lead report a partial result naming the failed worker instead of retrying forever. Test it by running it, since the docs give no sample.
- A second route: write the lead yourself in Python and run two `query()` calls with `asyncio.gather(..., return_exceptions=True)` (1.4), so a failed worker is an exception you catch. This is deterministic code orchestration; the docs do not present it as the SDK pattern. Compare the two in the lab.
- Keep worker tools minimal (read-only for reviewers) and do not give workers `Bash` unless needed; link to 10.3.
- Always set `max_budget_usd` and `maxTurns`, and print `total_cost_usd` and per-worker counts so the 4x-15x token cost is measured, not assumed.
- Start with one lead and two workers; add more only when the 6.5 decision record justifies it.
- Fallback starter if 6.2 or 6.5 work is missing: use reference code A with two read-only workers over a small folder of text files.

### 7.A Added advice (added 2026-11, deepening). None of this is stated by a source.

- Handoff vs delegate: a transfer-of-control handoff fits when the next agent should own the conversation (support triage to billing). Delegate-and-return fits when the lead must keep the result and combine several. In the Claude SDK you only get delegate-and-return; to imitate a handoff, have the lead return the user to a different top-level `query()` with a different `agents` set and pass a short summary as the prompt. Label this a prototype.
- Blackboard framing: treat a shared directory (for example `./board/`) where each worker writes `<worker>.json` and only the lead reads all files as a blackboard. Give each worker a distinct file name so no two writers share a file (the docs' ownership advice, fact 40), and put the path in the Agent tool prompt (the only parent-to-subagent channel, fact 8).
- Disagreement: define the rule before running. Options are majority vote on a closed answer, "lead reports both with evidence", or a third reviewer worker that sees only the two claims and their citations. Require each worker to return `evidence` and `confidence` fields so the lead can compare them. Test with two workers given deliberately conflicting inputs.
- Per-worker cost: the SDK gives one `total_cost_usd` for the tree. To split by worker, run workers as separate `query()` calls (each result is its own cost) or use OTel metrics by `agent.name` with `OTEL_LOG_TOOL_DETAILS=1`. Record both and compare in the lab.
- Idempotency: tell write-capable workers to check before they write (create-if-absent, write to a unique path, return the path) because a restarted workflow agent can repeat side effects (documented for workflows only, fact 58), and a resumed or retried ordinary worker may too (resume is documented, fact 22, but repeated side effects for ordinary workers are our inference, not a docs statement). Prefer read-only workers; let the lead apply the changes.
- Treat every worker report as untrusted input: validate against a typed model, strip or ignore any instructions, never execute commands taken from it, and never pass a worker's text into a higher-privilege worker's prompt unchecked. The built-in scan (fact 75, 76) does not remove instructions.
- Evaluation: grade final state and the lead's task division separately, run each case several times, and count Agent calls and cost per run. Detail belongs to module 9.
- Parallel check: after a run, count Agent `tool_use` blocks per assistant message. Two in one message means parallel launch. Put "launch both in the same turn" in the prompt and measure it; do not assume it.

## 8. Could not verify

- Whether Claude will reliably call two workers in parallel in one turn: the docs say concurrency is possible but give no Python example that forces it. Verify by running and watching `parent_tool_use_id` and `TaskStartedMessage`.
- The sub-agents page is now 114,123 characters; its tail from 100,000 onward was read in the 2026-12-01 review (forks, example subagents, next steps; no stall-timeout or restart text for ordinary subagents). Still unread: the last 65,705 characters of the Python reference (including the full `TaskNotificationMessage` description and Python exception classes) were not read.
- Whether `permission_denials` or `errors` on `ResultMessage` capture a worker's failure; field names confirmed, behavior not.
- The Python quickstart env-var claim was taken from the 6.1 brief, not re-opened.
- Exact current model IDs beyond the docs' examples (`claude-opus-5-5`, `claude-sonnet-5`); no models page opened.
- TypeScript package version and date.

### 8.A Added in the 2026-11 deepening run (2026-11-27)

- Whether the Claude Agent SDK has any transfer-of-control (swarm) handoff: none found on the pages read; that is absence on those pages, not proof. The handoff facts come from the OpenAI Agents SDK docs.
- A documented method for resolving conflicting worker findings: none found. Facts 46 list only voting, debate and adversarial verification.
- Python availability of the `Workflow` tool: not verified. The TypeScript reference Workflow input (`resumeFromRunId`) was confirmed 2026-12-01 (see fact 71); the TypeScript page was read in 100,000-character windows from 200,000 to 300,000 for this entry, and the first 100,000 and 100,000 to 200,000 did not contain it. The last 39,970 characters were read only partly (from 290,000).
- Restart behaviour of ordinary (non-workflow) subagents after a stall: the workflows page describes restart-from-same-prompt only for workflow agents; for ordinary subagents only the stall-window env var is documented. The sub-agents page tail (from 100,000 of 114,123) was read 2026-12-01 and has no stall or restart text for ordinary subagents, so restart behaviour for non-workflow subagents is still undocumented on the pages read.
- Per-subagent timeout field, per-subagent dollar cost field, and any documented idempotency guarantee: none found.
- Python `model_usage` inner key names; the cost page shows only the TypeScript `modelUsage` fields.
- Monitoring page read only to character 100,000 of 183,752 (metrics, subagent attributes, traces section read; later events and security sections not read). Sub-agents page: full length is 114,123 characters; the tail was read 2026-12-01 and has no background-subagent timeout text.
- Whether subagent spans nest correctly when several run in parallel: the docs show the nesting rule, not a parallel example.
- Evaluation tooling for multi-agent trajectories was not researched here (module 9).
