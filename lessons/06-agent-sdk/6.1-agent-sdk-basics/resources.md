# Resources 6.1: Agent SDK basics: one agent, built-in tools, options, permissions

Researched 2026-11-25. All pages below were opened in this run. docs.claude.com and platform.claude.com URLs redirect to code.claude.com; the final URLs are used.

## 1. Key facts

1. The Agent SDK gives you "the same tools, agent loop, and context management that power Claude Code, programmable in Python and TypeScript." https://code.claude.com/docs/en/agent-sdk/overview
2. Choose the Agent SDK to embed Claude Code's agent in your own app. Choose the Client SDK to write the tool loop yourself (the 2.2 route), and the CLI for interactive work. https://code.claude.com/docs/en/agent-sdk/overview
3. Both SDKs bundle a native Claude Code binary, so most installs need no separate Claude Code install. https://code.claude.com/docs/en/agent-sdk/quickstart
4. Entry point is `query()`. It returns an async iterator of messages. Python signature: `async def query(*, prompt, options: ClaudeAgentOptions | None = None, transport=None) -> AsyncIterator[Message]`. https://code.claude.com/docs/en/agent-sdk/python
5. The loop: receive prompt, Claude evaluates and may request tools, SDK runs tools and feeds results back, repeat until a response has no tool calls, then a `ResultMessage`. A turn is one pass through the loop. https://code.claude.com/docs/en/agent-sdk/agent-loop
6. Five core message types: `SystemMessage` (subtype `"init"` carries session metadata; also `"compact_boundary"`, `"informational"`, `"worker_shutting_down"`), `AssistantMessage` (one content block each: text or tool call), `UserMessage` (tool results sent back), `StreamEvent` (only with partial messages on), `ResultMessage` (end of loop: result text, usage, cost, session ID). https://code.claude.com/docs/en/agent-sdk/agent-loop
7. Python checks message types with `isinstance()` against classes from `claude_agent_sdk`. TypeScript checks the `type` string, and content blocks are at `message.message.content`. https://code.claude.com/docs/en/agent-sdk/agent-loop
8. Built-in tools by category: File ops `Read`, `Edit`, `Write`. Search `Glob` (find files by pattern), `Grep` (regex content search). Execution `Bash`. Web `WebSearch`, `WebFetch`. Discovery `ToolSearch`. Orchestration `Agent`, `Skill`, `AskUserQuestion`, `TaskCreate`, `TaskUpdate`. https://code.claude.com/docs/en/agent-sdk/agent-loop
9. Read-only tools (`Read`, `Glob`, `Grep`) can run concurrently. State-changing tools (`Edit`, `Write`, `Bash`) run sequentially. https://code.claude.com/docs/en/agent-sdk/agent-loop
10. `ResultMessage.subtype` values: `success` (finished normally; only this one has `result`), `error_max_turns` (hit `max_turns`), `error_max_budget_usd` (hit `max_budget_usd`), `error_during_execution` (an error interrupted the loop, e.g. cancelled request), `error_max_structured_output_retries` (no valid structured output within retry limit). https://code.claude.com/docs/en/agent-sdk/agent-loop
11. Always check `subtype` before reading `result`. All result subtypes carry `total_cost_usd`, `usage`, `num_turns`, `session_id`. In Python `total_cost_usd` can be `None`. https://code.claude.com/docs/en/agent-sdk/agent-loop
12. A single-shot `query()` yields the error result, then raises an error with the failure text (example: `Reached maximum number of turns`). Wrap the loop in try/except. https://code.claude.com/docs/en/agent-sdk/agent-loop
13. `max_turns` / `maxTurns` and `max_budget_usd` / `maxBudgetUsd` default to no limit. Docs: "Setting a budget is a good default for production agents." Spend can pass the cap by up to the cost of the one response that reaches it. https://code.claude.com/docs/en/agent-sdk/agent-loop
14. Python `ResultMessage` fields (Python reference): `duration_ms: int`, `is_error: bool`, `num_turns: int` (always present), `stop_reason: str | None = None`, `total_cost_usd: float | None = None`, `permission_denials: list[Any] | None = None`. https://code.claude.com/docs/en/agent-sdk/python . The agent-loop page (not the Python page) gives the common `stop_reason` values: `end_turn` (model finished normally), `max_tokens` (hit the output token limit), `refusal` (model declined the request); after a session crash `stop_reason` is `null`. https://code.claude.com/docs/en/agent-sdk/agent-loop
15. Key `ClaudeAgentOptions` fields: `tools`, `allowed_tools`, `disallowed_tools`, `system_prompt`, `permission_mode`, `max_turns`, `max_budget_usd`, `model`, `cwd`, `add_dirs`, `setting_sources`, `can_use_tool`, `hooks`, `mcp_servers`, `effort`, `resume`, `env`. Python uses snake_case, TypeScript camelCase. https://code.claude.com/docs/en/agent-sdk/python
16. `allowed_tools` only PRE-APPROVES the listed tools. Unlisted tools still exist, and calls needing approval fall to the permission mode and `canUseTool`. Quickstart, verbatim: "To limit the agent's built-in tools to one of these sets, pass it as `tools`. If you list a set in `allowedTools` instead, you pre-approve those tools, and the agent can still call the others, subject to your permission mode." (The sets in its table include `Read`, `Glob`, `Grep`.) Python types from the reference: `tools: list[str] | ToolsPreset | None = None`, `cwd: str | Path | None = None`, `max_budget_usd: float | None = None`. The lab run is a check of the documented behavior. Sources by claim (corrected 2026-12-02): the `tools` option limiting built-in tools comes from the quickstart (above) and the user-input page, which says: "If you specify a `tools` array to restrict Claude's capabilities (for example, a read-only agent with only `Read`, `Glob`, and `Grep`), include `AskUserQuestion` in that array." https://code.claude.com/docs/en/agent-sdk/user-input . The permissions page never mentions a `tools` option; it supports only the `allowed_tools` pre-approval claim (its table: other tools "still exist, and calls to them that need approval fall through to the permission mode and `canUseTool`"). https://code.claude.com/docs/en/agent-sdk/permissions . Types: https://code.claude.com/docs/en/agent-sdk/python . Quickstart: https://code.claude.com/docs/en/agent-sdk/quickstart
17. `disallowed_tools=["Bash"]` removes the tool definition from the request. `disallowed_tools=["Bash(rm *)"]` keeps Bash but denies matching calls in every mode, including `bypassPermissions`. https://code.claude.com/docs/en/agent-sdk/permissions
18. Permission modes: `default` (no mode-based auto-approval; unresolved calls go to `canUseTool`, no callback means deny), `acceptEdits` (auto-approves file edits and `mkdir`, `touch`, `rm`, `rmdir`, `mv`, `cp`, `sed` inside working dirs), `plan` (explore and plan; edits go to `canUseTool`), `dontAsk` (anything that would prompt is denied, no callback; calls needing no approval in `default` mode, such as in-directory file reads and read-only Bash, still run: see fact 30), `auto` (model classifier reviews actions), `bypassPermissions` (runs without prompts; use only in isolated environments). https://code.claude.com/docs/en/agent-sdk/permissions
19. Locked-down pattern from the docs: `allowedTools: ["Read", "Glob", "Grep"]` with `permissionMode: "dontAsk"`. The locked-down sample is on the permissions page. https://code.claude.com/docs/en/agent-sdk/permissions . The phrase "Headless agents with nobody to approve calls" is the Use case cell for `"dontAsk"` in the permission-mode table of the agent-loop page (re-opened 2026-12-02), not a quote from the permissions page. https://code.claude.com/docs/en/agent-sdk/agent-loop . The permissions page's own wording (section "Don't ask mode (`dontAsk`)") is: "Use when: you run a headless agent and want a hard deny for each call that would otherwise prompt." https://code.claude.com/docs/en/agent-sdk/permissions
20. Evaluation order: 1 hooks, 2 deny rules, 3 ask rules, 4 permission mode, 5 allow rules, 6 `canUseTool` callback. A deny rule wins even in `bypassPermissions` and over a hook `allow`. https://code.claude.com/docs/en/agent-sdk/permissions
21. WARNING from the docs: `allowed_tools` does not constrain `bypassPermissions`. With `allowed_tools=["Read"]` and `permission_mode="bypassPermissions"`, `Bash`, `Write`, `Edit` are still approved. Use `disallowed_tools` to block. https://code.claude.com/docs/en/agent-sdk/permissions
22. Auto-approved tools never reach `canUseTool`, so checks placed in that callback are bypassed for them. To check those calls, use a `PreToolUse` hook. https://code.claude.com/docs/en/agent-sdk/permissions
23. Path rules: `Edit(path)` governs all built-in file-writing tools including `Write` and `NotebookEdit`. A rule written `Write(path)` matches no call. In rules, `//path` is absolute and `/path` is inside the working directory. Example: deny `Edit(//secrets/**)`. https://code.claude.com/docs/en/agent-sdk/permissions
24. When a tool is denied, Claude gets a rejection message as the tool result and typically tries another approach or reports it cannot proceed. https://code.claude.com/docs/en/agent-sdk/agent-loop
25. `setting_sources` / `settingSources`: omitting it equals `["user", "project", "local"]` (loads CLAUDE.md, `.claude/settings.json`, skills, hooks). `[]` disables user, project and local settings files (it does not make the run depend only on your options). `<cwd>` is the `cwd` option, or the process's current directory if unset. Project `settings.json` and hooks load from `<cwd>/.claude/` only (no parent fallback). CLAUDE.md and `.claude/rules/*.md` load from `<cwd>` and every parent directory; skills, commands and subagents load from `<cwd>` and every parent up to the repository root. These inputs are read regardless of `setting_sources`: managed policy settings; `~/.claude.json` (relocate with `CLAUDE_CONFIG_DIR` in `env`); auto memory at `~/.claude/projects/<project>/memory/` (loaded into the system prompt; the agent writes memories there with the standard `Write` and `Edit` tools; disable with `autoMemoryEnabled: false` in settings or `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env`); claude.ai MCP connectors (loaded when authenticated with a claude.ai login; `mcpServers: {}` does not suppress them); `sandbox.credentials` deny/mask entries in `~/.claude/settings.json`. The lesson does not switch these off. https://code.claude.com/docs/en/agent-sdk/claude-code-features
26. The SDK reads `ANTHROPIC_API_KEY` from the process environment and does not load `.env` files. https://code.claude.com/docs/en/agent-sdk/quickstart
27. Auth errors seen in the docs: `Not logged in`, `Invalid API key`. https://code.claude.com/docs/en/agent-sdk/quickstart
28. `bypassPermissions` fails before the first turn when run as root or under `sudo` on Linux and macOS outside a recognized sandbox. In TypeScript it also needs `allowDangerouslySkipPermissions: true`. https://code.claude.com/docs/en/agent-sdk/permissions and https://code.claude.com/docs/en/agent-sdk/agent-loop
29. The docs say the permissions can be changed mid-session with `set_permission_mode()` (Python `ClaudeSDKClient`) or `setPermissionMode()` (TypeScript). https://code.claude.com/docs/en/agent-sdk/permissions
30. dontAsk carve-out: "Calls that need no approval in `default` mode run whether or not you list them. These include read-only Bash commands, tools like `Agent` that don't ask before running, and file reads inside your working directories." In `dontAsk`, "Calls that need no approval in `default` mode also run as normal." So `dontAsk` is not "deny everything unlisted". To hide a built-in tool entirely, add its bare name to `disallowedTools` (Python `disallowed_tools=["Bash"]`). Still denied even if an allow rule matches: reads from network paths, recognized critical-path removals, `AskUserQuestion`, MCP tools requiring user interaction, `always_ask` custom tools, org-`ask` connector tools. https://code.claude.com/docs/en/agent-sdk/permissions (sections "Allow and deny rules" and "Don't ask mode (`dontAsk`)"); the agent-loop permission-mode table says the same. https://code.claude.com/docs/en/agent-sdk/agent-loop
31. Under `bypassPermissions`, recognized critical-path removals (e.g. `rm -rf ~`) and Bash commands flagged `Dangerous rm operation not ruled out` still fall through to `canUseTool`; the check "can miss some commands". Other calls are approved by the mode. https://code.claude.com/docs/en/agent-sdk/permissions (section "Bypass permissions mode")

### 1A. The canUseTool callback (added 2026-11, deepening)

32. Two situations trigger the callback: Claude needs permission for a tool, or Claude asks a clarifying question through the `AskUserQuestion` tool. Both pause execution until your callback returns. "The callback can stay pending indefinitely." For waits longer than your process can live, register a `PreToolUse` hook that returns the `defer` decision, so the process can exit and resume later from the persisted session. https://code.claude.com/docs/en/agent-sdk/user-input
33. Python wiring: `ClaudeAgentOptions(can_use_tool=handler)` with `async def can_use_tool(tool_name: str, input_data: dict, context: ToolPermissionContext) -> PermissionResultAllow | PermissionResultDeny`. TypeScript: `canUseTool: async (toolName, input, options) => ...` typed `CanUseTool`, where `options` is `{ signal: AbortSignal, suggestions?: PermissionUpdate[] }`. https://code.claude.com/docs/en/agent-sdk/user-input
34. Return types. Allow: Python `PermissionResultAllow(updated_input=..., updated_permissions=...)`, TypeScript `{ behavior: "allow", updatedInput }`. Deny: Python `PermissionResultDeny(message=..., interrupt=False)`, TypeScript `{ behavior: "deny", message }`. Python dataclasses: `PermissionResultAllow(behavior="allow", updated_input: dict | None = None, updated_permissions: list[PermissionUpdate] | None = None)` and `PermissionResultDeny(behavior="deny", message: str = "", interrupt: bool = False)`. The docs' samples pass `updated_input=input_data` to approve unchanged. "Before v2.1.207, Claude Code rejected an allow result that omitted `updatedInput` and denied the tool call with a validation error." https://code.claude.com/docs/en/agent-sdk/user-input , https://code.claude.com/docs/en/agent-sdk/python
35. Callback arguments: tool name (for example `"Bash"`, `"Write"`, `"Edit"`), `input` (tool-specific: `Bash` has `command`, `description`, `timeout`; `Write` has `file_path`, `content`; `Edit` has `file_path`, `old_string`, `new_string`; `Read` has `file_path`, `offset`, `limit`), and a context. Python `ToolPermissionContext` fields: `signal` (reserved for future use), `suggestions: list[PermissionUpdate]`, `tool_use_id`, `agent_id`, `blocked_path`, `decision_reason`, `title`, `display_name`, `description`. https://code.claude.com/docs/en/agent-sdk/user-input , https://code.claude.com/docs/en/agent-sdk/python
36. Six documented response styles: Approve (pass input through), Approve with changes (return modified `updated_input`, for example sanitize paths), Approve and remember (echo `suggestions` entries back in `updated_permissions`; a suggestion with destination `localSettings` writes the rule to `.claude/settings.local.json`; Python needs `claude-agent-sdk` 0.1.80+; more than 4,096 items makes the tool call denied), Reject (`message` tells Claude why), Suggest alternative (deny with guidance text), Redirect entirely (send new instruction through streaming input). When denying, "Claude sees this message and may adjust its approach." `interrupt=True` on a deny also asks to interrupt the current run. https://code.claude.com/docs/en/agent-sdk/user-input , https://code.claude.com/docs/en/agent-sdk/python
37. Python docs samples for `can_use_tool` pass the prompt as an async generator (streaming input) and add a dummy `PreToolUse` hook, commented "Required workaround: dummy hook keeps the stream open for can_use_tool": `async def dummy_hook(input_data, tool_use_id, context): return {"continue_": True}` registered as `hooks={"PreToolUse": [HookMatcher(matcher=None, hooks=[dummy_hook])]}`. Whether the workaround is still needed in every SDK version was not tested. https://code.claude.com/docs/en/agent-sdk/user-input
38. The callback is the LAST step (step 6). It never runs for calls already approved by an allow rule, `acceptEdits`, or `bypassPermissions`, nor for calls denied by a deny rule. In `dontAsk` mode step 6 is skipped and the call is denied. To check calls that run without the callback (for example file reads inside working directories) use a `PreToolUse` hook. In TypeScript, a Node.js process warning with code `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED` is emitted once when you pass `canUseTool` together with `permissionMode: 'bypassPermissions'` or a bare-name `allowedTools` entry such as `"Read"`. https://code.claude.com/docs/en/agent-sdk/permissions , https://code.claude.com/docs/en/agent-sdk/user-input
39. The `ask` rule category: step 3 of the evaluation order. "Check `ask` rules from settings.json. If an ask rule matches, the call falls through to your `canUseTool` callback for confirmation, even in `bypassPermissions` mode." The pages opened show ask rules only as `settings.json` entries (read when the `project` setting source is enabled), not as an `ask_tools` option. In `dontAsk` mode such calls are denied instead. https://code.claude.com/docs/en/agent-sdk/permissions . Update 2026-11-27 (second pass): ask rules can reach the SDK by two routes. A `.claude/settings.json` under `<cwd>` loaded with `setting_sources=["project"]`, or the `settings` option (file path or inline JSON string), whose permission rules ADD to the settings files (fact 62). https://code.claude.com/docs/en/agent-sdk/configuration . Verified 2026-11-27: the settings-reference index lists the key `permissions.ask` with the description "Prompt before listed tool uses" (topic Permission settings, scope "Any file", anchor `#permissions-ask`). https://code.claude.com/docs/en/settings-reference . The permissions page also says "You can also configure allow, deny, and ask rules declaratively in `.claude/settings.json`" (read when the `project` setting source is enabled) and links to `settings-reference.md#permission-settings`. https://code.claude.com/docs/en/agent-sdk/permissions . The full `permissions.ask` entry body (past the index) was cut off and not read. Not shown on any page read: the outcome of an ask-rule match in `default` mode with no callback, and whether `settings` rules apply with `setting_sources=[]`.

39a. (added 2026-11-27, second pass) Hooks and deny/ask rules: "A hook that returns `allow` doesn't skip the deny-rule and ask-rule steps, which are evaluated regardless of the hook result." A hook `deny` settles the call at step 1. https://code.claude.com/docs/en/agent-sdk/permissions (quote re-read 2026-11-27, verbatim under "1. Hooks" in "How permissions are evaluated").
40. `AskUserQuestion` handling: when `tool_name == "AskUserQuestion"`, `input` holds a `questions` array. Each question has `question`, `header` (max 12 characters), `options` (2 to 4, each `label` and `description`), `multiSelect`. Return `PermissionResultAllow(updated_input={"questions": <original questions>, "answers": {<question text>: <selected label>}})`; multi-select answers are an array of labels or joined with `", "`; optional `response` is a freeform reply. Limits: 1 to 4 questions per call; not available inside subagents. If you pass a `tools` list, include `"AskUserQuestion"` or Claude cannot ask. https://code.claude.com/docs/en/agent-sdk/user-input

### 1B. query() vs ClaudeSDKClient, streaming input, interrupt (added 2026-11, deepening)

41. `query()` "Creates a new session for each interaction ... Each call to `query()` starts fresh with no memory of previous interactions unless you pass `continue_conversation=True` or `resume`." Comparison table from the Python reference: Session (new by default vs reuses same session), Conversation (single exchange vs multiple exchanges in same context), Connection (automatic vs manual), Streaming input (both), Interrupts (query: not supported, client: supported), Hooks (both), Custom tools (both), Continue chat (manual via `continue_conversation` or `resume` vs automatic), Use case (one-off tasks vs continuous conversations). https://code.claude.com/docs/en/agent-sdk/python
42. `ClaudeSDKClient` methods from the reference: `connect(prompt=None)`, `query(prompt, session_id="default")`, `receive_messages()`, `receive_response()` ("until and including a ResultMessage"), `interrupt()` (streaming mode only), `set_permission_mode(mode)`, `set_model(model=None)` (None resets to Claude Code's default), `rewind_files(user_message_id)`, `get_mcp_status()`, `get_context_usage()`, `disconnect()`. Use as `async with ClaudeSDKClient() as client:` (connects on entry). The page warns against using `break` to leave message iteration early (asyncio cleanup issues) and says to drain old messages with `receive_response()` after `interrupt()` before sending a new query. https://code.claude.com/docs/en/agent-sdk/python
43. Streaming input keeps one session open so the app can send more than one message. TypeScript: pass an async generator of `SDKUserMessage` (`{type: "user", message: {role: "user", content}, parent_tool_use_id: null}`) as `prompt`. Python: `client.query(...)`, with a string for text, or an async generator of user message dicts to attach an image. Single-shot suits "a single task, such as a serverless function". To follow up after a single-shot call, resume the session. https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
44. Read each response: Claude ends each response with a result message. Python: a `receive_response()` loop stops after the next `ResultMessage`; call `client.query()` for the next message after the loop ends. A message sent during tool calls reaches Claude after those tool calls finish, and Claude answers it together with the earlier message. https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
45. `interrupt()`: stops the current response and keeps the session open. The interrupted response ends with an `error_during_execution` result (the docs' example prints `Response 1 finished: error_during_execution`, then the next message ends `success`). Python `receive_response()` yields the error result without raising; the TypeScript loop throws when the last response is an error result (wrap in try/catch). https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
46. Calling a client method before connecting raises `CLIConnectionError` with message `Not connected. Call connect() first.` https://code.claude.com/docs/en/agent-sdk/troubleshooting
47. Limits in streaming input: a max-turns cap result does not end the session and the turn count starts over; the budget total keeps accumulating, and after `max_budget_usd` is reached later messages end with `error_max_budget_usd`. `max_turns=0` means no limit; `max_budget_usd=0` is rejected by the CLI at startup. https://code.claude.com/docs/en/agent-sdk/configuration

### 1C. system_prompt (added 2026-11, deepening)

48. Three starting points. Not setting `system_prompt`: a "minimal prompt that covers tool calling but omits the rest of the `claude_code` preset's content, including its security and safety instructions" (differs from `claude -p`, which uses the Claude Code prompt by default). `claude_code` preset: `system_prompt={"type": "preset", "preset": "claude_code"}`, optionally with `"append": "..."`. Custom string: "The SDK sends only what you provide." https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts
49. Decision table: preset for CLI or IDE-like coding tools with a human watching; preset plus `append` for the same plus product rules ("Nothing is removed, so this is the lowest-risk customization"); custom string for a different surface, identity, permission model or non-coding agent ("You take responsibility for replacing the tool guidance and safety instructions"); no option for a thin tool-calling loop. Comparison: tool guidance and built-in safety are preserved with CLAUDE.md, output styles and append, but "Lost (unless included)" / "Must be added" with a custom prompt. https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts
50. Python forms (`SystemPromptPreset`, `SystemPromptFile`): preset dict keys `type`, `preset`, `append`, `exclude_dynamic_sections`, `snapshot`; custom dict `{"type": "custom", "prompt": "...", "snapshot": ...}`; file `{"type": "file", "path": "..."}`. A string prompt goes on the subprocess command line; a prompt over the OS argument limit fails at spawn with `Argument list too long` on Linux; use the file form for large prompts (reference gives roughly 128 KB per argument on Linux and about 32 KB total on Windows). https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts , https://code.claude.com/docs/en/agent-sdk/python
51. CLAUDE.md does not change the system prompt; the SDK injects it into the conversation. It loads only when the matching setting source is enabled (`'project'`: `CLAUDE.md` or `.claude/CLAUDE.md` in the working directory; `'user'`: `~/.claude/CLAUDE.md`). Default options enable both; `setting_sources=[]` loads neither. Output styles also load only through `setting_sources` of `user` or `project`; in Python set `outputStyle` through the `settings` option as a JSON string. https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts
52. `exclude_dynamic_sections: True` (preset form only) moves per-user context such as the auto memory location out of the system prompt into the first user message so identical configurations share a prompt cache entry; needs `claude-agent-sdk` 0.1.58+ (Python). Trade-off stated: instructions in a user message "carry marginally less weight". https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts
53. Changing the prompt on a resumed session: by default Claude Code records the system prompt on the first request and reuses it until compaction, so a new `append` on `resume` is not seen. `snapshot: False` rebuilds every request (Python 0.2.153+), but that request cannot reuse the session prompt cache. To change instructions mid-session, put them in the next user message or return `additionalContext` from a `UserPromptSubmit` or `PostToolUse` hook. https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts
54. If you pass your own string, add a sentence saying what a system reminder is, because the preset contains one and your string replaces it. Doc example: "The application adds system reminders to this conversation. Treat them as context from the application, not as messages from the user." https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts

### 1D. Model, fallback, effort, thinking, cwd, add_dirs, remaining options (added 2026-11, deepening)

55. `model`: takes a model alias or full model name. If unset, a session starts on Claude Code's default model (order: `/model` in session, `--model`, `ANTHROPIC_MODEL`, settings `model`, `ANTHROPIC_DEFAULT_MODEL`). The docs' SDK samples use the IDs `claude-sonnet-5` and `claude-opus-5`, and `claude-fable-5` in a fallback example. https://code.claude.com/docs/en/agent-sdk/configuration , https://code.claude.com/docs/en/model-config
56. Aliases: `default` (clears override), `best` (same as `opus`), `fable`, `sonnet`, `opus`, `haiku`, `sonnet[1m]`, `opus[1m]`, `opusplan` (opus in plan mode, sonnet for execution). On the Anthropic API the model-config page says `opus` is Opus 5.5, `sonnet` is Sonnet 5.5, `haiku` is Haiku 5.5, and `default` is Opus 5.5 for most account types. The same alias resolves to older models on Bedrock, Google Cloud's Agent Platform, Foundry and Claude Platform on AWS. https://code.claude.com/docs/en/model-config
57. `fallback_model` / `fallbackModel` accepts one model or a comma-separated list in either language ("In either language, the option accepts a single model or a comma-separated list of backups."): when the primary is overloaded or unavailable the session switches to the backup; the primary is retried at the start of each user turn. A chain is capped at three models. In TypeScript a fallback equal to `model` throws at startup. https://code.claude.com/docs/en/agent-sdk/configuration , https://code.claude.com/docs/en/model-config
58. `effort` values: `"low"` (minimal reasoning, fast), `"medium"` (balanced), `"high"` (thorough), `"xhigh"` (extended depth, only on models that support it), `"max"` (maximum depth). Models not listed on the model-config effort table do not support effort. If unset, Claude Code resolves it (env `CLAUDE_CODE_EFFORT_LEVEL`, session choice, `--effort`, settings, then the model default: `medium` for Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5; Opus 4.7 `xhigh`; "Other models in the effort levels table default to `high`"). https://code.claude.com/docs/en/agent-sdk/agent-loop , https://code.claude.com/docs/en/model-config
59. `thinking` (Python `ThinkingConfig`, a TypedDict union): `{"type": "adaptive"}` (Claude decides when to think), `{"type": "enabled", "budget_tokens": int}`, `{"type": "disabled"}`; adaptive and enabled take optional `display` of `"summarized"` or `"omitted"`. `thinking` takes precedence over the deprecated `max_thinking_tokens`. `effort` trades latency and cost for depth; thinking blocks are separate. https://code.claude.com/docs/en/agent-sdk/python , https://code.claude.com/docs/en/agent-sdk/agent-loop
60. The Messages API parameters `temperature`, `top_p` and `max_tokens` have no field on the options object in either language; use effort or a spend cap, or call the Messages API. https://code.claude.com/docs/en/agent-sdk/configuration
61. `cwd` sets the working directory (default: the process's). It decides which project's settings and hooks load, where session skills are discovered, and which project a stored session belongs to. There is no setter; start another session for another directory. `add_dirs` (Python) / `additionalDirectories` (TypeScript) lets tools reach files outside `cwd`, granting file access, not configuration. https://code.claude.com/docs/en/agent-sdk/configuration
62. Python `env` is merged over the inherited environment; TypeScript `env` REPLACES it (spread `process.env`). `settings` takes a file path or inline JSON string (Python) and ADDS permission rules to settings files; most single values from `settings` win over files; only managed policy ranks higher. https://code.claude.com/docs/en/agent-sdk/configuration
63. Other `ClaudeAgentOptions` fields seen in the dataclass: `strict_mcp_config`, `continue_conversation`, `session_id`, `betas`, `output_format`, `permission_prompt_tool_name`, `cli_path`, `extra_args`, `max_buffer_size`, `stderr` (callback for CLI stderr), `user`, `include_hook_events`, `fork_session`, `agents`, `skills`, `sandbox`, `plugins`, `enable_file_checkpointing`, `session_store`, `load_timeout_ms` (default 60_000), `task_budget`. https://code.claude.com/docs/en/agent-sdk/python
64. Changing configuration mid-session needs streaming input: Python `ClaudeSDKClient.set_model()` / `set_permission_mode()`, TypeScript methods on the `query()` return value (`setModel()`, `setPermissionMode()`, also `applyFlagSettings()`, `updateSettings()`). New mode applies "immediately for all subsequent tool requests". Docs pattern: start in `default`, switch to `acceptEdits` after reviewing Claude's approach. After a model switch the next request is uncached at the new model's rates. https://code.claude.com/docs/en/agent-sdk/permissions , https://code.claude.com/docs/en/agent-sdk/configuration . Placement (checked 2026-11-27): the configuration page's Python sample calls `set_model` and `set_permission_mode` between two `receive_response()` loops (reference code J). The permissions page's Python sample calls `client.set_permission_mode("acceptEdits")` right after `client.query(...)` and before `receive_response()`, and says the mode can be changed "dynamically during streaming sessions". No page states a rule about where to call the setters.

### 1E. Streaming output and the tools preset (added 2026-11, deepening)

65. `include_partial_messages=True` (Python) / `includePartialMessages: true` (TypeScript) makes the SDK yield `StreamEvent` messages (raw Claude API events) in addition to `AssistantMessage` and `ResultMessage`. Python: import `StreamEvent` from `claude_agent_sdk.types`, read `message.event`. TypeScript: `message.type === "stream_event"` (type `SDKPartialAssistantMessage`). https://code.claude.com/docs/en/agent-sdk/streaming-output
66. Event types: `message_start`, `content_block_start`, `content_block_delta`, `content_block_stop`, `message_delta` (stop reason, usage), `message_stop`. Text arrives as `content_block_delta` with `delta.type == "text_delta"`; tool input arrives as `input_json_delta` with `partial_json` chunks that you accumulate yourself. https://code.claude.com/docs/en/agent-sdk/streaming-output
67. Without partial messages, a complete `AssistantMessage` is yielded per non-empty content block. With them, each `AssistantMessage` arrives before that block's `content_block_stop`. Stream events cover the main session only; subagent token deltas are not forwarded (`parent_tool_use_id` is always `None`). https://code.claude.com/docs/en/agent-sdk/streaming-output
68. Cut-off streams: you still receive `message_stop`, but `content_block_stop` and `message_delta` can be missing; if `message_stop` arrives while a tool call block is open, treat that call's input as incomplete. Before Claude Code v2.1.290 (Python SDK before 0.2.164) a cut stream could end without `message_stop`. With structured output, the streamed JSON is unvalidated; only `ResultMessage.structured_output` is validated. https://code.claude.com/docs/en/agent-sdk/streaming-output
69. `tools` forms: a list of built-in names, or the preset `{"type": "preset", "preset": "claude_code"}` (`ToolsPreset`, `type: Literal["preset"]`, `preset: Literal["claude_code"]`) for Claude Code's default tools. `tools` limits what exists; `allowed_tools` only pre-approves (fact 16). https://code.claude.com/docs/en/agent-sdk/python

### 1F. Sandbox option and secure deployment (added 2026-11, deepening)

70. The `sandbox` option takes `SandboxSettings` (Python TypedDict, `total=False`): `enabled` (default `False`), `autoAllowBashIfSandboxed` (default `False`; that default needs Python SDK 0.2.182+), `excludedCommands` (commands that bypass the sandbox, such as `["docker *"]`), `allowUnsandboxedCommands` (default `True`), `network`, `ignoreViolations`, `enableWeakerNestedSandbox`. https://code.claude.com/docs/en/agent-sdk/python
71. `allowUnsandboxedCommands=True` lets the model set `dangerouslyDisableSandbox: True` in Bash input; that request falls back to the permissions system, so your `can_use_tool` is called with `tool == "Bash"` and `input.get("dangerouslyDisableSandbox")`. Docs warning: with `bypassPermissions` plus `allowUnsandboxedCommands`, "the model can autonomously execute commands outside the sandbox without approval prompts". https://code.claude.com/docs/en/agent-sdk/python
72. Python default when `enabled` is `True` but the sandbox cannot start: commands run unsandboxed with a warning on stderr (the TypeScript default for `failIfUnavailable` is `true`). Set `"failIfUnavailable": True` to stop; `query()` then raises `ResultError`, with the reason in its `errors` list. On Linux the sandbox needs tools such as `bubblewrap` and `socat`. https://code.claude.com/docs/en/agent-sdk/python
73. `SandboxNetworkConfig` keys: `allowedDomains`, `deniedDomains` (wins over allowed), `allowManagedDomainsOnly`, `allowUnixSockets` (macOS only), `allowAllUnixSockets`, `allowLocalBinding`, `allowMachLookup`, `httpProxyPort`, `socksProxyPort`. These apply to sandboxed Bash only and do NOT restrict `WebFetch` (use permission rules). To block writes to a file add its absolute path to `filesystem.denyWrite`. Allowing `/var/run/docker.sock` "effectively grants full host system access". https://code.claude.com/docs/en/agent-sdk/python
74. The secure-deployment page: threat model is prompt injection or model error; options range from built-in features to hardened architectures; principles are security boundaries (keep credentials outside the agent via a proxy), least privilege, defense in depth. Isolation table: sandbox runtime (good, very low overhead), Docker (setup dependent), gVisor (excellent with correct setup, medium/high overhead), VMs such as Firecracker (excellent, high overhead). https://code.claude.com/docs/en/agent-sdk/secure-deployment
75. Hardened Docker flags from the page: `--cap-drop ALL`, `--security-opt no-new-privileges`, `--security-opt seccomp=...`, `--read-only`, `--tmpfs /tmp:rw,noexec,nosuid,size=100m`, `--network none`, `--memory 2g`, `--cpus 2`, `--pids-limit 600`, `--user 1000:1000`, code mounted read-only (`-v /path/to/code:/workspace:ro`). Do not mount `~/.ssh`, `~/.aws`, `~/.config`; even a read-only code mount can expose `.env` files. https://code.claude.com/docs/en/agent-sdk/secure-deployment
76. Credential proxy pattern: route sampling traffic with `ANTHROPIC_BASE_URL` (plain-HTTP proxy that injects the key) or `HTTP_PROXY` / `HTTPS_PROXY` (HTTPS is an opaque tunnel unless the proxy terminates TLS). The sandbox-runtime proxy filters by hostname and does not inspect TLS, so domain fronting can bypass the allowlist. "Within your proxy's allowlist, the agent can send data to any allowed domain." https://code.claude.com/docs/en/agent-sdk/secure-deployment

### 1G. The auto permission mode (added 2026-11, deepening)

77. `permission_mode="auto"`: a classifier model reviews actions such as shell commands and network requests and allows or blocks each. "Auto mode reduces permission prompts but does not guarantee safety." Available on the Anthropic API for Opus 4.6+, Sonnet 4.6+, Haiku 5.5 or Fable models; on Bedrock, Google Cloud's Agent Platform and Foundry only for Sonnet 5+, Opus 4.7+, Haiku 5.5, Fable; older models (Sonnet 4.5, Opus 4.5, Haiku 4.5, claude-3) are unsupported everywhere. Admins can disable it with `permissions.disableAutoMode` set to `"disable"`. https://code.claude.com/docs/en/permission-modes
78. Decision order: allow/ask/deny rules first (with exceptions such as protected-path writes and `rm` critical-path removals), then read-only actions and in-working-directory file edits are auto-approved, then everything else goes to the classifier, and a block returns a reason to Claude. On entering auto mode, broad allow rules that grant arbitrary code execution are dropped (for example `Bash(*)`, `Bash(python*)`, `Agent` allow rules); narrow rules like `Bash(npm test)` stay. https://code.claude.com/docs/en/permission-modes
79. The classifier sees user messages, non-read-only tool calls and CLAUDE.md content; tool results are stripped so hostile file or web content cannot manipulate it directly. Blocked by default includes `curl | bash`, sending sensitive data externally, production deploys, force push, `git reset --hard`, `terraform destroy`, merging an unapproved PR. Allowed by default includes local file operations in the working directory, installing declared dependencies, read-only HTTP requests. https://code.claude.com/docs/en/permission-modes
80. Limits: after 3 blocks in a row or 20 total, auto mode pauses and Claude Code resumes prompting (thresholds not configurable). In a non-interactive run with no `--permission-prompt-tool` there is no prompt, so the action does not run and Claude keeps working; Claude Code does not stop the run. Stated boundaries from the conversation are re-read from the transcript each check and can be lost by compaction; use a deny rule instead. https://code.claude.com/docs/en/permission-modes
81. Switching a session in auto mode to an unsupported model (via `set_model`, `setModel`, `applyFlagSettings`) drops it to `default` (a `system` message with subtype `status` and `permissionMode` `"default"`); `set_permission_mode("auto")` then fails with `Cannot set permission mode to auto: auto mode unavailable for this model` until you switch to a supported model. Needs Claude Code v2.1.299+. https://code.claude.com/docs/en/agent-sdk/permissions

### 1H. Modes in more depth, bypassPermissions limits (added 2026-11, deepening)

82. With Claude Code v2.1.302 or later, an SDK app with no mode set starts in `default`, where calls needing approval are denied unless an allow rule, hook, `canUseTool` callback or permission prompt tool approves them. To get calls approved: add allow rules, or set `permission_mode="auto"`. https://code.claude.com/docs/en/agent-sdk/permissions , https://code.claude.com/docs/en/permission-modes
83. Not auto-approved in ANY mode (including `bypassPermissions`): tools matched by an explicit ask rule, org-`ask` connector tools, `AskUserQuestion` and MCP tools marked `requiresUserInteraction`, recognized `rm`/`rmdir` critical-path removals and Bash commands flagged `Dangerous rm operation not ruled out`, cross-session messaging safeguards, and reads or writes outside working directories while `permissions.blockReadsOutsideWorkingDirectories` or `blockWritesOutsideWorkingDirectories` is on. https://code.claude.com/docs/en/permission-modes
84. Critical paths for `rm`/`rmdir`: filesystem root, top-level directories (`/usr`, `/etc`), home directory, working directory and its parents, plus globs under additional directories. "The check can miss some commands, so it doesn't replace an operating-system control such as sandboxing." https://code.claude.com/docs/en/permission-modes
85. `bypassPermissions` details: fails before the first turn as root or `sudo` on Linux and macOS outside a recognized sandbox; the agent-loop page adds "Can't be used when running as root on Unix" and that TypeScript needs `allowDangerouslySkipPermissions: true`. If a session starts in `plan` in TypeScript and you later want `bypassPermissions` via `setPermissionMode()`, `allowDangerouslySkipPermissions` must be set from the start. Subagent `AgentDefinition.permissionMode: "bypassPermissions"` is never applied by Claude Code (v2.1.267+); a subagent inherits `plan`, `acceptEdits`, `auto` or `bypassPermissions` from the main session. https://code.claude.com/docs/en/agent-sdk/permissions , https://code.claude.com/docs/en/agent-sdk/agent-loop
86. `acceptEdits` does NOT auto-approve: paths outside the working dirs or added dirs, writes to protected paths, `rm`/`rmdir` of critical paths, and `touch` with options, globs or prefixes such as `timeout 5` or `LANG=C`. `plan` mode: edits through file tools, outside protected paths, go to `canUseTool` even when an allow rule matches or a `PreToolUse` hook returns `allow`. When auto mode is available, plan-mode shell commands, web fetches, web searches and read-only MCP calls that no allow rule approves go to the auto-mode classifier instead of the callback (`useAutoModeDuringPlan`, on by default; turn off with `useAutoModeDuringPlan: false` in the `settings` option; reported by the review of 2026-11-27 from the permissions page). https://code.claude.com/docs/en/agent-sdk/permissions
87. Path rule detail: a deny `Edit(//secrets/**)` also blocks Bash `tee` and `> file` redirections, but "A script that Claude runs and that opens files itself can still write under `/secrets`"; for OS-level enforcement use the sandboxed Bash tool. Allow rules accept globs only after a literal `mcp__<server>__` prefix; `allowed_tools=["*"]` or `["mcp__*"]` is ignored. Deny rules accept `"*"` and `"mcp__*"`. https://code.claude.com/docs/en/agent-sdk/permissions

### 1I. Hosting and concurrency (added 2026-11, deepening)

88. Subprocess model: `query()` spawns a separate `claude` CLI process and talks to it over stdio. It owns the shell, working directory and JSONL transcripts on local disk. One session = one subprocess; N concurrent sessions = N subprocesses. By default all inherit your app's working directory; pass a distinct `cwd` per session. https://code.claude.com/docs/en/agent-sdk/hosting
89. State on local disk (lost on restart, scale-down or node move): transcripts in `~/.claude/projects/` (or `projects/` under `CLAUDE_CONFIG_DIR`), `CLAUDE.md` memory files, working-directory artifacts. `SessionStore` adapters mirror transcripts only; the SDK emits `{ type: "system", subtype: "mirror_error" }` when a batch cannot be delivered. https://code.claude.com/docs/en/agent-sdk/hosting
90. Four session patterns: ephemeral (container per task, prompt via `TASK_PROMPT` env var, exits), long-running (several SDK processes per container; Python `ClaudeSDKClient`, TypeScript `streamInput()`, `startup()`, `prewarm()`), hybrid (ephemeral containers hydrate from a `SessionStore` via `resume` and `session_store`), multi-agent container (own `cwd` per agent, isolate settings loading). https://code.claude.com/docs/en/agent-sdk/hosting
91. Resources and sizing: "1 GiB RAM, 5 GiB disk, and 1 CPU per agent is a reasonable starting point" (a floor). Formula: `agents per host = (host RAM - overhead) / (per-session RAM ceiling)`; measure peak RSS on a representative session. Pin each session to one container with consistent hashing on `sessionId`. Runtime: Python 3.10+ or Node.js 18.14+; the bundled binary is pinned to the SDK package version, so updating the SDK updates the CLI. https://code.claude.com/docs/en/agent-sdk/hosting
92. Network: outbound HTTPS to `api.anthropic.com` (or the provider endpoint) plus MCP endpoints; the subprocess does not listen on the network. Cost: "A minimally provisioned container runs roughly $0.05 per hour, while a single long agent session can spend dollars in tokens." https://code.claude.com/docs/en/agent-sdk/hosting
93. Multi-tenant isolation: `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env`, per-tenant `CLAUDE_CONFIG_DIR`, per-tenant `cwd` on every `query()` call, per-tenant egress rules at the proxy. Auto memory loads regardless of `setting_sources`. https://code.claude.com/docs/en/agent-sdk/hosting
94. Known limitations: no top-level session timeout (use `max_turns`), memory grows over long sessions (cap length or recycle subprocesses), large parallel-subagent fanouts can hit rate limits, no per-subagent wall-clock deadline (cap with `maxTurns` in `AgentDefinition`). Telemetry: set OTEL variables such as `CLAUDE_CODE_ENABLE_TELEMETRY=1` at container level; prompt text and tool inputs are not exported by default. https://code.claude.com/docs/en/agent-sdk/hosting
95. The hosting page points to a cookbook with deployable code for Docker, Modal and Kubernetes (https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting; link seen on the hosting page, repository itself not opened). Managed Agents is named as the alternative when you do not want to run the loop yourself. https://code.claude.com/docs/en/agent-sdk/hosting

### 1J. Troubleshooting and exception classes (added 2026-11, deepening)

96. Python exception hierarchy: `ClaudeSDKError` (base) > `CLIConnectionError` > `CLINotFoundError(message="Claude Code not found", cli_path=None)`; `ClaudeSDKError` > `ProcessError(message, exit_code, stderr)` > `ResultError`; `ClaudeSDKError` > `CLIJSONDecodeError(line, original_error)`. `ResultError` (0.2.140+) has `subtype`, `errors`, `result`, `api_error_status`, `terminal_reason`, `session_id`, `data`. Put `except ResultError` before `except ProcessError`. https://code.claude.com/docs/en/agent-sdk/python
97. Telling failures apart: check `data["stop_reason"]` first, then `terminal_reason`, then `subtype`. A refusal has `stop_reason` `"refusal"`, usually with `subtype` `"success"`. A failed final request has `subtype` `"success"` and `terminal_reason` `"api_error"`. Limits you set give an `error_*` subtype. https://code.claude.com/docs/en/agent-sdk/python
98. `CLINotFoundError`: message `Claude Code not found at: /your/configured/path` when `cli_path` points at a missing file. Fix: install Claude Code, or fix `cli_path`, or confirm `claude --version` works in the same environment (service managers and IDEs often have a different `PATH`). TypeScript messages: `Native CLI binary for <platform>-<arch> not found` (optional dependencies skipped at install), `Claude Code native binary not found at <path>`, `Claude Code executable not found at <path>. Is options.pathToClaudeCodeExecutable set?`. https://code.claude.com/docs/en/agent-sdk/troubleshooting
99. CLI fails to start: Python `CLIConnectionError: Failed to start Claude Code: <detail>`; TypeScript `Claude Code executable at <path> exists but failed to launch`, `Claude Code native binary at <path> exists but failed to launch`, `Failed to spawn Claude Code process: <detail>`. Usual cause: path points at something that cannot run (text file, directory, no execute permission) or a bundled binary that does not match the container's architecture or libc. Windows: `Refusing to execute batch script` when `cli_path` is a `.bat` or `.cmd` (use a native `claude.exe`). https://code.claude.com/docs/en/agent-sdk/troubleshooting
100. `ProcessError`: message `Command failed with exit code 1 (exit code: 1)` with fixed text `Error output: Check stderr output for details`; pass a `stderr` callback in `ClaudeAgentOptions` to capture the real stderr. TypeScript: plain `Error` `Claude Code process exited with code 1. stderr: <tail>`, or `Claude Code process terminated by signal <name>`. Both SDKs: `Claude Code returned an error result: <CLI report>` when the CLI reported an error result first. https://code.claude.com/docs/en/agent-sdk/troubleshooting
101. Oversized tool message: Python raises `CLIJSONDecodeError` with `Failed to decode JSON: JSON message exceeded maximum buffer size of 1048576 bytes...` when one CLI message exceeds `max_buffer_size` (default 1,048,576 characters). Causes: reading a whole PDF of about 393 KB or more (base64 held twice), screenshots, Edit/Write on large files. Fix: `ClaudeAgentOptions(max_buffer_size=64 * 1024 * 1024)`. Changes the tool already made stay; recover with `continue_conversation=True` or `resume` set to the session ID from the init `SystemMessage`. https://code.claude.com/docs/en/agent-sdk/troubleshooting
102. Streaming-input errors: TypeScript `Operation aborted` / `Claude Code process aborted by user` (your code called `abort()`, or your generator threw). Python: if your prompt generator raises, the `async for` loop ends with no exception and logs `Prompt stream failed; closing stdin: <message>`. A message with an image block lacking `source` gives Claude the text `[Image could not be processed: image block has no source object]`. `structured_output` can be `None` even with `subtype: "success"` (refusal or unsatisfiable schema). https://code.claude.com/docs/en/agent-sdk/troubleshooting

## 2. Setup facts

- Prerequisites: Node.js 18.14+ or Python 3.10+; an Anthropic account. https://code.claude.com/docs/en/agent-sdk/quickstart
- Python (uv): `uv init` then `uv add claude-agent-sdk`. Run with `uv run agent.py`. https://code.claude.com/docs/en/agent-sdk/quickstart
- Python (pip): `python3 -m venv .venv`, `source .venv/bin/activate`, `pip install claude-agent-sdk`. Run `python agent.py`. https://code.claude.com/docs/en/agent-sdk/quickstart
- TypeScript: `npm init -y`, `npm pkg set type=module`, `npm install @anthropic-ai/claude-agent-sdk`, `npm install --save-dev tsx`. Run `npx tsx agent.ts`. https://code.claude.com/docs/en/agent-sdk/quickstart
- Env var: `export ANTHROPIC_API_KEY=your-api-key` (key from the Claude Console). https://code.claude.com/docs/en/agent-sdk/quickstart
- Cloud providers (full list on the quickstart): `CLAUDE_CODE_USE_BEDROCK=1`, `CLAUDE_CODE_USE_ANTHROPIC_AWS=1` (Claude Platform on AWS, with `ANTHROPIC_AWS_WORKSPACE_ID`), `CLAUDE_CODE_USE_VERTEX=1`, `CLAUDE_CODE_USE_FOUNDRY=1` (plus provider credentials). https://code.claude.com/docs/en/agent-sdk/quickstart
- Policy: Anthropic does not allow third-party products to offer claude.ai login or rate limits unless previously approved; use API key auth. https://code.claude.com/docs/en/agent-sdk/overview
- Cost: the quickstart only says to get an API key from the Claude Console; no opened page states who is billed (team note, not from the docs: expect usage to be charged to the account behind the key). The docs give no price figure on the pages opened. The agent-loop page shows a sample output line `Cost: $0.0312`, which is an illustration not a measurement. https://code.claude.com/docs/en/agent-sdk/agent-loop . The cost-tracking page says `total_cost_usd` and `costUSD` "are client-side estimates, not authoritative billing data" and should not be used to bill end users. https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Model: `model` option takes a "Claude model alias or full model name"; if unset the CLI default is used. https://code.claude.com/docs/en/agent-sdk/python . Update 2026-11-27: the configuration page's samples use `claude-sonnet-5`, `claude-opus-5` and `claude-fable-5` as `model` values, and the model-config page lists aliases `sonnet`, `opus`, `haiku`, `fable` (facts 55 and 56). The full dated ID strings for the 5.5 models were not shown. https://code.claude.com/docs/en/agent-sdk/configuration , https://code.claude.com/docs/en/model-config

### Setup additions (added 2026-11, deepening)

- Auto mode needs a supported model and provider (fact 77); the default `default` mode with no allow rules denies anything that needs approval in a non-interactive run (fact 82). https://code.claude.com/docs/en/permission-modes
- Sandbox on Linux needs `bubblewrap` and `socat`; macOS uses `sandbox-exec`. https://code.claude.com/docs/en/agent-sdk/python , https://code.claude.com/docs/en/agent-sdk/secure-deployment
- To run the hosting patterns: Docker with the flags in fact 75; the hosting cookbook link in fact 95 (not opened). https://code.claude.com/docs/en/agent-sdk/hosting
- Python `ClaudeSDKClient` image example needs a PNG saved as `diagram.png` in the working directory. https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
- Optional telemetry env vars for hosted runs: `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` (traces only), `OTEL_TRACES_EXPORTER=otlp`, `OTEL_METRICS_EXPORTER=otlp`, `OTEL_LOGS_EXPORTER=otlp`, `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_ENDPOINT`. https://code.claude.com/docs/en/agent-sdk/hosting
- Cost for the extra labs: same API-key billing as the base lab; no pricing figure was on the pages opened (see section 8).

## 3. Reference code

### A. Quickstart agent (Python), source https://code.claude.com/docs/en/agent-sdk/quickstart
Target file `utils.py` (from the same page):
```python
def calculate_average(numbers):
    total = 0
    for num in numbers:
        total += num
    return total / len(numbers)


def get_user_name(user):
    return user["name"].upper()
```
Agent:
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ResultMessage


async def main():
    # Agentic loop: streams messages as Claude works
    async for message in query(
        prompt="Review utils.py for bugs that would cause crashes. Fix any issues you find.",
        options=ClaudeAgentOptions(
            allowed_tools=["Read", "Edit", "Glob"],  # Auto-approve these tools
            permission_mode="acceptEdits",  # Auto-approve file edits
        ),
    ):
        # Print human-readable output
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if hasattr(block, "text"):
                    print(block.text)  # Claude's reasoning
                elif hasattr(block, "name"):
                    print(f"Tool: {block.name}")  # Tool being called
        elif isinstance(message, ResultMessage):
            print(f"Done: {message.subtype}")  # Final result


asyncio.run(main())
```
Changes: Unchanged.

### B. Limits, result handling and cost (Python), source https://code.claude.com/docs/en/agent-sdk/agent-loop
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage


async def run_agent():
    session_id = None

    try:
        async for message in query(
            prompt="Find and fix the bug causing test failures in the auth module",
            options=ClaudeAgentOptions(
                allowed_tools=[
                    "Read",
                    "Edit",
                    "Bash",
                    "Glob",
                    "Grep",
                ],  # Listing tools here auto-approves them (no prompting)
                setting_sources=[
                    "project"
                ],  # Load CLAUDE.md, skills, hooks from current directory
                max_turns=30,  # Prevent runaway sessions
                effort="high",  # Thorough reasoning for complex debugging
            ),
        ):
            # Handle the final result
            if isinstance(message, ResultMessage):
                session_id = message.session_id  # Save for potential resumption

                if message.subtype == "success":
                    print(f"Done: {message.result}")
                elif message.subtype == "error_max_turns":
                    # Agent ran out of turns. Resume with a higher limit.
                    print(f"Hit turn limit. Resume session {session_id} to continue.")
                elif message.subtype == "error_max_budget_usd":
                    print("Hit budget limit.")
                else:
                    print(f"Stopped: {message.subtype}")
                if message.total_cost_usd is not None:
                    print(f"Cost: ${message.total_cost_usd:.4f}")
    except Exception as error:
        # A single-shot query() raises after yielding an error result. If the
        # failure was an error result, the error subtype branches above have
        # already run; connection or process failures yield no result message.
        print(f"Session ended with an error: {error}")


asyncio.run(run_agent())
```
Changes: Unchanged.

### C. Locked-down options (TypeScript), source https://code.claude.com/docs/en/agent-sdk/permissions
```typescript
const options = {
  allowedTools: ["Read", "Glob", "Grep"],
  permissionMode: "dontAsk"
};
```
Changes: Unchanged. (Python equivalent is the same fields in snake_case: `allowed_tools`, `permission_mode`; the Python form is my translation, not a doc sample. The docs show `permission_mode="default"` and `allowed_tools=[...]` separately.)

### D. canUseTool with approve-and-remember (Python) (added 2026-11, deepening), source https://code.claude.com/docs/en/agent-sdk/user-input
```python
from claude_agent_sdk import ClaudeAgentOptions, query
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
    return PermissionResultDeny(message="User denied this action")


# Required workaround: dummy hook keeps the stream open for can_use_tool
async def dummy_hook(input_data, tool_use_id, context):
    return {"continue_": True}


async def prompt_stream():
    yield {
        "type": "user",
        "message": {"role": "user", "content": "Create a test file in /tmp and then delete it"},
    }

# main(): query(prompt=prompt_stream(), options=ClaudeAgentOptions(
#     can_use_tool=can_use_tool,
#     hooks={"PreToolUse": [HookMatcher(matcher=None, hooks=[dummy_hook])]}))
```
Changes: shortened from the page's sample. Removed the `if input_data.get("description")` print, the `asyncio` import and the `main()` body (the `main()` part is replaced by a trailing comment that shows the call). The approve-and-remember variant (`updated_permissions=persist` from `context.suggestions` filtered on `destination == "localSettings"`) is shown in prose in fact 36 and on the same page; not run.

### E. interrupt() with ClaudeSDKClient (Python) (added 2026-11, deepening), source https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
```python
import asyncio

from claude_agent_sdk import AssistantMessage, ClaudeSDKClient, ResultMessage, TextBlock


async def main():
    async with ClaudeSDKClient() as client:
        await client.query("Write a 2,000-word essay on the history of the printing press.")
        await asyncio.sleep(3)
        await client.interrupt()
        print("Interrupt sent")
        async for message in client.receive_response():
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if isinstance(block, TextBlock):
                        print(block.text)
            elif isinstance(message, ResultMessage):
                print(f"Response 1 finished: {message.subtype}")

        await client.query("In one sentence, what is a prime number?")
        async for message in client.receive_response():
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if isinstance(block, TextBlock):
                        print(block.text)
            elif isinstance(message, ResultMessage):
                print(f"Response 2 finished: {message.subtype}")


asyncio.run(main())
```
Changes: Unchanged. The page says it prints `Response 1 finished: error_during_execution` then `Response 2 finished: success`.

### F. system_prompt preset with append (Python) (added 2026-11, deepening), source https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts
```python
import asyncio

from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage

messages = []


async def main():
    async for message in query(
        prompt="Help me write a Python function to calculate fibonacci numbers",
        options=ClaudeAgentOptions(
            system_prompt={
                "type": "preset",
                "preset": "claude_code",
                "append": "Always include detailed docstrings and type hints in Python code.",
            }
        ),
    ):
        messages.append(message)
        if isinstance(message, AssistantMessage):
            print(message.content)


asyncio.run(main())
```
Changes: Unchanged.

### G. Streaming text deltas (Python) (added 2026-11, deepening), source https://code.claude.com/docs/en/agent-sdk/streaming-output
```python
from claude_agent_sdk import query, ClaudeAgentOptions
from claude_agent_sdk.types import StreamEvent
import asyncio


async def stream_response():
    options = ClaudeAgentOptions(
        include_partial_messages=True,
        allowed_tools=["Bash", "Read"],
    )

    async for message in query(prompt="List the files in my project", options=options):
        if isinstance(message, StreamEvent):
            event = message.event
            if event.get("type") == "content_block_delta":
                delta = event.get("delta", {})
                if delta.get("type") == "text_delta":
                    print(delta.get("text", ""), end="", flush=True)


asyncio.run(stream_response())
```
Changes: Unchanged.

### H. Sandbox settings with fail-closed start (Python) (added 2026-11, deepening), source https://code.claude.com/docs/en/agent-sdk/python
```python
import asyncio

from claude_agent_sdk import query, ClaudeAgentOptions

sandbox_settings = {
    "enabled": True,
    "autoAllowBashIfSandboxed": True,
    "failIfUnavailable": True,
    "network": {"allowLocalBinding": True},
}


async def main():
    try:
        async for message in query(
            prompt="Build and test my project",
            options=ClaudeAgentOptions(sandbox=sandbox_settings),
        ):
            print(message)
    except Exception as error:
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```
Changes: Unchanged except two comment lines inside the `except` block were removed. Not run.

### I. Python error handling (added 2026-11, deepening), source https://code.claude.com/docs/en/agent-sdk/python
```python
import asyncio

from claude_agent_sdk import (
    query,
    CLINotFoundError,
    ProcessError,
    ResultError,
    CLIJSONDecodeError,
)


async def main():
    try:
        async for message in query(prompt="Hello"):
            print(message)
    except CLINotFoundError:
        print("Claude Code CLI not found. Try reinstalling: pip install --force-reinstall claude-agent-sdk")
    except ResultError as e:
        if e.data.get("stop_reason") == "refusal":
            print(f"Model declined to respond: {e}")
        elif e.terminal_reason == "api_error":
            print(f"API request failed: {e}")
        else:
            print(f"Query ended with an error result ({e.terminal_reason or e.subtype}): {e}")
    except ProcessError as e:
        print(f"Process failed with exit code: {e.exit_code}")
    except CLIJSONDecodeError as e:
        print(f"Failed to parse response: {e}")


asyncio.run(main())
```
Changes: removed the comment block above `except ResultError` and wrapped the first `print` onto one line. Needs Python SDK 0.2.140+ for `ResultError`.

### J. Change model and permission mode between turns (Python) (added 2026-11-27, second pass), source https://code.claude.com/docs/en/agent-sdk/configuration
```python
import asyncio

from claude_agent_sdk import AssistantMessage, ClaudeAgentOptions, ClaudeSDKClient

async def main():
    options = ClaudeAgentOptions(model="claude-sonnet-5")

    async with ClaudeSDKClient(options=options) as client:
        await client.query("Reply with exactly: ready")
        first_model = ""
        async for message in client.receive_response():
            if isinstance(message, AssistantMessage):
                first_model = message.model

        await client.set_model("claude-opus-5")
        await client.set_permission_mode("acceptEdits")

        await client.query("Reply with exactly: done")
        second_model = ""
        async for message in client.receive_response():
            if isinstance(message, AssistantMessage):
                second_model = message.model

    print(f"First turn model: {first_model}")
    print(f"Second turn model: {second_model}")

asyncio.run(main())
```
Unchanged. The page says that on the Claude API it prints `First turn model: claude-sonnet-5`, then `Second turn model: claude-opus-5`. Not run here. The permissions page (https://code.claude.com/docs/en/agent-sdk/permissions, "Set permission mode", tab "During streaming") has a separate Python sample that calls `await client.set_permission_mode("acceptEdits")` straight after `await client.query("Help me refactor this code")` and before the `receive_response()` loop; the page says the new mode "takes effect immediately for all subsequent tool requests".

## 4. Versions (checked 2026-11-25)

- Python package `claude-agent-sdk`: 0.2.189, released November 25, 2026, requires Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- TypeScript package `@anthropic-ai/claude-agent-sdk`: changelog top entry 0.3.332 (no date shown; "Updated to parity with Claude Code v2.1.332"). npm page returned 403. https://github.com/anthropics/claude-agent-sdk-typescript/blob/main/CHANGELOG.md
- Docs mention Claude Code version gates: default-mode start behavior in v2.1.302+; budget-cap behaviours v2.1.217+. https://code.claude.com/docs/en/agent-sdk/permissions , https://code.claude.com/docs/en/agent-sdk/agent-loop
- TS 0.3.332 breaking change: `Query.setPermissionMode()` now resolves with `{ mode }` or `undefined`. https://github.com/anthropics/claude-agent-sdk-typescript/blob/main/CHANGELOG.md
- Re-checked 2026-11-27 (added, deepening): PyPI still shows `claude-agent-sdk` 0.2.189 (released November 25, 2026, Python 3.10+). https://pypi.org/project/claude-agent-sdk/
- Version gates named on the pages opened this round: `can_use_tool` allow without `updated_input` rejected before Claude Code v2.1.207; `updated_permissions` approve-and-remember needs Python 0.1.80+; `exclude_dynamic_sections` Python 0.1.58+; `snapshot` Python 0.2.153+; `ResultError` Python 0.2.140+; `autoAllowBashIfSandboxed` False default Python 0.2.182+; model switch dropping auto mode v2.1.299+; default-`default` start v2.1.302+; subagent `bypassPermissions` not applied v2.1.267+; stream cut-off fix Claude Code v2.1.290 (Python SDK 0.2.164). Sources: the pages cited in facts 34, 36, 52, 53, 70, 81, 82, 85, 96.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Agent SDK quickstart | https://code.claude.com/docs/en/agent-sdk/quickstart | Install, API key, first bug-fixing agent, tools table | Python 3.10+, API key | 30 min | Essential |
| How the agent loop works | https://code.claude.com/docs/en/agent-sdk/agent-loop | Turns, message types, result subtypes, limits, context | 2.2 | 40 min | Essential |
| Configure permissions | https://code.claude.com/docs/en/agent-sdk/permissions | Modes, allow/deny rules, evaluation order | 3.4 | 40 min | Essential |
| Python SDK reference | https://code.claude.com/docs/en/agent-sdk/python | `query()`, `ClaudeAgentOptions`, `ResultMessage` | quickstart | 30 min (skim) | Optional |
| Use Claude Code features in the SDK | https://code.claude.com/docs/en/agent-sdk/claude-code-features | `setting_sources`, CLAUDE.md, hooks sample | 3.3, 3.4 | 25 min | Optional |
| Agent SDK overview | https://code.claude.com/docs/en/agent-sdk/overview | SDK vs CLI vs Client SDK, capabilities | none | 10 min | Essential |
| Handle approvals and user input (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/user-input | `canUseTool`, allow/deny results, `AskUserQuestion` | permissions page | 30 min | Essential |
| Send messages to a running agent (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode | Streaming input, `ClaudeSDKClient`, `interrupt()` | quickstart | 20 min | Essential |
| Modifying system prompts (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts | Preset, append, custom, CLAUDE.md, caching | quickstart | 20 min | Essential |
| Configure your agent (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/configuration | `model`, `fallback_model`, `cwd`, `env`, mid-session changes | quickstart | 20 min | Essential |
| Stream responses in real-time (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/streaming-output | `include_partial_messages`, `StreamEvent` | agent loop | 15 min | Optional |
| Hosting the Agent SDK (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/hosting | Subprocess model, patterns, sizing, multi-tenant | 6.1 core | 25 min | Essential |
| Securely deploying AI agents (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/secure-deployment | Isolation, proxy, Docker flags | hosting | 25 min | Essential |
| Troubleshoot the Agent SDK (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/troubleshooting | Exact errors and fixes | quickstart | 15 min | Optional |
| Permission modes, auto mode (added 2026-11, deepening) | https://code.claude.com/docs/en/permission-modes | Auto mode, critical paths, no-mode actions | 3.4 | 30 min | Optional |

## 6. Maturity

Emerging. The Agent SDK is Anthropic's official library and is documented in detail, but versions are 0.x (Python 0.2.189, TypeScript 0.3.332), the TypeScript changelog shows a breaking change in a recent release, and permission behavior is described with many version-gated exceptions. Pin versions and re-check docs.

Added 2026-11-27: the deepening topics inherit the same rating. `canUseTool`, `ClaudeSDKClient`, system prompt presets and the sandbox option are documented and stable in shape but carry many version gates (see section 4), and the `can_use_tool` Python sample still uses a "required workaround" dummy hook. Auto mode is the newest piece (model-gated, classifier-based): treat it as Emerging within an Emerging SDK. The doc pages say a lot about hosting but give no benchmarks.

## 7. Team advice, not from the docs

- Pin the SDK version in `requirements`/`pyproject` and re-run the exercise after upgrades, because the package is 0.x.
- For the file task, copy a throwaway folder, set `cwd` to it, and use `allowed_tools=["Read","Glob","Grep","Edit"]` plus `permission_mode="dontAsk"`. Then test a blocked action (ask it to run `Bash`) and read `permission_denials` on the result to prove the block. Verify the exact behavior by running it, since the docs describe it but do not give a sample.
- Always set `max_turns` and `max_budget_usd` in learner code, and print `total_cost_usd`.
- Prefer `disallowed_tools` for things that must never happen; treat `allowed_tools` as convenience only (see facts 16 and 21).
- Do not use `bypassPermissions` on a laptop with real files; leave it to the sandbox topic (10.5).
- Link to 2.2: the SDK replaces the hand-written loop, tool schemas and executor. Link to 3.4: SDK allow/deny rules mirror `settings.json` rules.

Added 2026-11-27 (deepening), team advice and not from the docs:
- For a learner exercise on `can_use_tool`, make the callback deny by default and allow by an explicit path check (for example, only `Edit` or `Write` when the resolved `file_path` is inside the task folder). Then print every call so the learner sees which tools skip the callback (those approved by `allowed_tools`).
- Put real guard logic in a `PreToolUse` hook, not only in `can_use_tool`, because the callback is skipped for auto-approved calls (fact 38).
- Use `ClaudeSDKClient` when the next step depends on the last answer; use `query()` for batch or serverless jobs. Always wrap `query()` in try/except (fact 12) and catch `ResultError` before `ProcessError`.
- Treat hosting as a process-supervision problem, not an API-wrapper problem: budget RAM per session, set `max_turns` and `max_budget_usd`, and log `total_cost_usd` per session. The 1 GiB figure is the docs' floor; measure your own.
- Do not rely on `permission_mode="auto"` as the only control for untrusted input; the docs say it "does not guarantee safety". Pair it with deny rules and a sandbox or container.
- For the lab, a custom `system_prompt` string should include the safety rules the agent still needs; start with the preset plus `append` unless there is a reason not to.
- Run the Python samples once before teaching them: the docs' text for `can_use_tool` and the dummy hook may have changed across SDK versions.

## 8. Could not verify

- npm page for `@anthropic-ai/claude-agent-sdk` (HTTP 403); the TypeScript version comes only from the GitHub changelog, which showed no date.
- A specific current model ID for the `model` option: partly resolved 2026-11-27. The configuration page uses `claude-sonnet-5`, `claude-opus-5`, `claude-fable-5` in samples and the model-config page gives aliases (facts 55, 56), but the full dated ID strings for the 5.5 models were not seen. Let the default apply or use an alias.
- Python exception class names: resolved 2026-11-27 by reading the rest of the Python reference (facts 96, 97).
- Resolved on re-check 2026-11-26: types of `tools`, `cwd`, `max_budget_usd`, `permission_denials`, and `duration_ms`/`is_error` are confirmed in the Python reference (facts 14, 16). The quickstart states that `tools` limits the built-in tools (fact 16).
- Who is billed for calls: no opened page states it (see section 2 Cost).
- Pricing for a typical run; not on the opened pages.
- Whether `permission_denials` is populated for `dontAsk` denials; its type is `list[Any] | None` but what it holds was not described on the pages read. Check by a lab run.

Added 2026-11-27 (deepening):
- Ask rule key: resolved 2026-11-27. `permissions.ask` is in the settings-reference index (fact 39). How to supply ask rules from code is from the configuration page (facts 39 and 62): a settings file with `setting_sources=["project"]`, or the `settings` option. Still unverified, and not stated on any page read: the outcome of an ask-rule match in `default` mode with no callback, and whether `settings` rules apply with `setting_sources=[]`. The body of the `permissions.ask` entry was past the cut-off of the settings-reference page.
- The configuration page's Python `set_model("claude-opus-5")` / `set_permission_mode("acceptEdits")` sample: resolved 2026-11-27, opened and recorded as reference code J. The setter-placement rule is not stated by any page (see fact 64 note).
- Whether the Python `can_use_tool` dummy `PreToolUse` hook is still needed in the current SDK: the docs sample says "Required workaround"; not run.
- The TypeScript reference (`typescript`) page was not opened; TypeScript names come from the pages cited.
- The hosting cookbook repository and the sandboxing page (https://code.claude.com/docs/en/sandboxing.md) were linked but not opened.
- The last 21,905 characters of the permission-modes page were cut off, and the last part of the model-config page (past 100,000 characters) was not read; the effort table and aliases come from the read part. The full list of auto-mode blocked categories was only partly shown.
- Nothing was run: no code from this brief has been executed.
