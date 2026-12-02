# 6.2 Interview questions — custom tools, MCP servers and hooks in an SDK agent

Nine questions an interviewer may ask for an agent engineering role (questions 6 to 9 were added in 2026-11, deepening, and are written at senior level). They map to JD lines R1 (design and develop agents with the Claude Agent SDK) and R2 (build custom tools that connect agents to internal systems).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my asset desk agent I ..." is stronger than a general statement.

---

## Question 1 — How would you connect an SDK agent to one of our internal systems?

*The interviewer wants to hear options and a choice, not one API call.*

**A strong answer contains**

- Three ways, all through the same `mcp_servers` option: an in-process SDK MCP server for tools written in the agent's own code, a stdio server when you have a command to run, an HTTP server when you have a URL.
- A custom tool has four parts: name, description, input schema, handler. In Python: `@tool`, then `create_sdk_mcp_server`.
- The trade-off. In-process: nothing extra to start, but the tool lives and dies with this one program. A separate server: reusable by other agents and by Claude Code, but it is another process or network hop that can fail or time out at startup.
- Registering is not enough. Each tool needs permission, by its full name `mcp__<key>__<tool>` or a server wildcard, in `allowed_tools`.
- A startup check: read the `init` message and stop on `failed` or `needs-auth`, because a failed server raises no exception.
- Credentials for a stdio server go in its `env` config, filled from the environment, never typed into code.
- An example from your own work: the 5.3 ticket server reused from the SDK agent.

**A common weak answer**

"I'd write a function and give it to the agent." This names no mechanism, no permission step and no failure mode. A second weak answer picks MCP over HTTP for everything without asking who else needs the tool.

---

## Question 2 — The agent has your tool but never calls it. How do you debug that?

**A strong answer contains**

- Start with evidence from the first message of the run. The `init` message lists each server with a status, and the tool names Claude has.
- Split the causes. Server not connected (`failed`, `needs-auth`): check environment variables, that the command is installed, the connection string, the network. Server fine but tool not permitted: the name is missing from `allowed_tools` or is misspelt.
- The naming rule: the middle part is the key in `mcp_servers`, not the server's own name, and `.` and spaces in the key become `_`. Copy names from the printed list.
- Seeing and being allowed are different layers. Without permission Claude sees the tool and cannot call it, and nothing raises.
- Other causes worth one line each: a `PreToolUse` hook that denies (including a settings-file hook loaded by default), and a weak tool description that gives Claude no reason to pick the tool.
- You may see a `ToolSearch` call first. Tool search is on by default and loads schemas on demand. That is normal, not the bug.

**A common weak answer**

"I'd improve the prompt to tell it to use the tool." This guesses before looking. It skips the two checks that take ten seconds: did the server connect, and does the name in `allowed_tools` match a real tool name.

---

## Question 3 — Design the audit logging and one blocking rule for an agent's tool calls.

**A strong answer contains**

- Hooks: callbacks the SDK runs on events. `PreToolUse` for the request, `PostToolUse` for the result, `PostToolUseFailure` for a failed tool.
- The log line: time, event, tool name, `tool_use_id`, and the decision when a call is denied. Join before to after on `tool_use_id`. A request with no result is a call that did not run.
- What stays out of the log: whole tool inputs, because they can hold secrets, personal data or large content. Log chosen safe fields only.
- The logging hook returns `{}`, so logging never changes what the agent may do.
- The blocking rule: a `PreToolUse` hook returning `permissionDecision: "deny"` with a reason written for the model. The matcher picks the tool by name; a rule about an input is checked in the callback from `tool_input`.
- Failure modes thought through: every path returns a dictionary; the guard has `on_failure="block"` so it fails closed; matching hooks run in parallel and the most restrictive decision wins, so each hook works alone.
- How you test it: call the hook function directly with a fake `input_data`. Free and repeatable.
- A production note: watch for the `hook_callback_failed` tag, and remember hooks may not fire when the run hits `max_turns`.

**A common weak answer**

"I'd add a hook that logs the tool input and output to a file." It logs everything, including secrets. It says nothing about joining request to result, about what happens when the hook itself fails, or about how a call gets blocked.

---

## Question 4 — We have a PreToolUse hook that blocks writes to our secrets file. Are we safe?

**A strong answer contains**

- No. A deny hook is a policy layer, not a security boundary.
- Matchers see tool names only. A guard on `Write|Edit` is not consulted for a Bash command that writes the same file. The docs say this about their own example.
- A crashed hook does not block by default. Without `on_failure="block"`, one bug or one unexpected input switches the guard off, and the only sign is an informational message.
- Check what the path test really covers. A test on the exact file name misses near names. You found this in the lab by testing the hook directly.
- What to add: remove tools the agent does not need from context (`tools`, or a bare name in `disallowed_tools`), use permission rules alongside the hook, and guard every tool that can reach the resource.
- How to prove a block: check that the action did not happen (the file is unchanged, the API was not hit). Do not rely on the model's reply.
- Honest scope: stronger isolation, such as a sandbox, is a later layer. Hooks are one layer of several.

**A common weak answer**

"Yes, the hook runs before every tool call, so the write can't happen." This treats the hook as complete coverage. It misses other tools, hook failure, and the difference between "the model said it was blocked" and "the file did not change".

---

## Question 5 — What should a tool do when the system behind it fails, and how do you test tools and hooks without paying for model calls?

**A strong answer contains**

- What happens if you do nothing: an uncaught exception does not stop the agent loop. The server turns it into an error result with the raw exception message, and Claude sees that. Raw text gives the model little to act on, so it may retry blindly.
- What to do: catch the failure in the handler and return the normal result shape with `"is_error": True` and a message you wrote, saying what went wrong and what to do next, including "do not retry" where a retry cannot help.
- The result shape is always a dictionary with `content`, a list of blocks. An empty search is a normal result, not an error.
- Keep secrets, paths and stack traces out of error text. It goes to the model.
- Validate model-written inputs in the handler, and change state only after every check has passed.
- Testing: put the tool logic in plain async functions that the `@tool` handlers call, and call those directly. Hooks are already plain async functions; call them with a fake `input_data`. No model call, so the tests are free and give the same result every time.
- What still needs a real run: that the names and permissions line up, that the server connects, that the hook is registered under the right event. Keep those runs few and check program state afterwards.

**A common weak answer**

"I'd wrap it in try/except and return the error." True but thin: it does not say what shape goes back, what the message should tell the model, or why the raw exception is a problem. On testing, the weak answer is "I run the agent and see if it works", which is slow, costs money and gives a different result each time.

---

## Question 6 — Walk me through how a tool call is authorised in an SDK agent, and where you would put audit, approval and hard denies. (added 2026-11, deepening)

*Senior level: the interviewer wants a layered design and its failure modes, not a list of options.*

**A strong answer contains**

- The six-step order: hooks, deny rules, ask rules, permission mode, allow rules, then the `can_use_tool` callback. Hooks first, callback last.
- What follows: a call approved at an earlier step never reaches the callback, so the callback cannot be the audit point. A `PreToolUse` and `PostToolUse` hook runs for auto-approved calls too. Join before to after on `tool_use_id`.
- Hard denies: removing a tool from context (`tools`, a bare name in `disallowed_tools`) for "never"; permission rules for static yes or no; a `PreToolUse` deny hook, fail-closed, for rules on inputs. A hook `deny` applies even in `bypassPermissions`. A hook `allow` does not skip deny rules.
- Traps: `allowed_tools` does not constrain `bypassPermissions`; `acceptEdits` does not approve MCP tools; `dontAsk` denies and never calls the callback.
- Human approval: `can_use_tool` returning allow (with `updated_input`) or deny (with a message). For a human who may take longer than the process lives, a `PreToolUse` hook returning `defer`, resumed with the same session id; `defer` needs non-interactive mode and is ignored if Claude makes several calls at once.
- Honest limits: a hook is a policy layer, not a security boundary; matchers see tool names only; a crashed hook fails open unless `on_failure="block"`.
- Evidence from your own work, such as the asset desk agent where the allow rule meant the approval callback was never reached.

**A common weak answer**

"I'd use `can_use_tool` for everything and log there." It misses that allowed calls never arrive, so the log is incomplete and the approval is skipped for exactly the calls someone allowed.

---

## Question 7 — The agent has 120 tools across six MCP servers. It picks the wrong tool and the prompts are huge. What do you do? (added 2026-11, deepening)

**A strong answer contains**

- Tool search: on by default, definitions withheld, Claude searches and loads up to five tools at a time. The docs' figures: 50 tools can use 10 to 20K tokens, and selection accuracy degrades with more than 30 to 50 loaded at once. `ENABLE_TOOL_SEARCH` values: unset or `true` (on), `auto` and `auto:N` (off until deferrable definitions reach 10 percent or N percent of the context window), `false` (everything every turn). Set through the `env` option. Falls back to upfront loading on older models.
- Writing for search: matching reads tool names and descriptions, so action-first names and descriptions with the user's keywords (`search_slack_messages`, "Search Slack messages by keyword, channel, or date range"). Optionally a system prompt line that lists the tool categories.
- Design: fewer tools with distinct names, one per user intent and not per endpoint (said to be team advice, with no official number for "too many").
- Limits and silent exclusions: tool or server names over 128 characters in total, invalid property names, invalid 2020-12 schemas, and the cut-offs for descriptions (4,096 characters upfront, 16,384 deferred) and server instructions (4,096).
- A root-level `anyOf`, `oneOf` or `allOf` is flattened, so keep validating the combination in the handler.
- Restricting: `disallowed_tools=["mcp__*"]` and server-scoped allow rules (globs only after the literal `mcp__<server>__` prefix); do not give an agent tools it does not need.
- Measure: print the init `tools` list and compare token use and wrong-tool rate before and after, rather than guessing.

**A common weak answer**

"Switch to a bigger model" or "tell the prompt which tool to use." It ignores that the cost and the confusion come from loading 120 schemas, and that the tool descriptions are the lever.

---

## Question 8 — How would you give an SDK agent your team's procedures as skills, and what stops it going wrong? (added 2026-11, deepening)

**A strong answer contains**

- Skills are files: `.claude/skills/<name>/SKILL.md` with `name` and `description`. The SDK has no code API to register one (unlike subagents with `agents`).
- Discovery by `setting_sources` (default `query()` options load user and project). `setting_sources=[]` loads none. Directories in `add_dirs` count as project. Metadata is read at start-up; the body loads on use. Check the init message's `skills` and `slash_commands`.
- Control: the `skills` option (omitted or `"all"`, a list of exact names, or `[]`); wildcards raise `ValueError` before the session starts; with an explicit `tools` list include `"Skill"`.
- It is not a lock: unlisted skill files stay readable, subagents and `/<name>` dispatch are not restricted. Use permission rules for files.
- Pre-approval with `allowed-tools` frontmatter or `allowed_tools`: it pre-approves, it does not restrict. Ignored under `allowManagedPermissionRulesOnly`.
- Distribution: plugins with `type: "local"` and a path; plugin skills are `plugin:skill`; a missing path is skipped silently, so check `plugin_errors`. Subagents preload skills with `AgentDefinition.skills`.
- Security: a skill is instructions the model follows, so review third-party skills as you would code. Skills served over MCP are not supported in the SDK.
- A failure you have met: a skill that does not load, with the cause found from the init message.

**A common weak answer**

"I'd put the instructions in the system prompt." That misses progressive loading (metadata first, body on use), reuse across agents and Claude Code, and the controls. A second weak answer says that `skills=[...]` secures the files.

---

## Question 9 — You run an unattended agent that talks to a remote, OAuth-protected MCP server. How do you make it reliable and safe? (added 2026-11, deepening)

**A strong answer contains**

- The SDK runs no OAuth flow and opens no browser. Obtain the token outside the agent (your own flow, or a prior interactive sign-in on the same machine) and pass it in `headers`, from an environment variable or secret store, never from code or logs. Prefer short-lived tokens and mask them in output.
- Startup check on the init message: `failed`, `needs-auth` stop the run; `pending` is not failure. Poll `get_mcp_status()` (a `ClaudeSDKClient` method). A `failed` error that starts `Couldn't read the stored credentials` or `A request to MCP server` points at the credential store.
- Reconnects: a connected remote server can drop to `pending`; after five failed attempts it reports `failed`. `reconnect_mcp_server()` retries by hand. A failure raises no exception and the agent carries on with fewer tools, so alert on status.
- Timeouts and sizes: `MCP_TIMEOUT` for connection (30 s default), `MCP_TOOL_TIMEOUT` for call duration, result limits (25,000 tokens, `MAX_MCP_OUTPUT_TOKENS`; 50,000 characters unless `anthropic/maxResultSizeChars`).
- Safety on calls: permissions for named tools, a `PreToolUse` audit hook, and for tools that may repeat safely, a server that sets `idempotentHint` or `readOnlyHint` so a call pending on a closed connection can be retried. A server can set `anthropic/requiresUserInteraction` to force the callback.
- Indirect risk: a tool result is text the model reads and can be steered by; do not give the same agent a fetch tool and private data without validation (allow-list, `https`, address checks).
- State plainly what you could not verify from the docs, such as how prompt arguments are sent from `query()`.

**A common weak answer**

"Put the API token in the config file and retry if it fails." It hard-codes a secret, assumes the SDK will refresh or run OAuth, and has no startup check, so the run silently continues without its tools.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
