# 6.2 Quiz — custom tools, MCP servers and hooks inside an SDK agent

17 questions, from easy to hard. Questions 1 to 10 are the original set. Questions 11 to 17 were added in 2026-11 (deepening). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of the first 10, with questions 6 to 10 answered in full sentences, and 5 out of the added 7 (questions 11 to 17). For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the four parts of a custom tool. Which function wraps your tools so that the SDK can use them, and where does the result of that function run?

**2. (easy)** You register a server like this. Give the full name of the tool `find_customer`.

```python
mcp_servers={"crm.prod": crm_server}
```

**3. (easy)** True or false: "Once a server is in `mcp_servers`, Claude can call its tools." Explain.

**4. (easy)** A hook callback receives three arguments. Name them. What does it mean when a `PreToolUse` hook returns `{}`?

**5. (medium)** A colleague wants to stop the agent writing to `secrets.yaml` and registers this. Nothing is ever blocked. Why, and what is the fix?

```python
HookMatcher(matcher="secrets.yaml", hooks=[block_it])
```

**6. (medium)** What is wrong with this handler? Give the correct return value, and say how the handler should report a failure.

```python
@tool("get_stock", "Get the stock level of one product", {"sku": str})
async def get_stock(args):
    level = STOCK[args["sku"]]
    return f"Stock level: {level}"
```

**7. (medium)** Two `PreToolUse` hooks match the same call. One returns `permissionDecision: "allow"`. The other returns `"deny"`. What happens to the call? Give the full priority order, and say what this means for how you write hooks.

**8. (medium)** Your stdio server's path has a typo. Describe what you see when the agent runs. Where do you look to find out, which status values mean trouble, and which one is not a failure by itself?

**9. (hard)** A guard hook raises a `KeyError` on some inputs. With default settings, what happens to the tool call, and how does your program find out? Name two changes you would make.

**10. (hard)** You must build an agent with these rules. For each rule, name the option or mechanism you would use. Then name two mechanisms that look as if they would help with rule (c) but do not, and say why.

- a) The agent can use only your two MCP tools. No built-in tools at all.
- b) Both of your tools run without a permission prompt.
- c) The state-changing tool must be refused when one of its inputs breaks a business rule.
- d) You must know afterwards which calls were requested and which completed.

### Questions added 2026-11 (deepening)

**11. (medium)** A tool is approved by an entry in `allowed_tools`. Claude asks to call it. Does your `can_use_tool` callback run? Name the six steps of the permission order. Where do you put an audit logger that must see this call, and why?

**12. (medium)** A `PreToolUse` hook for `book_leave` returns this. Name two things that are wrong or missing, and give the fix.

```python
return {"hookSpecificOutput": {"hookEventName": "PreToolUse",
                               "updatedInput": {"days": 2.5}}}
```

**13. (medium)** A `PreToolUse` hook returns `{"continue_": False, "stopReason": "Not today"}`. Does the tool call run? What does each of the two keys do? What would you add to make it block?

**14. (hard)** A `Stop` hook returns `{"decision": "block", "reason": "Run the tests."}` every time. Describe what happens, name the field that prevents it, and name the cap the docs give.

**15. (medium)** Your options are `ClaudeAgentOptions(setting_sources=[], skills="all")` and the project has `.claude/skills/security-check/SKILL.md`. The init message's `skills` array is empty. Why? Name two other causes of a missing skill. Then say what `skills=[]` prevents and what it does not.

**16. (hard)** Your agent connects to a remote MCP server that needs OAuth. Init shows `needs-auth`, and the agent carries on with other tools. Does the SDK open a browser? Give the two documented ways to fix it. How should the token reach the config? What would you do when the status is `pending`?

**17. (hard)** An agent has 90 tools from five servers and often picks the wrong one. Another agent has 4 tools. For each, say what you would do about tool search, which environment variable controls it and what its values mean, and how you would rewrite the description `Query Slack`.

---
---

## Answers

**1.** Name, description, input schema and handler. `create_sdk_mcp_server` wraps the tools in a server. That server runs in-process: inside your own Python program, not as a separate process. — Lesson 3.1, 3.2.

**2.** `mcp__crm_prod__find_customer`. The form is `mcp__<server-name>__<tool-name>`. The server name is the key in `mcp_servers`, and characters such as `.` and spaces in the key become `_`. — Lesson 3.4.

**3.** False. MCP tools need explicit permission. Without it Claude can see that the tool is available but cannot call it. You give permission by listing the full name, or a wildcard such as `mcp__crm_prod__*`, in `allowed_tools`. Seeing a tool (availability) and being allowed to call it (permission) are two separate layers. — Lesson 3.5.

**4.** `input_data`, `tool_use_id` and `context`. `input_data` holds `hook_event_name`, `session_id` and `cwd`, and for `PreToolUse` also `tool_name` and `tool_input`. In Python, `context` is reserved. Returning `{}` means "no decision": the normal permission flow then applies. — Lesson 3.8, section 4 step 5.

**5.** A matcher matches the tool name only. It never sees file paths or arguments, so `"secrets.yaml"` matches no tool. Fix: set the matcher to the tools that can write, for example `"Write|Edit"`, and check `tool_input["file_path"]` inside the callback. Also remember that a Bash command could still write the file, so this guard alone does not cover every route. — Lesson 3.7, common mistakes 8 and 11.

**6.** Two faults. First, it returns a plain string. A handler must return a dictionary with `content`, a list of blocks: `{"content": [{"type": "text", "text": f"Stock level: {level}"}]}`. Second, an unknown `sku` raises `KeyError`, and Claude would see only the raw exception message. The handler should catch the failure and return the same shape with `"is_error": True` and a message that says what went wrong and what to try. — Lesson section 4 steps 9 and 10, common mistakes 4 and 5.

**7.** The call is blocked. For permission decisions the most restrictive wins: `deny` over `defer` over `ask` over `allow`. Matching hooks run in parallel, so write each hook to work on its own and never rely on another hook having run first. An `allow` from one hook cannot rescue a call that another hook denies. — Lesson section 4 step 6.

**8.** Nothing dramatic. No exception is raised. The run carries on, and Claude may fall back to built-in tools or say it cannot do the task. You find out from the first message of the run, the `system` message with subtype `init`: read `message.data.get("mcp_servers", [])` and check each status. `"failed"` and `"needs-auth"` mean trouble. `"pending"` is not a failure by itself. The server's tools will also be missing from the `tools` list. — Lesson section 4 steps 1 and 2, common mistake 3.

**9.** A crashed hook does not block by default. The tool call goes ahead, and your program receives an informational message with the tag `hook_callback_failed`, which in Python you read from `SystemMessage.data`. Two changes: (1) fix the function so that every path returns a dictionary and unknown input is handled (use `.get`, and deny what you do not understand); (2) set `on_failure="block"` on the guard's `HookMatcher` so that a failed guard blocks the call. That option needs Python SDK 0.2.177 or later. A third good answer: test the hook directly with fake `input_data`, and have production code watch for the tag. — Lesson section 6, section 7, common mistake 9.

**10.**
- a) `tools=[]`. It removes all built-in tools from Claude's context. MCP tools are not affected by `tools`.
- b) `allowed_tools` with the two full names (`mcp__<key>__<tool>`), or a wildcard for the server.
- c) A `PreToolUse` hook, with a matcher for that tool's name, that reads `tool_input` and returns `permissionDecision: "deny"` with a reason, registered with `on_failure="block"`.
- d) A logging hook on `PreToolUse` and `PostToolUse` (and `PostToolUseFailure`) that writes one line per event. Join request to result on `tool_use_id`. A request line with no matching result line is a call that did not complete.

Mechanisms that do not help with (c), any two of:
- Tool annotations such as `destructiveHint`. They are metadata, not enforcement.
- An async hook output (`{"async_": True, ...}`). Async outputs cannot block or modify anything.
- A matcher alone. It sees the tool name, not the input, so it cannot express a rule about an input.
- `bypassPermissions`. It approves; it does not refuse, and it disables most other safety prompts.
- A per-tool `permission_policy`. It is TypeScript only, and it is "always ask" or "always deny", not a rule about inputs.

— Lesson 3.5, 3.8, section 6, section 7.

### Answers added 2026-11 (deepening)

**11.** No. Calls approved by an allow rule, a mode such as `acceptEdits` or `bypassPermissions`, never reach `can_use_tool`. The order is: 1 hooks, 2 deny rules, 3 ask rules, 4 permission mode, 5 allow rules, 6 the `can_use_tool` callback. Put the audit logger in a `PreToolUse` and `PostToolUse` hook, because hooks run first and run for auto-approved calls too. — Lesson 3.12 and the diagram in section 4.

**12.** First, `updatedInput` replaces the whole tool input, so `employee_id` is lost and the call fails schema validation (`returned updatedInput that failed schema validation`). Fix: copy the other fields, `{**input_data["tool_input"], "days": 2.5}`, and return a new dictionary. Second, there is no `permissionDecision`. That is allowed: the new input then goes through normal permission evaluation. `"allow"` would auto-approve the rewritten call (still subject to deny and ask rules), `"ask"` would show it to the user, and `"defer"` would make the `updatedInput` be ignored. (The placement inside `hookSpecificOutput` is already right.) — Lesson 3.10, mistake 17.

**13.** The call still runs. `continue: False` (Python key `continue_`) stops Claude processing after the hook, and `stopReason` is shown to the user and stays in the conversation so Claude sees it. It does not block a `PreToolUse` call by itself. Add `permissionDecision: "deny"` inside `hookSpecificOutput`, with a `permissionDecisionReason`. — Lesson 3.10, mistake 18.

**14.** Claude is told to continue each time it tries to stop, so it loops. Check `stop_hook_active` (true when Claude is already continuing because of a stop hook) and return `{}` in that case. Claude Code caps this at 8 consecutive continuations; the environment variable `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` overrides the cap. Each extra continuation is a paid turn, so the guard matters even with the cap. Also note that `on_failure="block"` is ignored for `Stop`. — Lesson 3.11, mistake 19.

**15.** `setting_sources=[]` loads no settings sources, so no skills are found; include `"project"` (and `"user"`) to keep them. Other causes, any two: `cwd` is not at or below the directory that holds `.claude/skills/` in the same repository; the skill is not in the `skills` list; the `description` is vague; the skill has `user-invocable: false` (it loads but is not listed); the file is not at `.claude/skills/<name>/SKILL.md`. `skills=[]` stops Claude invoking any skill on its own, and the `Skill` tool rejects unlisted skills. It does not hide the files (Read and Bash can still read them), it does not apply to subagents, and sending `/<name>` still dispatches a user-invocable skill. — Lesson 3.13, mistakes 14 and 16.

**16.** No. The SDK does not open a browser or run an interactive OAuth flow. Fixes: (1) run OAuth in your own application and pass the token in `headers`, for example `{"Authorization": f"Bearer {os.environ['API_TOKEN']}"}`; (2) sign in from an interactive Claude Code session on the same machine before the run. The token comes from an environment variable (or a secret store), never from code, and a short-lived token is better. `pending` is not a failure: servers from `.mcp.json` or plugins often show it at init, and a connected remote server can drop to `pending` while it reconnects (after five failed tries it reports `failed` or `needs-auth`). Poll `get_mcp_status()` on a `ClaudeSDKClient`, raise `MCP_TIMEOUT` for a slow server, and retry by hand with `reconnect_mcp_server()`. — Lesson 3.14, mistakes 23 and 24.

**17.** With 90 tools, keep tool search on (it is the default): 50 tools can use 10 to 20K tokens, and the docs say selection accuracy degrades with more than 30 to 50 tools loaded at once. Each search loads up to five tools. Improve names and descriptions, since matching reads them, and consider one tool per user intent instead of one per endpoint (team advice). With 4 tools, loading upfront is typically faster, so set `ENABLE_TOOL_SEARCH` to `false` (all definitions loaded every turn) or `auto`/`auto:N` (off until deferrable definitions reach 10 percent, or N percent, of the context window). Set it in the `env` option, for example `env={"ENABLE_TOOL_SEARCH": "auto:5"}`. Unset or `true` means on. Rewrite `Query Slack` as `Search Slack messages by keyword, channel, or date range`, and name the tool `search_slack_messages`. — Lesson 3.15.
