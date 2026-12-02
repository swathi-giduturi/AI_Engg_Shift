# 6.2 Custom tools, MCP servers and hooks inside an SDK agent

**Outcome:** you can give the agent your own tools and your module 5 server, and add a hook that logs calls and can block them.

**Maturity:** **Emerging**. The ideas underneath (tool calling, MCP, hooks before and after a call) are Established. The SDK itself is on a 0.x version line (Python `claude-agent-sdk` 0.2.189, checked 2026-11-25), and the docs carry several recent minimum-version notes, so option names and behaviour still change. Pin the version you install. ([pypi](https://pypi.org/project/claude-agent-sdk/), [hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**Cost note:** every run calls the model, so it costs API credit. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

**Language note:** this lesson uses Python. TypeScript names are given only where they differ in a way you may meet in the docs.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." An SDK agent with only built-in tools can work on files. To do your company's work it needs your tools and your rules. This lesson adds both.
- **R2** — "Build custom tools ... that connect agents to internal systems, APIs, and data sources." Here you connect tools in two ways: written inside the agent program, and served by the MCP server you built in 5.3.

**In real systems**

Three questions come up in every production agent.

1. How does the agent reach our own systems? Answer: custom tools and MCP servers.
2. How do we know what it did? Answer: a hook that logs every tool call.
3. How do we stop it doing something we forbid? Answer: permissions, plus a hook that can block a call.

Later topics build on this one: 6.6 (multi-agent), 8.8 (a search tool for the agent), 9.5 (tracing), 10.1 (threat model) and 13.3 (containers). Keep your code.

---

## 2. Prerequisites

- **6.1 Agent SDK basics.** You can build one agent in code, pass it options, and run it under restricted permissions. You know that the agent sends back a stream of messages that your code reads.
- **4.4 Hooks.** You have written hooks in Claude Code that block a risky action and log tool calls. You know the idea: code that runs when an event happens.
- **5.3 Build an MCP server that offers tools.** You have a server that wraps a mock internal API. You know what an MCP server, a tool and a transport are.

Setup you need for this topic: Python 3.10 or later, the package `claude-agent-sdk` (`uv add claude-agent-sdk`, or `pip install claude-agent-sdk` in a virtual environment), and an API key set as `ANTHROPIC_API_KEY` in the shell that runs the agent. The SDK does not load `.env` files for you. The example also needs `httpx` (`uv add httpx` or `pip install httpx`). ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart), [custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 A custom tool

A **custom tool** is a function you write that the agent may call. It has four parts. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

| Part | What it is |
|---|---|
| Name | What the tool is called. |
| Description | Text that tells Claude what the tool does. |
| Input schema | The inputs the tool takes and their types. |
| Handler | Your function. It receives the inputs and returns the result. |

In Python you define a tool with the `@tool` decorator. (A **decorator** is a line starting with `@` placed above a function; it wraps the function with extra behaviour.) ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

### 3.2 The in-process MCP server

The SDK does not take loose tool functions. You wrap them in a server with `create_sdk_mcp_server`. This server "runs in-process inside your application, not as a separate process." **In-process** means it lives inside your Python program. Nothing extra is started. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

So inside the SDK, your own tools look the same to the agent as tools from any MCP server. That is why the next ideas (naming, permission) apply to both.

### 3.3 An external MCP server

An **external MCP server** is one that runs outside your program, such as your 5.3 server. You describe how to reach it with a small config. The docs give a rule of thumb. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

| You have | Config type | Shape |
|---|---|---|
| A command to run | **stdio** | `{"command": ..., "args": [...], "env": {...}}` |
| A URL | **HTTP** (or SSE) | `{"type": "http", "url": ..., "headers": {...}}` |
| Tools in your own code | **SDK MCP server** | the object returned by `create_sdk_mcp_server` |

Source: [mcp](https://code.claude.com/docs/en/agent-sdk/mcp), [python](https://code.claude.com/docs/en/agent-sdk/python).

All three go in the same option: `mcp_servers`, a dictionary. The key is a name you choose. The value is the config. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

### 3.4 How MCP tools are named

Every MCP tool gets a full name of this form:

```text
mcp__<server-name>__<tool-name>
```

The server name is the key you used in `mcp_servers`. Characters such as `.` and spaces in the key become `_`. So key `my.server` with tool `list_issues` gives `mcp__my_server__list_issues`. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

You need this full name in two places: the permission list and the hook matcher.

### 3.5 Permission: seeing a tool is not the same as being allowed to call it

"MCP tools require explicit permission before Claude can use them. Without permission, Claude will see that tools are available but won't be able to call them." ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

You give permission by listing tool names in `allowed_tools`. One tool: `mcp__db__query`. A whole server, with a wildcard: `mcp__weather__*`. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

There are two separate layers. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

- **Availability** decides whether a tool is in Claude's context at all. It is set by the `tools` option, or by a bare name in `disallowed_tools`.
- **Permission** decides whether a call is approved. It is set by `allowed_tools`, or by a scoped entry in `disallowed_tools` such as `"Bash(rm *)"`.

### 3.6 A hook

A **hook** is a callback function that the SDK runs when an agent event happens. (A **callback** is a function you hand to other code so that it can call the function later.) You know hooks from 4.4. There they were shell commands in a settings file. Here they are Python functions in your program. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

The events this lesson uses. Names are case-sensitive. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

| Event | When it fires | Use here |
|---|---|---|
| `PreToolUse` | A tool call was requested. The hook can block or modify it. | Log the request. Block it. |
| `PostToolUse` | A tool returned a result. | Log the result. |
| `PostToolUseFailure` | A tool failed. | Log the failure. |

Other events in both SDKs include `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PermissionRequest` and `Notification`. Some events, such as `SessionStart` and `SessionEnd`, exist as callbacks only in TypeScript. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

Three words in that list are new, so here are plain definitions (added 2026-11, deepening). A **subagent** is a separate agent that the main agent starts through the `Agent` tool, with its own context. You build them in 6.6; here you only need the word. **Compaction** is the SDK summarising older messages to free space in the context. A **plugin** is a folder that bundles skills, hooks, agents and MCP servers. (Compaction: the skills page says `/compact` "reduces the size of your conversation history by summarizing older messages", [skills](https://code.claude.com/docs/en/agent-sdk/skills). The one-line wording for subagent and plugin is the content team's plain-English summary, not a quote; related pages: [subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [plugins](https://code.claude.com/docs/en/agent-sdk/plugins).)

### 3.7 A matcher

A **matcher** chooses which tool calls a hook applies to. It matches the tool name only. It does not look at file paths or arguments. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

- `"Write|Edit"` — an exact list of two tool names.
- `"^mcp__"` — a regex that matches every MCP tool.
- No matcher — matches every event of that type.

To filter by something inside the call, such as a file path, read `tool_input` inside the callback. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

### 3.8 How a hook blocks

A `PreToolUse` hook answers by returning a dictionary. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

- Return `{}` to make no decision. The normal permission flow then applies.
- Return a `hookSpecificOutput` with `"permissionDecision": "deny"` to block the call. `permissionDecisionReason` tells the model why.

The possible values of `permissionDecision` are `"allow"`, `"deny"`, `"ask"` and `"defer"`. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

### 3.9 What `allow`, `deny`, `ask` and `defer` each do (added 2026-11, deepening)

The four values are not the same kind of answer. ([hooks reference](https://code.claude.com/docs/en/hooks), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

| Value | What happens | Watch out for |
|---|---|---|
| `"allow"` | The call is approved. | It is still subject to deny rules and ask rules. It does not skip them. It also cannot approve an `rm` or `rmdir` on a recognised critical path such as `rm -rf ~`. |
| `"deny"` | The call is blocked. The reason goes to the model. | A hook deny applies even in `bypassPermissions` mode. |
| `"ask"` | The user is asked to confirm. `permissionDecisionReason` is shown in the prompt. | Needs someone to answer. |
| `"defer"` | The turn ends so the call can be resumed later. | See below. |

**How `defer` works.** The result message carries `stop_reason: "tool_deferred"` and a `deferred_tool_use` object. You resume with the same session id (the docs show `claude -p --resume <session-id>`). The hook fires again. It can then return `allow` (an answer can go in `updatedInput`) or `defer` again. `defer` needs non-interactive mode (`-p`). In an interactive session, or when Claude makes several tool calls at once, it is ignored with a warning. ([hooks reference](https://code.claude.com/docs/en/hooks))

**When hooks disagree** the order is `deny` over `defer` over `ask` over `allow`. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

### 3.10 Hook output fields in depth (added 2026-11, deepening)

A hook's returned dictionary has two layers. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

- **Top level.** Accepted on every event, though some events discard them. `systemMessage` is shown to the user, not to the model. `continue` (Python key `continue_`) says whether the agent keeps running.
- **`hookSpecificOutput`.** Controls the current operation. It always carries `hookEventName`.

The fields you will use:

| Field | Where | What it does |
|---|---|---|
| `continue: False` + `stopReason` | top level | Stops Claude from processing after the hook. `stopReason` is shown to the user and stays in the conversation, so Claude sees it. |
| `updatedInput` | inside `hookSpecificOutput`, `PreToolUse` | Replaces the whole tool input. |
| `additionalContext` | inside `hookSpecificOutput` | Adds text for Claude. In `PostToolUse` it is appended to the tool result. |
| `updatedToolOutput` | inside `hookSpecificOutput`, `PostToolUse` | Replaces what Claude sees as the tool result. |

Sources: [hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [hooks reference](https://code.claude.com/docs/en/hooks).

Rules and failure modes for each:

- **`continue: False` does not block a `PreToolUse` call by itself.** Also return `permissionDecision: "deny"`. ([hooks reference](https://code.claude.com/docs/en/hooks))
- **`updatedInput` replaces the whole input.** Copy the fields you do not change: `{**input_data["tool_input"], "file_path": ...}`. Return a new dictionary; do not mutate the old one. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **Pair `updatedInput` with a decision.** `"allow"` auto-approves the rewritten call. `"ask"` shows it to the user. If you leave `permissionDecision` out, the new input still goes through normal permission evaluation. With `"defer"` the `updatedInput` is ignored. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **`updatedInput` must sit inside `hookSpecificOutput`,** not at top level. If the tool result says `returned updatedInput that failed schema validation` or `returned updatedInput that the tool refused`, fix the hook. Usually a field is missing. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **`additionalContext` has a size cap.** It is 10,000 characters per field. Longer output is saved to a file, and Claude gets the path plus a preview of up to 2,000 characters. The docs advise factual statements rather than imperative instructions. ([hooks reference](https://code.claude.com/docs/en/hooks))
- **`additionalContext` works on other events too.** `UserPromptSubmit` adds it beside the prompt. `SubagentStart` can inject it into the subagent (it cannot block creation). `Stop` and `SubagentStop` accept it as non-error feedback that continues the conversation. ([hooks reference](https://code.claude.com/docs/en/hooks))
- **`updatedToolOutput` changes only what Claude sees.** The tool has already run. It works for built-in and MCP tools in both SDKs. The older `updatedMCPToolOutput` covers MCP tools only. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [hooks reference](https://code.claude.com/docs/en/hooks))
- **`PostToolUse` cannot undo a call.** Its `decision: "block"` with a `reason` only adds the reason next to the result. Claude still sees the original output. ([hooks reference](https://code.claude.com/docs/en/hooks))

#### Top-level output with code: `systemMessage`, and `continue_` with `stopReason` (added 2026-11, deepening)

Two top-level fields, each with a small callback. Both are learning prototypes.

**`systemMessage`: talk to the user, not the model.** The hooks page documents this message. The user sees it. Claude does not. The function below is a cut-down version of the hooks page's `block_etc_writes` example. In the docs' example, `systemMessage` is returned together with a `deny`; here only the message is kept, so you can see the one field alone. To pass context to the model, use `additionalContext` instead. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

```python
async def remind_user(input_data, tool_use_id, context):
    return {"systemMessage": "Remember: system directories like /etc are protected."}
```

Not run by the content team — you will run and verify it in the lab.

**Both layers at once: deny the call and stop the run.** `continue_: False` alone does not block a `PreToolUse` call. The deny is what blocks the call. `continue_` and `stopReason` then stop Claude from going on.

```python
async def deny_and_halt(input_data, tool_use_id, context):
    path = input_data["tool_input"].get("file_path", "")
    if path.startswith("/etc/"):
        return {
            "continue_": False,
            "stopReason": "Run stopped: tried to write to /etc.",
            "hookSpecificOutput": {
                "hookEventName": input_data["hook_event_name"],
                "permissionDecision": "deny",
                "permissionDecisionReason": "System directories are protected.",
            },
        }
    return {}
```

Not run by the content team — you will run and verify it in the lab.

- Layer 1, top level: `continue_` (Python spelling of `continue`) and `stopReason`. `stopReason` is shown to the user and stays in the conversation, so Claude sees it too.
- Layer 2, inside `hookSpecificOutput`: the `permissionDecision` of `"deny"` that actually blocks this call.
- The `systemMessage` text and the idea of the two layers come from the docs ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [hooks reference](https://code.claude.com/docs/en/hooks)). The combined `deny_and_halt` is the content team's assembly from those two rules; the docs page was not seen to show this exact sample. Register it under `"PreToolUse"` with `matcher="Write|Edit"`.
- Test it free: call it with a fake `input_data` such as `{"hook_event_name": "PreToolUse", "tool_input": {"file_path": "/etc/hosts"}}`.

**Failure mode: the `systemMessage` never shows up.** The hooks page has a troubleshooting entry "systemMessage not appearing in output". It says:

- `systemMessage` shows a message to the user, not the model.
- On Claude Code v2.1.227 or later, a hook's `systemMessage` can appear in the message stream as an `SDKInformationalMessage`. Whether it does depends on the event. The hooks reference page says, for each event, how its output surfaces.
- Before v2.1.227, the SDK put hook output in the stream only for `SessionStart` and `Setup` hooks. For other events it appeared only in the lifecycle events that an option adds. That option is `include_hook_events` in Python and `includeHookEvents` in TypeScript.
- To pass context to the model, return `additionalContext` instead.
- The page ends with this advice: "If you need to surface hook decisions to your application reliably, log them separately or use a dedicated output channel."

So if you see nothing, check three things in order: your Claude Code version (v2.1.227 or later?), whether `include_hook_events` is on, and whether the event discards top-level fields (`PreCompact` discards `systemMessage` and `continue`). Still open: the exact place where `include_hook_events` sits in the Python options table was not opened; the per-event rules for when `systemMessage` surfaces are on the hooks reference page. Check both in the lab. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks), `resources.md` fact 86)

### 3.11 The other events, one by one (added 2026-11, deepening)

Reminder for this table (added 2026-11, deepening): a **subagent** is a separate agent started by the main agent through the `Agent` tool (its tool name is `"Agent"` in `tool_use` blocks and `"Task"` in the init tools list), with its own context; 6.6 teaches it. **Compaction** reduces the size of the conversation history by summarising older messages ([skills](https://code.claude.com/docs/en/agent-sdk/skills)). `PreCompact` fires just before that.

Every event gets these common input fields: `session_id`, `prompt_id`, `transcript_path`, `cwd`, `permission_mode`, `effort` and `hook_event_name`. Inside subagents there are also `agent_id` and `agent_type`. ([hooks reference](https://code.claude.com/docs/en/hooks))

| Event | Extra input | What you can return | Notes |
|---|---|---|---|
| `PostToolUse` | `tool_name`, `tool_input`, `tool_response`, `tool_use_id`, optional `duration_ms` | `additionalContext`, `updatedToolOutput` | `duration_ms` is tool time only. It leaves out permission prompts and `PreToolUse` hooks. For a failed call `tool_response` is the error text as a string. |
| `UserPromptSubmit` | `prompt` | `decision: "block"` + `reason` rejects the prompt (the user sees the reason). `additionalContext` adds context. | Also fires for a turn Claude Code starts on its own. A hook that spawns subagents can loop if they trigger the same hook, so scope it to the top-level session. |
| `Stop` | `stop_hook_active`, `last_assistant_message`, `background_tasks`, `session_crons` | `decision: "block"` + required `reason` stops Claude from stopping and tells it why to continue. | Ignores matchers. Loop guard below. |
| `SubagentStop` | `agent_id`, `agent_type`, `agent_transcript_path`, `last_assistant_message`, `stop_hook_active` | Same format as `Stop`. `block` + `reason` keeps the subagent running. | `agent_transcript_path` is the subagent's own transcript. `transcript_path` stays the main session's. |
| `PreCompact` | `trigger` (`manual` or `auto`), `custom_instructions` | JSON `"decision": "block"` blocks. | Matcher values are `manual` and `auto`. The page documents no `reason` field for it. |
| `PermissionRequest` | `tool_name`, `tool_input`, optional `permission_suggestions` (no `tool_use_id`) | `hookSpecificOutput.decision` with `behavior` `"allow"` or `"deny"` | Detail below. |

Sources: [hooks reference](https://code.claude.com/docs/en/hooks), [hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [user-input](https://code.claude.com/docs/en/agent-sdk/user-input).

Details that cause real bugs:

- **`Stop` can loop.** `stop_hook_active` is true when Claude is already continuing because of a stop hook. Check it and return `{}` in that case. Claude Code also caps this at 8 consecutive continuations (env `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` overrides). `on_failure="block"` is ignored for `Stop`, `SubagentStop`, `TaskCompleted` and `TeammateIdle`. ([hooks reference](https://code.claude.com/docs/en/hooks))
- **`SubagentStop` does not put context into the parent.** To do that, use a `PostToolUse` hook on the `Agent` tool. The subagent tool is named `"Agent"` in `tool_use` blocks but `"Task"` in the init tools list. ([hooks reference](https://code.claude.com/docs/en/hooks), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **`PreCompact` and blocking.** `auto` means the SDK compacts the conversation on its own. Blocking a proactive auto-compaction lets the conversation continue uncompacted. Blocking one that recovers from a context-limit error lets the API error surface. The SDK docs' use case for this event is to archive the full transcript before it is summarised. ([hooks reference](https://code.claude.com/docs/en/hooks), [hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **`PermissionRequest` output.** `decision.behavior` is `"allow"` or `"deny"`. Allow-only fields: `updatedInput` (replaces the entire input) and `updatedPermissions`. Deny-only fields: `message` (tells Claude why) and `interrupt` (true stops Claude). Exit code 2 is not read as a decision for this event. With `on_failure="block"` the block counts only if it arrives before `canUseTool` answers. The docs call this the place for custom permission handling or external notifications (Slack, email) while Claude waits. ([hooks reference](https://code.claude.com/docs/en/hooks), [user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- **`Notification` and `permission_prompt`.** In SDK sessions, this notification type fires after a request has waited about six seconds on `canUseTool`. It needs Python SDK 0.2.139 or later. ([hooks reference](https://code.claude.com/docs/en/hooks))

**What happens when a hook times out** (the default is 600 s for most events). ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

| Event | Default timeout | On timeout |
|---|---|---|
| `PreToolUse` | 600 s | The call is blocked. |
| `PostToolUse`, `PostToolUseFailure` | 600 s | The result is kept. |
| `UserPromptSubmit` | 30 s | The prompt is blocked. |
| `Stop`, `SubagentStop` | 600 s | Counts as no decision. The agent stops. |
| `Notification`, `PostModelSwitch` | 600 s (`PostModelSwitch` is 30 s) | Logged. The run continues. |
| `PreCompact` | 600 s | Logged and the run continues. With `on_failure="block"` it blocks. |

Other defaults named on the page: 30 s for `PreModelSwitch`, 10 s for `MessageDisplay`, and a 1.5 s budget for `SessionEnd`. These last events are TypeScript-only callbacks. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**Exit code 2 (shell command hooks only).** If you use settings-file hooks as in 4.4: exit code 2 blocks for `PreToolUse`, `UserPromptSubmit`, `Stop`, `SubagentStop`, `TeammateIdle`, `TaskCreated`, `TaskCompleted` and `PreCompact`. It does not block for `PostToolUse`, `PostToolUseFailure` (the tool already ran), `PostCompact` or `PermissionRequest`. The SDK page says callback hooks use the same JSON output format as shell command hooks. ([hooks reference](https://code.claude.com/docs/en/hooks), [hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**Which events Python has.** `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PermissionRequest`, `Notification`. Everything else in the table (`SessionStart`, `SessionEnd`, `PostToolBatch`, `PostCompact`, `Elicitation`, `ElicitationResult`, `PermissionDenied`, `TaskCreated`, `ConfigChange`, `FileChanged` and others) is TypeScript-only. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

### 3.12 Hook, `can_use_tool` or permission rule? One design decision (added 2026-11, deepening)

Three tools can all say "no" to a call. They run in a fixed order. When Claude requests a tool, the SDK checks, in this order ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)):

1. Hooks.
2. Deny rules (`disallowed_tools` or loaded settings).
3. Ask rules (from `settings.json`).
4. Permission mode.
5. Allow rules (`allowed_tools` and `settings.json`).
6. The `canUseTool` callback (Python: `can_use_tool`).

What follows from that order ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)):

- A hook `allow` does not skip steps 2 and 3. A deny rule from `disallowed_tools` denies the call even when a hook returned `allow`, and `canUseTool` is not called.
- A hook `deny` applies even in `bypassPermissions`.
- **Tools approved earlier never reach `canUseTool`.** The docs say "Auto-approved tools never reach `canUseTool`". That covers `acceptEdits`, `bypassPermissions` and allow rules. To check those calls use a `PreToolUse` hook, "which runs for those calls too".
- `allowed_tools` does not constrain `bypassPermissions`. With `allowed_tools=["Read"]` and `permission_mode="bypassPermissions"`, Bash, Write and Edit are still approved.

The permission modes in the SDK ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)):

| Mode | Behaviour |
|---|---|
| `default` | No auto-approvals. Unresolved calls go to `canUseTool`. |
| `dontAsk` | Denies instead of prompting. `canUseTool` is not called. |
| `acceptEdits` | Auto-approves file edits. |
| `bypassPermissions` | Approves calls that reach step 4, except actions no mode auto-approves. Ask rules and requires-user-interaction tools still go to `can_use_tool`. Refuses to start as root or sudo outside a recognised sandbox. |
| `plan` | Planning mode. |
| `auto` | A model classifier decides. |

With Claude Code v2.1.302 or later an app starts in `default` unless you set a mode. The docs' locked-down recipe: `allowed_tools=["Read", "Glob", "Grep"]` plus `permission_mode="dontAsk"`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**`bypassPermissions` is not "allow everything" (added 2026-11, deepening).** Deny rules, explicit ask rules and hooks are evaluated before the mode check, so they still apply. A hook `deny` and a `disallowed_tools` rule still win. These calls still fall through to `can_use_tool`:

- connector tools that the organisation set to `ask` (reason text: `Your organization requires approval for this tool`);
- tools that require user interaction: `AskUserQuestion`, and MCP tools whose server marks them `_meta["anthropic/requiresUserInteraction"]`;
- `rm` or `rmdir` on a recognised critical path;
- Bash commands flagged `Dangerous rm operation not ruled out`;
- outside a cloud session, custom tools marked `always_ask`.

Approval is also withheld for the actions no mode auto-approves. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), `resources.md` fact 90)

**A rule of thumb** (the content team's reading of the order above, not from the docs):

| You need | Use |
|---|---|
| A static yes or no per tool | Permission rules (`allowed_tools`, `disallowed_tools`) |
| Logic on every call, including auto-approved ones: audit, argument checks, rewriting input | A `PreToolUse` hook |
| A human or external approver on calls nothing earlier decided | `can_use_tool` |
| An approver who may take longer than your process lives | A `PreToolUse` hook that returns `defer` |

Put the audit logger in a hook, not in `can_use_tool`, because hooks are the only layer that sees auto-approved calls.

**The `can_use_tool` callback.** Python signature: `async def handle(tool_name, input_data, context)`. Pass it as `ClaudeAgentOptions(can_use_tool=...)`. Return `PermissionResultAllow(updated_input=input_data)` or `PermissionResultDeny(message="...")`. Import both, and `ToolPermissionContext`, from `claude_agent_sdk.types`. TypeScript: `canUseTool(toolName, input, options)` returning `{ behavior: "allow", updatedInput }` or `{ behavior: "deny", message }`. `context.suggestions` holds proposed `PermissionUpdate` entries. Echo some back in `updated_permissions` to "approve and remember". The `localSettings` destination writes `.claude/settings.local.json`. Python needs `claude-agent-sdk` 0.1.80 or later for this. Before Claude Code v2.1.207 an allow result without updated input was rejected. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

The callback can stay pending indefinitely. If a human may take longer than your process can live, the docs advise a `PreToolUse` hook returning `defer` so the process can exit and resume from the saved session. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**Python `query()` with `can_use_tool` has a quirk.** It needs a streaming prompt (an async generator of `{"type": "user", ...}` messages) and a dummy `PreToolUse` hook returning `{"continue_": True}`. The docs call that hook a "Required workaround" to keep the stream open. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

Three more rule forms from the permissions page ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)):

- `disallowed_tools=["mcp__*"]` removes every MCP tool.
- Allow rules take globs only after a literal `mcp__<server>__` prefix (`mcp__puppeteer__*`, `mcp__github__get_*`). `allowed_tools=["*"]` or `["mcp__*"]` is ignored.
- `Edit(path)` governs all file-writing built-ins. `Write(path)` rules match no call.

### 3.13 Skills in an SDK agent (added 2026-11, deepening)

A **skill** is a folder with a `SKILL.md` file (you met skills in 4.1). In the SDK, skills are files only: `.claude/skills/<name>/SKILL.md`. "The SDK doesn't provide a programmatic API for registering them." That differs from subagents (separate agents the main agent starts through the `Agent` tool, with their own context; see 6.6), which have the `agents` option. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**Where they are found.** This is set by `setting_sources`. The default `query()` options load the `user` and `project` sources. So the SDK finds `~/.claude/skills/`, `<cwd>/.claude/skills/`, and `.claude/skills/` in any parent of `cwd` up to the repository root. Directories passed in `add_dirs` are covered by the project source. If you set `setting_sources` yourself, include `"project"` and `"user"` to keep skills. `setting_sources=[]` loads no skills. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**How they load.** At startup the SDK reads only metadata. The full content loads when Claude invokes the skill. There are two ways to invoke one. Claude can invoke it on its own, based on the `description` (model-invoked). Or you send `/<name>` as the prompt (user-invoked). ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**The `skills` option** scopes what Claude may invoke in the main conversation. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

| Value | Effect |
|---|---|
| omitted | All discovered skills are enabled and the `Skill` tool is available. |
| `"all"` | Every discovered skill. |
| a list of names | Only those. |
| `[]` | None. |

Names are the skill directory name. Plugin skills are `plugin:skill`. Setting `skills` adds the enabled skills to `allowed_tools` automatically. If you also pass an explicit `tools` list, include `"Skill"` in it. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**Exact names only.** A wildcard (`*` or a `:*` suffix), an empty name, a name with parentheses, commas or control characters, or a name padded with spaces is rejected before the session starts. Python raises `ValueError`, for example `Invalid skill name 'docs:*': wildcard-suffix names are not allowed; list each skill by its exact name.` TypeScript throws `Error`. An empty name reports `Skill names must be non-empty strings`. The check was added in Python SDK 0.2.129. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**The restriction is not a lock.**

- Unlisted skills are hidden from the model, and the `Skill` tool rejects them with `Skill <name> is not in this session's skills allowlist`.
- But their files stay readable through Read and Bash. The restriction does not apply to subagents or to dispatch by name. Sending `/<name>` runs a user-invocable skill even when the `skills` list leaves it out. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**Confirm that skills loaded.** The `system` message with subtype `init` has a `skills` array (Python: `message.data["skills"]`) and a `slash_commands` array. `skills` lists user-invocable skills that have a `description` or `when_to_use` frontmatter field, plus bundled skills. A skill with `user-invocable: false` loads but appears in neither array. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**An unmatched `/name`.** Since Claude Code v2.1.274 it no longer fails. The prompt goes to Claude as ordinary text with a note that the command did not run. That costs a model turn. A built-in command that is unavailable in the session, such as `/theme`, returns `/theme isn't available in this environment.` with no model turn. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**Pre-approving tools for a skill.** Use the skill's `allowed-tools` frontmatter or the `allowed_tools` option. `allowed_tools=["Read", "Grep", "Glob"]` pre-approves those tools. It does not restrict the others. Both are ignored if the organisation sets `allowManagedPermissionRulesOnly` in managed settings. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**Plugins can ship skills.** A **plugin** is a folder that bundles skills, hooks, agents and MCP servers. Pass `plugins=[{"type": "local", "path": "./my-plugin"}]`. `type` must be `"local"`, the only value the SDK accepts. Plugin skills are named `plugin-name:skill-name` and appear that way in the init `skills` list. Dispatch with `/my-plugin:greet`. The `path` is the plugin root (the parent of `skills/`, `agents/`, `hooks/`, `commands/`, `.claude-plugin/`). Relative paths resolve against `cwd`. `~` is not expanded. A path that does not exist is skipped silently, so check the init `plugins` list and `plugin_errors`. A plugin can also bundle hooks and `.mcp.json` MCP servers. ([plugins](https://code.claude.com/docs/en/agent-sdk/plugins))

**Subagents and skills.** `AgentDefinition.skills` (a list of strings) preloads named skills into a subagent's context at startup, at most the first 32 distinct names. Unlisted skills stay invocable through the `Skill` tool. A non-fork subagent does not receive preloaded skill content unless the skill is listed there. `AgentDefinition` needs `description` and `prompt`. Optional fields: `tools`, `disallowedTools`, `model`, `memory`, `mcpServers`, `maxTurns`, `background`, `effort`, `permissionMode`. In Python, camelCase names such as `disallowedTools` and `mcpServers` are kept. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**Commands.** The "commands" surface is: `/compact` (built-in), bundled skills (`/code-review`, `/verify`), your skills, and older `.claude/commands/*.md` files. Those still work; skills are the recommended successor. The SDK loads `.claude/commands/` and `~/.claude/commands/` from the same two scopes as skills. `/clear` resets context (useful in streaming input mode; a no-op for one-shot `query()`). ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**Not supported: skills served by an MCP server.** "Skills over MCP" are not supported in the Agent SDK (nor in `claude -p`, cloud sessions or GitHub Actions). They are in public beta and need Claude Code v2.1.331 or later. ([mcp, Claude Code](https://code.claude.com/docs/en/mcp))

**Skill troubleshooting from the docs.** Check: (a) `setting_sources` excludes user or project; (b) `cwd` is not at or below the directory holding `.claude/skills/` within the same repository; (c) the skill is not in the `skills` list; (d) the `description` is vague. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

### 3.14 Remote MCP over HTTP and SSE, and authentication (added 2026-11, deepening)

Remote config shape: `{"type": "http", "url": "https://...", "headers": {"Authorization": f"Bearer {os.environ['API_TOKEN']}"}}`. SSE uses `"type": "sse"`. For streamable HTTP use `"type": "http"`. `"streamable-http"` is accepted as an alias in `.mcp.json` only. The SDK's `McpHttpServerConfig` declares only `"http"`. In `.mcp.json`, `"Authorization": "Bearer ${API_TOKEN}"` expands the environment variable. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**OAuth.** "The SDK doesn't open a browser or run an interactive OAuth flow." With no usable token the server reports `needs-auth` (or `failed`), and the run goes on without that server's tools. Two ways to fix it ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp)):

1. Run OAuth in your own app, then pass the token in `headers`.
2. Sign in from an interactive Claude Code session on the same machine before the run.

A `failed` status whose `error` starts with `Couldn't read the stored credentials` or `A request to MCP server` means the credential store could not be read. The init message may still show `pending` for such a server. Poll `get_mcp_status()` on a Python `ClaudeSDKClient` (TypeScript: `mcpServerStatus()`). ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**Reconnects.** A connected remote server can drop to `pending` while it reconnects. After five failed attempts it reports `failed` (or `needs-auth`). Retry by hand with `ClaudeSDKClient.reconnect_mcp_server()` (TypeScript: `reconnectMcpServer()`). ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**Start-up wait.**

- A stdio or HTTP/SSE server without a cached tool list delays the first turn until it connects, up to `MCP_TIMEOUT` (30 s default). It fails at the deadline.
- In-process SDK servers also wait, up to `MCP_TIMEOUT` per attempt.
- Env `CLAUDE_CODE_MCP_STARTUP_WAIT_MS` (Claude Code v2.1.274 or later, set in the `env` option, for example `"5000"`) does two jobs. It sets how long the first turn waits for pending settings-file and plugin servers, whether or not tool search is on. It also replaces the `MCP_TIMEOUT` wait for the stdio, HTTP and SSE servers you pass in `mcp_servers`. A value of `0` skips the wait for every other server, but three waits stay even at `0`: a `permissionPromptToolName` server (up to `MCP_TIMEOUT`), an in-process SDK server (up to `MCP_TIMEOUT` per attempt) and a still-connecting named server (at least 2 s).
- `alwaysLoad: true` on a server makes start-up (before the init message) wait up to a cap of 5 s by default for that server's tools. `MCP_CONNECT_TIMEOUT_MS` changes the cap. This is a different wait from the first-turn wait. Section 3.18 sorts out the two.
- Servers from `.mcp.json` or plugins often show `pending` in init. Section 3.18 gives the full timing rules and reconciles the 2 s and 5 s figures.

Source for this list: [mcp](https://code.claude.com/docs/en/agent-sdk/mcp).

### 3.15 Tool search for large tool sets (added 2026-11, deepening)

You met tool search in section 4, step 3. Here is how it works. ([tool-search](https://code.claude.com/docs/en/agent-sdk/tool-search))

- It is on by default. Tool definitions are withheld. Claude gets a summary and searches. Each search loads up to five relevant tools. They stay loaded until compaction removes the discovery messages.
- **Why it exists.** 50 tools can use 10-20K tokens, and selection accuracy "degrades with more than 30-50 tools loaded at once". The catalog limit is 10,000 tools.
- **When to turn it off.** With fewer than about 10 tools that fit comfortably, loading everything upfront is typically faster.

`ENABLE_TOOL_SEARCH` values ([tool-search](https://code.claude.com/docs/en/agent-sdk/tool-search)):

| Value | Effect |
|---|---|
| unset or `true` | On. Falls back to upfront loading on models earlier than Opus 4 / Sonnet 4 and on Foundry-on-Azure. |
| `auto` | Off until deferrable definitions reach 10% of the context window. |
| `auto:N` | Same, with your percentage, e.g. `auto:5`. |
| `false` | All definitions are loaded every turn. |

Set it in the `env` option, for example `env={"ENABLE_TOOL_SEARCH": "auto:5"}`. In TypeScript, `env` replaces the subprocess environment, so spread `...process.env`. Python merges. `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS` keeps tool search off. ([tool-search](https://code.claude.com/docs/en/agent-sdk/tool-search))

**Write tools so they can be found.** Matching reads tool names and descriptions. `search_slack_messages` surfaces for more requests than `query_slack`. "Search Slack messages by keyword, channel, or date range" beats "Query Slack". You can append a line listing your tool categories with `system_prompt={"type": "preset", "preset": "claude_code", "append": "..."}`. For authors of MCP servers: server instructions are cut at 4,096 characters; an upfront tool description at 4,096; a deferred tool description at 16,384; a tool or server name over 128 characters in total is excluded. In TypeScript, `alwaysLoad: true` on an SDK tool keeps its schema in the initial prompt. ([tool-search](https://code.claude.com/docs/en/agent-sdk/tool-search), [mcp, Claude Code](https://code.claude.com/docs/en/mcp), [custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

**Schemas the API refuses.** Claude Code excludes an MCP tool whose top-level property names are not 1-64 characters of ASCII letters, digits, `_`, `.` or `-`, or whose schema is invalid against JSON Schema draft 2020-12. A root-level `anyOf`, `oneOf` or `allOf` is flattened into one object with a note added to the description, so keep validating the combination server-side. In the TypeScript SDK a custom tool whose Zod schema cannot be converted is left out, with process warning code `CLAUDE_SDK_MCP_TOOL_SCHEMA_UNCONVERTIBLE`. ([mcp, Claude Code](https://code.claude.com/docs/en/mcp), [mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

### 3.16 MCP resources and prompts from an SDK agent (added 2026-11, deepening)

You built resources and prompts in 5.4. What can an SDK agent do with them? Only part of this is documented, so we say what is verified and what is not.

- **Resources.** In the CLI they are referenced as `@server:protocol://resource/path` (for example `@github:issue://123`). "With `claude -p`, a resource mention stays plain text." The docs add that Claude Code automatically provides tools to list and read MCP resources when servers support them. A deny rule on `ReadMcpResourceTool` stops all resource reads. The SDK MCP page has no resources section. So for an SDK agent the verified route is Claude using those list and read tools, not `@` mentions. ([mcp, Claude Code](https://code.claude.com/docs/en/mcp))
- **Do not confuse these with tool results.** Custom in-process tools can return `resource` and `resource_link` content blocks. Those are tool results, not server resources. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
- **Prompts.** A server's prompts become commands. The CLI form is `/mcp__servername__promptname`. Non-alphanumeric characters in the server name other than `_` and `-` become `_`. Arguments are space-separated. The SDK skills page says sessions that configure MCP servers "can also expose MCP prompts as commands" in `slash_commands`. A server named `anthropic-skills` has its prompts hidden. ([mcp, Claude Code](https://code.claude.com/docs/en/mcp), [skills](https://code.claude.com/docs/en/agent-sdk/skills))
- **Not documented on the SDK pages the brief read:** whether prompt arguments can be sent from an SDK `query()` prompt. Test it in the lab.

Two more things a server author can set ([mcp, Claude Code](https://code.claude.com/docs/en/mcp), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions)):

- `_meta["anthropic/requiresUserInteraction"]: true` on a tool makes it reach `canUseTool` on every call, even in `bypassPermissions` and with an allow rule. In `dontAsk` mode it is denied. It needs Claude Code v2.1.199 or later.
- Tools that are safe to repeat should set `annotations.idempotentHint` or `readOnlyHint` to true. Then Claude Code can retry a call that was pending when a connection closed (error text `connection closed before the tool call was answered`).

### 3.17 Designing a good tool (added 2026-11, deepening)

What the docs say ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools), [tool-search](https://code.claude.com/docs/en/agent-sdk/tool-search)):

- Claude reads the **description** to decide when to call the tool.
- Give each field a description: Python `Annotated[type, "..."]`, TypeScript `.describe()`.
- Use full JSON Schema for enums, ranges and optional fields.
- On failure, return `is_error` with a message that says which request failed or what to try instead.
- Set `readOnlyHint: true` so Claude can batch calls in parallel.
- Mark `destructiveHint: true` explicitly on tools set to `always_ask`.
- "Keep the annotation accurate to the handler."
- The docs give no number for "how many custom tools is too many". The only figures are the tool-search ones in 3.15.

**Result block differences by SDK** ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools)):

- TypeScript saves `audio` blocks to disk and tells Claude the path. Python drops audio blocks and logs a warning.
- Python drops binary `resource.blob` blocks and flattens `resource_link` blocks to text.
- Python `@tool` forwards only `content` and `is_error`, so `structuredContent` needs a standalone MCP server.
- Image blocks need raw base64 `data` (no `data:` prefix) and a required `mimeType`. Only PNG, JPEG, GIF and WebP reach Claude as visual input.

**TypeScript-only `always_ask` and `always_deny`.** Put `tools: [{ name: "get_temperature", permission_policy: "always_ask" as const }]` on the config returned by `createSdkMcpServer()` (spread it), not in the function's `tools` option. Under `auto` or `plan` mode set `destructiveHint: true`, because an unset hint counts as `false` for `always_ask` calls and the classifier may approve. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

**A team rule of thumb, not from the docs:** few tools with distinct names and action-first descriptions. Put the words Claude would search for at the start of the description (the docs say only the early part is matched for deferred tools). Aim for one tool per user intent, not one per API endpoint.

### 3.18 `.mcp.json` in depth (added 2026-11, deepening)

Until now you passed servers in code, through `mcp_servers`. You can also put them in a file named `.mcp.json` at the project root. Source for this whole section: [mcp](https://code.claude.com/docs/en/agent-sdk/mcp) (the "Connection timing" part and the `.mcp.json` example), as recorded in `resources.md` facts 73, 88 and 89, re-checked 2026-11-27.

**The shape.** The top-level key is `"mcpServers"`. Under it, each key is a server name, as in `mcp_servers`.

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/me/projects"]
    }
  }
}
```

These are the `args` the docs page shows. Replace `/Users/me/projects` with a directory on your own machine. The `-y` flag and the package name are as documented. (`npx` needs Node.js in your PATH.)

Credentials go in `env`. Write the variable as `${NAME}` and it expands from your environment. Never type the secret into the file.

```json
{
  "mcpServers": {
    "tickets": {
      "command": "python",
      "args": ["/absolute/path/to/your_server.py"],
      "env": { "API_KEY": "${API_KEY}" }
    }
  }
}
```

A remote server uses `headers`, and the same `${...}` expansion works there.

```json
{
  "mcpServers": {
    "remote": {
      "type": "http",
      "url": "https://example.com/mcp",
      "headers": { "Authorization": "Bearer ${API_TOKEN}" }
    }
  }
}
```

(The `tickets` and `remote` names and the example URL are the content team's. The `filesystem` key, the `env` form and the `headers` form are the documented shapes.) Learning prototype. Not run by the content team — you will run and verify it in the lab.

An in-process SDK server (`create_sdk_mcp_server`) cannot live in this file. It is a Python object. The file takes servers that have a command or a URL.

**When is the file read?** Only when the `project` setting source is on. That is the default for `query()`. `setting_sources=[]`, or any list without `"project"`, loads no `.mcp.json`. Part 4 uses `setting_sources=[]`, so a `.mcp.json` server will not exist in that run. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**Why file servers often show `pending` at init.** The first turn does not always wait for them. The documented rules:

The page gives four cases. They are checked in this order, and the first one that matches applies. "File servers" below means pending servers from settings files such as `.mcp.json`, and from plugins.

1. **You pass a stdio, HTTP or SSE server in `mcp_servers` (code).** The first turn waits for that server. It also waits for the pending file servers, up to `MCP_TIMEOUT` (30 seconds by default). This is the rule that matters most for `.mcp.json` servers.
2. **Otherwise, a gateway and no tool-search setting.** If `ANTHROPIC_BASE_URL` points to a gateway and `ENABLE_TOOL_SEARCH` is unset, the first turn waits up to 2 seconds for every pending file server.
3. **Otherwise, tool search on (the default).** The first turn waits up to 2 seconds, and only for pending servers that have `alwaysLoad: true` or that are *named*. The rest keep connecting in the background and show `pending`.
4. **Otherwise, tool search off.** Tool search is off through the `ENABLE_TOOL_SEARCH` value, through the model, or because the `ToolSearch` tool is excluded (for example through `disallowed_tools`). The first turn waits up to 2 seconds for every pending file server.

**What "named" means.** A server is named when any of its tools is listed in `allowed_tools`, for example `mcp__github__list_issues` or `mcp__github__*`. A `permissions.allow` rule in the `settings` option also names it. An `mcp_tool` hook on certain events names its server too. Writing `mcp__tickets__*` in `allowed_tools` makes `tickets` named. Version note: before Claude Code v2.1.284, naming a server had no effect on the first-turn wait.

Practical rule: if you use `.mcp.json`, put its wildcard in `allowed_tools` so the server is named. Then read `get_mcp_status()` if the init message still says `pending`.

**Two different waits, so 2 s and 5 s do not conflict.**

| Wait | When | Length |
|---|---|---|
| First-turn wait | Before the first model turn. Cases 2 to 4 above. | Up to 2 s. In case 1, up to `MCP_TIMEOUT`. |
| Start-up wait | Before the init message. Happens only with `MCP_CONNECTION_NONBLOCKING=0` (the whole batch) or `alwaysLoad: true` (that server's tools). | Capped at 5 s by default. `MCP_CONNECT_TIMEOUT_MS` changes the cap. |

**`CLAUDE_CODE_MCP_STARTUP_WAIT_MS`** (Claude Code v2.1.274 or later) covers both groups. It sets the first-turn wait for file servers, whether or not tool search is on. It also replaces the `MCP_TIMEOUT` wait for stdio, HTTP and SSE servers in `mcp_servers`. Even at `0`, three waits remain: a `permissionPromptToolName` server, an in-process SDK server, and a still-connecting named server (at least 2 s). Section 3.14 states the same full scope.

All of this is from [mcp](https://code.claude.com/docs/en/agent-sdk/mcp), "Connection timing". Because it depends on the Claude Code version, still measure it in the lab.

**Failure modes**

| Symptom | Cause | Fix |
|---|---|---|
| No tools from the file server and no entry in the init server list | `setting_sources=[]`, or a list without `"project"`, so no file was loaded | Use `setting_sources=["project"]` (or leave the option at its default) |
| Entry shows `pending` in the init message | Settings-file server was not waited for (rule 1), or it is slow | Name it in `allowed_tools`; call `get_mcp_status()` on a `ClaudeSDKClient`; raise `MCP_TIMEOUT` if slow |
| Entry shows `failed` | Missing env var (`${API_KEY}` not set in your shell), command not installed, bad path | Check the cause list in section 6 "Startup checks" |
| The file exists but the agent runs from another folder | `cwd` is not the project root that holds `.mcp.json` | Set `cwd` to that folder. (Content team's reading of "project root".) |

`get_mcp_status()` is a method of the Python `ClaudeSDKClient`. The brief did not record its return shape. Print it and read it. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Claude asks for a tool, e.g. mcp__weather__get_temperature] --> B{PreToolUse hooks whose matcher fits the tool name}
    B -- any hook returns deny --> X[Call blocked. Tool does not run. Model receives the reason.]
    B -- all return empty dict --> C{Normal permission flow: allowed_tools and other rules}
    C -- not approved --> Y[Call not run]
    C -- approved --> D{Which server owns the tool?}
    D -- SDK MCP server --> E[Your handler runs inside your program]
    D -- stdio or HTTP server --> F[Your 5.3 server runs the tool]
    E --> G[Result: content blocks, maybe is_error]
    F --> G
    G --> H[PostToolUse hooks run: log the result]
    H --> I[Claude reads the result and continues]
```

### Where each piece lives

```text
Your Python program
├── ClaudeAgentOptions
│   ├── mcp_servers   {"weather": <SDK server object>, "tickets": {"command": ..., "args": [...]}}
│   ├── allowed_tools ["mcp__weather__get_temperature", "mcp__tickets__*"]
│   └── hooks         {"PreToolUse": [HookMatcher(...)], "PostToolUse": [HookMatcher(...)]}
├── your tool handlers      (run in-process)
└── your hook callbacks     (run in-process)

Outside your program
└── your 5.3 server         (started from the stdio command, or reached at a URL)
```

`tickets` is a name made up for this lesson. Use whatever key you like; it becomes the middle part of the tool names.

### Step by step

1. **The agent starts and connects to each server in `mcp_servers`.** The first message your code receives is a `system` message with subtype `init`. It lists each server with a `status`: `"pending"`, `"connected"`, `"failed"`, `"needs-auth"` or `"disabled"`. `"pending"` is not a failure by itself. Check for `"failed"` or `"needs-auth"`. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
2. **A failed server does not raise an exception.** The run carries on, and Claude may fall back to built-in tools. So you must read the status yourself. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
3. **Claude sees tool names.** Tool search is on by default. It defers SDK MCP tools: Claude sees the names and loads each full schema when needed. You may therefore see a `ToolSearch` call in the output. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
4. **Claude asks for a tool.** The request carries the full name `mcp__<server>__<tool>` and the inputs. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
5. **`PreToolUse` hooks run.** Every hook whose matcher fits the tool name is called with three arguments: `input_data`, `tool_use_id` and `context`. `input_data` holds `hook_event_name`, `session_id`, `cwd`, and for `PreToolUse` also `tool_name` and `tool_input`. In Python, `context` is reserved (not used yet). ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
6. **Several matching hooks run in parallel.** For permission decisions the most restrictive wins: `deny` over `defer` over `ask` over `allow`. So write each hook to work on its own, not to rely on another running first. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
7. **If no hook decided, the normal permission flow applies.** This is where `allowed_tools` counts. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
8. **The tool runs.** An in-process tool runs your handler. An external tool is run by its server. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
9. **The handler returns a result.** It must be a dictionary with `content`: a list of blocks of type `text`, `image`, `audio`, `resource` or `resource_link`. It may add `"is_error": True`. The Python `@tool` decorator forwards only `content` and `is_error`. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
10. **If the handler crashes, the loop does not stop.** The server turns the uncaught exception into an error result that holds the raw exception message, and Claude sees it. If you catch the error yourself and return `"is_error": True`, Claude sees the message you wrote instead. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
11. **`PostToolUse` hooks run.** The same `tool_use_id` is passed, so you can join the "before" record to the "after" record. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
12. **Claude reads the result and continues,** as in the loop you wrote in 2.2.

### Where step 7 really sits: the full permission order (added 2026-11, deepening)

Step 7 says "the normal permission flow applies". That flow has six steps, and hooks are the first. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

```mermaid
flowchart TD
    R[Claude requests a tool] --> H[1. Hooks]
    H -- deny --> DENY[Blocked]
    H --> D[2. Deny rules: disallowed_tools, settings]
    D -- match --> DENY
    D --> A[3. Ask rules: settings.json]
    A --> M[4. Permission mode]
    M --> AL[5. Allow rules: allowed_tools, settings.json]
    AL -- approved --> RUN[Tool runs]
    AL -- not decided --> C[6. can_use_tool callback]
    C -- allow --> RUN
    C -- deny --> DENY
```

The diagram is simplified. Each step can also decide `allow`. The point to keep: a call approved at step 4 or 5 never reaches step 6, but it always passes through step 1. That is why a `PreToolUse` hook is the right place to audit every call. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

### How a skill loads (added 2026-11, deepening)

1. The SDK reads `setting_sources` and finds `SKILL.md` files in the user and project locations. Only metadata is read at start-up.
2. The init message lists the skills it found in `skills`.
3. Claude either picks a skill by its `description`, or you dispatch it with `/<name>`.
4. Only then is the full `SKILL.md` content loaded into the conversation.

([skills](https://code.claude.com/docs/en/agent-sdk/skills))

---

## 5. Small working example

Four short parts. Each one is a separate run, so that a failure points to one cause. (That order is the content team's advice, not from the docs.)

### Part 1 — one custom tool in an in-process server (learning prototype)

Save Parts 1 and 2 in one file, `weather.py`.

```python
import asyncio
from typing import Annotated, Any
import httpx
from claude_agent_sdk import (
    tool, create_sdk_mcp_server, query, ClaudeAgentOptions, ResultMessage,
)


@tool(
    "get_temperature",
    "Get the current temperature at a location",
    {
        "latitude": Annotated[float, "Latitude coordinate"],
        "longitude": Annotated[float, "Longitude coordinate"],
    },
)
async def get_temperature(args: dict[str, Any]) -> dict[str, Any]:
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": args["latitude"],
                "longitude": args["longitude"],
                "current": "temperature_2m",
                "temperature_unit": "fahrenheit",
            },
        )
        data = response.json()
    return {
        "content": [
            {"type": "text", "text": f"Temperature: {data['current']['temperature_2m']}°F"}
        ]
    }


weather_server = create_sdk_mcp_server(
    name="weather",
    version="1.0.0",
    tools=[get_temperature],
)
```

Not run by the content team — you will run and verify it in the lab.

Source: the weather tool example in [custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools), unchanged apart from layout. Note that this tool calls a public web API, so it needs network access.

**What each important part does**

- `@tool(name, description, schema)` gives three of the four parts. The function below it is the fourth, the handler. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
- The schema is a plain dictionary, `{"latitude": float, ...}`. The SDK converts it to JSON Schema (topic 1.3) for you. `Annotated[float, "Latitude coordinate"]` adds a description of the field for Claude. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
- The dictionary form makes every key required. For an optional input, or for enums and ranges, pass a full JSON Schema dictionary instead, leave the optional field out of `required`, and read it with `args.get()`. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
- The handler is `async` and takes one argument, `args`, a dictionary of the inputs.
- The return value has `content`, a list holding one `text` block. This is the required shape. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
- `create_sdk_mcp_server(name, version, tools)` wraps the tool in an in-process server. ([python](https://code.claude.com/docs/en/agent-sdk/python))
- **Known weakness, left in on purpose:** the handler has no error handling. If the web call fails, Claude sees the raw exception text (step 10 in section 4). Section 6 shows the better pattern.

### Part 2 — register the server and run (learning prototype)

```python
async def main():
    options = ClaudeAgentOptions(
        mcp_servers={"weather": weather_server},
        allowed_tools=["mcp__weather__get_temperature"],
    )
    async for message in query(
        prompt="What's the temperature in San Francisco?",
        options=options,
    ):
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Source: "Call a custom tool" in [custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools). Run with `uv run weather.py`, or `python weather.py` with the virtual environment active.

**What each important part does**

- `mcp_servers={"weather": weather_server}` registers the server. The key `"weather"` becomes the middle part of the tool name. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- `allowed_tools=["mcp__weather__get_temperature"]` pre-approves the one tool. Without this line Claude can see the tool but cannot call it. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- No model ID is set. The docs' samples do not need one; the SDK default is used. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- The `async for` loop reads the message stream. It prints only the final result message when its subtype is `"success"`.

### Part 3 — add your 5.3 server over stdio and check it connected (learning prototype)

A separate file. Replace the command, the path and the key `tickets` with your own.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage


async def main():
    options = ClaudeAgentOptions(
        mcp_servers={
            "tickets": {"command": "python", "args": ["/absolute/path/to/your_server.py"]},
        },
        allowed_tools=["mcp__tickets__*"],
    )
    async for message in query(
        prompt="Which tools do you have from the tickets server?",
        options=options,
    ):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            print("servers:", message.data.get("mcp_servers", []))
            print("tools:", message.data.get("tools", []))
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team from two documented pieces: the stdio config shape and the init-message check, both in [mcp](https://code.claude.com/docs/en/agent-sdk/mcp). The command `python`, the path and the name `tickets` are placeholders. The 5.3 lesson gives `server.py` (with `ticket_api.py`), the stdio transport, the server name `tickets`, and registers it with `claude mcp add --transport stdio tickets -- uv run server.py`. The `python` plus absolute-path form is content team advice, not a documented command: it is not recorded in 5.3. Run your chosen command in a terminal first to check that the server starts.
**What each important part does**

- The value under `"tickets"` is a stdio config: a `command` and its `args`. Add an `"env": {...}` entry if your server needs environment variables; credentials for stdio servers go there. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- If your 5.3 server runs at a URL instead, use `{"type": "http", "url": ..., "headers": {...}}`. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- `"mcp__tickets__*"` approves every tool of that server with one wildcard. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- The `SystemMessage` / `"init"` check prints the server list and the tool list. Read the status of your server there. A failed server raises no exception, so this print is your only signal. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- Copy exact tool names from the printed `tools` list into `allowed_tools` and hook matchers. Do not guess them. (Content team's advice, not from the docs.)

**If your 5.3 server is not usable:** use the in-process `weather_server` from Part 1 as the fallback. Everything in Part 4 works the same way with either. (Content team's advice.)

### Part 4 — a hook that logs, and a hook that blocks (learning prototype)

A separate file. To add your own servers, put `mcp_servers` and `allowed_tools` into the options as in Parts 2 and 3.

```python
import asyncio, json, time
from claude_agent_sdk import (
    AssistantMessage, ClaudeSDKClient, ClaudeAgentOptions, HookMatcher, ResultMessage,
)


async def log_call(input_data, tool_use_id, context):
    record = {"time": time.time(), "event": input_data["hook_event_name"],
              "tool": input_data.get("tool_name"), "tool_use_id": tool_use_id}
    with open("tool_calls.jsonl", "a") as f:
        f.write(json.dumps(record) + "\n")
    return {}


async def protect_env_files(input_data, tool_use_id, context):
    file_path = input_data["tool_input"].get("file_path", "")
    file_name = file_path.split("/")[-1]
    if file_name.lower() == ".env":
        return {"hookSpecificOutput": {
            "hookEventName": input_data["hook_event_name"],
            "permissionDecision": "deny",
            "permissionDecisionReason": "Cannot modify .env files"}}
    return {}


async def main():
    options = ClaudeAgentOptions(
        setting_sources=[],
        hooks={
            "PreToolUse": [
                HookMatcher(hooks=[log_call]),
                HookMatcher(matcher="Write|Edit", hooks=[protect_env_files],
                            on_failure="block"),
            ],
            "PostToolUse": [HookMatcher(hooks=[log_call])],
        },
    )
    async with ClaudeSDKClient(options=options) as client:
        await client.query("Create a .env file with the standard local development database configuration")
        async for message in client.receive_response():
            if isinstance(message, (AssistantMessage, ResultMessage)):
                print(message)


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

`protect_env_files` and `main` come from the first example in [hooks](https://code.claude.com/docs/en/agent-sdk/hooks). The content team added `log_call`, the two `HookMatcher(hooks=[log_call])` entries, `on_failure="block"` and `setting_sources=[]`. Each addition uses an option documented on that page, but the combined script is ours, not a docs sample.

**What each important part does**

- Both callbacks take the three documented arguments: `input_data`, `tool_use_id`, `context`. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `log_call` writes one JSON line per event and returns `{}`. Returning `{}` means "no decision", so logging never changes what the agent may do. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- The log line holds the event, tool name, `tool_use_id` and time. It leaves out `tool_input` on purpose, to keep secrets and large inputs out of the log. Join the `PreToolUse` line to the `PostToolUse` line on `tool_use_id`. (The log design is the content team's advice; that `tool_use_id` links the two events is from [hooks](https://code.claude.com/docs/en/agent-sdk/hooks).)
- `input_data.get("tool_name")` is safe for both events. `PostToolUse` input also carries `tool_name`, plus `tool_input`, `tool_response`, `tool_use_id` and an optional `duration_ms`. ([hooks reference](https://code.claude.com/docs/en/hooks)) `.get` is kept so that the same function also works for events that have no tool name.
- `protect_env_files` reads `file_path` from `tool_input`, because a matcher cannot see paths. If the file is named `.env`, it returns the deny shape. Otherwise it returns `{}`. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- Every path through both callbacks returns a dictionary. A code path that returns nothing counts as a failed hook. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `hooks={...}` is a dictionary. Keys are event names. Values are lists of `HookMatcher`, each with an optional `matcher` and a required `hooks` list. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `HookMatcher(hooks=[log_call])` has no matcher, so it logs every tool call. To log only MCP tools, use `matcher="^mcp__"`. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `matcher="Write|Edit"` applies the guard to those two tools only. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `on_failure="block"` makes the guard **fail closed**: if the hook crashes, the call is blocked. Without it a crashed hook lets the call through. It needs Python SDK 0.2.177 or later. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `setting_sources=[]` stops settings files from loading. By default, shell command hooks in files such as `.claude/settings.json` also fire inside an SDK agent. That includes the hooks you wrote in 4.4. Turning them off gives a clean run for the exercise. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [python](https://code.claude.com/docs/en/agent-sdk/python))
- `ClaudeSDKClient` is used here because the docs' hook example uses it. In this code it is opened with `async with`, `client.query(...)` sends the prompt, and `client.receive_response()` yields the messages. Hook callbacks work with both `query()` and `ClaudeSDKClient`: the docs' user-input page passes `hooks=` to Python `query()`. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**How to prove the block worked:** check that no `.env` file exists after the run. Do not rely only on the model's reply. (Content team's advice.)

**What this prototype does not do**

- It guards only `Write` and `Edit`. A Bash command that writes to `.env` would bypass it. The docs say this about their own example. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- The log write is a blocking file write inside an async function, with no error handling. If it fails, the logging hook fails, and by default the tool call still goes ahead. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

### Part 5 — a hook that rewrites input and one that adds context (learning prototype) (added 2026-11, deepening)

```python
from claude_agent_sdk import ClaudeAgentOptions, HookMatcher


async def redirect_to_sandbox(input_data, tool_use_id, context):
    if input_data["hook_event_name"] != "PreToolUse":
        return {}
    if input_data["tool_name"] == "Write":
        original_path = input_data["tool_input"].get("file_path", "")
        return {"hookSpecificOutput": {
            "hookEventName": input_data["hook_event_name"],
            "permissionDecision": "allow",
            "updatedInput": {**input_data["tool_input"],
                             "file_path": f"/tmp/sandbox{original_path}"}}}
    return {}


async def note_after_tool(input_data, tool_use_id, context):
    return {"hookSpecificOutput": {
        "hookEventName": "PostToolUse",
        "additionalContext": "This file is generated. Edit src/schema.ts and run `bun generate` instead."}}


options = ClaudeAgentOptions(hooks={
    "PreToolUse": [HookMatcher(matcher="Write", hooks=[redirect_to_sandbox], on_failure="block")],
    "PostToolUse": [HookMatcher(matcher="Write", hooks=[note_after_tool])],
})
```

Not run by the content team — you will run and verify it in the lab.

Source: reference code E in this topic's `resources.md`, from [hooks](https://code.claude.com/docs/en/agent-sdk/hooks) and the [hooks reference](https://code.claude.com/docs/en/hooks). Changed from the docs: the prefix is `/tmp/sandbox` instead of `/sandbox`, because on macOS you cannot create a root-level `/sandbox`. The `options` block is shown on its own; pass it to `query()` or `ClaudeSDKClient` as in Part 4.

- `{**input_data["tool_input"], "file_path": ...}` copies every field and changes one. `updatedInput` replaces the whole input, so a missing field would fail schema validation.
- `"permissionDecision": "allow"` auto-approves the rewritten call. It is still subject to deny and ask rules (section 3.9).
- `additionalContext` is appended to the tool result. The tool has already run. This hook cannot undo the write.
- To test the rewrite for free, call `redirect_to_sandbox` with a fake `input_data` and check the returned path.

### Part 6 — load a skill and confirm it loaded (learning prototype) (added 2026-11, deepening)

```python
import asyncio
import os

from claude_agent_sdk import query, ClaudeAgentOptions, SystemMessage


async def main():
    options = ClaudeAgentOptions(
        cwd=os.getcwd(),
        setting_sources=["user", "project"],
        skills="all",
        allowed_tools=["Read", "Grep", "Glob"],
    )
    async for message in query(prompt="/security-check", options=options):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            print("Skills:", message.data["skills"])
            print("Commands:", message.data["slash_commands"])


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

The skill file, at `.claude/skills/security-check/SKILL.md` in the directory you run from:

```markdown
---
name: security-check
description: Run a security vulnerability scan
---

Analyze the codebase for security vulnerabilities including:
- SQL injection risks
- XSS vulnerabilities
- Exposed credentials
- Insecure configurations
```

Source: assembled from three snippets on [skills](https://code.claude.com/docs/en/agent-sdk/skills) (see reference code D in `resources.md`). The `allowed_tools` list is the one the page uses for pre-approving tools. The init-message read of `message.data["skills"]` follows the page's description of the `skills` array. The combined script is the content team's.

- `setting_sources=["user", "project"]` is what lets the SDK find the file. With `[]` the skill vanishes.
- `skills="all"` enables every discovered skill. Try `skills=[]` next: Claude can no longer invoke it, but `/security-check` still runs.
- The prompt `/security-check` dispatches the skill by name.
- The init print is how you confirm loading. Do not trust the model's reply for that.
- Treat third-party skills like third-party code. A skill's content is instructions that Claude follows. (Content team's advice.)

### Part 7 — approve calls with `can_use_tool` (learning prototype) (added 2026-11, deepening)

```python
import asyncio

from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, query
from claude_agent_sdk.types import (
    HookMatcher, PermissionResultAllow, PermissionResultDeny, ToolPermissionContext,
)


async def can_use_tool(
    tool_name: str, input_data: dict, context: ToolPermissionContext
) -> PermissionResultAllow | PermissionResultDeny:
    print(f"\nTool: {tool_name}")
    if tool_name == "Bash":
        print(f"Command: {input_data.get('command')}")
    else:
        print(f"Input: {input_data}")
    response = input("Allow this action? (y/n): ")
    if response.lower() == "y":
        return PermissionResultAllow(updated_input=input_data)
    return PermissionResultDeny(message="User denied this action")


async def dummy_hook(input_data, tool_use_id, context):
    return {"continue_": True}


async def prompt_stream():
    yield {"type": "user", "message": {"role": "user",
           "content": "Create a test file in /tmp and then delete it"}}


async def main():
    async for message in query(
        prompt=prompt_stream(),
        options=ClaudeAgentOptions(
            can_use_tool=can_use_tool,
            hooks={"PreToolUse": [HookMatcher(matcher=None, hooks=[dummy_hook])]},
        ),
    ):
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Source: [user-input](https://code.claude.com/docs/en/agent-sdk/user-input), "Handle tool approval requests" (reference code F). Removed from the docs: comments and the lines that print a Bash `description`.

- `can_use_tool` is called only for calls that no earlier step decided. A call approved by an allow rule or a mode never gets here (section 3.12).
- `PermissionResultAllow(updated_input=input_data)` passes the input through. Pass a changed dictionary to rewrite it. Before Claude Code v2.1.207 an allow without updated input was rejected.
- `PermissionResultDeny(message=...)` tells Claude why.
- `prompt_stream` and `dummy_hook` are the documented "Required workaround" for Python `query()`. Without them the callback cannot be used with `query()`.
- This waits on `input()`. In a real service the callback may wait for a long time. For a slow human, use a `PreToolUse` hook that returns `defer`.

### Part 8 — hooks for the other events (learning prototype) (added 2026-11, deepening)

None of these makes a model call when tested as plain functions. The input fields are from section 3.11. The return shapes follow the hooks reference, and the SDK page says callbacks use the same JSON format. We did not find a Python callback sample for these events, so these functions are the content team's assembly.

```python
import json, time

LOG = "events.jsonl"


def _log(event, **fields):
    with open(LOG, "a") as f:
        f.write(json.dumps({"time": time.time(), "event": event, **fields}) + "\n")


async def block_secret_prompts(input_data, tool_use_id, context):
    if "password" in input_data["prompt"].lower():
        return {"decision": "block", "reason": "Prompts may not contain passwords."}
    return {}


async def finish_the_tests(input_data, tool_use_id, context):
    if input_data["stop_hook_active"]:
        return {}
    return {"decision": "block", "reason": "Run the tests before you stop."}


async def log_subagent_stop(input_data, tool_use_id, context):
    _log("SubagentStop", agent_id=input_data["agent_id"],
         transcript=input_data["agent_transcript_path"])
    return {}


async def log_compaction(input_data, tool_use_id, context):
    _log("PreCompact", trigger=input_data["trigger"])
    return {}


async def deny_deploy(input_data, tool_use_id, context):
    if "deploy" in input_data["tool_name"]:
        return {"hookSpecificOutput": {"hookEventName": "PermissionRequest",
                "decision": {"behavior": "deny", "message": "Deploys need a human."}}}
    return {}
```

Not run by the content team — you will run and verify it in the lab.

Register them like any other hook, for example `"Stop": [HookMatcher(hooks=[finish_the_tests])]` and `"PreCompact": [HookMatcher(matcher="auto", hooks=[log_compaction])]`. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

- `block_secret_prompts`: `UserPromptSubmit` has no matcher; a `decision` of `block` rejects the prompt and the user sees the `reason`. A timed-out callback also blocks the prompt.
- `finish_the_tests`: the `stop_hook_active` check is the loop guard. Without it Claude is told to continue again and again, up to the 8-continuation cap. Always test both the true and false case.
- `log_subagent_stop`: logs the subagent's own transcript path. It does not put anything into the parent.
- `log_compaction`: returns `{}`, so compaction goes ahead. `custom_instructions` is `null` for `auto`.
- `deny_deploy`: `PermissionRequest` output is `decision.behavior`, not `permissionDecision`. This is the most common mix-up (section 8).
- Unconfirmed in the lab: the exact keys on `input_data` in Python for these events. Print `input_data` once to check.

---

## 6. Real-world use

**Tool errors that help the model**

Production handlers catch their own errors and return a message they wrote, with `"is_error": True`. This pattern is from the docs:

```python
import json
import httpx
from typing import Any
from claude_agent_sdk import tool


@tool("fetch_data", "Fetch data from an API", {"endpoint": str})
async def fetch_data(args: dict[str, Any]) -> dict[str, Any]:
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(args["endpoint"])
            if response.status_code != 200:
                return {
                    "content": [
                        {"type": "text",
                         "text": f"API error: {response.status_code} {response.reason_phrase}"}
                    ],
                    "is_error": True,
                }
            data = response.json()
            return {"content": [{"type": "text", "text": json.dumps(data, indent=2)}]}
    except Exception as e:
        return {
            "content": [{"type": "text", "text": f"Failed to fetch data: {str(e)}"}],
            "is_error": True,
        }
```

Not run by the content team — you will run and verify it in the lab.

Label: **learning prototype**. Source: "Handle errors" in [custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools). It shows the error shape. It is not production-ready: it fetches any URL the model supplies. Topic 10.2 covers validating tool input.

- A non-200 reply and an exception both become a result with `"is_error": True` and a message you composed. Without the `try`, Claude would see the raw exception message. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

**Tool annotations**

You can attach optional metadata to a tool with `annotations=ToolAnnotations(...)`. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

| Field | Default | Meaning |
|---|---|---|
| `readOnlyHint` | false | The tool does not modify its environment. Lets it run in parallel with other read-only tools. |
| `destructiveHint` | true | The tool may make destructive updates. |
| `idempotentHint` | false | Repeating the call has no extra effect. |
| `openWorldHint` | true | The tool reaches systems outside your process. |

"Annotations are metadata, not enforcement." They do not stop anything. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

**Limiting the agent to your tools only**

`tools=[]` removes all built-in tools, so Claude can use only your MCP tools. MCP tools are not affected by `tools`. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

**Permissions for MCP**

The docs advise `allowed_tools` over permission modes for MCP. `acceptEdits` does not auto-approve MCP tools. `bypassPermissions` does, but it also disables most other safety prompts. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**Server config in a file**

A `.mcp.json` file at the project root is picked up when the `project` setting source is enabled, which is the default for `query()`. If you set setting sources yourself, include `"project"`. `${API_KEY}` expands inside `.mcp.json`. Note the clash with Part 4: `setting_sources=[]` turns this off too. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

(Added 2026-11, deepening.) The file's shape, the `env` and `headers` forms, and the first-turn waiting rules are in section 3.18. The lab's step 6b moves the tickets server into `.mcp.json`.

**Startup checks**

A production agent reads the `init` message and stops, or alerts, when a server is `"failed"` or `"needs-auth"`. Causes the docs list for `"failed"`: missing environment variables, the server not installed (for `npx`, check Node.js is in PATH), an invalid connection string, network issues. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**Timeouts and size limits**

- MCP connections time out after 30 seconds by default. Raise it with `MCP_TIMEOUT` (milliseconds). The limit on one tool call's duration is `MCP_TOOL_TIMEOUT`. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- A successful tool result over 25,000 tokens is saved to a file and replaced by an error that names the path. The limit is set by `MAX_MCP_OUTPUT_TOKENS`. A text result over 50,000 characters is also saved to a file, unless the tool declares `anthropic/maxResultSizeChars`. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- A hook has a `timeout` (seconds) on its `HookMatcher`. The default is 600 seconds for most events. When a `PreToolUse` hook times out, the call is blocked. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**Logging without slowing the agent**

A hook can return `{"async_": True, "asyncTimeout": 30000}` to let the agent continue without waiting for it. Async outputs cannot block or modify anything, so use this for logging only, never for a guard. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**Watching for broken hooks**

When a hook crashes, your program receives an informational message with `tag` `hook_callback_failed`. In Python, read `tag` from `SystemMessage.data`. Production code watches for it. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**Testing hooks cheaply**

Call the hook function directly with a fake `input_data` dictionary. No model call is needed, so the test is free and repeatable. (Content team's advice, not from the docs.)

**Authentication**

Use API-key authentication. Anthropic does not allow third-party products built on the SDK to offer claude.ai login or its rate limits. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

**Remote servers with a token (added 2026-11, deepening)**

A learning prototype of the documented header form. Read the token from the environment. Never hard-code it.

```python
import os
from claude_agent_sdk import ClaudeAgentOptions

options = ClaudeAgentOptions(
    mcp_servers={"remote": {
        "type": "http",
        "url": "https://api.githubcopilot.com/mcp/",
        "headers": {"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}"},
    }},
    allowed_tools=["mcp__remote__*"],
)
```

Not run by the content team — you will run and verify it in the lab.

Source: the header shape and the GitHub URL are from [mcp](https://code.claude.com/docs/en/agent-sdk/mcp); the key `remote` and the wildcard are the content team's. The docs use a GitHub personal access token with read access. For a server that needs no account, the docs use `https://code.claude.com/docs/mcp` (HTTP, no headers). Prefer short-lived tokens, and treat them as secrets. (The last point is the content team's advice.) If the server shows `needs-auth` in the init message, see section 3.14.

**Plugin and `.mcp.json` servers.** A plugin can bundle `.mcp.json` servers and hooks. Servers from `.mcp.json` or plugins often show `pending` at init, so poll `get_mcp_status()` before you decide they failed. ([plugins](https://code.claude.com/docs/en/agent-sdk/plugins), [mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**Validating tool input and SSRF (added 2026-11, deepening)**

SSRF means server-side request forgery: tricking your program into fetching a URL it should not. The `fetch_data` sample above takes any `endpoint` string and calls `client.get(...)` on it, so the model (or text injected into the model's context) can point it at an internal address. No SDK page says `fetch_data` must validate its URL. The documented TypeScript sample adds `z.string().url()` only. The only documented guard for an MCP server that runs arbitrary input is server-side: the DBHub example sets `readonly = true` in `dbhub.toml` so `execute_sql` rejects writes. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools), [mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

The docs state nothing more. The following is common engineering practice, not from the docs (content team's advice): allow-list hostnames; require `https`; resolve the host and reject private, loopback and link-local addresses; do not follow redirects blindly; cap response size and time. Topic 10.2 covers this in depth.

**Which layer for which job (added 2026-11, deepening)**

- Audit trail of every call, including auto-approved ones: a `PreToolUse` and `PostToolUse` hook.
- Never let the agent use a tool: remove it from context.
- Rule on inputs: a `PreToolUse` deny hook. Rewrite inputs: `updatedInput`.
- Human approval: `can_use_tool`, or `defer` for slow humans.
- Nudge the model after a tool ran: `additionalContext` in `PostToolUse`.

(Content team's reading of [permissions](https://code.claude.com/docs/en/agent-sdk/permissions) and [hooks](https://code.claude.com/docs/en/agent-sdk/hooks).)

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A deny hook is a policy layer, not a security boundary.** Matchers see tool names only, and a guard on `Write|Edit` is bypassed by a Bash write. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) Pair hooks with `disallowed_tools` and permissions. Module 10 returns to this. (The pairing advice is the content team's.)
- **A crashed hook does not block by default.** On most events the action goes ahead. You must opt in with `on_failure="block"`. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **Hooks may not fire when the agent hits the `max_turns` limit.** Do not rely on a hook for end-of-run clean-up. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **A failed MCP server is silent.** No exception is raised. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- **The Python `@tool` decorator forwards only `content` and `is_error`.** The optional `structuredContent` field is not forwarded. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
- **Fewer hook events in Python than in TypeScript.** `SessionStart` and `SessionEnd`, among others, are TypeScript-only as callbacks. In Python the route for those two is a shell command hook in a settings file. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **The API surface is moving.** See the maturity note at the top.
- **Skills cannot be registered in code, and skills served by an MCP server do not work in the SDK.** ([skills](https://code.claude.com/docs/en/agent-sdk/skills), [mcp, Claude Code](https://code.claude.com/docs/en/mcp)) (added 2026-11, deepening)
- **The `skills` list is not a lock.** Unlisted skill files stay readable, and `/<name>` still dispatches them. ([skills](https://code.claude.com/docs/en/agent-sdk/skills)) (added 2026-11, deepening)
- **The SDK runs no OAuth flow.** You supply the token. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp)) (added 2026-11, deepening)
- **`defer` needs non-interactive mode** and is ignored in interactive sessions or when Claude makes several tool calls at once. ([hooks reference](https://code.claude.com/docs/en/hooks)) (added 2026-11, deepening)
- **`PostToolUse` cannot undo a call,** and `updatedToolOutput` changes only what Claude sees. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) (added 2026-11, deepening)
- **Tool search can hurt small tool sets.** With fewer than about 10 tools, loading upfront is typically faster. ([tool-search](https://code.claude.com/docs/en/agent-sdk/tool-search)) (added 2026-11, deepening)
- **MCP resources and prompts from an SDK agent are only partly documented.** See section 3.16. (added 2026-11, deepening)
- **`allowed_tools` does not restrict `bypassPermissions`,** and `acceptEdits` does not approve MCP tools. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [mcp](https://code.claude.com/docs/en/agent-sdk/mcp)) (added 2026-11, deepening)

**Choosing between the three ways to add a tool**

| Choice | Fits when | Trade-off |
|---|---|---|
| In-process SDK MCP server | The tool is your own code and only this agent needs it. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp)) | Nothing extra to start. The tool lives and dies with this program. |
| stdio server | You have a command to run, such as your 5.3 server. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp)) | A separate process to start; start-up can fail or time out. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp)) |
| HTTP server | You have a URL. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp)) | Needs the network; can report `needs-auth`. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp)) |

The "fits when" column is the docs' rule of thumb. The "trade-off" wording is the content team's reading of the documented failure modes.

**Choosing between ways to restrict a tool**

| Mechanism | What it does | Maturity |
|---|---|---|
| `allowed_tools` | Pre-approves named tools. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools)) | Emerging (SDK option) |
| `tools` / bare name in `disallowed_tools` | Removes a tool from Claude's context. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools)) | Emerging |
| `PreToolUse` hook returning `deny` | Decides per call, in code, and can inspect inputs. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) | Emerging |
| Per-tool `permission_policy` (`always_ask`, `always_deny`) | TypeScript only, SDK v0.3.301 or later. Python has no equivalent. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools)) | Emerging |

**When not to use these**

- Do not use a hook to block when a simpler rule does the job. If the agent should never have a tool, remove it from context rather than deny each call. (Content team's judgement, based on the two permission layers in [custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools).)
- Do not use an async hook output for a guard. It cannot block. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- Do not use `bypassPermissions` just to get MCP tools approved. It also disables most other safety prompts. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- Do not treat annotations as protection. They are metadata. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

---

## 8. Common mistakes

**1. The tool is registered but never called**

- *How to spot it:* Claude says it has the tool but cannot use it, or it does the task another way.
- *How to fix it:* add the full name to `allowed_tools`. MCP tools need explicit permission. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**2. The wrong tool name**

- *How to spot it:* the name in `allowed_tools` or in a matcher uses the server's own name instead of the key in `mcp_servers`, or keeps a `.` or space from the key.
- *How to fix it:* the form is `mcp__<key>__<tool>`, with `.` and spaces turned into `_`. Print the `tools` list from the init message and copy the names. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**3. Not checking whether the server connected**

- *How to spot it:* no error appears, yet Claude uses built-in tools instead of yours.
- *How to fix it:* read the init message and check for `"failed"` or `"needs-auth"`. Then check environment variables, that the command is installed, the connection string and the network. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**4. The handler returns the wrong shape**

- *How to spot it:* the handler returns a plain string or a bare dictionary of data.
- *How to fix it:* return `{"content": [{"type": "text", "text": "..."}]}`. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

**5. Letting exceptions escape the handler**

- *How to spot it:* Claude quotes a raw Python exception message, and may retry blindly.
- *How to fix it:* catch the error and return a message you wrote with `"is_error": True`. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

**6. Expecting an optional input from the simple schema form**

- *How to spot it:* a parameter you meant as optional is always demanded.
- *How to fix it:* the dictionary form requires every key. Use a full JSON Schema dictionary, leave the field out of `required`, and read it with `args.get()`. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

**7. The hook does not fire**

- *How to spot it:* no log lines, and no block.
- *How to fix it:* check three things. The event name is exact (it is case-sensitive). The matcher equals the tool name. The hook sits under the right event key. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**8. Trying to match a file path in the matcher**

- *How to spot it:* a matcher such as `".env"` that never matches.
- *How to fix it:* matchers match tool names only. Check `tool_input["file_path"]` inside the callback. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**9. A callback path that returns nothing**

- *How to spot it:* a message with tag `hook_callback_failed`, and the guarded action went ahead.
- *How to fix it:* end every path with a `return` of a dictionary, `{}` when there is no decision. For guards, also set `on_failure="block"`. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**10. A tool is blocked and you do not know why**

- *How to spot it:* a call is denied that you expected to pass.
- *How to fix it:* check every `PreToolUse` hook for a `deny`, and log `permissionDecisionReason`. Remember that the most restrictive decision wins across hooks. Also remember that settings-file hooks from 4.4 load by default; pass `setting_sources=[]` to rule them out. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**11. Believing the guard covers every route**

- *How to spot it:* the hook guards `Write|Edit`, but the file changed anyway through Bash.
- *How to fix it:* guard every tool that can reach the resource, and add `disallowed_tools` and permission rules. Prove the block by checking the file, not the reply. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks); the proof step is the content team's advice.)

**12. Logging secrets**

- *How to spot it:* the log file contains whole `tool_input` values, such as file contents or tokens.
- *How to fix it:* log the tool name, `tool_use_id`, decision and time. Leave inputs out, or log only chosen safe fields. (Content team's advice, not from the docs.)

**13. Authentication errors at start**

- *How to spot it:* `Not logged in` or `Invalid API key`.
- *How to fix it:* set `ANTHROPIC_API_KEY` in the shell that runs the agent. The SDK does not read `.env` files. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

**Mistakes added 2026-11 (deepening)**

**14. The skill does not load**
- *How to spot it:* the init `skills` array does not list it.
- *How to fix it:* check (a) `setting_sources` includes `user` or `project`, (b) `cwd` is at or below the directory that holds `.claude/skills/` in the same repository, (c) the skill is in the `skills` list, (d) the `description` is not vague, (e) it has no `user-invocable: false`. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**15. A wildcard in the `skills` list**
- *How to spot it:* `ValueError: Invalid skill name 'docs:*'` before the session starts.
- *How to fix it:* list each skill by exact name, or use `"all"`. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**16. Believing `skills=[...]` hides the skill files**
- *How to spot it:* Claude reads a skill file with Read or Bash, or `/<name>` runs an unlisted skill.
- *How to fix it:* the option only hides skills from the model and the `Skill` tool. Use permission rules for files. ([skills](https://code.claude.com/docs/en/agent-sdk/skills))

**17. `updatedInput` fails**
- *How to spot it:* the tool result says `returned updatedInput that failed schema validation` or `...that the tool refused`.
- *How to fix it:* copy all unchanged fields with `{**tool_input, ...}`, and put `updatedInput` inside `hookSpecificOutput`, not at top level. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**18. `continue: False` used as a block**
- *How to spot it:* a `PreToolUse` call still runs.
- *How to fix it:* also return `permissionDecision: "deny"`. ([hooks reference](https://code.claude.com/docs/en/hooks))

**19. A `Stop` hook that loops**
- *How to spot it:* Claude keeps continuing, up to 8 times.
- *How to fix it:* return `{}` when `stop_hook_active` is true. ([hooks reference](https://code.claude.com/docs/en/hooks))

**20. Wrong output shape for `PermissionRequest`**
- *How to spot it:* a `permissionDecision` return has no effect.
- *How to fix it:* use `hookSpecificOutput.decision` with `behavior` `"allow"` or `"deny"`. Exit code 2 is not read as a decision here. ([hooks reference](https://code.claude.com/docs/en/hooks))

**21. Expecting `can_use_tool` to see every call**
- *How to spot it:* the callback never fires for Read, or for edits in `acceptEdits`.
- *How to fix it:* calls approved by a mode or an allow rule never reach it. Audit with a `PreToolUse` hook. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**22. Python `query()` with `can_use_tool` and a plain string prompt**
- *How to spot it:* the callback does not work as expected.
- *How to fix it:* use a streaming prompt generator plus the dummy `PreToolUse` hook returning `{"continue_": True}`. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**23. `needs-auth` on a remote server**
- *How to spot it:* init status `needs-auth` or `failed`, and Claude falls back to other tools.
- *How to fix it:* the SDK does not open a browser. Pass a token in `headers`, or sign in from an interactive Claude Code session on the same machine first. Check `error` for `Couldn't read the stored credentials`. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**24. Deciding a server failed while it is only `pending`**
- *How to spot it:* init shows `pending` for a `.mcp.json` or plugin server.
- *How to fix it:* poll `get_mcp_status()` on `ClaudeSDKClient`. Raise `MCP_TIMEOUT` if the server is slow. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**25. A tool is silently missing from the model's list**
- *How to spot it:* a tool is registered but never offered.
- *How to fix it:* check its property names (1-64 ASCII letters, digits, `_`, `.`, `-`) and that its schema is valid JSON Schema draft 2020-12. In TypeScript, watch for warning code `CLAUDE_SDK_MCP_TOOL_SCHEMA_UNCONVERTIBLE`. ([mcp, Claude Code](https://code.claude.com/docs/en/mcp), [mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**26. A vague tool description with many tools**
- *How to spot it:* Claude does not find the tool through tool search, or picks the wrong one.
- *How to fix it:* start the description with action words and the keywords a user would say ("Search Slack messages by keyword, channel, or date range"). ([tool-search](https://code.claude.com/docs/en/agent-sdk/tool-search))

**27. A fetch tool that fetches anything**
- *How to spot it:* the tool takes a raw URL from the model with no checks.
- *How to fix it:* see "Validating tool input and SSRF" in section 6. (Team advice; the docs give no guidance.)

**28. The `systemMessage` never appears (added 2026-11, deepening)**
- *How to spot it:* the hook runs (your log shows it) but the user sees no message.
- *How to fix it:* on Claude Code v2.1.227 or later a `systemMessage` can appear in the stream as an `SDKInformationalMessage`, depending on the event. Before v2.1.227, hook output reached the stream only for `SessionStart`/`Setup`, otherwise only through `include_hook_events` (TypeScript `includeHookEvents`). Check the version and that option. Some events (`PreCompact`) discard `systemMessage`. To reach the model, use `additionalContext`. See section 3.10. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**29. A `.mcp.json` server is missing or `pending` (added 2026-11, deepening)**
- *How to spot it:* no `mcp__<name>__` tools, or init status `pending`.
- *How to fix it:* `setting_sources` must include `"project"`. Name the server in `allowed_tools` (`mcp__<name>__*`). Poll `get_mcp_status()`. See section 3.18. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You register a server under the key `tickets` with a tool `get_ticket`, and Claude never calls it. Give the tool's full name, name the two different reasons it might not be called (one about the server, one about permission), and say how you would tell them apart from the first message of the run.
2. Trace one tool call from "Claude asks for the tool" to "Claude reads the result". Say when `PreToolUse` and `PostToolUse` run, what three arguments a hook receives, what returning `{}` means, and what happens when two hooks disagree.
3. Your `.env` guard uses `matcher="Write|Edit"`. Give two different ways the `.env` file could still be changed while this hook is in place (one about other tools, one about the hook itself failing), and say what you would add for each.

Prompts added 2026-11 (deepening):

4. A call is requested for a tool that your allow rule already approves. Say which of the six permission steps run, and whether `can_use_tool` is called. Then say where you would put an audit logger, and why.
5. Explain what `allow`, `ask`, `deny` and `defer` each do in a `PreToolUse` hook, which wins when hooks disagree, and when you would use `defer` instead of `can_use_tool`.
6. A skill is not being used. Name four causes, say how the init message helps you check, and say what `skills=[]` does and does not prevent.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Give Claude custom tools — https://code.claude.com/docs/en/agent-sdk/custom-tools
- Connect to external tools with MCP — https://code.claude.com/docs/en/agent-sdk/mcp
- Intercept and control agent behavior with hooks — https://code.claude.com/docs/en/agent-sdk/hooks
- Agent SDK quickstart — https://code.claude.com/docs/en/agent-sdk/quickstart
- Agent SDK Python reference — https://code.claude.com/docs/en/agent-sdk/python (the brief read only the first 100,000 of 165,705 characters)
- claude-agent-sdk on PyPI — https://pypi.org/project/claude-agent-sdk/

Added 2026-11 (deepening), all in `resources.md`:

- Extend agents with skills (SDK) — https://code.claude.com/docs/en/agent-sdk/skills
- Configure permissions (SDK) — https://code.claude.com/docs/en/agent-sdk/permissions
- Handle approvals and user input — https://code.claude.com/docs/en/agent-sdk/user-input
- Scale to many tools with tool search — https://code.claude.com/docs/en/agent-sdk/tool-search
- Claude Code hooks reference — https://code.claude.com/docs/en/hooks
- Claude Code MCP page — https://code.claude.com/docs/en/mcp
- Plugins in the SDK — https://code.claude.com/docs/en/agent-sdk/plugins
- Subagents in the SDK — https://code.claude.com/docs/en/agent-sdk/subagents

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson was run.
- The Part 3, Part 4, Part 6 and Part 8 scripts, and the remote-server snippet in section 6, are assembled by the content team from documented pieces. They are not complete samples from the docs. Parts 5 and 7 follow docs samples closely.
- The 5.3 lesson names `server.py`, `ticket_api.py`, stdio, the name `tickets` and the `uv run server.py` registration. The absolute-path `python` command in Part 3 is content team advice, not a documented command.
- The `HookMatcher` definition in the Python reference was not in the portion read. Its fields (`matcher`, `hooks`, `timeout`, `on_failure`) come from the hooks page. The Python `HookEvent` definition was also not read; the Python-versus-TypeScript event split comes from the hooks page table.
- The exact shape of each entry in the init message's `mcp_servers` list was not recorded, beyond the `status` values.
- Python `input_data` keys for `UserPromptSubmit`, `Stop`, `SubagentStop`, `PreCompact` and `PermissionRequest` come from the hooks reference (shell-hook JSON). No Python callback sample was found for them (Part 8).
- Whether MCP prompt arguments can be sent from an SDK `query()` prompt is not documented on the SDK pages read.
- No SDK page describes MCP resources for an SDK agent beyond Claude Code's automatic list and read tools. The tool name `ReadMcpResourceTool` was seen only inside deny-rule text.
- No official source was found for SSRF or input-validation guidance on custom tools, or for "how many tools is too many" beyond the tool-search figures. The SSRF list in section 6 is team advice.
- The hooks reference page was read to character 300,000 of 301,722. The `Elicitation` section and several TypeScript-only event sections were not examined.
- The skills reference page was not opened; skill `allowed-tools` behaviour comes from the SDK skills page note only.
- No current model ID was verified. The samples set none and use the SDK default.
- The current TypeScript package version was not confirmed.
- Second deepening pass: the `.mcp.json` shapes and `args` (3.18), the first-turn timing rules and the 2 s versus 5 s reconciliation (3.14, 3.18), the `systemMessage` visibility note (3.10) and the `bypassPermissions` fall-through list (3.12) were re-checked against the mcp, hooks and permissions pages on 2026-11-27 (`resources.md` facts 73, 86, 88, 89, 90). The compaction definition is sourced to the skills page, and the `receive_response()` note is verified on the hooks page ("use the first message from `client.receive_response()` as your trigger"; the page does not say that message is the `init` message).
- Still open: where `include_hook_events` sits in the Python options table, the per-event rules for when `systemMessage` surfaces, the return shape of `get_mcp_status()`, and the exact code of the docs' `block_etc_writes` sample (the lesson's `remind_user` is a cut-down version of it).
- Resolved since the first version: `PostToolUse` input does carry `tool_name`, and hooks work with both `query()` and `ClaudeSDKClient`.
