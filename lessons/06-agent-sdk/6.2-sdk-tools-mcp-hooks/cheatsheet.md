# 6.2 Cheat sheet: Custom tools, MCP servers and hooks in an SDK agent

**What it is:** give an SDK agent your own tools (in-process or via your 5.3 MCP server) and add hook callbacks that log tool calls and can block them. Maturity: **Emerging** (Python `claude-agent-sdk` 0.2.189, checked 2026-11-25; pin the version). Underlying ideas (tool calling, MCP, pre/post hooks) are Established. All code in the lesson is "not run by the content team"; you verify it in the lab.

## 1. Why this matters, prerequisites and setup

- Why (JD R1, R2): an SDK agent with only built-in tools works on files; to do company work it needs your tools (custom tools, your 5.3 MCP server) and your rules (hooks, permissions).
- Three production questions: how does the agent reach our systems (custom tools, MCP servers), what did it do (a hook that logs every call), how do we stop a forbidden action (permissions plus a blocking hook).
- Prerequisites: 6.1 Agent SDK basics, 4.4 Hooks, 5.3 MCP server that offers tools.
- Setup: Python 3.10+; `uv add claude-agent-sdk` (or `pip install claude-agent-sdk` in a virtual environment); `uv add httpx` (or `pip install httpx`) for the weather example; `ANTHROPIC_API_KEY` set in the shell (the SDK does not load `.env`). Every run costs API credit.

## 2. Key terms

| Term | Meaning |
|---|---|
| Custom tool | Your function the agent may call: name, description, input schema, handler |
| `@tool` | Python decorator that gives name, description, schema; the function below is the handler |
| SDK MCP server | Server made by `create_sdk_mcp_server`; runs in-process (inside your program) |
| stdio server | External server started from a `command` + `args` |
| HTTP/SSE server | External server reached at a `url` |
| `mcp_servers` | Option (dict): key = name you choose, value = server config |
| Full tool name | `mcp__<key>__<tool>`; `.` and spaces in the key become `_` |
| `allowed_tools` | Pre-approves tools (permission). Wildcard: `mcp__weather__*` |
| Availability | Is the tool in Claude's context? Set by `tools` or bare name in `disallowed_tools` |
| Permission | Is the call approved? Set by `allowed_tools` or scoped `disallowed_tools` like `"Bash(rm *)"` |
| Hook | Callback the SDK runs on an event (Python function, not a shell command) |
| `HookMatcher` | Entry in `hooks`: optional `matcher`, required `hooks` list, `timeout`, `on_failure` |
| Matcher | Matches tool NAME only (not paths or args) |
| `tool_use_id` | Joins a `PreToolUse` record to its `PostToolUse` record |
| Fail closed | `on_failure="block"`: if the hook crashes, the call is blocked |

## 3. How it works

```text
Claude asks mcp__<key>__<tool>
 -> PreToolUse hooks (matcher fits tool name; run in parallel; deny > defer > ask > allow)
    -> any deny: blocked, model gets reason
    -> all {}: normal permission flow (allowed_tools)
       -> approved: SDK server = your handler in-process | stdio/HTTP = your 5.3 server
          -> result {content:[...], maybe is_error}
          -> PostToolUse hooks log result -> Claude reads result, continues
```

1. Agent connects to each server in `mcp_servers`; first message is `system` / `init` with each server `status`.
2. A failed server raises NO exception; Claude may fall back to built-in tools. Read the status yourself.
3. Tool search is on by default: Claude sees names, loads schemas on demand (a `ToolSearch` call is normal).
4. Hooks get `(input_data, tool_use_id, context)`; return `{}` = no decision.
5. Handler crash does not stop the loop: raw exception text goes to Claude. Catch it and return `is_error: True` with your own message.

## 4. Syntax and commands

```python
@tool("get_temperature", "Get the current temperature at a location",
      {"latitude": Annotated[float, "Latitude coordinate"],
       "longitude": Annotated[float, "Longitude coordinate"]})
async def get_temperature(args: dict[str, Any]) -> dict[str, Any]:
    ...
    return {"content": [{"type": "text", "text": "..."}]}
weather_server = create_sdk_mcp_server(name="weather", version="1.0.0", tools=[get_temperature])
```

```python
options = ClaudeAgentOptions(
    mcp_servers={"weather": weather_server},
    allowed_tools=["mcp__weather__get_temperature"])
```

```python
# external servers (same mcp_servers dict)
{"command": "python", "args": ["/absolute/path/to/your_server.py"], "env": {...}}  # stdio
{"type": "http", "url": ..., "headers": {...}}                                     # HTTP
```

```python
# startup check
if isinstance(message, SystemMessage) and message.subtype == "init":
    print(message.data.get("mcp_servers", []), message.data.get("tools", []))
```

```python
async def protect_env_files(input_data, tool_use_id, context):
    ...
    return {"hookSpecificOutput": {"hookEventName": input_data["hook_event_name"],
        "permissionDecision": "deny", "permissionDecisionReason": "Cannot modify .env files"}}
    # no decision: return {}
```

```python
hooks={"PreToolUse": [HookMatcher(hooks=[log_call]),
                      HookMatcher(matcher="Write|Edit", hooks=[protect_env_files], on_failure="block")],
       "PostToolUse": [HookMatcher(hooks=[log_call])]}
```

- Error result: `{"content": [{"type": "text", "text": "..."}], "is_error": True}`
- Optional input: use a full JSON Schema dict, leave field out of `required`, read with `args.get()`
- Hooks events (Python): `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PermissionRequest`, `Notification`. Names are case-sensitive.
- `permissionDecision` values: `"allow"`, `"deny"`, `"ask"`, `"defer"`
- Only built-ins off: `tools=[]` (MCP tools unaffected). No settings hooks: `setting_sources=[]`
- Async log-only return: `{"async_": True, "asyncTimeout": 30000}`
- Run: `uv run weather.py` (setup is in section 1)
- Tool annotations: `annotations=ToolAnnotations(...)` (metadata, not enforcement)

**Settings files:** `.mcp.json` and settings-file hooks load through `setting_sources` (default for `query()`; `[]` turns them off).

## 5. Decision rules

- Use an in-process SDK server when the tool is your own code and only this agent needs it.
- Use stdio when you have a command to run (your 5.3 server); use HTTP when you have a URL. Both can fail at startup or time out, and HTTP can report `needs-auth`.
- Use `allowed_tools` for MCP permission; not `bypassPermissions` (it also disables most other safety prompts; `acceptEdits` does not approve MCP tools).
- Remove a tool from context (`tools`, bare `disallowed_tools`) when the agent should never have it; not a deny hook per call.
- Use a `PreToolUse` deny hook for rules about inputs (read `tool_input`); not a matcher alone, not annotations, not async output.
- Use `on_failure="block"` on guards; log-only hooks may fail open.
- Use async output for logging only, never for a guard (it cannot block).
- Test hooks by calling the function with a fake `input_data` dict: free, repeatable.

## 6. Common mistakes

- Tool registered, never called → add the full name to `allowed_tools`.
- Wrong tool name → `mcp__<key>__<tool>`, key not server `name=`, `.`/space become `_`; copy from the `init` `tools` list.
- Server did not connect, no error → read `init` status; check env vars, command installed, connection string, network.
- Handler returns a string or bare dict → return `{"content": [{"type": "text", "text": ...}]}`.
- Exception escapes the handler → catch, return `is_error: True` with your own message.
- "Optional" param always demanded → dict form makes all keys required; use full JSON Schema.
- Hook never fires → exact event name, matcher equals tool name, right event key.
- Matcher on a file path (`".env"`) → match tool names; check `tool_input["file_path"]` in callback.
- Callback path returns nothing → return a dict on every path (`{}` if no decision) and set `on_failure="block"`.
- Unexpected deny → check every `PreToolUse` hook; log `permissionDecisionReason`; try `setting_sources=[]`.
- Guard on `Write|Edit` bypassed by Bash → guard every route; add `disallowed_tools` and permissions; prove it by checking the file, not the reply.
- Logging secrets → log tool name, `tool_use_id`, decision, time; leave out `tool_input`.
- `Not logged in` / `Invalid API key` → set `ANTHROPIC_API_KEY` in the shell.

## 7. Numbers, limits and trade-offs (source: lesson sections 6 and 7, resources.md)

- MCP connection timeout: 30 s default; raise with `MCP_TIMEOUT` (ms). Per-call limit: `MCP_TOOL_TIMEOUT`.
- Successful tool result over 25,000 tokens: saved to a file and replaced by an error naming the path (`MAX_MCP_OUTPUT_TOKENS`). Text over 50,000 characters also saved to a file unless tool declares `anthropic/maxResultSizeChars`.
- Hook `timeout` (seconds): default 600 for most events; a timed-out `PreToolUse` blocks the call.
- `on_failure="block"`: Python SDK 0.2.177+ (TypeScript 0.3.317+). TS-only `permission_policy`: SDK v0.3.301+.
- Hooks may not fire when the agent hits `max_turns`.
- Python `@tool` forwards only `content` and `is_error` (not `structuredContent`).
- A deny hook is a policy layer, not a security boundary: matchers see tool names only, and a Bash write bypasses a `Write|Edit` guard. Pair with `disallowed_tools` and permissions.
- A crashed hook does not block by default; opt in with `on_failure="block"`.
- A failed MCP server is silent (no exception).
- Fewer hook events in Python than TypeScript: `SessionStart` and `SessionEnd` are TypeScript-only callbacks; in Python use a shell command hook in a settings file.
- TS-only `permission_policy` (`always_ask`, `always_deny`); Python has no equivalent.
- Trade-offs: in-process = nothing extra to start but lives and dies with the program; stdio = separate process, start-up can fail or time out; HTTP = needs network, can report `needs-auth`.
- Init `status` values: `"pending"` (not a failure itself), `"connected"`, `"failed"`, `"needs-auth"`, `"disabled"`.

## 8. Interview one-liners

- **How do you connect an SDK agent to an internal system?** Via `mcp_servers`: in-process SDK server for own code, stdio for a command, HTTP for a URL; then permit by full name in `allowed_tools` and check `init` status.
- **Tool never called, how do you debug?** Read the `init` message: server status and tool names. Then check the `allowed_tools` name matches `mcp__<key>__<tool>` exactly; also look for a deny hook.
- **Design audit logging plus one block rule?** Log event, tool, `tool_use_id`, time on Pre/Post/PostFailure (no `tool_input`, return `{}`); block with a `PreToolUse` deny reading `tool_input`, `on_failure="block"`.
- **Is a deny hook on secrets file enough?** No: policy layer, not a security boundary. Bash bypasses a `Write|Edit` guard, and a crashed hook does not block by default. Add `tools`/`disallowed_tools`, permissions, and prove by checking the file.
- **What should a tool do when its backend fails, and how do you test free?** Catch and return `is_error: True` with a message saying what happened and what to do next. Test hooks by calling the function with a fake `input_data` dict, no model call.

## 8b. Deepening additions (added 2026-11, deepening)

**Permission order (six steps):** 1 hooks, 2 deny rules, 3 ask rules, 4 mode, 5 allow rules, 6 `can_use_tool`. Hook `allow` does not skip 2-3; hook `deny` works even in `bypassPermissions`; auto-approved calls never reach `can_use_tool` but always pass `PreToolUse`. `allowed_tools` does not limit `bypassPermissions`. Locked-down: `allowed_tools=["Read","Glob","Grep"]` + `permission_mode="dontAsk"`.

**Pick the layer:** static yes/no = rules; every call incl. auto-approved (audit, input checks, rewrite) = `PreToolUse` hook; human approver = `can_use_tool`; slow human = hook returning `defer`.

**`permissionDecision`:** `allow` approve (still subject to deny/ask rules) | `deny` block, reason to model | `ask` prompt user | `defer` end turn, `stop_reason: "tool_deferred"`, resume same session id; needs `-p`, ignored in interactive or parallel calls. Priority deny > defer > ask > allow.

**Hook output fields:**

| Field | Notes |
|---|---|
| `updatedInput` (in `hookSpecificOutput`) | Replaces WHOLE input: `{**tool_input, "k": v}`. Ignored with `defer`. Errors: `failed schema validation`, `the tool refused` |
| `additionalContext` | `PostToolUse`: appended to result. Cap 10,000 chars (file + 2,000-char preview beyond) |
| `updatedToolOutput` | `PostToolUse`: changes only what Claude sees; tool already ran |
| `systemMessage` (top) | Shown to user, not model |
| `continue_: False` + `stopReason` | Stops Claude; does NOT block a PreToolUse call alone (add `deny`) |

**Per-event quick table:**

| Event | Key input | Return | Gotcha |
|---|---|---|---|
| `PostToolUse` | `tool_name`, `tool_input`, `tool_response`, `tool_use_id`, `duration_ms` | `additionalContext` | Cannot undo |
| `UserPromptSubmit` | `prompt` | `decision:"block"`+`reason` | Timeout blocks (30 s default) |
| `Stop` | `stop_hook_active`, `last_assistant_message` | `decision:"block"`+`reason` | Check `stop_hook_active`; cap 8 continuations; ignores matchers; `on_failure` ignored |
| `SubagentStop` | `agent_id`, `agent_transcript_path` | same as Stop | Parent context: `PostToolUse` on `Agent` tool |
| `PreCompact` | `trigger` (`manual`/`auto`) | `decision:"block"` | Matcher = trigger |
| `PermissionRequest` | `tool_name`, `tool_input` | `hookSpecificOutput.decision.behavior` allow/deny | Not `permissionDecision`; exit 2 not a decision |

Timeouts: 600 s most events; 30 s `UserPromptSubmit`; on timeout `PreToolUse` and `UserPromptSubmit` block, `PostToolUse` keeps result, `Stop`/`SubagentStop` = no decision. Python events: only the 10 listed in section 4; the rest are TypeScript-only.

**`can_use_tool` (Python):** `async def f(tool_name, input_data, context)` -> `PermissionResultAllow(updated_input=input_data)` or `PermissionResultDeny(message=...)` from `claude_agent_sdk.types`. With `query()` it needs a streaming prompt generator plus a dummy `PreToolUse` hook returning `{"continue_": True}`. Hooks work with `query()` and `ClaudeSDKClient`.

**Skills in an SDK agent:**
- Files only: `.claude/skills/<name>/SKILL.md`; no registration API.
- Found via `setting_sources` (default loads user + project; `[]` = no skills; if set, include both).
- `skills`: omitted = all; `"all"`; list of exact names; `[]` = none. Wildcards raise `ValueError` (Python 0.2.129+). Not a lock: files readable, `/<name>` still dispatches.
- Metadata read at start; full content on invoke. Confirm: init `message.data["skills"]`, `["slash_commands"]`.
- Plugins: `plugins=[{"type": "local", "path": "./my-plugin"}]` -> `plugin:skill`; bad path skipped silently (check `plugin_errors`).
- `AgentDefinition.skills` preloads up to 32 into a subagent.
- Skills served over MCP: not supported in the SDK.
- Not loading? check `setting_sources`, `cwd` under the repo, `skills` list, vague `description`.

**Remote MCP:** `{"type":"http","url":...,"headers":{"Authorization": f"Bearer {os.environ['T']}"}}`; `"sse"` for SSE. SDK runs no OAuth flow: pass a token or sign in from interactive Claude Code first. `needs-auth`/`failed` -> run continues without that server. `pending` is common for `.mcp.json` / plugin servers: poll `get_mcp_status()`; retry with `reconnect_mcp_server()` (fails after 5 reconnect attempts).

**First-turn wait for `.mcp.json`/plugin servers (lesson 3.18), first match wins:** (1) a stdio/HTTP/SSE server in `mcp_servers`: waits for them too, up to `MCP_TIMEOUT`; (2) gateway `ANTHROPIC_BASE_URL` and `ENABLE_TOOL_SEARCH` unset: up to 2 s for all; (3) tool search on: up to 2 s, only `alwaysLoad` or named servers (named = a tool in `allowed_tools` or a `permissions.allow` rule; v2.1.284+); (4) tool search off: up to 2 s for all. Start-up wait is separate: `MCP_CONNECTION_NONBLOCKING=0` or `alwaysLoad`, 5 s cap (`MCP_CONNECT_TIMEOUT_MS`). `CLAUDE_CODE_MCP_STARTUP_WAIT_MS` (v2.1.274+) sets the file/plugin wait and replaces `MCP_TIMEOUT` for code servers.

**`bypassPermissions` still asks (`can_use_tool`) for:** org `ask` connector tools, `AskUserQuestion` / `requiresUserInteraction` tools, critical-path `rm`/`rmdir`, Bash flagged `Dangerous rm operation not ruled out`, and (outside cloud) `always_ask` custom tools. **`systemMessage`** may surface as `SDKInformationalMessage` on v2.1.227+; before that use `include_hook_events` (TS `includeHookEvents`); for the model use `additionalContext`.

**Tool search:** on by default, loads up to 5 tools per search; 50 tools ~ 10-20K tokens; accuracy drops past 30-50 tools; under ~10 tools upfront is faster. `env={"ENABLE_TOOL_SEARCH": ...}`: `true`/unset, `auto` (10% of context), `auto:N`, `false`. Name tools `search_slack_messages`, not `query_slack`. Tool/server name over 128 chars is excluded; top-level property names must be 1-64 chars of `A-Za-z0-9_.-`.

**Resources and prompts:** SDK route for resources = Claude's auto list/read tools (not `@` mentions). Prompts show as `/mcp__server__prompt` commands; passing arguments from `query()` not documented.

**Custom tool safety:** docs give no URL validation guidance (the `fetch_data` sample fetches any URL). Team advice: allow-list hosts, https only, block private/loopback/link-local, limit redirects, size and time. `_meta["anthropic/requiresUserInteraction"]` forces `can_use_tool` every call (v2.1.199+).

## 9. Links

- Custom tools: https://code.claude.com/docs/en/agent-sdk/custom-tools (Essential, 40 min)
- Hooks: https://code.claude.com/docs/en/agent-sdk/hooks (Essential, 45 min)
- MCP: https://code.claude.com/docs/en/agent-sdk/mcp (Essential, 40 min)
- Skills: https://code.claude.com/docs/en/agent-sdk/skills (Essential, 25 min)
- Permissions: https://code.claude.com/docs/en/agent-sdk/permissions (Essential, 30 min)
- User input and approvals: https://code.claude.com/docs/en/agent-sdk/user-input (Essential, 25 min)
- Tool search: https://code.claude.com/docs/en/agent-sdk/tool-search (Essential, 10 min)
- Hooks reference (CLI): https://code.claude.com/docs/en/hooks (Optional)
