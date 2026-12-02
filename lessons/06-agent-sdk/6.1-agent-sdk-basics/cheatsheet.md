# 6.1 Cheat sheet: Agent SDK basics (one agent, built-in tools, options, permissions)

**What it is:** a library you import to run Claude Code's agent (same tools, loop and context management) inside your own program, in Python or TypeScript. **Maturity: Emerging** (0.x packages, breaking changes, version-gated behaviour; pin the version). All code here is a learning prototype and was **not run by the content team**.

## 1. Key terms

| Term | Meaning |
|---|---|
| `query()` | Entry point. Takes `prompt` + `options`, returns an async iterator of messages. |
| Turn | One pass through the loop. |
| Built-in tool | Ships with the SDK; no schema or dispatcher to write. |
| `allowed_tools` | Pre-approves listed tools. Does NOT restrict. |
| `tools` | Restricts which built-in tools exist. |
| `disallowed_tools` | Blocks. Bare name removes the tool; scoped rule denies matching calls. |
| Permission mode | What happens to a call no rule has settled. |
| `canUseTool` (`can_use_tool`) | Your callback for calls nothing else settled. |
| Hook | Your code run at a set point (e.g. `PreToolUse`). Taught in 6.2. |
| Headless | Running with no person to approve calls. |
| `setting_sources` | Which settings files load (user, project, local). |
| `ResultMessage.subtype` | How the run ended. Check it before reading `result`. |

## 2. How it works

(Numbering matches lesson.md section 4.)

1. Program calls `query(prompt, options)`; gets an async iterator.
2. `SystemMessage` (subtype `"init"`) arrives.
3. Claude evaluates the prompt: answers in text or requests a tool.
4. Program receives an `AssistantMessage` (text block or tool call).
5. SDK permission check, in order: hooks, deny rules, ask rules, permission mode, allow rules, `canUseTool`.
6. Approved: SDK runs the tool (you wrote no executor).
7. Denied: Claude gets a rejection message as the tool result (no crash) and typically tries another way or says it cannot proceed.
8. Program receives a `UserMessage` holding the tool result.
9. Steps 3 to 8 repeat; each pass is one turn. The loop ends when a response has no tool calls, or `max_turns` / `max_budget_usd` is hit.
10. `ResultMessage` arrives: check `subtype`, read `result` only on `success`.
11. On an error subtype, `query()` then **raises**; your `try` / `except` catches it.

Message types: `SystemMessage`, `AssistantMessage`, `UserMessage`, `StreamEvent` (only with partial messages on), `ResultMessage`.
Read-only tools (`Read`, `Glob`, `Grep`) may run concurrently; `Edit`, `Write`, `Bash` run one at a time.

## 3. Syntax and commands

Setup (Python 3.10+):
```text
python3 -m venv .venv
source .venv/bin/activate
pip install claude-agent-sdk
export ANTHROPIC_API_KEY=your-api-key
```
Locked-down options (Python form is a translation of a TypeScript docs sample):
```python
OPTIONS = ClaudeAgentOptions(
    allowed_tools=["Read", "Glob", "Grep", "Edit"],
    permission_mode="dontAsk",
    setting_sources=[],
    max_turns=15,        # our choice
    max_budget_usd=0.50, # our choice
)
```
Reading the stream and the result:
```python
async for message in query(prompt=PROMPT, options=OPTIONS):
    if isinstance(message, ResultMessage):
        if message.subtype == "success":
            print(f"Done: {message.result}")
        if message.total_cost_usd is not None:
            print(f"Cost: ${message.total_cost_usd:.4f}")
```
Wrap the loop in `try` / `except Exception` (`query()` raises after an error result). Start with `asyncio.run(main())`.

Deny rules (forms from lesson 3.8; `Edit(//secrets/**)` is the docs' example):
```python
disallowed_tools=["Bash"]               # bare name removes the tool
disallowed_tools=["Bash(rm *)"]         # scoped rule keeps Bash, denies matching calls in every mode
disallowed_tools=["Edit(//secrets/**)"] # Edit(path) governs all built-in file writers
```
Other option fields: `system_prompt`, `model`, `fallback_model`, `effort`, `thinking`, `cwd`, `add_dirs`, `env`, `settings`, `can_use_tool`, `include_partial_messages`, `sandbox`, `hooks`, `mcp_servers`, `resume`. Python is snake_case, TypeScript camelCase.

### Added 2026-11 (deepening): new quick facts

`can_use_tool(tool_name, input_data, context)` returns `PermissionResultAllow(updated_input=input_data)` or `PermissionResultDeny(message=..., interrupt=False)`. Allow without `updated_input` was rejected before Claude Code v2.1.207. Python docs sample uses a streaming prompt (async generator) and a dummy `PreToolUse` hook ("required workaround", untested here). Callback is step 6: skipped for allow-rule, `acceptEdits`, `bypassPermissions` approvals; denied in `dontAsk`. `AskUserQuestion` also lands here (1-4 questions, 2-4 options, `header` max 12 chars); include it in `tools` if you pass a list.
```python
async def can_use_tool(tool_name, input_data, context):
    return PermissionResultAllow(updated_input=input_data)   # or PermissionResultDeny(message="why")
```
Approve-and-remember: echo `context.suggestions` in `updated_permissions` (Python 0.1.80+; `localSettings` writes `.claude/settings.local.json`).

| | `query()` | `ClaudeSDKClient` |
|---|---|---|
| Session | new each call | reused |
| Interrupt | no | `interrupt()` (ends `error_during_execution`; drain with `receive_response()` before next `query`) |
| Mid-run change | no | `set_permission_mode()`, `set_model()` |

Mid-run change placement (added 2026-11, second pass): no page states a rule. The configuration sample calls `await client.set_model(...)` / `await client.set_permission_mode("acceptEdits")` between two `receive_response()` loops; the permissions sample calls `set_permission_mode` right after `client.query(...)`, before reading the response. The new mode applies to subsequent tool requests either way. TypeScript SDK 0.3.332: `setPermissionMode()` now resolves with `{ mode }` or `undefined`.

Ask rules (step 3): from `.claude/settings.json` with `setting_sources=["project"]`, or the `settings=` option (path or inline JSON, adds rules). Match goes to the callback, even in `bypassPermissions`; denied in `dontAsk`. A hook `allow` does not skip deny or ask rules. Key `permissions.ask` ("Prompt before listed tool uses") is listed in the settings-reference index.

`system_prompt`: unset = minimal prompt, no safety text; `{"type":"preset","preset":"claude_code","append":"..."}` = safest customization; custom string = you replace tool and safety guidance (add a system-reminder sentence). Large prompt: `{"type":"file","path":...}` (string goes on command line; `Argument list too long`). Resumed session ignores a new `append` unless `snapshot: False` (Python 0.2.153+, loses cache). CLAUDE.md is injected into the conversation, only if `setting_sources` has `project`/`user`.

`model`: alias (`sonnet`, `opus`, `haiku`, `fable`, `opusplan`, `sonnet[1m]`...) or full name; unset = Claude Code default. `fallback_model` / `fallbackModel`: one model or a comma-separated list in either language, chain up to 3; primary retried each user turn. `effort`: `low`, `medium`, `high`, `xhigh`, `max` (model-dependent). `thinking`: `{"type":"adaptive"}` / `{"type":"enabled","budget_tokens":N}` / `{"type":"disabled"}`. No `temperature`, `top_p`, `max_tokens` fields. `cwd` has no setter; `add_dirs` = file access only. Python `env` merges, TypeScript `env` replaces.

Streaming: `include_partial_messages=True` yields `StreamEvent` (`from claude_agent_sdk.types`); text in `content_block_delta` with `delta.type == "text_delta"`; tool input via `input_json_delta` (join yourself); tool block open at `message_stop` = incomplete input.

Auto mode: classifier, model-gated, "does not guarantee safety"; drops broad allow rules like `Bash(*)`; pauses after 3 blocks in a row or 20 total; headless blocked actions just do not run. Not auto-approved even in `bypassPermissions`: ask-rule tools, `AskUserQuestion`, critical-path `rm`. `bypassPermissions` fails as root/`sudo` outside a sandbox. Default start mode is `default` (Claude Code v2.1.302+).

Sandbox: `sandbox={"enabled": True, "failIfUnavailable": True, "autoAllowBashIfSandboxed": ..., "network": {...}}`. `enabled` default False. Python default if sandbox cannot start: runs unsandboxed with a stderr warning. Network rules cover sandboxed Bash only, not `WebFetch`. Linux needs `bubblewrap` and `socat`. `allowUnsandboxedCommands` default True (model may ask `dangerouslyDisableSandbox`).

Hosting: `query()` spawns one `claude` subprocess per session (stdio); transcripts on local disk; pass distinct `cwd`. Floor: 1 GiB RAM, 5 GiB disk, 1 CPU per agent (measure your own). Multi-tenant: `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, per-tenant `CLAUDE_CONFIG_DIR` and `cwd`. No session timeout: use `max_turns`. Docker: `--cap-drop ALL`, `--read-only`, `--network none`, `--user 1000:1000`, code mounted `:ro`, no `~/.ssh`/`~/.aws`.

Exceptions (Python): `ClaudeSDKError` > `CLIConnectionError` > `CLINotFoundError`; `ProcessError` > `ResultError` (0.2.140+; catch it first); `CLIJSONDecodeError` (raise `max_buffer_size` above 1,048,576). `ProcessError` text is generic: pass a `stderr` callback. Triage order: `stop_reason`, `terminal_reason`, `subtype`. Method before connect: `CLIConnectionError: Not connected. Call connect() first.`

Not verified (see lesson section 10): full dated model IDs, ask-rule match in `default` mode with no callback, whether `settings` rules apply with `setting_sources=[]`, whether the dummy hook is still needed, hosting benchmarks. Nothing was run by the content team.

Permission modes: `default` (unresolved goes to `canUseTool`; no callback = deny), `acceptEdits` (auto-approves edits plus `mkdir`, `touch`, `rm`, `rmdir`, `mv`, `cp`, `sed` in working dirs), `plan`, `dontAsk` (would-prompt = denied), `auto` (model classifier), `bypassPermissions` (isolated environments only).

Built-in tools: `Read`, `Edit`, `Write`, `Glob`, `Grep`, `Bash`, `WebSearch`, `WebFetch`, `ToolSearch`, `Agent`, `Skill`, `AskUserQuestion`, `TaskCreate`, `TaskUpdate`.

Result subtypes: `success` (only one with `result`), `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries`. All carry `total_cost_usd`, `usage`, `num_turns`, `session_id`.

## 4. Decision rules

- Use the **Agent SDK** to embed Claude Code's agent in your app; not when you must own the loop (use the Client SDK, topic 2.2) or work interactively (use the CLI).
- Use **`dontAsk`** for headless agents; not `bypassPermissions` outside an isolated environment.
- Use **`disallowed_tools`** for must-never actions (a deny rule wins in every mode and over a hook "allow"); treat `allowed_tools` as convenience only.
- Use a bare `disallowed_tools=["Bash"]` to hide a tool; use `Bash(rm *)` to deny only matching calls.
- Use the **`tools`** option to restrict which built-in tools exist (lab check; not run by the content team).
- Use a **`PreToolUse` hook** to check auto-approved calls; not `canUseTool`, which they never reach.
- Use `setting_sources=[]` for a run that should not depend on your settings files; it does not switch off managed policy, `~/.claude.json`, auto memory or claude.ai connectors.
- Use `default` mode only when you supply a `canUseTool` callback.
- Use API key auth in a product; not claude.ai login.

## 5. Common mistakes

- Treating `allowed_tools` as a whitelist → it only pre-approves; add `dontAsk`, `disallowed_tools`, or `tools`.
- `allowed_tools` + `bypassPermissions` expecting a limit → `Bash`, `Write`, `Edit` still approved; use `disallowed_tools`.
- Reading `result` without checking `subtype` → check `subtype == "success"` first.
- No `try` / `except` → wrap the `async for`; the error is raised after the error result.
- No `max_turns` / `max_budget_usd` → both default to no limit; set both.
- Formatting `total_cost_usd` when `None` → test `is not None` first.
- Rule `Write(path)` → matches no call; use `Edit(path)`.
- `/path` meaning absolute → `//path` is absolute, `/path` is inside the working directory (`Edit(//secrets/**)`).
- API key in `.env` → SDK does not load `.env`; export `ANTHROPIC_API_KEY`.
- Believing `dontAsk` denies every unlisted call → read-only `Bash` and in-directory reads still run; use `disallowed_tools=["Bash"]`.
- Safety check in `canUseTool` → auto-approved calls skip it; use a `PreToolUse` hook.
- Settings loaded by default → agent differs across machines; set `setting_sources` on purpose.
- Expecting `settings.json`/hooks from a parent folder → they load from `<cwd>/.claude/` only (CLAUDE.md and rules do read parents).
- (added 2026-11) Allow without `updated_input` → denied before v2.1.207; pass `updated_input=input_data`.
- (added 2026-11) Custom/unset `system_prompt` loses safety text → preset plus `append`.
- (added 2026-11) Second `query()` expecting memory → use `ClaudeSDKClient`, `resume`, or `continue_conversation`.
- (added 2026-11) Sandbox network rules assumed to cover `WebFetch` → they do not; set `failIfUnavailable`.
- (added 2026-11) `except ProcessError` before `except ResultError` → subclass; order matters.
- (added 2026-11) Concurrent sessions sharing a `cwd` → one subprocess each, pass distinct `cwd`.

## 6. Numbers and limits

- `max_turns` and `max_budget_usd`: default **no limit** (agent-loop docs). Lab values 15 and 0.50 are the lesson's own choice, not from the docs.
- Budget is approximate: spend can pass the cap by up to the cost of the one response that reaches it (agent-loop).
- Versions checked 2026-11-25: Python `claude-agent-sdk` 0.2.189 (needs Python 3.10+); TypeScript 0.3.332 (changelog, no date). Node.js 18.14+ for TypeScript (quickstart).
- Version gates: default-mode behaviour in Claude Code v2.1.302+; budget-cap behaviour v2.1.217+ (permissions, agent-loop).
- `total_cost_usd` is a client-side estimate, not authoritative billing (cost-tracking page). `Cost: $0.0312` in the docs is an illustration only.
- Tools not run: no code in the lesson has been run by the content team.

## 7. Interview one-liners

- **Walk through one run?** `query()` returns a stream: `init`, `AssistantMessage`s, tool results, then `ResultMessage`; each call passes a permission check first, and the SDK replaces your schemas, dispatcher and loop.
- **Least access, headless?** Short `allowed_tools`, `dontAsk`, must-never items in `disallowed_tools`, `Edit(path)` rules, chosen `setting_sources`, and test the block. Permissions are not a sandbox.
- **`allowedTools=["Read"]` yet a shell ran?** It only pre-approves; the mode (e.g. `bypassPermissions`) approved `Bash`. Fix: `dontAsk` plus `disallowed_tools=["Bash"]`.
- **How can a run end?** By `ResultMessage.subtype`; check it before `result`, record cost and turns for every subtype, wrap in `try` / `except`, set both limits.
- **SDK vs own loop vs CLI?** SDK to embed Claude Code's agent; own loop to control the loop; CLI for interactive work. Trade-off: a 0.x dependency, less visibility, and a permission model you must learn; with your own loop you write the tools, the loop and every safeguard.

## 8. Architecture and 2.2 mapping

One run (lesson 4 sequence diagram): Program -> `query()` -> SDK -> Claude (model) -> `AssistantMessage` to program -> SDK asks the permission check -> tool runs only if approved (a rejection message if denied) -> `UserMessage` (tool result) to program and back to Claude -> repeat -> `ResultMessage` (subtype, result, cost, turns).

Permission check order (deny wins even in `bypassPermissions` and over a hook "allow"): hooks -> deny rules -> ask rules -> permission mode (`bypassPermissions` / `acceptEdits` may approve; `default` and `dontAsk` pass on) -> allow rules (`allowed_tools`) -> `canUseTool` (`dontAsk`: skipped, call denied; `default` with no callback: denied).

| In 2.2 you wrote | In the SDK |
|---|---|
| `tools` list with `input_schema` | Built-in tools; no schema to write |
| `run_tool` dispatcher | The SDK runs the tool |
| `for _ in range(MAX_TURNS)` | SDK loop, capped by `max_turns` |
| `if response.stop_reason != "tool_use": break` | Loop ends when a response has no tool calls |
| Nothing: any defined tool could run | Permission check before every call |

(The pairing is the content team's own comparison.)

## 9. Links

- Handle approvals and user input: https://code.claude.com/docs/en/agent-sdk/user-input
- Streaming vs single mode: https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
- System prompts: https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts
- Configuration: https://code.claude.com/docs/en/agent-sdk/configuration
- Hosting: https://code.claude.com/docs/en/agent-sdk/hosting
- Secure deployment: https://code.claude.com/docs/en/agent-sdk/secure-deployment
- Troubleshooting: https://code.claude.com/docs/en/agent-sdk/troubleshooting
- Permission modes: https://code.claude.com/docs/en/permission-modes
- Configure permissions: https://code.claude.com/docs/en/agent-sdk/permissions
- How the agent loop works: https://code.claude.com/docs/en/agent-sdk/agent-loop
- Agent SDK quickstart: https://code.claude.com/docs/en/agent-sdk/quickstart
