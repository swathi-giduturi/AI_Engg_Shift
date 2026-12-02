# 6.6 Multi-agent orchestration: a lead agent with workers, handoffs, parallel work

**Outcome:** you can build a lead agent with two workers, with clear contracts between them, and handle one worker failing.

**Maturity:** **Emerging**. The lead-and-workers pattern is documented by Anthropic, and the SDK feature is official. But the SDK is on a 0.x version line (Python `claude-agent-sdk` 0.2.189, checked 2026-11-25), the docs carry many minimum-version notes, and Anthropic's own article says multi-agent suits only some tasks. Judge every use against a single agent, as you learned in 6.5. ([pypi](https://pypi.org/project/claude-agent-sdk/), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Cost note:** this topic calls a model, and every worker makes its own API calls billed to your key. Anthropic reports that multi-agent systems use about 15 times more tokens than chat. Every sample here sets a spending cap. Keep it. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Language note:** this lesson uses Python. One added sample (the workflow script) is JavaScript, because the docs show the `Workflow` tool for TypeScript only.

**Maturity of the added areas (added 2026-11, deepening):**

- Subagents that delegate and return: **Emerging** (official SDK feature, 0.x SDK).
- OpenTelemetry traces for subagent trees: **Experimental**. The docs say "Tracing is in beta. Span names and attributes may change between releases." ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- Dynamic workflows and the `Workflow` tool: **Emerging to Experimental**. The docs give no label. This rating is the content team's judgement. It is documented and versioned, but TypeScript-only in the SDK pages read.
- Agent teams: **Experimental**. The docs say they are "experimental and disabled by default". ([agent-teams](https://code.claude.com/docs/en/agent-teams.md))
- Transfer-of-control handoffs: the Claude Agent SDK does not offer them on the pages read, so they are not rated here.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." This lesson is the "multi-agent workflows" part, built with the Agent SDK.
- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP ... servers." The workers in this lesson are subagents that you define in code.

**In real systems**

Anthropic's research system uses an "orchestrator-worker pattern, where a lead agent coordinates the process". The lead hands parts of the job to subagents that run in parallel, and each subagent returns condensed findings. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

The docs give three reasons to use subagents: to isolate context, to run analyses in parallel, and to apply specialized instructions. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

Project 1 (7.1) asks you for a decision record on why each agent exists. Lab 6 asks you to build a lead-and-workers version of an agent and compare it with the single-agent version. Both need this topic.

---

## 2. Prerequisites

You need three earlier topics.

- **4.3 Subagents.** You know what a subagent is, that it runs in its own context window, what it does and does not see, and how the `tools` allowlist limits it. There you wrote subagents as Markdown files. Here you write them in Python.
- **6.2 Custom tools, MCP servers and hooks inside an SDK agent.** Through 6.1 and 6.2 you can run an agent with `query()`, pass `ClaudeAgentOptions`, read the stream of messages, and you know that `allowed_tools` decides which tool calls are approved.
- **6.5 Choosing the architecture.** You can decide between a fixed workflow, a single agent and multi-agent, and write the decision record. This lesson assumes you have already decided that multi-agent is justified.

Through those topics you also have 1.4 (async code) and 2.3 (validating structured output). Both are used below.

Setup: Python 3.10 or later, `pip install claude-agent-sdk`, and `ANTHROPIC_API_KEY` set in the shell. The SDK does not load `.env` files. ([pypi](https://pypi.org/project/claude-agent-sdk/); the env-var point comes from the 6.1 brief and was not re-opened for this lesson)

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Lead and workers

**Multi-agent orchestration** means one agent coordinates other agents to finish a job.

- The **lead agent** (also called the **orchestrator**) is the agent your `query()` call starts. It splits the job, hands out the parts, and combines the answers.
- A **worker** is a subagent: one of the "separate agent instances that your main agent can spawn to handle focused subtasks." ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

In 4.3 the same two roles were called parent and subagent. The words lead and worker describe the job each one does.

### 3.2 Defining workers in code

There are three ways to create a subagent. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

1. In code, with the `agents` parameter of the `query()` options. The docs recommend this for SDK applications.
2. As Markdown files in `.claude/agents/`, as in 4.3.
3. The built-in `general-purpose` subagent, which Claude can call without any definition.

If a code-defined worker and a file-defined one have the same name, the code-defined one wins. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

In Python the field is `agents` on `ClaudeAgentOptions`. It is a dictionary. The key is the worker's name. The value is an `AgentDefinition`. ([python](https://code.claude.com/docs/en/agent-sdk/python))

The `AgentDefinition` fields this lesson uses ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [python](https://code.claude.com/docs/en/agent-sdk/python)):

| Field | Required | What it is |
|---|---|---|
| `description` | Yes | When to use this agent. The lead reads it to pick a worker. |
| `prompt` | Yes | The worker's system prompt. |
| `tools` | No | Allowed tool names. Leave it out and the worker inherits every tool available to subagents. Listing a tool does not pre-approve it. |
| `model` | No | The model for this worker. |
| `maxTurns` | No | A turn limit for this worker. |
| `background` | No | "Run this agent as a non-blocking background task when invoked." Setting `background=True` "keep[s] that agent in the background" (see 3.6). It does not make the lead wait. |

Other fields exist: `disallowedTools`, `skills`, `memory`, `mcpServers`, `initialPrompt`, `effort`, `permissionMode`.

**A naming trap.** Inside `AgentDefinition`, fields such as `maxTurns`, `disallowedTools`, `mcpServers` and `permissionMode` keep camelCase in Python. Passing `max_turns` raises a `TypeError`. The top-level `ClaudeAgentOptions` fields stay snake_case, such as `allowed_tools` and `max_budget_usd`. ([python](https://code.claude.com/docs/en/agent-sdk/python))

### 3.3 The handoff

A **handoff** is the moment the lead passes a task to a worker. In the SDK the lead does this by calling a tool named `Agent`. Every example in the docs lists `"Agent"` in `allowed_tools`. But listing it is not required. The permissions page says: "Calls that need no approval in `default` mode run whether or not you list them. These include read-only Bash commands, tools like `Agent` that don't ask before running, and file reads inside your working directories." In `dontAsk` mode, "calls to `Agent`" also run as normal. So leaving `"Agent"` out of `allowed_tools` does not block a handoff and does not cause a prompt. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

To block delegation, deny the tool: `disallowed_tools=["Agent"]`. To block only forks, use `disallowed_tools=["Agent(fork)"]`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) Lab Step 7 has you try this and watch that no handoff happens. (An earlier version of this lesson taught the opposite, as an inference. The permissions page contradicts it, so it was removed.)

The lead picks a worker from its `description`. To force a worker, name it in the prompt, for example "Use the code-reviewer agent to check the authentication module". If the lead does the work itself instead of delegating, use explicit prompting and a clearer description. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

### 3.4 What crosses the handoff

A worker starts fresh. It receives ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)):

- its own `AgentDefinition.prompt`, plus the prompt string the lead wrote in the `Agent` tool call;
- the project CLAUDE.md, when setting sources load it (`setting_sources` in Python, `settingSources` in TypeScript, is the option that controls which settings files, including CLAUDE.md, the SDK loads);
- its tool definitions.

It does not receive ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)):

- the lead's conversation history or tool results;
- the lead's system prompt;
- preloaded skill content, unless listed in its `skills` field.

The docs say it in one sentence: "The only content you pass from parent to subagent is the Agent tool's prompt string, so include any file paths, error messages, or decisions the subagent needs directly in that prompt." ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

On the way back, the worker's intermediate tool calls stay inside the worker. Only its final message returns to the lead. The lead "may summarize" that report. To keep it word for word, say so in the main prompt or the system prompt. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

### 3.5 The contract

So two short pieces of text carry everything between lead and worker: the task brief going down, and the final message coming up. A **contract** is the agreed shape of those two pieces of text.

**The brief (lead to worker).** Anthropic states what it must contain: "Each subagent needs an objective, an output format, guidance on the tools and sources to use, and clear task boundaries." In their system, vague briefs such as "research the semiconductor shortage" caused duplicated work or misread tasks. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**The report (worker to lead).** Content team's advice, not from the docs: have each worker return one fixed JSON shape, for example `{"status": "ok" or "failed", "findings": [...], "error": null}`. Ask for it in the worker's `prompt` and again in the lead's instructions. Then check the shape in code (as in 2.3) instead of trusting free text.

The `status` field matters most. It gives a worker an honest way to say "I could not do this". Without it, a failed worker tends to return text that looks like an answer.

### 3.6 Parallel work

"Multiple subagents can run concurrently, so independent subtasks finish in the time of the slowest one rather than the sum of all of them." ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

By default a spawned worker runs in the **background**. That means the `Agent` tool call returns at once with `status: "async_launched"`, and the report arrives in a later turn. The lead waits (`status: "completed"`) when its next action needs the report. To make the lead wait, ask in the prompt, for example "run the test-runner agent and wait for it". The other control is the `background` field. The docs say: "In the definition: set `background` to `true` to keep that agent in the background." So `background=True` forces background running. It does not make the lead wait. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

Anthropic's lead launched 3 to 5 subagents in parallel. Together with parallel tool use, this cut research time by up to 90% for complex queries. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Will the lead really start two workers at once? (added 2026-11, deepening)**

What the docs say:

- Multiple workers can run concurrently, and a spawned worker runs in the background by default (above).
- The docs' own prompt for parallel work is "Research the authentication, database, and API modules in parallel using separate subagents". ([sub-agents](https://code.claude.com/docs/en/sub-agents))

What the docs do not say: any guarantee that Claude emits two `Agent` calls in one turn. They say "Claude decides on its own when to spawn a subagent and how many to spawn", and, if it does not delegate, "Use explicit prompting". ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) So parallel launch depends on your prompt. You must check it by running. Count the `Agent` tool-use blocks in each lead message: two in one message means a parallel launch. Part 4 in section 5 does this.

Anthropic's own research lead chose the other way. It "execute[s] subagents synchronously, waiting for each set of subagents to complete". Anthropic says why: "the lead agent can't steer subagents, subagents can't coordinate, and the entire system can be blocked", and asynchronous execution adds "challenges in result coordination, state consistency, and error propagation". ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) So parallel is faster, but it is harder to control.

### 3.7 The limits that keep a run under control

Four limits exist. You set them; do not rely on the defaults.

| Limit | How to set it | What happens at the limit |
|---|---|---|
| Spend | `max_budget_usd` on the options. It counts worker requests too. Default: no limit. | No more workers are spawned (`Budget limit reached`), running background workers stop, and the query ends with subtype `error_max_budget_usd`. A single-shot `query()` then raises. |
| Worker turns | `maxTurns` on the definition. | The worker's output is returned marked as partial, and the worker can be resumed. Needs Claude Code v2.1.246 or later. |
| Running workers | Env var `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`. Default 20. | The `Agent` tool returns `Concurrent subagent limit reached` and refuses the spawn "until the running count drops below the limit" (ultracode is a Claude Code setting, set with `/effort ultracode`, that turns on automatic workflow orchestration for the session; while it is on, this limit is not enforced for workers spawned with the `Agent` tool, per [workflows](https://code.claude.com/docs/en/workflows.md)). The sub-agents page adds that the error tells Claude not to retry. |
| Nesting depth | Env var `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`. Default: 3 layers. `1` stops workers spawning their own workers. | The worker does the work itself. |

Source: [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [sub-agents](https://code.claude.com/docs/en/sub-agents). These caps apply to Python SDK v0.2.127 or later.

You pass the two env vars through `ClaudeAgentOptions(env={...})`. The values are strings. In Python, `env` is merged into the environment your program already has. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

### 3.8 How a worker fails

A worker can fail in several ways. Learn what the lead receives in each case.

| Failure | What the lead receives |
|---|---|
| API error, foreground worker that already produced text | The partial output, with a note that it "was cut off and didn't finish". |
| API error, foreground worker that produced nothing or only tool calls | A failure: `Agent terminated early due to an API error`, plus detail. |
| API error, background worker | The worker is marked failed. The message to the lead names the error and includes the last output. |
| `maxTurns` reached | Output marked as partial. |
| Worker cannot do the task (missing file, denied tool) | Whatever the worker wrote in its final message. This is why the contract has a `status` field. |

Source for rows 1 to 4: [sub-agents](https://code.claude.com/docs/en/sub-agents), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents). An API error on the worker's final message is never delivered as the worker's normal result. Row 5 is the content team's reasoning from 3.4, not a statement in the docs.

After an API error clears, you can ask Claude to retry the task or resume the worker. A resumed worker keeps its full history. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

Anthropic's advice on failure: errors compound in agents that keep state, so use "deterministic safeguards like retry logic and regular checkpoints", resume from the point of failure, and tell the agent when a tool is failing so that it can adapt. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

### 3.9 Two meanings of "handoff" (added 2026-11, deepening)

So far a handoff meant: the lead passes a task down, and the answer comes back up. That has a name: **delegate-and-return**. The caller keeps the conversation and gets a result.

The other meaning is **transfer of control**. The agent that receives the handoff now owns the conversation. The first agent is out of the loop.

**What the Claude Agent SDK does.** Its subagents are delegate-and-return. The docs say "Subagents report results back to the main agent", and the parent gets the final message only. The pages read show no swarm-style transfer-of-control primitive. That is absence on those pages, not proof that none exists. ([agent-teams](https://code.claude.com/docs/en/agent-teams.md), [agents](https://code.claude.com/docs/en/agents.md))

**What another vendor does, for contrast only.** The OpenAI Agents SDK has transfer-of-control handoffs. Its maintainer docs say:

- "Handoffs allow an agent to delegate tasks to another agent."
- To the model, each handoff is a tool. The default name is `transfer_to_<agent_name>`, for example `transfer_to_refund_agent`.
- The `handoff()` helper "always transfers control to the specific `agent` you passed in".
- Its parameters are `agent`, `tool_name_override`, `tool_description_override`, `on_handoff` (a callback when it is invoked), `input_type` (a schema for the handoff tool-call arguments, passed to `on_handoff`), `input_filter`, `is_enabled` and `nest_handoff_history`.
- By default the new agent sees the full prior conversation. `input_filter` changes that: it receives `HandoffInputData` and "must return a new `HandoffInputData`".
- For structured input to a nested specialist "without transferring the conversation", the same page says to use `Agent.as_tool(parameters=...)` instead. That is the OpenAI equivalent of delegate-and-return.

Source: [openai-handoffs](https://openai.github.io/openai-agents-python/handoffs/)

| | Delegate-and-return | Transfer of control |
|---|---|---|
| Who owns the conversation after the handoff | The caller (lead) | The receiving agent |
| What the receiver sees | Only the brief (Claude SDK subagent) | Full history by default (OpenAI), changeable with `input_filter` |
| How the result is used | Lead combines several reports | The receiver answers the user |
| In the Claude Agent SDK | Yes: subagents | Not on the pages read |

**Other Claude options that talk sideways.** All from the Claude Code docs.

- **Agent teams** are peer to peer: "Teammates message each other directly", where subagents "Return a result to the caller". They are experimental and off by default (`CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`). They are not available from the SDK: "In non-interactive mode with the `-p` flag, including Agent SDK sessions, Claude doesn't spawn teammates, and a subagent that Claude names runs as an ordinary subagent". ([agent-teams](https://code.claude.com/docs/en/agent-teams.md))
- **Named subagents can message each other.** A subagent with the `SendMessage` tool "starts with a list of the other named agents running in the session". Claude resumes a subagent with `SendMessage`, using the agent's ID or name in `to`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **Forks** (`subagent_type: "fork"`, Claude Code v2.1.302 or later) copy the conversation so far. Deny them with `disallowed_tools=["Agent(fork)"]`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [sub-agents](https://code.claude.com/docs/en/sub-agents))

**The docs' selection guide.** Ask "Who coordinates the work?" Claude inside one conversation means subagents. Claude planning and supervising peers means agent teams. A script means dynamic workflows (3.14). Ask "Do the workers need to talk to each other?" Subagents only report back. ([agents](https://code.claude.com/docs/en/agents.md))

*Content team's advice, not from a source:* a transfer fits when the next agent should own the conversation, such as triage handing to billing. Delegate-and-return fits when the lead must keep several results and combine them. To imitate a transfer in the Claude SDK, end the first `query()` and start a second top-level `query()` with a different `agents` set, passing a short summary as the prompt. Treat that as a prototype.

### 3.10 Shared state between workers (added 2026-11, deepening)

Workers share nothing by default (3.4). When they must share work, the docs describe these mechanisms. No others are documented.

| Mechanism | Where the work lives | Source |
|---|---|---|
| Worker's final message | Claude's context window | [sub-agents](https://code.claude.com/docs/en/sub-agents) |
| External store plus references | Subagents "store their work in external systems, then pass lightweight references back to the coordinator" | [research-system](https://www.anthropic.com/engineering/multi-agent-research-system) |
| Lead's saved plan | The lead saves its plan "to Memory to persist the context", because context beyond 200,000 tokens gets truncated | [research-system](https://www.anthropic.com/engineering/multi-agent-research-system) |
| Agent teams task list and mailbox | Files under `~/.claude/tasks/{team-name}/` and `~/.claude/teams/{team-name}/inboxes/{agent-name}.json` | [agent-teams](https://code.claude.com/docs/en/agent-teams.md) |
| Workflow script variables | In the script, not in Claude's context | [workflows](https://code.claude.com/docs/en/workflows.md) |
| Shared filesystem | The disk, with an ownership rule | [agent-teams](https://code.claude.com/docs/en/agent-teams.md) |

Details that matter:

- Passing references, not copies, reduces "token overhead from copying large outputs". For long runs, agents can "spawn fresh subagents with clean contexts". ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Agent teams: tasks are pending, in progress or completed, can depend on other tasks, and show as blocked. "Task claiming uses file locking to prevent race conditions". ([agent-teams](https://code.claude.com/docs/en/agent-teams.md))
- The shared-file hazard, in the docs' words: "Two teammates editing the same file leads to overwrites. Break the work so each teammate owns a different set of files." ([agent-teams](https://code.claude.com/docs/en/agent-teams.md))
- For a subagent defined as a file, `isolation: worktree` in the frontmatter runs it "in a temporary git worktree, giving it an isolated copy of the repository". The copy "branches from your default branch rather than the parent session's HEAD". Agent teams do not isolate teammates in worktrees. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [agents](https://code.claude.com/docs/en/agents.md))
- The docs name no "blackboard" pattern.

*Content team's framing, a judgement:* a shared folder such as `./board/`, where each worker writes only its own `<worker>.json` and only the lead reads them all, works like a **blackboard** (a shared place where specialists post partial results). Give each worker a distinct file name, so no two writers share a file. Put the path in the brief, because the brief is the only channel from lead to worker (3.4).

### 3.11 Combining results and handling disagreement (added 2026-11, deepening)

**What the docs say about combining.**

- After parallel research, "Each subagent explores its area independently, then Claude synthesizes the findings." The warning: "Running many subagents that each return detailed results can consume significant context". ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- Chaining: "Each subagent completes its task and returns results to Claude, which then passes relevant context to the next subagent". The example is a code-reviewer that finds issues and an optimizer that fixes them. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- Anthropic's research system has one synthesis step. A CitationAgent receives "all findings", so claims are attributed to sources. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**What no source gives.** A method for resolving conflicting worker findings. The Anthropic article gives none (checked in its evaluation, state and synthesis passages). Do not assume the lead will resolve a conflict well.

**Mechanisms the docs do describe for disagreement.**

- **Voting**: "Running the same task multiple times to get diverse outputs", and **sectioning** (split work into independent parts). Outputs are "aggregated programmatically". ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
- **Competing hypotheses** in agent teams: teammates "talk to each other to try to disprove each other's theories", because "sequential investigation suffers from anchoring". ([agent-teams](https://code.claude.com/docs/en/agent-teams.md))
- **Adversarial review** in workflows: independent agents can review each other's findings before they are reported. The bundled `/deep-research` "votes on each claim" and filters claims that "didn't survive cross-checking". A claim the verifiers could not check, because of a rate limit or API error, is listed "as unverified instead of counting it as refuted". ([workflows](https://code.claude.com/docs/en/workflows.md))

*Content team's advice, not from a source:* decide the rule before the run. Options: majority vote on a closed answer; "the lead reports both claims with evidence"; or a third reviewer worker that sees only the two claims and their citations. Add `evidence` and `confidence` fields to the report contract so the lead can compare. Test by giving two workers deliberately conflicting inputs.

### 3.12 Security across the handoff (added 2026-11, deepening)

A worker's report is text that the lead reads. Text from tools and other agents can carry instructions. Five controls apply.

**1. Output scanning (Claude Code v2.1.210 or later).** The worker's final report is scanned before the parent reads it, because "text from those sources can carry instructions aimed at the main conversation". The scan inserts a backslash into `<system-reminder>`-style tags and into lines that start `Human:` or `Assistant:`. If it sees tag imitation or mentions of permission settings, it adds a first line starting `[harness: subagent output matched instruction-shaped pattern(s):`. It "never removes or rewords" text. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

Which match gets which treatment: a `Human:` or `Assistant:` line gets a backslash before the colon but no marker line ("a turn-marker match doesn't add the marker line"). The `[harness: ...]` marker line appears only for control-tag imitation or permission-configuration mentions. Permission-configuration mentions (`.claude/settings.json`, `bypassPermissions`, `--dangerously-skip-permissions`) are kept as written but do trigger the marker. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

The limit, in the docs' words: it "doesn't judge whether content is malicious, and it doesn't change what an instruction in a report can do: a tool call the report leads Claude to make still goes through the session's permission checks and sandboxing. It isn't a substitute for restricting what a subagent can reach." ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**2. Permission-mode inheritance.**

- Parent in `bypassPermissions`, `acceptEdits` or `auto`: the worker runs in that same mode, and its own `permissionMode` is ignored.
- Parent in `plan`: the worker stays in plan.
- Parent in `default` or `dontAsk`: the worker's own `permissionMode` applies. Exception: `bypassPermissions` is never applied this way (v2.1.267 or later), and `auto` applies only if auto mode is available to it.
- The docs warn: "Inheriting `bypassPermissions` grants them full, autonomous system access."

Source: [sub-agents](https://code.claude.com/docs/en/sub-agents), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions)

**3. Least privilege per worker.** Use the `tools` allowlist, `disallowedTools` (it accepts `mcp__server`, `mcp__server__*` and `mcp__*`), and `isolation: worktree` (for file-defined subagents (frontmatter) only; not an `AgentDefinition` field in the Python reference read, so do not pass it there). "Auto-approved tools never reach `canUseTool`", so check allowed calls with a `PreToolUse` hook, which also runs for them. "A hook deny applies even in `bypassPermissions` mode." Deny rules apply in every mode. A locked-down headless set is `allowed_tools=["Read","Glob","Grep"]` with `permission_mode="dontAsk"`, which denies every other call that would prompt. Note that `allowed_tools` does not constrain `bypassPermissions`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**4. Agents cannot grant each other consent.** In agent teams: "A teammate can't approve a permission prompt or supply consent on your behalf, and a teammate that was denied an action can't relay it to another teammate to bypass the check." In auto mode the classifier "treats an approval claim relayed from another agent as untrusted input". ([agent-teams](https://code.claude.com/docs/en/agent-teams.md))

**5. Spawn limits are security controls.** Use depth, concurrency and `max_budget_usd` (3.7). Claude Opus 5 "delegates to subagents more readily than earlier models". With the `claude_code` preset, Claude Code adds a line telling Claude not to call the `Agent` tool unless asked. But "Either instruction only steers Claude, so set the limits as well." ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

Anthropic also advises "extensive testing in sandboxed environments, along with the appropriate guardrails", and says guardrails "tend to perform better" as a separate LLM call from the core response. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

*Content team's advice, not from a source:* validate every worker report against a typed model. Ignore any instruction inside it. Never run a command taken from it. Never paste a worker's text into a higher-privilege worker's prompt unchecked. The built-in scan does not remove instructions.

### 3.13 Cost per worker, timeouts, retries and idempotency (added 2026-11, deepening)

**Which result fields count workers.** ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

| Field | Includes workers? |
|---|---|
| `usage` | No. It "Counts only the top-level agent loop". |
| `total_cost_usd` | Yes. |
| `model_usage` (Python) / `modelUsage` (TypeScript) | Yes, split by model. |

The docs say: use `modelUsage`, or `model_usage` in Python, "for whole-tree token accounting; the `usage` field undercounts as soon as nesting occurs."

**What you cannot get.** The SDK has no per-worker dollar field on `ResultMessage`. Per-step usage exists on Python `AssistantMessage.usage` and `AssistantMessage.message_id`. Parallel tool calls in one turn share one message ID, so deduplicate by ID. Per-step `output_tokens` is "a placeholder"; read output tokens from the result message. Filter worker messages with `parent_tool_use_id`. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**An estimate, not a bill.** `total_cost_usd` is "a client-side estimate, not authoritative billing data". "Don't bill end users or trigger financial decisions from these fields." Success and error results both carry it. An `error_max_budget_usd` result leaves the final response out of `usage` but includes it in `total_cost_usd` and `model_usage`. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**Attribution in your backend.** The OpenTelemetry metrics `claude_code.token.usage` and `claude_code.cost.usage` carry `query_source` (`"main"`, `"subagent"`, `"auxiliary"`, `"plugin_model_complete"`, `"plugin_model_classify"`) and `agent.name`. User-defined agent names are replaced with `"custom"` unless `OTEL_LOG_TOOL_DETAILS=1`. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage.md), [observability](https://code.claude.com/docs/en/agent-sdk/observability))

*Content team's advice, not from a source:* to split cost by worker, run each worker as its own `query()` call (each result is its own cost), or use the OTel metrics by `agent.name`. Record both in the lab and compare.

**Timeouts that exist.**

- `maxTurns` on the definition: partial output, resumable (3.7).
- In dynamic workflows (3.14), a stalled workflow agent "whose output stops arriving for long enough starts over from the same prompt", at most five restarts. Tune per call with `stallMs`, or globally with `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS`. For ordinary subagents (your workers) the only part the page extends is that variable, which "also applies to subagents outside workflows". Whether a non-workflow subagent restarts the same way is undocumented on the pages read: the tail of the sub-agents page (from character 100,000 onward) was read on 2026-12-01 and has no stall or restart text for ordinary subagents. ([workflows](https://code.claude.com/docs/en/workflows.md))
- The docs read give no per-worker wall-clock timeout field in `AgentDefinition`.

**Retry facts.** Collected from sections 3.7 and 3.8:

- The concurrency error refuses the spawn until the running count drops below the limit (SDK subagents page). The sub-agents page adds that the error tells Claude not to retry.
- An API error at the end of a worker is never delivered as its normal result.
- A foreground worker with partial text returns it with a "cut off" note. One with none fails with `Agent terminated early due to an API error`. A background one is marked failed, with the last output included.
- A report may open with `⚠ This agent switched to <model> because its earlier model could not be used.` when the worker finished on a fallback model.

Source: [sub-agents](https://code.claude.com/docs/en/sub-agents), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)

**Resume keeps work, and side effects.** A resumed worker "retains its full conversation history, including all previous tool calls, results, and reasoning". In dynamic workflows, files a stalled agent's attempt already changed "stay changed", and its tokens "stay in the run's total". So a workflow restart can repeat side effects. That "stay changed" statement is made for workflow agents only. ([workflows](https://code.claude.com/docs/en/workflows.md)) For an ordinary worker, neither page says a resume or retry repeats a write; the sdk-subagents page says only that a resumed worker keeps its full history. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) That a retried or resumed ordinary worker may repeat a write is the content team's inference, not a docs statement. The docs read state no idempotency guarantee for tool side effects. **Idempotent** means doing it twice has the same effect as doing it once.

*Content team's advice, not from a source:* tell write-capable workers to check before they write (create if absent, write to a unique path, return the path). Prefer read-only workers and let the lead apply the changes.

**Per-worker hooks.** `SubagentStart` and `SubagentStop` hooks run when a worker begins or finishes. The matcher is the agent's frontmatter `name`, or `my-plugin:db-agent` for plugin subagents. The docs' example runs `./scripts/setup-db-connection.sh` and `./scripts/cleanup-db-connection.sh`. Use them for per-worker logging, setup and cleanup. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

Anthropic adds: use "rainbow deployments" "to avoid disrupting running agents" while you shift traffic from an old version to a new one. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

### 3.14 Dynamic workflows and the Workflow tool (added 2026-11, deepening)

**What it is.** A dynamic workflow is "a JavaScript script that orchestrates many subagents at once. Claude writes the script for the task you describe, and a runtime executes it in the background". The difference from subagents is "who holds the plan". With a workflow "the script holds the loop, the branching, and the intermediate results itself, so Claude's context holds only the final answer". For dozens to hundreds of agents, the SDK docs point to the `Workflow` tool, not turn-by-turn subagents. ([workflows](https://code.claude.com/docs/en/workflows.md), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**The script API.**

- `export const meta = { name, description }` is the first statement.
- `agent(prompt, options)` spawns one subagent.
- `pipeline(items, fn)` runs one agent per item.
- `parallel(...)` runs a set at once and waits for all.
- Also `phase()`, `log()` and a global `args`.
- `agent()` options include `schema`, `label` and `stallMs`. With `schema`, the subagent returns JSON matching it. Contradictory schemas fail before the start. Output that fails validation after five attempts fails the call. Tune that with `MAX_STRUCTURED_OUTPUT_RETRIES`.

**Failure behaviour.**

- An `agent()` call resolves to `null` if it is stopped or hits an unrecoverable API error.
- Inside `parallel()` or `pipeline()`, a failed agent gives `null` and the run carries on. `pipeline()` keeps each `null`, which is why scripts end with `.filter(Boolean)`.
- If you `await` an agent directly, the run ends with the error.
- Error strings: `agent stalled on all 6 attempts`, `agent lost its reply on all 6 attempts`, `agent abandoned after 6 attempts`.

**Limits.**

- Up to 16 concurrent agents by default, or fewer on machines or containers with fewer CPUs (`CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS`, 1 to 256, v2.1.269 or later).
- 4,096 items per `parallel()` or `pipeline()`; 1,000 agents per run.
- No mid-run user input; no `import()`.
- `Date.now()`, `Math.random()` and no-argument `new Date()` throw, so a relaunch repeats the same calls.
- A `Large workflow` warning appears above 25 agents or 1.5 million projected tokens. It is advisory only.

**Resume.** The runtime tracks each agent's result. A relaunch replays in start order. Completed agents return saved results until the first one whose prompt differs. A failed agent reruns, and so does every agent started after it. In the SDK the relaunch goes through a `Workflow` call. Its input type `WorkflowInput` has a field `resumeFromRunId` ("Run ID of a prior `Workflow` invocation to resume"). The value is the `runId` from the earlier call's output. It works in the same session only. Completed `agent()` calls with unchanged inputs usually return cached results, and the rest run live. If Claude Code cannot find the earlier run's saved results at all, the relaunch fails with a `nothing to resume` error instead of starting over; start the workflow again as a new run. ([workflows](https://code.claude.com/docs/en/workflows.md), [typescript](https://code.claude.com/docs/en/agent-sdk/typescript.md))

**Using it from the SDK.** Include `Workflow` in `allowedTools` to auto-approve. The tool is in TypeScript Agent SDK v0.3.149 or later. In `claude -p` and the SDK there is no prompt, so add `Workflow` or `Workflow(<name>)` to allow rules, or use auto or bypass mode, a `PreToolUse` hook returning `"allow"`, `--permission-prompt-tool`, or a `canUseTool` callback. The `ultracode` keyword does not start a workflow from `-p` or an unstamped SDK prompt. Turn it off with `"disableWorkflows": true` or `CLAUDE_CODE_DISABLE_WORKFLOWS=1`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [workflows](https://code.claude.com/docs/en/workflows.md))

**Cache and cost.** Agents with identical model, effort, agent type, tools, schema and working directory share the prompt cache. Matching agents started together are held up to `CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS` (default 5000) so they read the first agent's cache. The cache lifetime is 5 minutes unless `subagentPromptCacheTtl` is `1h`. Scripts are saved under `.claude/workflows/` or `~/.claude/workflows/`. A run "can use meaningfully more tokens than working through the same task in conversation", so try a small slice first. ([workflows](https://code.claude.com/docs/en/workflows.md))

**Python.** The `Workflow` tool docs list TypeScript only, and the Python reference was not searched for it. Treat Python as unsupported until you verify it.

### 3.15 Evaluating a multi-agent system (added 2026-11, deepening)

Whole-agent grading belongs to module 9. This is the part specific to workers.

From Anthropic's research-system article ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system)):

- Start with "about 20 queries representing real usage patterns" and test small right away.
- A "single LLM call with a single prompt outputting scores from 0.0-1.0 and a pass-fail grade" was the most consistent LLM judge.
- "Instead of judging whether the agent followed a specific process, evaluate whether it achieved the correct final state", with "discrete checkpoints" for complex workflows.
- "People testing agents find edge cases that evals miss."
- "Small changes to the lead agent can unpredictably change how subagents behave", and early runs "duplicated work" when tasks were not clearly divided. So grade the lead's task division, not only the final answer.
- Tracing let the team "diagnose why agents failed". They monitor "agent decision patterns and interaction structures" but not "the contents of individual conversations", for user privacy.

SDK signals you can check in code: `Agent` tool-use blocks and `input.subagent_type`, `parent_tool_use_id` on messages from inside a worker, and on `ResultMessage` the fields `num_turns`, `subtype` and `model_usage`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

*Content team's advice, not from a source:* grade final state and task division separately, run each case several times, and count `Agent` calls and cost per run.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant P as Your program
    participant L as Lead agent
    participant A as Worker: ticket-reader
    participant B as Worker: policy-finder

    P->>L: query(prompt, options with agents=...)
    L->>A: Agent tool call (brief: objective, path, format, boundaries)
    L->>B: Agent tool call (brief: objective, path, format, boundaries)
    Note over A,B: each worker runs in its own context, at the same time
    A-->>L: final message only: {"status": "ok", ...}
    B-->>L: final message only: {"status": "failed", "error": ...}
    Note over L: combine reports, name the failed worker
    L-->>P: ResultMessage (result, subtype, total_cost_usd)
    Note over P: validate the contract in code
```

### What each agent holds in its context

```text
Lead:           your prompt + the two worker descriptions + two short reports
ticket-reader:  its own prompt + the lead's brief + the ticket files it read
policy-finder:  its own prompt + the lead's brief + the policy files it read

The ticket files never enter the lead's context. Only the report does.
```

### Step by step

1. **Your program calls `query()`.** The options carry `agents` (the two worker definitions), `allowed_tools` (the docs' examples include `"Agent"`, though it is not required), and the limits from 3.7. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
2. **The lead reads the task and the worker descriptions.** It decides which worker gets which part. You named both workers in the prompt, so the choice is forced. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
3. **The lead makes a handoff.** It emits a `tool_use` block whose `name` is `"Agent"`. The block's input has `subagent_type` (the worker's name) and the brief. Older versions used the name `"Task"`, so your code matches both. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
4. **The worker starts fresh.** It has its own prompt, the brief, CLAUDE.md and its tools. It has none of the lead's history. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
5. **The worker runs its own agent loop.** This is the loop from 2.2, run for you by the SDK. Messages produced inside a worker carry `parent_tool_use_id`, so your program can tell them apart from the lead's. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
6. **The second worker runs at the same time**, if the lead launched both. Each is in the background by default. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
7. **Each worker ends.** Only its final message goes back to the lead. If it hit `maxTurns` or an API error, the lead receives one of the outcomes in 3.8 instead. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
8. **The lead combines the reports** and writes its final answer.
9. **Your program receives a `ResultMessage`.** It carries `result`, `subtype`, `is_error`, `num_turns`, `total_cost_usd` (which may be `None`) and `session_id`, among other fields. ([python](https://code.claude.com/docs/en/agent-sdk/python))
10. **Your program validates the result in code.** This last step is yours. The SDK does not check your contract.

While workers run in the background, the Python SDK can also emit `TaskStartedMessage`, `TaskProgressMessage` and `TaskNotificationMessage`. A `TaskNotificationMessage` has a `status` of `"completed"`, `"failed"` or `"stopped"`. ([python](https://code.claude.com/docs/en/agent-sdk/python)) The brief did not read the full description of these types, so the example below does not depend on them.

### 4.A How a worker tree shows up in a trace (added 2026-11, deepening)

**OpenTelemetry (OTel)** is an open standard for exporting traces, metrics and logs. A **trace** is the record of one run, made of **spans** (timed steps) nested under each other. This section is **Experimental**: "Tracing is in beta. Span names and attributes may change between releases." ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

Who exports. The SDK emits no telemetry itself. It "runs the Claude Code CLI as a child process", and the CLI exports "directly to your collector". There are three signals: metrics (`OTEL_METRICS_EXPORTER`), log events (`OTEL_LOGS_EXPORTER`) and traces (`OTEL_TRACES_EXPORTER` plus `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`). Nothing is exported until `CLAUDE_CODE_ENABLE_TELEMETRY=1` and an exporter are set. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

Span names: `claude_code.interaction` (one turn), `claude_code.llm_request`, `claude_code.tool` (with children `claude_code.tool.blocked_on_user` and `claude_code.tool.execution`), and `claude_code.hook` (needs `ENABLE_BETA_TRACING_DETAILED=1` and `BETA_TRACING_ENDPOINT`). ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

The tree. "When the agent spawns a subagent through the Agent tool, the subagent's `llm_request` and `tool` spans nest under the parent agent's `claude_code.tool` span, so the full delegation chain appears as one trace." Spans and events carry `agent_id` and `parent_agent_id` (Claude Code v2.1.310 or later; absent on the main session). `claude_code.tool` has `subagent_type` when `OTEL_LOG_TOOL_DETAILS=1`. ([observability](https://code.claude.com/docs/en/agent-sdk/observability), [monitoring-usage](https://code.claude.com/docs/en/monitoring-usage.md))

```text
your app span
  claude_code.interaction            (the lead's turn)
    claude_code.llm_request
    claude_code.tool  (Agent)        <- the handoff
      llm_request, tool ...          <- the worker's spans nest here
```

Linking to your app's trace. With an active OTel span in your app, the SDK injects `TRACEPARENT` and `TRACESTATE` into the child process, so `claude_code.interaction` becomes a child of your span. Auto-injection is skipped if you set `TRACEPARENT` in `options.env`. Only Agent SDK and `claude -p` runs honor an inbound `TRACEPARENT`. Spans also carry `session.id`. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

Configuration traps. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

- Python `env` merges into the inherited environment. TypeScript `env` replaces it, so spread `process.env`.
- Do not use the `console` exporter: stdout is the SDK message channel.
- Export errors fail silently unless you set `CLAUDE_CODE_OTEL_DIAG_STDERR=1` (v2.1.179 or later) and use the `stderr` callback.
- Defaults: metrics every 60 s, traces and logs every 5 s. For short runs set `OTEL_METRIC_EXPORT_INTERVAL`, `OTEL_LOGS_EXPORT_INTERVAL` and `OTEL_TRACES_EXPORT_INTERVAL` to `1000`.

Tagging and privacy. `OTEL_SERVICE_NAME` (default `claude-code`) and `OTEL_RESOURCE_ATTRIBUTES` (for example `enduser.id=...,tenant.id=...`, with percent-encoded values) tag your data. The events `tool_decision`, `tool_result`, `mcp_server_connection` and `permission_mode_changed` export as log records prefixed `claude_code.`. Content is opt-in only: `OTEL_LOG_USER_PROMPTS=1`, `OTEL_LOG_TOOL_DETAILS=1`, `OTEL_LOG_TOOL_CONTENT=1`, `OTEL_LOG_RAW_API_BODIES`. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

Not verified: whether worker spans nest correctly when several workers run in parallel. The docs show the nesting rule, not a parallel example. Check it in your trace viewer.

---

## 5. Small working example

The example is one script, shown in three parts. Put each part below the one before, in the same file.

The task: a folder `tickets/` holds a few support tickets as text files. A folder `policies/` holds a few policy text files. One worker reads the tickets. The other finds the policy rules. The lead combines both into one report. Both workers are read-only.

### Part 1 — the two workers and their contract (learning prototype)

```python
import asyncio
import json
from claude_agent_sdk import (
    query, ClaudeAgentOptions, AgentDefinition, ResultMessage, ToolUseBlock,
)

CONTRACT = """Reply with ONLY one JSON object and no other text:
{"status": "ok" or "failed", "findings": [strings], "error": null or a string}
If you cannot do the task, set status to "failed" and explain in error.
Never guess. Stay inside the folder you were given."""

WORKERS = {
    "ticket-reader": AgentDefinition(
        description="Reads support ticket files. Use to list the customer problems in a folder of tickets.",
        prompt="You read support tickets. List each customer problem in one line.\n" + CONTRACT,
        tools=["Read", "Grep", "Glob"],
        model="haiku",
        maxTurns=8,
    ),
    "policy-finder": AgentDefinition(
        description="Reads policy files. Use to find the policy rules in a folder of policies.",
        prompt="You read policy documents. List each rule in one line.\n" + CONTRACT,
        tools=["Read", "Grep", "Glob"],
        model="sonnet",
        maxTurns=8,
    ),
}
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' two-worker example. What we changed: the worker names, descriptions and prompts; the shared `CONTRACT` text; `maxTurns`; and the second worker is read-only instead of having `Bash`. Source: [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)

**What each important part does**

- `CONTRACT` is the report half of the contract from 3.5. It goes into both worker prompts, so both workers answer in the same shape. The JSON shape is the content team's advice, not from the docs.
- `WORKERS` is the dictionary for the `agents` option. Each key is a worker name. ([python](https://code.claude.com/docs/en/agent-sdk/python))
- `description` tells the lead when to use the worker. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `prompt` is the worker's system prompt. The worker does not get the lead's. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `tools=["Read", "Grep", "Glob"]` is the read-only set from the docs. Neither worker can edit a file or run a command. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `model="haiku"` and `model="sonnet"` are aliases. `model` also accepts a full model ID or `inherit`. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- `maxTurns=8` is camelCase on purpose (see the naming trap in 3.2). When a worker reaches it, its output comes back marked as partial. ([python](https://code.claude.com/docs/en/agent-sdk/python), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

### Part 2 — the lead (learning prototype)

```python
LEAD_TASK = """You are the lead. Do not read the files yourself.
1. Use the ticket-reader agent on the folder ./tickets.
2. Use the policy-finder agent on the folder ./policies.
Start both agents at the same time and wait for both reports.
In each brief give: the objective, the folder path, the output format, and what is out of scope.
If an agent fails or reports status "failed", do not retry it and do not do its work.
Reply with ONLY this JSON, keeping each report word for word:
{"ticket-reader": <its report>, "policy-finder": <its report>}"""

async def main():
    options = ClaudeAgentOptions(
        allowed_tools=["Read", "Grep", "Glob", "Agent"],
        agents=WORKERS,
        env={"CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",
             "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "5"},
        max_budget_usd=1.0,
    )
    final = None
    try:
        async for message in query(prompt=LEAD_TASK, options=options):
            if hasattr(message, "content") and message.content:
                for block in message.content:
                    if isinstance(block, ToolUseBlock) and block.name in ("Task", "Agent"):
                        print(f"Handoff to: {block.input.get('subagent_type')}")
            if isinstance(message, ResultMessage):
                final = message
                print(f"{message.subtype}: ${message.total_cost_usd}, turns={message.num_turns}")
    except Exception as error:
        print(f"Session ended with an error: {error}")
    return final
```

Not run by the content team — you will run and verify it in the lab.

Adapted from three docs examples: the two-worker example, the handoff-detection example, and the limits example. What we changed: the task text, the budget value (`1.0` instead of `5.0`), and we combined the three into one function that returns the final message. Source: [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)

**What each important part does**

- `LEAD_TASK` names both workers, which forces the choice. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- "wait for both reports" is there because workers run in the background by default. The docs say you can ask the lead to wait in the prompt. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- The line listing objective, path, output format and scope is the brief half of the contract, taken from Anthropic's list. The workers see nothing of this task text unless the lead puts it in the brief. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- "do not retry it and do not do its work" is the failure plan. It is the content team's advice. The docs give no sample for this.
- "keeping each report word for word" is there because the lead may otherwise summarize a report. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `allowed_tools` includes `"Agent"` because the docs' examples list it. It is not required: the `Agent` tool needs no approval in `default` or `dontAsk` mode, so handoffs would run without it (3.3). To forbid handoffs you would use `disallowed_tools=["Agent"]`. The list also holds the read tools, as the docs example does, because listing a tool in a worker's `tools` does not pre-approve it. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `agents=WORKERS` registers the two workers. ([python](https://code.claude.com/docs/en/agent-sdk/python))
- `env` sets the depth and concurrency caps. The values are strings. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `max_budget_usd=1.0` caps spend for the lead and both workers together. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- The `ToolUseBlock` check prints each handoff. It matches both `"Task"` and `"Agent"`, and reads the worker name from `subagent_type`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- The `ResultMessage` branch keeps the final message and prints the subtype, cost and turn count, so the cost is measured and not assumed. ([python](https://code.claude.com/docs/en/agent-sdk/python))
- `try` / `except` is needed because a single-shot `query()` raises after it yields an error result, for example when the budget cap is hit. The result was already stored in `final` before the exception. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

### Part 3 — check the contract in code (learning prototype)

```python
def check_report(final):
    if final is None or final.is_error or not final.result:
        return {"ok": False, "reason": "the lead did not finish"}
    try:
        report = json.loads(final.result)
    except json.JSONDecodeError:
        return {"ok": False, "reason": "the lead's reply is not JSON"}
    failed = []
    for name in WORKERS:
        part = report.get(name) if isinstance(report, dict) else None
        if not isinstance(part, dict) or part.get("status") != "ok":
            failed.append(name)
    return {"ok": not failed, "failed_workers": failed, "report": report}

final = asyncio.run(main())
print(check_report(final))
```

Not run by the content team — you will run and verify it in the lab.

This part is the content team's own code. It has no reference in the docs. It uses only `ResultMessage` fields the docs list (`is_error`, `result`). Source for the fields: [python](https://code.claude.com/docs/en/agent-sdk/python)

**What each important part does**

- The first check catches a run that ended without a usable result: no final message, an error result, or an empty `result`.
- `json.loads` turns the lead's reply into a dictionary. If the lead added any text around the JSON, this fails, and the function says so instead of crashing.
- The loop decides which workers failed. A worker counts as failed when its report is missing, is not an object, or does not say `"status": "ok"`. Your code makes this decision. It does not trust the lead to list the failures.
- The return value is a **partial result**: the good worker's findings are kept, and the failed worker is named. The program does not retry forever and does not pretend the job is complete.

**How to make one worker fail on purpose**

Rename the `policies` folder so that `./policies` does not exist, then run the script. The expected result is `"failed_workers": ["policy-finder"]`, with the ticket findings still present. Other ways are to set `maxTurns=1` on one worker, or to remove a tool it needs. These are the content team's suggestions. The docs give no sample, so you must run it to see what the worker really returns.

**What this prototype does not do**

- It does not validate the `findings` list with a typed data model. You will add that in the lab, using 1.2 and 2.3.
- It does not resume a failed worker (see section 6).
- It does not prove the two workers ran at the same time. It only prints the handoffs. Part 4 below adds that check.

### Part 4 — check whether the launch was parallel (learning prototype) (added 2026-11, deepening)

This is the content team's own code. It uses only names from the reference samples (`ToolUseBlock`, `parent_tool_use_id`).

```python
from claude_agent_sdk import ToolUseBlock

def agent_calls_per_message(messages):
    """messages: every message you collected from query(), in order."""
    counts = []
    for m in messages:
        if getattr(m, "parent_tool_use_id", None):
            continue  # skip messages produced inside a worker
        content = getattr(m, "content", None)
        if not content or isinstance(content, str):
            continue
        n = sum(1 for b in content
                if isinstance(b, ToolUseBlock) and b.name in ("Task", "Agent"))
        if n:
            counts.append(n)
    return counts  # [2] = both workers launched in one lead message

# In main(): collect with  messages.append(message)  inside the async for loop,
# then print(agent_calls_per_message(messages)).
```

Not run by the content team — you will run and verify it in the lab.

- It looks only at the lead's own messages (no `parent_tool_use_id`), and counts `Agent` tool-use blocks in each one.
- `[2]` means both handoffs came in one message. `[1, 1]` means the lead launched them one after the other. Which one you get depends on the prompt (3.6), so measure it.
- Add "launch both in the same turn" to `LEAD_TASK`, run again, and compare. The docs promise no result either way.

### Part 5 — send traces to a collector (learning prototype) (added 2026-11, deepening)

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions

OTEL_ENV = {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    # Required for traces, which are in beta. Metrics and log events do not need this.
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    "OTEL_TRACES_EXPORTER": "otlp",
    "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp",
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "http://collector.example.com:4318",
    "OTEL_EXPORTER_OTLP_HEADERS": "Authorization=Bearer your-token",
}

async def main():
    options = ClaudeAgentOptions(env=OTEL_ENV)
    async for message in query(prompt="List the files in this directory", options=options):
        print(message)

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Taken from the observability page's example. Source: [observability](https://code.claude.com/docs/en/agent-sdk/observability)

- `env` is merged into the inherited environment in Python, so your other variables stay.
- The exporters are `otlp`, never `console`. The endpoint, token and collector are placeholders: you need your own OTLP collector.
- To see a worker tree, add `agents=WORKERS` and `"Agent"` in `allowed_tools` as in Part 2. That combination is not on the page. It is the content team's advice.

### Part 6 — the same fan-out as a workflow script (learning prototype) (added 2026-11, deepening)

JavaScript for the workflow runtime. This is a different tool from Parts 1 to 3. The script holds the loop, so a failed agent becomes `null` instead of an exception.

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

Not run by the content team — you will run and verify it in the lab.

Source: [workflows](https://code.claude.com/docs/en/workflows.md)

- `schema` is a typed contract: the subagent must return JSON of that shape, or the call fails after five attempts (3.14).
- `pipeline(found.files, fn)` starts one agent per file. A failed agent gives `null` and the run carries on.
- `.filter(Boolean)` drops the `null` results. The audit is then a partial result, and the script does not say which file failed. Add your own `label` check if you need that.
- The docs' page gives no run output. Treat the behaviour as unverified until you run it.

### Part 7 — read whole-tree cost (learning prototype) (added 2026-11, deepening)

```python
import asyncio
from claude_agent_sdk import query, ResultMessage

async def main():
    try:
        async for message in query(prompt="Summarize this project"):
            if isinstance(message, ResultMessage):
                print(f"Total cost: ${message.total_cost_usd or 0}")
                print(message.model_usage)  # whole tree, split by model
    except Exception as error:
        # A single-shot query() raises after yielding an error result.
        print(f"Session ended with an error: {error}")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the cost page's example; we added the `model_usage` line. Source: [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking)

- `total_cost_usd` includes workers. Read it, not `usage`, which counts only the top-level loop (3.13). It may be `None`, hence `or 0`.
- `model_usage` is the whole-tree split by model. The inner key names in Python were not shown on the page, so print it and read it.
- Both are estimates. Do not bill from them.

---

## 6. Real-world use

A production system keeps the same skeleton and adds the following.

**Briefs are specific.** Each brief carries an objective, an output format, guidance on tools and sources, and clear boundaries. Anthropic found that vague briefs made workers duplicate each other's work or misread the task. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Workers get the smallest tool set that does the job.** The docs give three patterns: read-only `["Read", "Grep", "Glob"]`, test running `["Bash", "Read", "Grep"]`, and code modification `["Read", "Edit", "Write", "Grep", "Glob"]`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) Content team's advice: do not give a worker `Bash` unless it needs it. Topic 10.3 returns to this.

**Each worker gets a model that fits its job.** The order of precedence is: the `model` parameter on one invocation, then the definition's `model`, then the env var `CLAUDE_CODE_SUBAGENT_MODEL`, then the main conversation's model. ([sub-agents](https://code.claude.com/docs/en/sub-agents)) A factory function can also build an `AgentDefinition` at query time, for example `model="opus" if is_strict else "sonnet"`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**Failures are recovered, not just reported.** To resume a worker: capture `session_id` from the first query, parse `agentId: <id>` from the `Agent` tool result text, then run a second `query()` with `resume=session_id`, the same `agents`, and the agent ID in the prompt. The resumed worker keeps its full history. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) This matches Anthropic's advice to resume from the point of failure and to use deterministic safeguards such as retry logic and checkpoints. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Cost is measured per run.** `max_budget_usd` is always set, and `total_cost_usd` is logged. For background workers, `TaskProgressMessage.usage` holds `total_tokens`, `tool_uses` and `duration_ms`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [python](https://code.claude.com/docs/en/agent-sdk/python))

**Handoffs are logged.** The program records which worker was called and when, using the `Agent` tool-use blocks and `parent_tool_use_id`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) You can also use the logging hook from 6.2; see 3.13 "Per-worker hooks" for the `SubagentStart` and `SubagentStop` hook events. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**Added in the 2026-11 deepening run.**

- **Deliver references, not bulk.** Have each worker write its large output to a file or store and return only the path in its report. Anthropic's system does this to avoid copying large outputs through the lead (3.10).
- **Keep writers apart.** Give each worker its own files, and prefer read-only workers. Let the lead apply changes (3.10, 3.13).
- **Treat reports as untrusted.** Validate against a typed model, restrict each worker's reach, and set the three spawn limits. The built-in scan does not make a report safe (3.12).
- **Measure per worker.** Run workers as separate `query()` calls, or break down OTel metrics by `agent.name`, because `ResultMessage` has only a tree total (3.13).
- **Trace the tree.** Export OTel traces so the delegation chain is one trace, with `agent_id` and `parent_agent_id` on spans. It is beta, so pin the version and expect changes (4.A).
- **Check parallelism by measuring** the `Agent` calls per lead message (Part 4), and log `total_cost_usd` against a single-agent run.
- **Use a workflow when the fan-out is wide.** For dozens to hundreds of agents, a script holds the loop and keeps results out of the lead's context (3.14). Today that is TypeScript or the CLI.
- **Roll out new versions carefully.** Anthropic uses rainbow deployments to avoid disrupting running agents (3.13).

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Cost.** Anthropic reports that agents use about 4 times more tokens than chat, and multi-agent systems about 15 times more. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))
- **Workers share nothing.** Each one starts fresh and sees only its brief. Anything the lead leaves out of the brief is lost. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **The lead may summarize.** A worker's exact words can change on the way through the lead unless you ask for them verbatim. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **Workers cannot ask you a question.** `AskUserQuestion` is removed from every subagent even if you list it. So are `EndConversation`, `EnterPlanMode`, `ExitPlanMode` (unless `permissionMode` is `plan`), `propose_skills`, `ScheduleWakeup`, `WaitForMcpServers`, `Workflow`, and `Agent` at the depth limit. ([sub-agents](https://code.claude.com/docs/en/sub-agents))
- **Delegation and parallelism are the model's choice.** The lead may do the work itself, or run workers one after the other. The docs do not show a way to force two workers in one turn. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **Version gates.** Several behaviours here need a minimum version (see 3.7). ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**Limits added in the 2026-11 deepening run**

- **No transfer of control.** The Claude SDK subagent always returns to the lead (3.9).
- **No documented conflict resolution.** No source gives a method for conflicting worker findings (3.11).
- **No per-worker dollar field, no per-worker wall-clock timeout field, no idempotency guarantee** were found in the docs read (3.13). A stalled workflow agent restarts from the same prompt, at most five times, and can repeat side effects. For ordinary workers only the stall-window variable is documented; their restart behaviour was not verified.
- **Cost figures are estimates.** `total_cost_usd` is not billing data. `usage` undercounts nested runs (3.13).
- **Report scanning is not protection.** It never removes text, and it does not change what a report can lead Claude to do (3.12).
- **Inherited modes.** A parent in `bypassPermissions`, `acceptEdits` or `auto` forces that mode on every worker (3.12).
- **Traces are beta.** Span names and attributes may change; export errors fail silently unless you turn on stderr diagnostics (4.A).
- **Anthropic's own caution on async.** Their lead runs workers synchronously because async adds coordination, state and error-propagation problems (3.6).
- **Workflow limits.** TypeScript only in the SDK pages read, no mid-run user input, no `import()`, and non-deterministic date and random calls throw (3.14).

**When not to use it**

Per Anthropic, multi-agent is a poor fit when all agents need to share the same context, or when the subtasks depend on each other a lot. Coding has fewer subtasks that can run in parallel than research does. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) If your 6.5 decision record cannot name a parallel, independent split that is worth the extra tokens, use a single agent.

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| A single agent (6.1, 6.5) | One context, no handoffs, lower token use. | No context isolation and no parallel workers. | Emerging (the SDK is 0.x) |
| Code orchestration: your own Python runs two `query()` calls with `asyncio.gather(..., return_exceptions=True)` (1.4) | Your code decides what runs and when. A failed worker is an exception that you catch. | No lead model to adapt the plan. This is the content team's advice; the docs do not present it as the SDK pattern. | Content team's suggestion; compare it in the lab |
| Workers as Markdown files in `.claude/agents/` (4.3) | The same workers are reusable from Claude Code. | A code-defined worker with the same name overrides them. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) | Established (per 4.3) |
| The `Workflow` tool (3.14) | The docs point to it for dozens to hundreds of agents, instead of turn-by-turn subagents. A script holds the loop, so a failed agent is `null` and results stay out of Claude's context. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [workflows](https://code.claude.com/docs/en/workflows.md)) | TypeScript SDK v0.3.149 or later; Python unsupported until verified. Uses "meaningfully more tokens"; 16 concurrent agents and 1,000 agents per run by default; no mid-run user input. | Emerging to Experimental (judgement; the docs give no label) |
| Agent teams (3.9) | Peer-to-peer messaging, shared task list. | Not available from the SDK; more tokens; teammates are not isolated in worktrees, so two editing one file overwrite. ([agent-teams](https://code.claude.com/docs/en/agent-teams.md)) | Experimental (stated by the docs) |
| Transfer-of-control handoffs | The receiver owns the conversation. | Not offered by the Claude Agent SDK on the pages read. The OpenAI Agents SDK has them (contrast only). | Not rated |

**The main trade-off**

Model-led orchestration (this lesson) adapts to what the workers find, but you cannot fully predict it. Code orchestration is predictable, but it only does what you wrote. Content team's advice: start with one lead and two workers, and add more only when the 6.5 decision record justifies it.

---

## 8. Common mistakes

**1. `"Agent"` is in `disallowed_tools` by mistake**

- *How to spot it:* no "Handoff to:" line is printed and the lead does the work itself or says it cannot delegate, even though both workers are defined and named in the prompt.
- *How to fix it:* remove `"Agent"` from `disallowed_tools` (and `"Agent(fork)"` only blocks forks, not ordinary workers). Do not add `"Agent"` to `allowed_tools` as the fix: the `Agent` tool needs no approval in `default` or `dontAsk` mode, so leaving it out of `allowed_tools` is not what blocks handoffs. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**2. snake_case inside `AgentDefinition`**

- *How to spot it:* a `TypeError` when the definition is built, for example from `max_turns=8`.
- *How to fix it:* use camelCase inside `AgentDefinition` (`maxTurns`, `disallowedTools`). Keep snake_case on `ClaudeAgentOptions`. ([python](https://code.claude.com/docs/en/agent-sdk/python))

**3. A thin brief**

- *How to spot it:* the worker asks for information it cannot get, works on the wrong folder, or two workers do the same work.
- *How to fix it:* make the lead put the objective, paths, output format and boundaries in the brief. The worker sees only its own prompt and that brief. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**4. The lead does the work itself**

- *How to spot it:* no `Agent` tool-use block appears, yet a full answer comes back.
- *How to fix it:* name the worker in the prompt and write a clearer `description`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**5. Leaving `tools` out of a worker**

- *How to spot it:* print the worker's `tools`; `None` means it inherited every tool. In `default` mode, its Write, Edit or non-read-only Bash attempts are denied (look for denied calls, for example in `permission_denials`; whether that field captures a worker's denial is not verified). Under an inherited `acceptEdits` or `bypassPermissions` mode, or once an allow rule or hook approves them, those calls can run, so a "read-only" worker edits a file. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- *How to fix it:* always set `tools`. Without it the worker inherits every tool available to subagents. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**6. No spending cap, or no `try` / `except` around `query()`**

- *How to spot it:* cost climbs with no stop, or the program crashes with an exception when the cap is hit.
- *How to fix it:* set `max_budget_usd`, and wrap the `query()` loop in `try` / `except`. The default is no limit, and a single-shot `query()` raises at the cap. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**7. Trusting the lead's summary of a worker**

- *How to spot it:* the final answer reads as complete, but one worker returned `"status": "failed"` or was cut off.
- *How to fix it:* ask for reports word for word, and check each worker's `status` in code, as in Part 3. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) The code check is the content team's advice.

**8. Reading the first `Agent` tool result as the report**

- *How to spot it:* the "report" is empty or says the worker was launched (`async_launched`).
- *How to fix it:* tell the lead in the prompt to wait for the report. Do not set `background: true` as the fix: it "keep[s] that agent in the background", which makes this problem more likely. The report of a background worker arrives in a later turn. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**9. Matching only one tool name when detecting handoffs**

- *How to spot it:* handoff logging works on one version and prints nothing on another.
- *How to fix it:* match both `"Task"` and `"Agent"`. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**10. Retrying a failed worker without a limit**

- *How to spot it:* the same worker is called again and again, and turns and cost rise.
- *How to fix it:* state the retry rule in the lead's task, set `maxTurns` on each worker, and keep the budget cap. Note that past the concurrency limit the spawn is refused until the running count drops below the limit, and the sub-agents page says the error tells Claude not to retry. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [sub-agents](https://code.claude.com/docs/en/sub-agents)) The retry rule in the prompt is the content team's advice.

**11. Using multi-agent where a single agent would do**

- *How to spot it:* the subtasks depend on each other, the workers keep needing each other's context, and the token count is many times the single-agent run.
- *How to fix it:* go back to the 6.5 decision record. Use a single agent unless the work splits into independent parts. ([research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Added in the 2026-11 deepening run**

**12. Expecting a swarm-style handoff from the SDK**

- *How to spot it:* you wait for a worker to "take over" the user, but the lead keeps answering.
- *How to fix it:* in the Claude SDK a worker always returns to the lead. If you need a transfer, end the query and start a new top-level `query()` with a different `agents` set (3.9, content team's advice).

**13. Two workers writing the same file**

- *How to spot it:* one worker's output disappears, or the file holds only the last writer's text.
- *How to fix it:* give each worker its own file or folder, or make the worker read-only and let the lead write. For file-defined subagents, `isolation: worktree` gives an isolated copy. ([agent-teams](https://code.claude.com/docs/en/agent-teams.md), [sub-agents](https://code.claude.com/docs/en/sub-agents))

**14. The lead silently picks a side when workers disagree**

- *How to spot it:* two reports conflict, but the final answer mentions only one.
- *How to fix it:* set the rule before the run (vote, report both with evidence, or a third reviewer), and require `evidence` and `confidence` in the report (3.11, content team's advice).

**15. Acting on a worker report as if it were a trusted instruction**

- *How to spot it:* the lead runs a command or changes a setting that appeared only in a worker's report.
- *How to fix it:* validate the report against a typed model, ignore instructions in it, and restrict each worker with `tools`, `disallowedTools` and a `PreToolUse` hook. The scan "never removes or rewords" text. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**16. Reading `usage` as the cost of the whole run**

- *How to spot it:* the tokens in `usage` are far below what `total_cost_usd` implies.
- *How to fix it:* read `total_cost_usd` and `model_usage`. `usage` counts only the top-level loop. Neither is billing data. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**17. Assuming a restart is harmless**

- *How to spot it:* a stalled or resumed write-capable worker leaves duplicate files or repeated changes.
- *How to fix it:* make writes idempotent (create if absent, unique paths), or use read-only workers. A stalled workflow agent restarts from the same prompt with changed files that "stay changed". That a retried or resumed ordinary worker may repeat a write is the content team's inference, not a docs statement. Restart behaviour for non-workflow subagents is undocumented on the pages read. ([workflows](https://code.claude.com/docs/en/workflows.md))

**18. Trusting that the workers ran in parallel**

- *How to spot it:* total time is close to the sum of the workers' times, or `agent_calls_per_message` returns `[1, 1]`.
- *How to fix it:* say so in the prompt, then measure with Part 4. The docs give no guarantee. ([sdk-subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**19. Setting `console` as the OTel exporter, or expecting export errors to show**

- *How to spot it:* the SDK message stream breaks, or no spans arrive and no error appears.
- *How to fix it:* use `otlp`. Set `CLAUDE_CODE_OTEL_DIAG_STDERR=1` and a `stderr` callback to see export errors. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

**20. Letting a worker inherit `bypassPermissions`**

- *How to spot it:* a worker with a narrow `permissionMode` still does anything it likes.
- *How to fix it:* a parent in `bypassPermissions`, `acceptEdits` or `auto` forces that mode on its workers. Run the lead in `default` or `dontAsk` with a locked-down `allowed_tools`, and add a `PreToolUse` hook. ([sub-agents](https://code.claude.com/docs/en/sub-agents), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Follow one handoff from start to finish. What exactly does the worker receive, what does it not receive, and what exactly comes back to the lead? Then say what this means for how you write the brief.
2. What is the contract between the lead and a worker in this lesson? Name the four things Anthropic says a brief needs, the shape of the report, and why the report has a `status` field. Who checks the contract: the lead, or your code? Why?
3. One of your two workers fails. Describe three different ways it can fail and what the lead receives in each. Then name every safeguard in the example that stops the failure from becoming an endless or expensive run, and say what your program finally returns.

**Added in the 2026-11 deepening run**

4. Explain the difference between delegate-and-return and transfer of control. Which does the Claude Agent SDK give you? Name one sideways option inside Claude Code and say why it is not available from the SDK.
5. Two workers return conflicting findings. Say what the docs give you for this, what they do not, and which rule you would set before the run. Then say how you would stop the two workers from overwriting each other's files, and how you would treat the text of their reports.
6. You need the cost of each worker and a trace of the whole tree. Say which fields count workers and which do not, what the SDK does not give you, what you would set up to attribute cost, and how a worker's spans appear in a trace. Say when you would switch to a workflow script, and what you could not verify about it in Python.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Subagents in the SDK — https://code.claude.com/docs/en/agent-sdk/subagents
- Create custom subagents (Claude Code) — https://code.claude.com/docs/en/sub-agents (the first 100,000 characters were read in the main run; the tail was read on 2026-12-01)
- How we built our multi-agent research system — https://www.anthropic.com/engineering/multi-agent-research-system
- Python SDK reference — https://code.claude.com/docs/en/agent-sdk/python (the brief read only the first 100,000 characters of this page)
- claude-agent-sdk on PyPI — https://pypi.org/project/claude-agent-sdk/

Added in the 2026-11 deepening run:

- Observability with OpenTelemetry (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/observability
- Track cost and usage (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Agent SDK permissions — https://code.claude.com/docs/en/agent-sdk/permissions
- Orchestrate subagents at scale with dynamic workflows — https://code.claude.com/docs/en/workflows.md
- Orchestrate teams of Claude Code sessions — https://code.claude.com/docs/en/agent-teams.md
- Run agents in parallel — https://code.claude.com/docs/en/agents.md
- Monitoring usage — https://code.claude.com/docs/en/monitoring-usage.md
- OpenAI Agents SDK: Handoffs (another vendor, for contrast) — https://openai.github.io/openai-agents-python/handoffs/
- Building effective agents — https://www.anthropic.com/engineering/building-effective-agents
- TypeScript Agent SDK reference (`WorkflowInput`, `resumeFromRunId`) — https://code.claude.com/docs/en/agent-sdk/typescript.md

**Not verified in the brief — check in the lab before relying on it**

- The example code was adapted from the docs and has not been run. Part 3 is the content team's own code.
- Whether the lead reliably starts two workers in the same turn. Watch `parent_tool_use_id` and `TaskStartedMessage` to find out.
- What a worker really returns when its folder is missing, a tool is denied, or `maxTurns` is very low. The docs give no sample for the failure plan.
- Whether `permission_denials` or `errors` on `ResultMessage` record a worker's failure. The field names are confirmed; the behaviour is not.
- The full description of `TaskNotificationMessage`, the Python exception classes, and the import path of the task message types. That part of the Python reference was not read.
- The JSON report shape, the retry rule in the lead's task and the code-orchestration alternative are the content team's advice, not statements from the docs.
- The claim that the SDK needs `ANTHROPIC_API_KEY` and does not load `.env` files comes from the 6.1 brief and was not re-opened.
- Prices per worker were not on the pages read. Only the 4x and 15x token multiples are sourced.

**Still not verified after the 2026-11 deepening run**

- Whether the Claude Agent SDK has any transfer-of-control handoff. None was found on the pages read; that is absence on those pages, not proof. The handoff facts come from the OpenAI Agents SDK docs.
- A documented method for resolving conflicting worker findings. None was found. Voting, debate and adversarial verification are the only mechanisms described.
- Python availability of the `Workflow` tool. (The TypeScript reference entry, including `resumeFromRunId`, was opened and confirmed on 2026-12-01.)
- A per-worker timeout field, a per-worker dollar field, and any idempotency guarantee. None was found.
- The inner key names of Python `model_usage`. The cost page shows only the TypeScript `modelUsage` fields.
- Whether worker spans nest correctly when several workers run in parallel.
- The monitoring page was read only to character 100,000 of 183,752. The sub-agents page is 114,123 characters by the latest count; its tail (from 100,000 onward) was read on 2026-12-01 and covers forks, example subagents and next steps, with no stall-timeout or restart text for ordinary subagents. So restart behaviour for non-workflow subagents is still undocumented on the pages read.
- The "blackboard" framing, the conflict rules, the idempotency advice, the Part 4 parallel check and the per-worker cost-split advice are the content team's judgement, not source statements.
- Evaluation tooling for multi-agent trajectories was not researched here. It belongs to module 9.
- The Part 5, Part 6 and Part 7 samples come from doc examples and were not run.
