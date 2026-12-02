# Resource brief: 6.2 Custom tools, MCP servers and hooks inside an SDK agent

Outcome: give the agent your own tools and your module 5 server, and add a hook that logs calls and can block them. Prerequisites: 6.1, 4.4, 5.3. JD: R1, R2. Brief built 2026-11-25.

Reading note: pages were read through WebFetch (processed text). The custom-tools, MCP and quickstart pages were read in full. The hooks page was read in full. The Python reference page was read only for characters 0-100000 of 165705 (see section 8). The 6.1 and 5.3 lesson folders did not exist when this was first written; the 5.3 lesson now exists and its server details are in fact 93.

## 1. Key facts

1. Custom tools use the SDK's in-process MCP server. A tool has four parts: name, description, input schema, handler. The server "runs in-process inside your application, not as a separate process." https://code.claude.com/docs/en/agent-sdk/custom-tools
2. Define a tool with the `@tool` decorator (Python) or `tool()` helper (TypeScript). Wrap tools in a server with `create_sdk_mcp_server` (Python) or `createSdkMcpServer` (TypeScript). Python signature: `create_sdk_mcp_server(name: str, version: str = "1.0.0", tools: list[SdkMcpTool[Any]] | None = None) -> McpSdkServerConfig`. https://code.claude.com/docs/en/agent-sdk/custom-tools and https://code.claude.com/docs/en/agent-sdk/python
3. Python input schema: a dict like `{"latitude": float}` (SDK converts it to JSON Schema); wrap in `Annotated[float, "Latitude coordinate"]` to give Claude a field description. A full JSON Schema dict is also accepted, and is needed for enums, ranges, optional fields. The dict form requires every key, so for an optional parameter use the JSON Schema form, leave it out of `required`, and read it with `args.get()`. https://code.claude.com/docs/en/agent-sdk/custom-tools
4. A handler must return an object with `content` (required array of blocks of type `text`, `image`, `audio`, `resource`, `resource_link`), optional `structuredContent`, optional `isError` (Python key: `"is_error": True`). The Python `@tool` decorator forwards only `content` and `is_error`. https://code.claude.com/docs/en/agent-sdk/custom-tools
5. Register the server by passing it in `mcpServers` (TS) / `mcp_servers` (Python) of the options. Pre-approve its tools by listing them in `allowedTools` / `allowed_tools`. https://code.claude.com/docs/en/agent-sdk/custom-tools
6. MCP tool naming: `mcp__<server-name>__<tool-name>`, where server name is the key in `mcpServers`. Characters such as `.` and spaces in the key become `_` (key `my.server` gives `mcp__my_server__list_issues`). https://code.claude.com/docs/en/agent-sdk/mcp
7. A wildcard covers a whole server: `mcp__weather__*`. Single tool: `mcp__db__query`. https://code.claude.com/docs/en/agent-sdk/mcp
8. "MCP tools require explicit permission before Claude can use them. Without permission, Claude will see that tools are available but won't be able to call them." Docs advise `allowedTools` over permission modes for MCP: `acceptEdits` does not auto-approve MCP tools; `bypassPermissions` does but also disables most other safety prompts. https://code.claude.com/docs/en/agent-sdk/mcp
9. Two permission layers. Availability (`tools` option, or bare name in `disallowedTools`) decides if a tool is in Claude's context. Permission (`allowedTools`, or scoped `disallowedTools` such as `"Bash(rm *)"`) decides whether a call is approved. `tools: []` removes all built-ins so Claude can use only your MCP tools; MCP tools are unaffected by `tools`. https://code.claude.com/docs/en/agent-sdk/custom-tools
10. Error handling in tools: an uncaught exception in a handler does not stop the agent loop. The server turns it into an error result with the raw exception message, and Claude sees it. If the handler catches the error and returns `isError: true` (Python `"is_error": True`), Claude sees the message you compose. https://code.claude.com/docs/en/agent-sdk/custom-tools
11. Tool annotations (optional metadata, passed as `annotations=ToolAnnotations(...)` in Python, fifth argument in TS). Fields: `readOnlyHint` (default false; tool does not modify environment; lets it run in parallel with other read-only tools), `destructiveHint` (default true; may do destructive updates), `idempotentHint` (default false; repeat calls have no extra effect), `openWorldHint` (default true; reaches systems outside your process). "Annotations are metadata, not enforcement." https://code.claude.com/docs/en/agent-sdk/custom-tools
12. TypeScript only: a per-tool `permission_policy` (`always_ask` or `always_deny`) can be set on the config returned by `createSdkMcpServer()`; needs Agent SDK v0.3.301 or later. Python has no equivalent. https://code.claude.com/docs/en/agent-sdk/custom-tools
13. Tool search is on by default and defers SDK MCP tools: Claude sees tool names and loads each full schema on demand. Output may therefore include a `ToolSearch` call. https://code.claude.com/docs/en/agent-sdk/custom-tools
14. External MCP servers, config shapes: stdio = `{"command": ..., "args": [...], "env": {...}}` (Python `McpStdioServerConfig`: `type` optional "stdio", `command`, `args`, `env`); HTTP = `{"type": "http", "url": ..., "headers": {...}}`; SSE = `"type": "sse"`; SDK = `McpSdkServerConfig` (`type: "sdk"`, `name`, `instance`). Rule of thumb in docs: a command to run means stdio, a URL means HTTP or SSE, your own in-code tools mean an SDK MCP server. https://code.claude.com/docs/en/agent-sdk/mcp and https://code.claude.com/docs/en/agent-sdk/python
15. A `.mcp.json` file at project root is picked up when the `project` setting source is enabled (default for `query()`); if you set `settingSources` explicitly, include `"project"`. Credentials for stdio servers go in the `env` field; `${API_KEY}` expands in `.mcp.json`. https://code.claude.com/docs/en/agent-sdk/mcp
16. MCP connection status comes in the `system` message with subtype `init`. `status` is one of: `"pending"` (not connected yet, or tool list served from cache; not a failure by itself), `"connected"`, `"failed"`, `"needs-auth"`, `"disabled"`. Check for `"failed"` or `"needs-auth"`. Servers that fail to connect do NOT raise an exception, and Claude may fall back to built-in tools. https://code.claude.com/docs/en/agent-sdk/mcp
17. Python init read: `isinstance(message, SystemMessage) and message.subtype == "init"`, then `message.data.get("mcp_servers", [])` and `message.data.get("tools", [])`. https://code.claude.com/docs/en/agent-sdk/mcp
18. Troubleshooting causes for a "failed" server: missing environment variables, server not installed (for `npx`, check Node.js in PATH), invalid connection string, network issues. Connections time out after 30 seconds by default; raise with `MCP_TIMEOUT` (ms); tool-call duration limit is `MCP_TOOL_TIMEOUT`. https://code.claude.com/docs/en/agent-sdk/mcp
19. MCP output limit: a successful tool result over 25,000 tokens is saved to a file and replaced by an error naming the path; limit set by `MAX_MCP_OUTPUT_TOKENS`. A text result over 50,000 characters is also saved to a file unless the tool declares `anthropic/maxResultSizeChars`. https://code.claude.com/docs/en/agent-sdk/mcp
20. Hooks are callback functions run on agent events. Register them in the `hooks` option: a dict (Python) or object (TS) whose keys are event names and whose values are arrays of matchers (`HookMatcher` in Python), each with an optional `matcher` and required `hooks` list. https://code.claude.com/docs/en/agent-sdk/hooks
21. Events relevant here (both SDKs): `PreToolUse` = tool call requested, can block or modify; `PostToolUse` = tool returned a result (log it); `PostToolUseFailure` = tool failed; `UserPromptSubmit` = prompt submitted; `Stop` = agent stops; `SubagentStart` / `SubagentStop` = subagent begins / ends; `PreCompact` = compaction requested; `PermissionRequest` = a call needs a permission decision; `Notification` = status messages. TypeScript only (not Python): `SessionStart`, `SessionEnd`, `PostToolBatch`, `StopFailure`, `PostCompact`, `PermissionDenied`, and others. Event names are case-sensitive. https://code.claude.com/docs/en/agent-sdk/hooks
22. Callback signature: three arguments `(input_data, tool_use_id, context)`. Input has `hook_event_name`, `session_id`, `cwd`; PreToolUse input also has `tool_name` and `tool_input`. `tool_use_id` correlates a PreToolUse with its PostToolUse. Python `context` is reserved; in TS it holds an `AbortSignal` named `signal`. https://code.claude.com/docs/en/agent-sdk/hooks
23. To block a call, return `{"hookSpecificOutput": {"hookEventName": ..., "permissionDecision": "deny", "permissionDecisionReason": "..."}}`. `permissionDecision` values: `"allow"`, `"deny"`, `"ask"`, `"defer"`. Return `{}` for no decision, so the normal permission flow applies. `permissionDecisionReason` tells the model why; top-level `systemMessage` shows the user a message. https://code.claude.com/docs/en/agent-sdk/hooks
24. Matchers match the tool name only, not file paths or arguments. `"Write|Edit"` is an exact list; `"^mcp__"` is a regex matching every MCP tool; an omitted matcher matches every event of that type. To filter by path, check `tool_input["file_path"]` inside the callback. The doc's own example only guards Write and Edit; a Bash write to `.env` would bypass it. https://code.claude.com/docs/en/agent-sdk/hooks
25. Several matching hooks run in parallel; for permission decisions the most restrictive wins. Priority: `deny` over `defer` over `ask` over `allow`. Write each hook to act independently. https://code.claude.com/docs/en/agent-sdk/hooks
26. A hook that crashes does NOT block by default: on most events the action goes ahead and the app gets an `SDKInformationalMessage` with `tag` `hook_callback_failed` (Python: read `tag` from `SystemMessage.data`). A callback with a code path that returns nothing also counts as failing. To block on failure set `on_failure="block"` on the `HookMatcher` (TS `onFailure: "block"`); needs Python Agent SDK v0.2.177+ or TypeScript v0.3.317+. Then the tool result includes `failed; blocking because onFailure is "block"`. https://code.claude.com/docs/en/agent-sdk/hooks
27. Hook timeout: set `timeout` (seconds) on the `HookMatcher`; default is 600 s for most events. On timeout the `PreToolUse` call is blocked. Hooks may not fire when the agent hits the `max_turns` limit. https://code.claude.com/docs/en/agent-sdk/hooks
28. Async logging output: return `{"async_": True, "asyncTimeout": 30000}` (Python uses `async_`) to continue without waiting; async outputs cannot block or modify anything. https://code.claude.com/docs/en/agent-sdk/hooks
29. Hooks can also come from shell command hooks in settings files (e.g. `.claude/settings.json`) when the matching `setting_sources` entry is enabled; that is the route for `SessionStart`/`SessionEnd` in Python. Default `query()` options enable it, so module 4.4 hooks may also fire inside an SDK agent unless you pass `setting_sources=[]`. https://code.claude.com/docs/en/agent-sdk/hooks and https://code.claude.com/docs/en/agent-sdk/python
30. Hook "not firing" checks: exact event name, matcher equals tool name, hook placed under the right event key. "Tool blocked unexpectedly": check every PreToolUse hook for `deny`, log `permissionDecisionReason`. https://code.claude.com/docs/en/agent-sdk/hooks

### 1b. Skills in an SDK agent (added 2026-11, deepening)

All facts in this block: https://code.claude.com/docs/en/agent-sdk/skills unless another URL is shown.

31. Skills are filesystem artifacts only: a `SKILL.md` file in its own directory such as `.claude/skills/<name>/SKILL.md`. "The SDK doesn't provide a programmatic API for registering them" (unlike subagents, which use the `agents` option).
32. Discovery is governed by `setting_sources` (Python) / `settingSources` (TS). Default `query()` options load the user and project sources, so `~/.claude/skills/`, `<cwd>/.claude/skills/` and `.claude/skills/` in any parent of `cwd` up to the repository root are found. Directories passed in `add_dirs` / `additionalDirectories` are covered by the project source. If you set the option explicitly, include `"project"` and `"user"` to keep skills; `setting_sources=[]` means no skills are loaded.
33. At startup the SDK reads only skill metadata; the full content loads when Claude invokes the skill. Claude invokes skills on its own based on the `description` (model-invoked), and you can also dispatch one by sending `/<name>` as the prompt (user-invoked).
34. The `skills` option scopes what Claude may invoke in the main conversation: omitted = all discovered skills enabled and the Skill tool available; `"all"` = every discovered skill; a list of names = only those; `[]` = none. Names are the skill directory name; plugin skills are `plugin:skill`. Setting `skills` adds the enabled skills to `allowedTools` automatically; if you also pass an explicit `tools` list, include `"Skill"` in it.
35. The `skills` list takes exact names only. A wildcard (`*` or `:*` suffix), empty name, name with parentheses/commas/control characters, or whitespace padding is rejected before the session starts: Python raises `ValueError` ("Invalid skill name 'docs:*': wildcard-suffix names are not allowed; list each skill by its exact name."); TS throws `Error`; empty name reports `Skill names must be non-empty strings`. Check added in Python SDK 0.2.129 / TS 0.3.221.
36. Restricting `skills` hides unlisted skills from the model and the Skill tool rejects them with `Skill <name> is not in this session's skills allowlist`; but their files stay readable through Read and Bash, and the restriction does not apply to subagents or to dispatch by name. Sending `/<name>` runs a user-invocable skill even when the `skills` list omits it.
37. Confirm loading: the `system` message with subtype `init` has a `skills` array (Python: `message.data["skills"]`) and a `slash_commands` array. `skills` lists user-invocable skills that have a `description` or `when_to_use` frontmatter field, plus bundled skills. A skill with `user-invocable: false` loads but is not listed in either array.
38. A `/<name>` that matches nothing no longer fails: since Claude Code v2.1.274 the prompt goes to Claude as ordinary text with a note that the command did not run (costs a model turn). A built-in command unavailable in the session (e.g. `/theme`) returns `/theme isn't available in this environment.` without a model turn.
39. Pre-approving tools for a skill: use the skill's `allowed-tools` frontmatter or the `allowed_tools` option. `allowed_tools=["Read","Grep","Glob"]` pre-approves those tools, it does not restrict the others. Both are ignored if the organisation sets `allowManagedPermissionRulesOnly` in managed settings.
40. Skill troubleshooting from the page: (a) `setting_sources` excludes user/project; (b) `cwd` not at or below the directory holding `.claude/skills/` within the same repo; (c) the skill is not in the `skills` list; (d) vague `description`.
41. Plugins can ship skills: `plugins=[{"type": "local", "path": "./my-plugin"}]` (Python) / `plugins: [{ type: "local", path }]` (TS). `type` must be `"local"`, the only value the SDK accepts. Plugin skills are namespaced `plugin-name:skill-name` and appear that way in the init `skills` list; dispatch with `/my-plugin:greet`. The path is the plugin root (parent of `skills/`, `agents/`, `hooks/`, `commands/`, `.claude-plugin/`). Relative paths resolve against `cwd`; `~` is not expanded; a nonexistent path is skipped silently, so check the init `plugins` list and `plugin_errors`. A plugin can also bundle hooks and `.mcp.json` MCP servers. https://code.claude.com/docs/en/agent-sdk/plugins
42. `AgentDefinition.skills` (list of strings) preloads named skills into a subagent's context at startup, at most the first 32 distinct names; unlisted skills remain invocable via the Skill tool. A non-fork subagent does not receive preloaded skill content unless listed there. Other fields: `description` and `prompt` required; `tools`, `disallowedTools`, `model`, `memory`, `mcpServers`, `maxTurns`, `background`, `effort`, `permissionMode` optional. In Python, camelCase field names such as `disallowedTools` and `mcpServers` are kept. https://code.claude.com/docs/en/agent-sdk/subagents
43. Skills served by an MCP server ("Skills over MCP") are NOT supported in the Agent SDK (or `claude -p`, cloud sessions, GitHub Actions); they are in public beta and need Claude Code v2.1.331+. https://code.claude.com/docs/en/mcp
44. The "Commands" surface: `/compact` (built-in), bundled skills (`/code-review`, `/verify`), your skills, and older `.claude/commands/*.md` files (still work; skills are the recommended successor). The SDK loads `.claude/commands/` and `~/.claude/commands/` from the same two scopes as skills. `/clear` resets context (useful in streaming input mode; a no-op for one-shot `query()`). https://code.claude.com/docs/en/agent-sdk/skills

### 1c. Hook outputs in depth: updatedInput, additionalContext, systemMessage, continue/stopReason (added 2026-11, deepening)

Source for this block: https://code.claude.com/docs/en/agent-sdk/hooks unless another URL is shown.

45. Output has two layers. Top level (accepted on every event; some events discard them): `systemMessage` (shown to the user, not the model) and `continue` (Python key `continue_`; whether the agent keeps running). `hookSpecificOutput` controls the current operation and always carries `hookEventName`.
46. `continue: false` stops Claude processing after the hook; `stopReason` is shown to the user and stays in the conversation, so Claude sees it. `continue: false` does not block a PreToolUse call by itself: also return `permissionDecision: "deny"`. Other universal fields: `suppressOutput` (documented as having no effect), `terminalSequence`. `PreCompact` discards `systemMessage` and `continue`. https://code.claude.com/docs/en/hooks
47. `updatedInput` (inside `hookSpecificOutput` of a PreToolUse hook) replaces the WHOLE tool input, so copy the unchanged `tool_input` fields (`{**input_data["tool_input"], "file_path": ...}`) and return a new dict instead of mutating. Pair with `permissionDecision: "allow"` to auto-approve the rewritten call, or `"ask"` to show it to the user. Omitting `permissionDecision` still applies the new input through normal permission evaluation. With `"defer"` the `updatedInput` is ignored.
48. `updatedInput` failure modes from the docs: it must sit inside `hookSpecificOutput`, not top level; tool result text `returned updatedInput that failed schema validation` or `returned updatedInput that the tool refused` means fix the hook (usually a missing field).
49. `additionalContext`: in `PostToolUse` it is appended to the tool result for Claude; in `UserPromptSubmit` it is added alongside the prompt; `SubagentStart` can inject it into the subagent's context (it cannot block creation); `Stop`/`SubagentStop` accept it as non-error feedback that continues the conversation. Claude Code wraps it in a system reminder. Cap is 10,000 characters per field; longer output is saved to a file and Claude gets the path plus a preview of up to 2,000 characters. Docs advise writing it as factual statements rather than imperative instructions. https://code.claude.com/docs/en/hooks
50. `PostToolUse` can also replace what Claude sees with `updatedToolOutput` (works for built-in and MCP tools in both SDKs); the older `updatedMCPToolOutput` only covers MCP tools. It changes only what Claude sees; the tool has already run. https://code.claude.com/docs/en/agent-sdk/hooks and https://code.claude.com/docs/en/hooks

86. `systemMessage` example and visibility (added 2026-11, deepening, second pass). The hooks page documents a hook that returns `{"systemMessage": "Remember: system directories like /etc are protected."}`, and a troubleshooting entry "systemMessage not appearing in output". Re-checked 2026-11-27, troubleshooting entry "systemMessage not appearing in output": `systemMessage` shows a message to the user, not the model. On Claude Code v2.1.227 or later, a hook's `systemMessage` can surface in the message stream as an `SDKInformationalMessage`; whether it does depends on the event (each event's section on the hooks reference page says how output surfaces). To pass context to the model instead, return `additionalContext`. Before v2.1.227, the SDK surfaced hook output in the stream only for `SessionStart` and `Setup` hooks; for other events it appeared only in the lifecycle events that the option adds: `include_hook_events` in Python, `includeHookEvents` in TypeScript. The page ends: "If you need to surface hook decisions to your application reliably, log them separately or use a dedicated output channel." https://code.claude.com/docs/en/agent-sdk/hooks The docs' own `systemMessage` sample is `block_etc_writes`, which returns `systemMessage` together with a deny (reported by the 2026-11-27 review check of the page; the exact code was not copied into this brief). A standalone `{"systemMessage": "Remember: system directories like /etc are protected."}` is a cut-down version of it, and the lesson labels it so.
87. `continue: false` plus `stopReason` together with a deny (added 2026-11, deepening, second pass). Facts 45 and 46 give the rule: `continue: false` stops Claude after the hook and `stopReason` is shown to the user and kept in the conversation; it does not block a `PreToolUse` call alone, so a `permissionDecision: "deny"` goes in the same return. A single return carrying both layers (top-level `continue_`/`stopReason` plus `hookSpecificOutput` with the deny) follows from those two facts; the page was not seen to show that exact combined sample. https://code.claude.com/docs/en/agent-sdk/hooks and https://code.claude.com/docs/en/hooks

### 1d. Per-event hook worked details (added 2026-11, deepening)

Source for this block: https://code.claude.com/docs/en/hooks (reference page; read in characters 0-300000 of 301722, the last 1,722 characters were not read) and https://code.claude.com/docs/en/agent-sdk/hooks.

51. `PostToolUse` input (resolves the earlier "unconfirmed" item): common fields plus `tool_name`, `tool_input`, `tool_response`, `tool_use_id`, optional `duration_ms` (tool time, excludes permission prompts and PreToolUse hooks). For a failed call `tool_response` is the error text as a string. Example: `"tool_response": { "filePath": "/path/to/file.txt", "type": "create" }`. `PostToolUse` cannot undo the call; exit code 2 only shows stderr to Claude. Its `decision: "block"` with `reason` adds the reason next to the result (Claude still sees the original output).
52. Common input fields on every event: `session_id`, `prompt_id`, `transcript_path`, `cwd`, `permission_mode` (`default`, `plan`, `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`), `effort`, `hook_event_name`; `agent_id` / `agent_type` inside subagents.
53. `UserPromptSubmit`: input has `prompt` (the text). Output `decision: "block"` rejects the prompt with `reason` shown to the user; omit `decision` to allow; `hookSpecificOutput.additionalContext` adds context; `sessionTitle`, `suppressOriginalPrompt` also exist. In the SDK, a timed-out callback blocks the prompt (default timeout for this event is 30 s). It also fires for a turn Claude Code starts on its own. Docs warn a `UserPromptSubmit` hook that spawns subagents can loop if the subagents trigger the same hook; scope it to the top-level session.
54. `Stop`: input has `stop_hook_active` (true when Claude is already continuing because of a stop hook), `last_assistant_message`, `background_tasks`, `session_crons`. Output `decision: "block"` plus a required `reason` prevents stopping and tells Claude why to continue. Loop guard: check `stop_hook_active`; Claude Code caps at 8 consecutive continuations (override with env `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`). `Stop` ignores matchers. `onFailure: "block"` is ignored for `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle`.
55. `SubagentStop`: input adds `agent_id`, `agent_type`, `agent_transcript_path` (the subagent's own transcript; `transcript_path` stays the main session's), `last_assistant_message`, `stop_hook_active`. Same decision format as `Stop`: `block` + `reason` keeps the subagent running and delivers the reason as its next instruction. To put context into the parent after a subagent returns, use a `PostToolUse` hook on the `Agent` tool. The SDK docs sample logs `input_data['agent_id']`, `['agent_transcript_path']` and `stop_hook_active`. The subagent tool is named `"Agent"` in `tool_use` blocks but `"Task"` in the init tools list. https://code.claude.com/docs/en/agent-sdk/subagents
56. `PreCompact`: matcher values `manual` (from `/compact`) or `auto`. Input `trigger` and `custom_instructions` (the `/compact` text or `null`; always `null` for auto). Blocking: exit code 2 or JSON `"decision": "block"` (the page documents no `reason` field for it). Blocking a proactive auto-compaction lets the conversation continue uncompacted; blocking one that recovers from a context-limit error lets the API error surface. On exit 0 stdout becomes instructions for the compaction summary (under 10,000 characters). Use case in the SDK table: archive the full transcript before summarising.
57. `PermissionRequest` (fires when a call needs a permission decision): input `tool_name`, `tool_input`, optional `permission_suggestions`; no `tool_use_id`. Output is `hookSpecificOutput.decision` with `behavior` `"allow"` or `"deny"`; allow-only fields `updatedInput` (replaces the entire input) and `updatedPermissions`; deny-only `message` (tells Claude why) and `interrupt` (true stops Claude). Exit code 2 is NOT read as a decision here. With `on_failure="block"` the block counts only if it arrives before `canUseTool` answers. In SDK sessions, the `Notification` hook type `permission_prompt` fires after a request has waited about six seconds on `canUseTool` (needs Python SDK 0.2.139+ / TS 0.3.233+).
58. Per-event exit-code-2 table (shell command hooks): blocks for PreToolUse, UserPromptSubmit, Stop, SubagentStop, TeammateIdle, TaskCreated, TaskCompleted, PreCompact; does not block for PostToolUse, PostToolUseFailure (stderr shown to Claude, tool already ran), PostCompact (stderr to user), PermissionRequest (not read). The SDK page says SDK callback hooks use the same JSON output format as shell command hooks.
59. Hook timeout defaults and per-event outcome (SDK page): 600 s for most events, 30 s for `UserPromptSubmit`, `PreModelSwitch`, `PostModelSwitch`, 10 s for `MessageDisplay`; `SessionEnd` has a 1.5 s budget. On timeout: `PreToolUse` blocks the call; `PostToolUse`/`PostToolUseFailure` keep the result; `UserPromptSubmit` blocks the prompt; `Stop`/`SubagentStop` count as no decision (agent stops); `Notification`, `PreCompact`, `PostModelSwitch` log and continue (with `onFailure: "block"`, `PreCompact` and `Elicitation` block). This refines fact 27 ("default is 600 s for most events"). https://code.claude.com/docs/en/agent-sdk/hooks
60. Hook callbacks work with both `query()` and `ClaudeSDKClient` (resolves the earlier "unconfirmed" item): the hooks page uses `ClaudeSDKClient` in its Python first example and `query()` in TypeScript; the user-input page passes `hooks=` to Python `query()`. Python `query()` with a `can_use_tool` callback needs a streaming prompt (async generator of `{"type": "user", ...}`) plus a dummy PreToolUse hook `return {"continue_": True}` that docs call a "Required workaround" to keep the stream open. https://code.claude.com/docs/en/agent-sdk/user-input
61. Other Python-available events (HookEvent table): PreToolUse, PostToolUse, PostToolUseFailure, UserPromptSubmit, Stop, SubagentStart, SubagentStop, PreCompact, PermissionRequest, Notification. Everything else in the table (SessionStart, SessionEnd, PostToolBatch, PostCompact, Elicitation, ElicitationResult, PermissionDenied, TaskCreated, ConfigChange, FileChanged etc.) is TypeScript only. "Not firing" extra check: hooks may not fire when the agent hits `max_turns`. https://code.claude.com/docs/en/agent-sdk/hooks

### 1e. Hook vs canUseTool vs permission rules, plus ask and defer (added 2026-11, deepening)

62. Evaluation order when Claude requests a tool (six steps): 1 Hooks; 2 Deny rules (`disallowed_tools` or loaded settings); 3 Ask rules (from settings.json); 4 Permission mode; 5 Allow rules (`allowed_tools` and settings.json); 6 `canUseTool` callback. https://code.claude.com/docs/en/agent-sdk/permissions
63. A hook returning `allow` does not skip the deny-rule and ask-rule steps. A hook deny applies even in `bypassPermissions`. A deny rule from `disallowed_tools` denies the call even when a hook returned allow, and `canUseTool` is not called. A `PreToolUse` allow also cannot approve an `rm`/`rmdir` on a recognised critical path (e.g. `rm -rf ~`). https://code.claude.com/docs/en/agent-sdk/permissions
64. Tools approved at an earlier step never reach `canUseTool`: "Auto-approved tools never reach `canUseTool`" (by `acceptEdits`, `bypassPermissions` or an allow rule). To check those calls use a `PreToolUse` hook, "which runs for those calls too". `allowed_tools` does not constrain `bypassPermissions`: `allowed_tools=["Read"]` with `permission_mode="bypassPermissions"` still approves Bash, Write, Edit. https://code.claude.com/docs/en/agent-sdk/permissions
65. `permissionDecision` meanings: `"allow"` approve (still subject to deny/ask rules); `"deny"` block, reason goes to the model; `"ask"` prompt the user to confirm, `permissionDecisionReason` shown in the prompt; `"defer"` end the turn so the call can be resumed later; the result message has `stop_reason: "tool_deferred"` and a `deferred_tool_use` object; resume with the same session id (docs show `claude -p --resume <session-id>`), the hook fires again and can return `allow` (answer in `updatedInput`) or `defer` again. `defer` needs non-interactive mode (`-p`) and is ignored with a warning in interactive sessions or when Claude makes several tool calls at once. Priority when hooks disagree: deny > defer > ask > allow. https://code.claude.com/docs/en/hooks
66. `can_use_tool` signature (Python): `async def handle(tool_name, input_data, context)`; pass as `ClaudeAgentOptions(can_use_tool=...)`. Return `PermissionResultAllow(updated_input=input_data)` or `PermissionResultDeny(message="...")` (import from `claude_agent_sdk.types`, along with `ToolPermissionContext`). TS: `canUseTool(toolName, input, options)` returning `{ behavior: "allow", updatedInput }` or `{ behavior: "deny", message }`. `context.suggestions` holds proposed `PermissionUpdate` entries; echo some back in `updated_permissions` ("approve and remember"; `localSettings` destination writes `.claude/settings.local.json`; Python needs `claude-agent-sdk` 0.1.80+). Before Claude Code v2.1.207 an allow result without updated input was rejected. https://code.claude.com/docs/en/agent-sdk/user-input
67. The callback can stay pending indefinitely; if a human may take longer than your process can live, docs advise a `PreToolUse` hook returning `defer` instead so the process can exit and resume from the persisted session. `canUseTool` also receives `AskUserQuestion` (`tools` list must include it if you set `tools`; 1-4 questions, 2-4 options each; not available in subagents). https://code.claude.com/docs/en/agent-sdk/user-input
68. Modes in the SDK: `default` (no auto-approvals; unresolved calls go to `canUseTool`), `dontAsk` (deny instead of prompting, `canUseTool` not called), `acceptEdits`, `bypassPermissions` (refuses to start as root/sudo outside a recognised sandbox), `plan`, `auto` (model classifier). With Claude Code v2.1.302+ an app starts in `default` unless a mode is set. Locked-down recipe from the page: `allowedTools: ["Read","Glob","Grep"]` plus `permissionMode: "dontAsk"`. https://code.claude.com/docs/en/agent-sdk/permissions
69. `PermissionRequest` hook is documented as the place for custom permission handling or external notifications (Slack, email) while Claude waits for approval. https://code.claude.com/docs/en/agent-sdk/user-input

### 1f. MCP over HTTP/SSE, auth, needs-auth, tool search, resources, prompts (added 2026-11, deepening)

70. Remote config shapes: `{"type": "http", "url": "https://...", "headers": {"Authorization": f"Bearer {os.environ['API_TOKEN']}"}}`; SSE uses `"type": "sse"`. For streamable HTTP use `"type": "http"`. `"streamable-http"` is accepted as an alias in `.mcp.json` only; the SDK's `McpHttpServerConfig` declares only `"http"`. In `.mcp.json`, `"Authorization": "Bearer ${API_TOKEN}"` expands the env var. https://code.claude.com/docs/en/agent-sdk/mcp
71. OAuth: "The SDK doesn't open a browser or run an interactive OAuth flow." With no usable token the server reports `needs-auth` (or `failed`) and the run continues without that server's tools. Resolve by (a) passing a token in `headers` after running OAuth in your own app, or (b) signing in from an interactive Claude Code session on the same machine before the run. A `failed` status whose `error` starts `Couldn't read the stored credentials` or `A request to MCP server` means the credential store could not be read. The init message may still show `pending` for such a server; poll `get_mcp_status()` (Python `ClaudeSDKClient`) / `mcpServerStatus()` (TS). https://code.claude.com/docs/en/agent-sdk/mcp
72. After connecting, a remote server can drop to `pending` while reconnecting; after five failed reconnect attempts it reports `failed` (or `needs-auth`). Retry manually with `ClaudeSDKClient.reconnect_mcp_server()` / `reconnectMcpServer()`. https://code.claude.com/docs/en/agent-sdk/mcp
73. First-turn connection wait (re-checked 2026-11-27 against the page's "Connection timing" section). For servers in `options.mcpServers`: a stdio server, or an HTTP/SSE server without a cached tool list, delays the first turn until it connects, up to `MCP_TIMEOUT` (30 s default; the connection fails at the deadline); a remote server with a cached tool list does not delay it; an in-process SDK server waits until it connects and lists its tools, up to `MCP_TIMEOUT` per connect attempt. If `permissionPromptToolName` is set, the first turn always waits for that tool's server, up to `MCP_TIMEOUT`. Servers from settings files such as `.mcp.json`, or from plugins, often still show `pending` in init; see fact 89 for the four-case list. `CLAUDE_CODE_MCP_STARTUP_WAIT_MS` (Claude Code v2.1.274+, set in the `env` option, e.g. `"5000"`): the first turn waits up to that many ms for pending settings-file and plugin servers, whether or not tool search is on, AND the same limit replaces the `MCP_TIMEOUT` wait for the stdio/HTTP/SSE servers in `options.mcpServers`. Three waits apply whatever value is set, including `0`: a `permissionPromptToolName` server (up to `MCP_TIMEOUT`), an in-process SDK server (up to `MCP_TIMEOUT` per attempt), and a still-connecting named server (at least 2 s). `0` skips the wait for every other server. Start-up itself (before the init message) waits only with `MCP_CONNECTION_NONBLOCKING=0` (whole batch, up to 5 s by default; `MCP_CONNECT_TIMEOUT_MS` changes that cap) or `alwaysLoad: true` on a server (waits up to the same cap for that server's tools). https://code.claude.com/docs/en/agent-sdk/mcp
74. Tool search: on by default. Tool definitions are withheld; Claude gets a summary and searches, loading up to five relevant tools per search, kept until compaction removes the discovery messages. Motivation per docs: 50 tools can use 10-20K tokens, and selection accuracy "degrades with more than 30-50 tools loaded at once". Catalog limit 10,000 tools. With fewer than ~10 tools that fit comfortably, loading everything upfront is typically faster. https://code.claude.com/docs/en/agent-sdk/tool-search
75. `ENABLE_TOOL_SEARCH` values: unset or `true` = on (falls back to upfront loading on models earlier than Opus 4 / Sonnet 4 and on Foundry-on-Azure); `auto` = off until deferrable definitions reach 10% of the context window; `auto:N` = custom percentage (`auto:5`); `false` = all definitions loaded every turn. Set it in the `env` option (TS `env` replaces the subprocess environment, so spread `...process.env`; Python merges). `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS` keeps it off. https://code.claude.com/docs/en/agent-sdk/tool-search
76. Writing for tool search: matching reads tool names and descriptions; `search_slack_messages` surfaces for more requests than `query_slack`; "Search Slack messages by keyword, channel, or date range" beats "Query Slack". Optionally append a system-prompt line listing tool categories using `system_prompt={"type": "preset", "preset": "claude_code", "append": "..."}`. For MCP server authors: server instructions are cut at 4,096 characters, an upfront tool description at 4,096, a deferred tool description at 16,384; a tool or server name over 128 characters total is excluded. SDK tools: TS `alwaysLoad: true` keeps a schema in the initial prompt. https://code.claude.com/docs/en/agent-sdk/tool-search , https://code.claude.com/docs/en/mcp and https://code.claude.com/docs/en/agent-sdk/custom-tools
77. Tool schemas the API refuses: Claude Code excludes an MCP tool whose top-level property names are not 1-64 characters of ASCII letters/digits/`_`/`.`/`-`, or whose schema is invalid against JSON Schema draft 2020-12; root-level `anyOf`/`oneOf`/`allOf` is flattened into one object with a note prepended to the description, so "keep validating the combination server-side". In the TS SDK a custom tool whose Zod schema cannot be converted is left out with process warning code `CLAUDE_SDK_MCP_TOOL_SCHEMA_UNCONVERTIBLE`. https://code.claude.com/docs/en/mcp and https://code.claude.com/docs/en/agent-sdk/mcp
78. MCP resources: in the CLI they are referenced with `@server:protocol://resource/path` (e.g. `@github:issue://123`); "With `claude -p`, a resource mention stays plain text." Docs add "Claude Code automatically provides tools to list and read MCP resources when servers support them"; a deny rule on `ReadMcpResourceTool` stops all resource reads. The SDK MCP page has no resources section, so for an SDK agent the verified route is Claude using those list/read tools, not `@` mentions. Custom in-process tools can return `resource` and `resource_link` content blocks (these are tool results, not server resources). https://code.claude.com/docs/en/mcp and https://code.claude.com/docs/en/agent-sdk/custom-tools
79. MCP prompts: a server's prompts become commands. CLI form `/mcp__servername__promptname` (non-alphanumeric characters in the server name other than `_` and `-` become `_`); arguments are space-separated. The SDK skills page says sessions that configure MCP servers "can also expose MCP prompts as commands" in `slash_commands`. A server named `anthropic-skills` has its prompts hidden. Whether prompt arguments can be passed from SDK `query()` prompts was not separately documented on the SDK pages. https://code.claude.com/docs/en/mcp and https://code.claude.com/docs/en/agent-sdk/skills
80. A server author can mark a tool `_meta["anthropic/requiresUserInteraction"]: true`; it then reaches `canUseTool` on every call even in `bypassPermissions` and with an allow rule (in `dontAsk` it is denied). Requires Claude Code v2.1.199+. Tools safe to repeat should set `annotations.idempotentHint` or `readOnlyHint` true so Claude Code can retry a call pending when a connection closed (error text `connection closed before the tool call was answered`). https://code.claude.com/docs/en/mcp and https://code.claude.com/docs/en/agent-sdk/permissions

### 1g. Tool design, custom-tool safety, TS-vs-Python differences (added 2026-11, deepening)

81. What the docs say about tool design: Claude reads the description to decide when to call; Python `Annotated[type, "..."]` / TS `.describe()` give per-field descriptions; use JSON Schema for enums, ranges and optional fields; return `isError`/`is_error` with a message that says which request failed or what to try instead; set `readOnlyHint: true` so Claude can batch calls in parallel; mark `destructiveHint: true` explicitly on tools set to `always_ask`; "Keep the annotation accurate to the handler". The docs give no numeric "how many tools is too many" for custom tools beyond the tool-search figures in fact 74. https://code.claude.com/docs/en/agent-sdk/custom-tools and https://code.claude.com/docs/en/agent-sdk/tool-search
82. Input validation and SSRF: no SDK page states that `fetch_data` must validate its URL. The documented sample takes `{"endpoint": str}` and calls `client.get(args["endpoint"])` with no allow-list; the TS sample adds `z.string().url()` only. The only documented guard for MCP servers that run arbitrary input is server-side: the DBHub example sets `readonly = true` in `dbhub.toml` so `execute_sql` rejects writes. Treat SSRF defence as team advice (section 7). https://code.claude.com/docs/en/agent-sdk/custom-tools and https://code.claude.com/docs/en/agent-sdk/mcp
83. Result-block behaviour differs by SDK: TS saves `audio` blocks to disk and tells Claude the path; Python drops audio blocks and logs a warning. Python drops binary `resource.blob` blocks. Python `@tool` forwards only `content` and `is_error`, so `structuredContent` needs a standalone MCP server; Python flattens `resource_link` blocks to text. Image blocks need raw base64 `data` plus required `mimeType` (no `data:` prefix); only PNG, JPEG, GIF, WebP reach Claude as visual input. https://code.claude.com/docs/en/agent-sdk/custom-tools
84. `always_ask` / `always_deny` (TS only) detail: put `tools: [{ name: "get_temperature", permission_policy: "always_ask" as const }]` on the config object returned by `createSdkMcpServer()` (spread it), not in the function's `tools` option. Under `auto`/`plan` mode set `destructiveHint: true`, since an unset hint counts as `false` for `always_ask` calls and the classifier may approve. https://code.claude.com/docs/en/agent-sdk/custom-tools
85. The `Permission` page's rule forms useful for MCP: `disallowed_tools=["mcp__*"]` removes every MCP tool; allow rules accept globs only after a literal `mcp__<server>__` prefix (`mcp__puppeteer__*`, `mcp__github__get_*`); `allowed_tools=["*"]` or `["mcp__*"]` is ignored. `Edit(path)` governs all file-writing built-ins; `Write(path)` rules match no call. https://code.claude.com/docs/en/agent-sdk/permissions

### 1h. `.mcp.json` in depth, first-turn timing, bypassPermissions fall-through, definitions (added 2026-11, deepening, second pass)

Source note: facts 88, 89 and 90 were re-opened and corrected on 2026-11-27 against the mcp and permissions pages. Facts 91 and 92 were re-opened and sourced on 2026-12-02 (hooks page and skills page); fact 93 was added the same day from the 5.3 lesson.

88. `.mcp.json` file shape (top-level key `"mcpServers"`). Documented stdio example: `{"mcpServers": {"filesystem": {"command": "npx", "args": [...]}}}` with the page's documented values `"args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/me/projects"]` (the page says to replace `/Users/me/projects` with a directory on your machine). Env form: `"env": {"API_KEY": "${API_KEY}"}`. HTTP headers form: `"headers": {"Authorization": "Bearer ${API_TOKEN}"}`. `${VAR}` expands in the file. The file loads only when the `project` setting source is enabled: `setting_sources=[]`, or a list without `"project"`, loads no file. https://code.claude.com/docs/en/agent-sdk/mcp (see also fact 15)
89. First-turn wait for pending settings-file (`.mcp.json`) and plugin servers: four cases, checked in this order, first match applies (re-checked 2026-11-27). (1) `options.mcpServers` (`mcp_servers`) includes a stdio, HTTP or SSE server: the first turn waits for the pending settings-file and plugin servers too, up to `MCP_TIMEOUT`. (2) Otherwise, when `ANTHROPIC_BASE_URL` points to a gateway and `ENABLE_TOOL_SEARCH` is unset: waits up to 2 s for every pending settings-file and plugin server. (3) Otherwise, with tool search on (the default): waits up to 2 s, and only for pending servers that set `alwaysLoad: true` or that are named; the rest keep connecting in the background. (4) Otherwise, with tool search off (by `ENABLE_TOOL_SEARCH` value or model, or by excluding the `ToolSearch` tool, e.g. via `disallowedTools`): waits up to 2 s for every pending settings-file and plugin server. Named server: any of its tools, e.g. `mcp__github__list_issues` or `mcp__github__*`, listed in `allowedTools` or in a `permissions.allow` rule in the `settings` option; an `mcp_tool` hook on certain events also names its server. "Before v2.1.284, naming a server had no effect on the first-turn wait." Reconciliation of the figures: 2 s is the first-turn wait (cases 2 to 4); 5 s is the default cap on the separate start-up wait (`MCP_CONNECTION_NONBLOCKING=0` / `MCP_CONNECT_TIMEOUT_MS` / `alwaysLoad: true`, fact 73). `CLAUDE_CODE_MCP_STARTUP_WAIT_MS` covers both the settings-file/plugin servers and the code stdio/HTTP/SSE servers (fact 73). Servers not waited for show `pending` at init; use `get_mcp_status()`. https://code.claude.com/docs/en/agent-sdk/mcp
90. `bypassPermissions` does not approve everything (re-checked 2026-11-27). Deny rules, explicit `ask` rules and hooks are evaluated before the mode check and can still block. Still falling through to `canUseTool`: connector tools the organisation set to `ask` (reason `Your organization requires approval for this tool`), tools that require user interaction (`AskUserQuestion`, MCP tools with `_meta["anthropic/requiresUserInteraction"]`), recognised critical-path `rm`/`rmdir` removals, and Bash commands flagged `Dangerous rm operation not ruled out`; outside a cloud session, custom tools marked `always_ask` also reach the callback. Approval is also withheld for the "actions no mode auto-approves". https://code.claude.com/docs/en/agent-sdk/permissions (see facts 63, 64, 80)
91. VERIFIED on the hooks page, 2026-12-02 (section "Session hooks not available in Python"). The page says `SessionStart` and `SessionEnd` can be registered as SDK callback hooks in TypeScript, "but aren't available in the Python SDK because its `HookEvent` type omits them", and that in Python they are only available as shell command hooks in settings files such as `.claude/settings.json`. It ends: "To run initialization logic as a Python SDK callback instead, use the first message from `client.receive_response()` as your trigger." The page does not say that this first message is the `init` message. https://code.claude.com/docs/en/agent-sdk/hooks
92. Plain definitions used in the lesson. Compaction (sourced 2026-12-02): the skills page says "The `/compact` command reduces the size of your conversation history by summarizing older messages while preserving important context", and that compaction needs an existing conversation with enough prior messages to summarize. https://code.claude.com/docs/en/agent-sdk/skills . Subagent: a separate agent that the main agent starts through the `Agent` tool, with its own context (fact 55 for the `Agent`/`Task` names). https://code.claude.com/docs/en/agent-sdk/subagents . Plugin: a folder that bundles skills, hooks, agents and `.mcp.json` MCP servers (fact 41). https://code.claude.com/docs/en/agent-sdk/plugins
93. The 5.3 server (from the course's own lesson, `lessons/05-mcp/5.3-build-mcp-server/lesson.md`, opened 2026-12-02; not an official doc). Project folder `tickets` made with `uv init tickets`, `uv venv`, `uv add "mcp[cli]"`; files `server.py` and `ticket_api.py`; server object `mcp = MCPServer("tickets")`; tools `get_ticket` and `search_tickets`; transport stdio, started by `mcp.run(transport="stdio")`; registered in Claude Code with `claude mcp add --transport stdio tickets -- uv run server.py`. That lesson itself says it does not record the absolute-path form of the command, and the quickstart it cites says to pass the absolute path to the project (`pwd`) and that the full path to `uv` may be needed (`which uv`). The `.venv` Python path form of the command is therefore the team's suggestion (section 7), not a documented command. By the SDK naming rule (fact 6) the tools appear as `mcp__tickets__get_ticket` and `mcp__tickets__search_tickets` when the SDK key is `tickets`.

## 2. Setup facts

- Python 3.10+ or Node.js 18.14+. https://code.claude.com/docs/en/agent-sdk/quickstart
- Python install: `uv init` then `uv add claude-agent-sdk`; or venv then `pip install claude-agent-sdk`. TypeScript: `npm install @anthropic-ai/claude-agent-sdk` plus `npm install --save-dev tsx` to run `.ts`. https://code.claude.com/docs/en/agent-sdk/quickstart
- Both SDKs bundle a native Claude Code binary, so most installs need no separate Claude Code install. https://code.claude.com/docs/en/agent-sdk/quickstart
- Needs an Anthropic account and an API key from the Claude Console (https://platform.claude.com/), set as `ANTHROPIC_API_KEY` in the shell that runs the agent. The SDK does not load `.env` files automatically. Every run calls the model, so it costs API credit. https://code.claude.com/docs/en/agent-sdk/quickstart
- Auth errors to recognise: `Not logged in`, `Invalid API key`. https://code.claude.com/docs/en/agent-sdk/quickstart
- Anthropic does not allow third-party products built on the SDK to offer claude.ai login or its rate limits; use API-key auth. https://code.claude.com/docs/en/agent-sdk/quickstart
- Examples that make HTTP requests use `httpx`: `uv add httpx` or `pip install httpx`. https://code.claude.com/docs/en/agent-sdk/custom-tools
- The docs' custom-tool examples need no model ID; none is required in these samples (SDK default is used). The module 5 server must be runnable as a command (stdio) or reachable at a URL (HTTP) to be passed in `mcp_servers`. https://code.claude.com/docs/en/agent-sdk/mcp
- Run commands: `uv run weather.py` or `python weather.py` (venv active); TS `npx tsx weather.ts`. https://code.claude.com/docs/en/agent-sdk/custom-tools

### Setup facts added 2026-11 (deepening)

- Skills lab needs a project directory containing `.claude/skills/<name>/SKILL.md` with YAML frontmatter `name` and `description`; run the script from inside that project (or set `cwd`). https://code.claude.com/docs/en/agent-sdk/skills
- No extra package is needed for skills, hooks or tool search. Minimum versions: `on_failure="block"` Python 0.2.177+; Python `permission_prompt` notification 0.2.139+; skill-name validation Python 0.2.129+; `can_use_tool` "approve and remember" Python 0.1.80+; Claude Code v2.1.274+ for `CLAUDE_CODE_MCP_STARTUP_WAIT_MS` and the unmatched-`/name` behaviour; v2.1.199+ for `anthropic/requiresUserInteraction`. https://code.claude.com/docs/en/agent-sdk/hooks , /skills , /user-input , /mcp
- Remote MCP lab: a token in an environment variable (the docs use `GITHUB_TOKEN` for `https://api.githubcopilot.com/mcp/`, a GitHub personal access token with read access) and `os.environ[...]` in `headers`. No account is needed for the docs MCP server `https://code.claude.com/docs/mcp` (HTTP, no headers shown). https://code.claude.com/docs/en/agent-sdk/mcp
- Tool search switch: `env={"ENABLE_TOOL_SEARCH": "auto:5"}` in `ClaudeAgentOptions`. https://code.claude.com/docs/en/agent-sdk/tool-search
- Python `query()` with `can_use_tool` needs a streaming prompt generator (see fact 60). https://code.claude.com/docs/en/agent-sdk/user-input
- Current model ID: still not stated on these pages; the docs' subagent examples use aliases such as `"sonnet"`, `"opus"`, `"haiku"`, `"inherit"` in `AgentDefinition.model`. https://code.claude.com/docs/en/agent-sdk/subagents

## 3. Reference code

### A. Custom tool + in-process server + run it
Source: https://code.claude.com/docs/en/agent-sdk/custom-tools (weather tool example, plus "Call a custom tool")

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
Changed from the original: the two docs snippets (definition and call) were merged into one file, which the page itself tells the reader to do; the import lines were combined into one; blank lines and the doc's inline comments were removed. No logic changed.

### B. Error result from a tool
Source: https://code.claude.com/docs/en/agent-sdk/custom-tools ("Handle errors")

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
Changed from the original: reformatted the `@tool` decorator onto one line and shortened two dict literals onto fewer lines; removed comments. Content unchanged.

### C. Hook that blocks a tool call (and where to add logging)
Source: https://code.claude.com/docs/en/agent-sdk/hooks (first example)

```python
import asyncio
from claude_agent_sdk import (
    AssistantMessage,
    ClaudeSDKClient,
    ClaudeAgentOptions,
    HookMatcher,
    ResultMessage,
)


async def protect_env_files(input_data, tool_use_id, context):
    file_path = input_data["tool_input"].get("file_path", "")
    file_name = file_path.split("/")[-1]

    if file_name.lower() == ".env":
        return {
            "hookSpecificOutput": {
                "hookEventName": input_data["hook_event_name"],
                "permissionDecision": "deny",
                "permissionDecisionReason": "Cannot modify .env files",
            }
        }
    return {}


async def main():
    options = ClaudeAgentOptions(
        hooks={
            "PreToolUse": [HookMatcher(matcher="Write|Edit", hooks=[protect_env_files])]
        }
    )

    async with ClaudeSDKClient(options=options) as client:
        await client.query("Create a .env file with the standard local development database configuration")
        async for message in client.receive_response():
            if isinstance(message, (AssistantMessage, ResultMessage)):
                print(message)


asyncio.run(main())
```
Changed from the original: removed the explanatory comments only. Unchanged otherwise. (A logging hook and a matcher for MCP tools, `HookMatcher(matcher="^mcp__", hooks=[...])`, are shown in the same page under "Filter with multi-tool matchers"; they are fragments, not a full sample, so none is reproduced here.)

### Reference code added 2026-11 (deepening)

#### D. Skills in an SDK agent (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/agent-sdk/skills ("Set up skills in a session", "Create and dispatch your first skill", "Confirm skills loaded")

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

with `.claude/skills/security-check/SKILL.md`:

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

Changed from the original: the Python sample was assembled from three doc snippets: the options block ("Set up skills in a session": `cwd`, `setting_sources`, `skills="all"`), the `/security-check` prompt from "Create and dispatch your first skill", and the init-message read from "Discover available commands" (which prints `message.data["slash_commands"]`; `message.data["skills"]` follows the page's description of the `skills` array). `allowed_tools` was changed from `["Read","Write","Bash"]` to `["Read","Grep","Glob"]` (the list used on the "Pre-approve tools" section). Comments removed. The SKILL.md is unchanged. Not run.

#### E. Hook that rewrites input, and a PostToolUse logger that adds context (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/agent-sdk/hooks ("Modify tool input", "Register multiple hooks", output field list) and https://code.claude.com/docs/en/hooks (PostToolUse example)

```python
async def redirect_to_sandbox(input_data, tool_use_id, context):
    if input_data["hook_event_name"] != "PreToolUse":
        return {}

    if input_data["tool_name"] == "Write":
        original_path = input_data["tool_input"].get("file_path", "")
        return {
            "hookSpecificOutput": {
                "hookEventName": input_data["hook_event_name"],
                "permissionDecision": "allow",
                "updatedInput": {
                    **input_data["tool_input"],
                    "file_path": f"/sandbox{original_path}",
                },
            }
        }
    return {}


async def note_after_tool(input_data, tool_use_id, context):
    return {
        "hookSpecificOutput": {
            "hookEventName": "PostToolUse",
            "additionalContext": "This file is generated. Edit src/schema.ts and run `bun generate` instead.",
        }
    }


options = ClaudeAgentOptions(
    hooks={
        "PreToolUse": [HookMatcher(matcher="Write", hooks=[redirect_to_sandbox], on_failure="block")],
        "PostToolUse": [HookMatcher(matcher="Write", hooks=[note_after_tool])],
    }
)
```

Changed from the original: `redirect_to_sandbox` is unchanged except comments removed. `note_after_tool` is new code built from the hooks reference's JSON example (the `additionalContext` string is copied from it) wrapped in a callback; the `options` block combines the page's `HookMatcher(...)` usage and `on_failure="block"` form. Not run. The docs note that on macOS you cannot create a root-level `/sandbox`, so use a prefix like `/tmp/sandbox` to test.

#### F. canUseTool with a streaming prompt (Python) (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/agent-sdk/user-input ("Handle tool approval requests")

```python
import asyncio

from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, query
from claude_agent_sdk.types import (
    HookMatcher,
    PermissionResultAllow,
    PermissionResultDeny,
    ToolPermissionContext,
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
    else:
        return PermissionResultDeny(message="User denied this action")


async def dummy_hook(input_data, tool_use_id, context):
    return {"continue_": True}


async def prompt_stream():
    yield {
        "type": "user",
        "message": {
            "role": "user",
            "content": "Create a test file in /tmp and then delete it",
        },
    }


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

Changed from the original: removed comments, and removed the `if input_data.get("description")` print lines for Bash. Otherwise unchanged. The page labels the dummy hook a "Required workaround".

## 4. Versions (checked 2026-11-25)

- Python package `claude-agent-sdk`: 0.2.189, released 2026-11-25, Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- Feature minimums stated in the docs: `on_failure="block"` needs Python SDK 0.2.177+ (TS 0.3.317+); TS `permission_policy` needs TS SDK 0.3.301+. https://code.claude.com/docs/en/agent-sdk/hooks and https://code.claude.com/docs/en/agent-sdk/custom-tools
- TypeScript package `@anthropic-ai/claude-agent-sdk`: current version not confirmed (npm page returned 403). See section 8.
- Docs also name Node.js 18.14+. https://code.claude.com/docs/en/agent-sdk/quickstart
- Docs list "Claude Code v2.1.x" thresholds for some behaviours (for example `CLAUDE_CODE_MCP_STARTUP_WAIT_MS` needs v2.1.274+). https://code.claude.com/docs/en/agent-sdk/mcp

- Re-checked 2026-11-27: PyPI still shows `claude-agent-sdk` 0.2.189 (released 2026-11-25, Python 3.10+). https://pypi.org/project/claude-agent-sdk/ (added 2026-11, deepening)
- Version notes seen in the added pages: skills/plugins need Python 0.2.129+ for skill-name validation; `addPlugins` in `reloadPlugins()` needs TS 0.3.301+; `PostToolUse` `classifierContext` TS 0.3.236+. https://code.claude.com/docs/en/agent-sdk/skills , /plugins , /hooks (added 2026-11, deepening)

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Give Claude custom tools | https://code.claude.com/docs/en/agent-sdk/custom-tools | `@tool`, `create_sdk_mcp_server`, schemas, annotations, errors, allowedTools | 6.1 | 40 min | Essential |
| Intercept and control agent behavior with hooks | https://code.claude.com/docs/en/agent-sdk/hooks | Events, `HookMatcher`, outputs, deny, async, timeouts, `on_failure` | 4.4, 6.1 | 45 min | Essential |
| Connect to external tools with MCP | https://code.claude.com/docs/en/agent-sdk/mcp | stdio/HTTP config, naming, allowedTools, init status, troubleshooting | 5.3 | 40 min | Essential |
| Agent SDK quickstart | https://code.claude.com/docs/en/agent-sdk/quickstart | Install, API key, first agent | none | 15 min | Essential (setup only) |
| Agent SDK Python reference | https://code.claude.com/docs/en/agent-sdk/python | `ClaudeAgentOptions`, `McpStdioServerConfig`, `create_sdk_mcp_server`, `SettingSource` | 6.1 | 30 min (read the sections you need; page is long) | Optional |
| claude-agent-sdk on PyPI | https://pypi.org/project/claude-agent-sdk/ | Current Python version | none | 2 min | Optional |

Rows added 2026-11 (deepening):

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Extend agents with skills (SDK) | https://code.claude.com/docs/en/agent-sdk/skills | `skills` option, setting sources, init `skills` array, dispatch by name, errors | 4.1, 6.1 | 25 min | Essential |
| Configure permissions (SDK) | https://code.claude.com/docs/en/agent-sdk/permissions | Six-step evaluation order, modes, allow/deny rules | 6.1 | 30 min | Essential |
| Handle approvals and user input | https://code.claude.com/docs/en/agent-sdk/user-input | `can_use_tool`, `PermissionResultAllow/Deny`, defer, AskUserQuestion | 6.1 | 25 min | Essential |
| Scale to many tools with tool search | https://code.claude.com/docs/en/agent-sdk/tool-search | `ENABLE_TOOL_SEARCH`, limits, naming for discovery | 5.3 | 10 min | Essential |
| Claude Code hooks reference | https://code.claude.com/docs/en/hooks | Per-event input and output JSON, exit codes (long page, read only the event sections you need) | 4.4 | 40 min | Optional |
| Plugins in the SDK / Subagents in the SDK | https://code.claude.com/docs/en/agent-sdk/plugins , https://code.claude.com/docs/en/agent-sdk/subagents | Loading plugin skills, `AgentDefinition.skills` | 6.1 | 20 min | Optional |

## 6. Maturity

Emerging. The SDK is on a 0.x version line (Python 0.2.189) and the docs list several recent minimum-version notes and behaviour changes ("Before v2.1.210...", "Before v2.1.227..."), so details move quickly. The underlying ideas (tool calling, MCP, pre/post-call hooks) are Established; the SDK API surface and some hook/permission options are still changing. Pin the version.

## 7. Team advice, not from the docs

- Teach the order: (1) one in-process tool, (2) the module 5 server over stdio, (3) a logging hook, (4) a blocking hook. Each step is a separate run so a failure points to one cause.
- Use the same tool name pattern in `allowed_tools` and in the hook matcher; print the `tools` list from the init message first, so the learner copies the exact `mcp__server__tool` names instead of guessing.
- Show both a stdio launch of the 5.3 server and, as a fallback starter, a tiny in-process server with one tool, in case the learner's 5.3 server is not usable.
- Make the logging hook write one JSON line per call to a file (event, tool name, tool_use_id, decision, time), and keep secrets and large tool inputs out of it. Log on `PreToolUse` and `PostToolUse` and join on `tool_use_id`.
- A deny-list hook is a policy layer, not a security boundary: show that Bash can reach the same file as a blocked Write. Pair with `disallowed_tools` and permissions (module 10 returns to this).
- Hooks that guard should fail closed: use `on_failure="block"` and make sure every code path returns a dict. Test the hook function directly with a fake `input_data` dict, without calling the model, to keep tests free and repeatable.
- Prove "blocked" by checking that the tool did not run (file absent, API not hit), not only by reading the model's reply.
- Learner may be surprised that 4.4 settings-file hooks also load by default (see fact 29); suggest `setting_sources=[]` in the exercise for a clean run, then re-enable.

### Team advice added 2026-11 (deepening), not from the docs

- Decision rule for the three permission layers (our reading of the six-step order in fact 62): use permission rules (`allowed_tools`, `disallowed_tools`) for static yes/no per tool; use a `PreToolUse` hook for logic that must run on every call including auto-approved ones (audit, argument checks, input rewriting); use `can_use_tool` only for a human or external approver on calls nothing earlier decided. Use `defer` when the approver may take longer than the process lives.
- Hooks are the only layer that sees auto-approved calls, so put the audit logger there, not in `can_use_tool`.
- Test each hook as a plain function with a fake `input_data` dict for PostToolUse, UserPromptSubmit, Stop (including `stop_hook_active` true and false), SubagentStop and PreCompact; none needs a model call. For `Stop`, always test the `stop_hook_active` guard so a lab does not loop up to the 8-continuation cap.
- SSRF and input validation for a custom fetch tool: allow-list hostnames, require `https`, resolve the host and reject private, loopback and link-local addresses, do not follow redirects blindly, cap response size and time. Docs state none of this; it is common engineering practice.
- Tool design: few tools with distinct names and action-first descriptions; put the keywords Claude would search for at the start of the description (the docs say only the early part is matched for deferred tools). Keep one tool per user intent, not one per API endpoint.
- Skills lab order: (1) project skill, print init `skills`; (2) `skills=[]` and show Claude cannot invoke it while `/name` still works; (3) `setting_sources=[]` and show it vanishes; (4) optional plugin skill `plugin:skill`. Skill content is instructions Claude follows, so treat third-party skills like third-party code.
- Launching the 5.3 server from the SDK (our suggestion, not documented; not run): use the Python inside the 5.3 project's `.venv` as `command` and the absolute path to `server.py` in `args` (get both with `pwd`), so it works from any folder. Have the learner run that exact command in a terminal first and see it wait for input without printing errors. Do not call it "the same command" as `uv run server.py`.
- For needs-auth, tell learners to treat tokens as secrets: read them from environment variables, never hard-code, and prefer short-lived tokens.

## 8. Could not verify

- Current npm version of `@anthropic-ai/claude-agent-sdk`: npm page returned 403, no other source opened.
- Python reference page was read only to character 100000 of 165705; the `HookMatcher` dataclass definition and `HookEvent` type were not in the portion read. Facts about `HookMatcher` (fields `matcher`, `hooks`, `timeout`, `on_failure`) come from the hooks page instead.
- A current model ID: the SDK pages opened name none; not verified.
- The 5.3 server: updated 2026-12-02. The 5.3 lesson now exists (see fact 93): file `server.py`, stdio transport, registered as `claude mcp add --transport stdio tickets -- uv run server.py`. Still not verified: an absolute-path launch command that works from outside the project (5.3 does not record one and no official page gives it), and that the SDK `mcp_servers` stdio entry with the project's `.venv` Python starts that server. The lab must have the learner run the command in a terminal first.
- I did not run any code.

Added 2026-11-27 (deepening):
- Hooks reference page (https://code.claude.com/docs/en/hooks): read characters 0-300000 of 301722; the last 1,722 characters were not read. The Elicitation and several TS-only event sections were not examined.
- Claude Code MCP page (https://code.claude.com/docs/en/mcp): read in parts via a processed summary; resources and prompts sections quoted from it. Whether MCP prompt arguments can be sent from an SDK `query()` prompt: not documented on the SDK pages I opened.
- No SDK page describes MCP resources for an SDK agent beyond Claude Code's automatic list/read tools; the exact tool name was seen only inside the deny-rule text (`ReadMcpResourceTool`), not in a tools reference page. Not verified in the SDK context.
- No official source found for SSRF/input-validation guidance on custom tools or for "how many tools is too many" beyond tool-search figures (see facts 74, 82).
- Python `HookMatcher` dataclass and `HookEvent` definitions on the Python reference page were still not read; the Python-versus-TS event split comes from the hooks page table.
- Current model ID still not stated on pages opened. TypeScript npm version still unchecked.
- Skills "allowed-tools" frontmatter behaviour inside SDK sessions was read only as the SDK page's note; the skills reference page was not opened.

Added in the second deepening pass (facts 91 and 92 were re-opened and sourced on 2026-12-02):
- Resolved 2026-11-27 and removed from this list: the `args` values (fact 88), the 2 s versus 5 s waits and the scope of `CLAUDE_CODE_MCP_STARTUP_WAIT_MS` (facts 73, 89), `include_hook_events` and the post-v2.1.227 behaviour (fact 86), the bypassPermissions list (fact 90).
- Still open: the exact form of `include_hook_events` in the Python reference (the hooks page names it but this pass did not open the Python options table), the per-event rules for when `systemMessage` surfaces, and the return shape of `get_mcp_status()`.
- Whether the first message from `receive_response()` is the `init` message: the hooks page (re-opened 2026-12-02) does not say so (fact 91).
