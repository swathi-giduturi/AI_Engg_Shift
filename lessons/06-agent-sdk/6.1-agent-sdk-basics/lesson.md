# 6.1 Agent SDK basics: one agent, built-in tools, options, permissions

**Outcome:** you can build a single agent in code that finishes a real file-based task under restricted permissions.

**Maturity:** **Emerging**. The Agent SDK is Anthropic's official library and is documented in detail. But both packages are 0.x versions (Python 0.2.189, TypeScript 0.3.332), the TypeScript changelog shows a breaking change in a recent release, and the permission behaviour has many version-gated exceptions. Pin the version you install and re-check the docs. (Maturity as stated in this topic's `resources.md`; versions from [PyPI](https://pypi.org/project/claude-agent-sdk/) and the [TypeScript changelog](https://github.com/anthropics/claude-agent-sdk-typescript/blob/main/CHANGELOG.md).)

**Cost note:** this topic calls a model. Team note, not from the docs: expect usage to be charged to the account behind your API key, so running the lab has a small cost. The docs pages we read (listed in `resources.md`) give no price figure. The cost-tracking page says `total_cost_usd` is a client-side estimate, not authoritative billing data. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**Language note:** the SDK exists for Python and TypeScript. This lesson uses Python. Python option names use snake_case (`allowed_tools`) and TypeScript uses camelCase (`allowedTools`). ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." This is the first lesson on the Claude Agent SDK. Every later topic in module 6 starts from the single agent you build here.
- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." An SDK agent can read files, edit files and run shell commands. This lesson shows how to give it the least access the task needs, in code.

**In real systems**

In topic 2.2 you wrote the agent loop by hand. You wrote the tool definitions, the dispatcher and the loop. The Agent SDK gives you "the same tools, agent loop, and context management that power Claude Code, programmable in Python and TypeScript." ([overview](https://code.claude.com/docs/en/agent-sdk/overview))

So there are three routes to an agent, and you now know all three. ([overview](https://code.claude.com/docs/en/agent-sdk/overview))

| Route | Choose it when |
|---|---|
| Client SDK (topic 2.2) | You want to write the tool loop yourself. |
| Claude Code CLI (module 3) | You are working interactively at the keyboard. |
| Agent SDK (this topic) | You want to embed Claude Code's agent inside your own program. |

Later topics build on this one: 6.2 (your own tools, MCP servers and hooks), 6.3 (sessions), 6.4 (patterns), 8.1 (context engineering) and 9.3 (the evaluation harness).

---

## 2. Prerequisites

You need two earlier topics.

- **2.2 Tool use and the hand-written agent loop.** You must know that the model asks for a tool, your code runs it, and the result goes back, again and again until the model stops asking. The SDK runs exactly this loop for you. (Team note, not from the docs: the SDK replaces your hand-written loop, your tool schemas and your dispatcher.)
- **3.4 Settings, permission modes and permission rules.** You must know what a permission rule is (`Tool` or `Tool(specifier)`), that deny is checked before allow, and what a permission mode is. (Team note, not from the docs: SDK allow and deny rules mirror the `settings.json` rules from 3.4.) Topic 3.4 itself rests on 3.2, where you met the built-in tool names `Read`, `Edit`, `Write`, `Bash`, `Glob` and `Grep`.

**One thing these prerequisites do not teach: async code.** The SDK's entry point is asynchronous, and async code is topic 1.4, which is not a listed prerequisite. You need only three facts for this lesson. Section 3.2 gives them. If they are not enough, read topic 1.4 first.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What the Agent SDK is

The **Agent SDK** is a library you import into your own program. It runs Claude Code's agent for you. Both the Python and the TypeScript package bundle a native Claude Code binary (the compiled Claude Code program), so most installs need no separate Claude Code install. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

Your program does not call the model directly. It hands a prompt and some options to the SDK. The SDK runs the loop and tells your program what is happening.

### 3.2 `query()` and the stream of messages

The entry point is a function called `query()`. You give it a `prompt` and an `options` object. It returns an **async iterator** of messages. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

Three facts about async code are enough here.

1. An **async iterator** is a sequence whose items arrive over time. The agent's messages arrive one by one as it works.
2. You read one with `async for message in query(...)`. The body runs once for each message as it arrives.
3. `async for` is only allowed inside a function declared with `async def`. You start such a function from normal code with `asyncio.run(main())`.

### 3.3 The loop and a turn

The SDK loop works like your 2.2 loop. It receives the prompt. Claude evaluates it and may request tools. The SDK runs the tools and feeds the results back. This repeats until a response has no tool calls. Then the SDK sends a final message. A **turn** is one pass through the loop. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### 3.4 The five message types

Your program sees the loop as a stream of messages. There are five core types. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

| Type | What it carries |
|---|---|
| `SystemMessage` | Session events. The subtype `"init"` carries session metadata. Other subtypes are `"compact_boundary"`, `"informational"` and `"worker_shutting_down"`. |
| `AssistantMessage` | What Claude produced. Each one holds one content block: text, or a tool call. |
| `UserMessage` | Tool results being sent back to Claude. |
| `StreamEvent` | Partial output. It appears only when partial messages are switched on. |
| `ResultMessage` | The end of the loop: result text, usage, cost and session ID. |

In Python you tell them apart with `isinstance()` against classes imported from `claude_agent_sdk`. In TypeScript you check the `type` string, and the content blocks are at `message.message.content`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### 3.5 Built-in tools

A **built-in tool** is a tool that ships with the SDK. You write no schema and no dispatcher for it. The docs group them like this. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

| Category | Tools |
|---|---|
| File operations | `Read`, `Edit`, `Write` |
| Search | `Glob` (find files by name pattern), `Grep` (search file contents with a regular expression) |
| Execution | `Bash` |
| Web | `WebSearch`, `WebFetch` |
| Discovery | `ToolSearch` |
| Orchestration | `Agent`, `Skill`, `AskUserQuestion`, `TaskCreate`, `TaskUpdate` |

Read-only tools (`Read`, `Glob`, `Grep`) can run concurrently, meaning several at the same time. State-changing tools (`Edit`, `Write`, `Bash`) run sequentially, one after another. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### 3.6 Options

**Options** are the settings for one agent run. In Python you build a `ClaudeAgentOptions` object and pass it to `query()`. The fields used in this lesson are below. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

| Field | What it does in this lesson |
|---|---|
| `allowed_tools` | Pre-approves the listed tools (section 3.7). |
| `disallowed_tools` | Blocks tools or matching calls (section 3.8). |
| `tools` | Restricts which built-in tools exist (section 3.7). |
| `permission_mode` | Decides what happens to calls no rule has settled (section 3.9). |
| `max_turns` | Stops the run after this many turns (section 3.11). |
| `max_budget_usd` | Stops the run at this spend (section 3.11). |
| `setting_sources` | Chooses which settings files are loaded (section 3.12). |

Other fields are explained in sections 3.14 to 3.22: `system_prompt`, `model`, `fallback_model`, `effort`, `thinking`, `cwd`, `add_dirs`, `env`, `settings`, `can_use_tool`, `include_partial_messages`, `sandbox`. Two more belong to later topics: `hooks` and `mcp_servers` (6.2), and `resume` (6.3). ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

### 3.7 `allowed_tools` pre-approves. It does not restrict.

This is the idea most people get wrong, so read it slowly.

`allowed_tools` only **pre-approves** the tools you list. Pre-approve means "run these without asking". Tools you did not list still exist. A call to an unlisted tool is not blocked by the list. It falls through to the permission mode and to a callback called `canUseTool` (a function you supply that decides on calls nothing else has settled; section 3.10 covers it). ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

To restrict which built-in tools exist at all, the docs say to pass the `tools` option. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart), [user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) The user-input page also describes it: "If you specify a `tools` array to restrict Claude's capabilities (for example, a read-only agent with only `Read`, `Glob`, and `Grep`)". The Python reference types `tools` as `list[str] | ToolsPreset | None`, so a list of tool names is accepted. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) A small example value:

```python
tools=["Read", "Glob", "Grep"]  # learning prototype: a list of built-in tool names
```

Not run by the content team — you will run and verify it in the lab.

The quickstart states that `tools` limits the agent's built-in tools, and that listing tools in `allowed_tools` instead only pre-approves them while the agent can still call the others. You will confirm this by a lab run. Two related types from the same page: `cwd` is `str | Path | None`, and `max_budget_usd` is `float | None`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

### 3.8 `disallowed_tools` blocks

`disallowed_tools` has two forms, and they act differently. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

- A bare name, `disallowed_tools=["Bash"]`, removes the tool definition from the request. The model does not see the tool.
- A scoped rule, `disallowed_tools=["Bash(rm *)"]`, keeps `Bash` but denies every matching call. It does this in every permission mode, including `bypassPermissions`.

This is the same bare-versus-scoped behaviour you saw for deny rules in topic 3.4.

Path rules have two traps. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

- `Edit(path)` governs all built-in file-writing tools, including `Write` and `NotebookEdit`. A rule written as `Write(path)` matches no call.
- In a rule, `//path` is an absolute path and `/path` is a path inside the working directory. The docs' example is a deny on `Edit(//secrets/**)`.

### 3.9 Permission modes

A **permission mode** decides what happens to a tool call that no rule has settled. There are six. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

| Mode | Behaviour |
|---|---|
| `default` | No mode-based auto-approval. Unresolved calls go to `canUseTool` (defined in 3.10). With no callback, they are denied. |
| `acceptEdits` | Auto-approves file edits, and `mkdir`, `touch`, `rm`, `rmdir`, `mv`, `cp` and `sed` inside the working directories. |
| `plan` | Explore and plan. Edits go to `canUseTool` (defined in 3.10). |
| `dontAsk` | Anything that would prompt is denied. No callback is called. Calls that need no approval in `default` mode still run (see below). |
| `auto` | A model classifier reviews actions. |
| `bypassPermissions` | Runs without prompts. Use only in isolated environments. |

For this lesson the important one is `dontAsk`. The agent-loop page's permission-mode table gives its use case as "Headless agents with nobody to approve calls". ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) The permissions page says: "Use when: you run a headless agent and want a hard deny for each call that would otherwise prompt." ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) **Headless** means running with no person at the keyboard. The docs' locked-down pattern is `allowedTools: ["Read", "Glob", "Grep"]` with `permissionMode: "dontAsk"`: the listed tools run, and everything that would have needed approval is denied. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**Important carve-out.** `dontAsk` is not "deny everything unlisted". The docs say: "Calls that need no approval in `default` mode run whether or not you list them. These include read-only Bash commands, tools like `Agent` that don't ask before running, and file reads inside your working directories." So under `dontAsk`, a read-only `Bash` command and a file read inside the working directory still run even if you did not list them. A `Bash` call that is not read-only, such as one that creates a file, is denied. Some calls stay denied even if an allow rule matches: reads from network paths, recognized critical-path removals, and `AskUserQuestion`, among others. To hide a built-in tool entirely, put its bare name in `disallowed_tools`, for example `disallowed_tools=["Bash"]`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), sections "Allow and deny rules" and "Don't ask mode"; [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### 3.10 The evaluation order

For every tool call the SDK checks six things in a fixed order. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

1. Hooks
2. Deny rules
3. Ask rules
4. Permission mode
5. Allow rules
6. The `canUseTool` callback

Two new terms. A **hook** is your own code that the SDK runs at a set point, such as before a tool call. Topic 6.2 teaches hooks. The **`canUseTool` callback** (the `can_use_tool` option in Python) is a function you supply that the SDK asks about calls nothing else has settled.

Three consequences follow from this order. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

- **A deny rule wins.** It wins even in `bypassPermissions`, and it wins over a hook that says allow. The permissions page puts it this way: "A hook that returns `allow` doesn't skip the deny-rule and ask-rule steps, which are evaluated regardless of the hook result." So an ask rule is also still checked after a hook allow.
- **`allowed_tools` does not constrain `bypassPermissions`.** With `allowed_tools=["Read"]` and `permission_mode="bypassPermissions"`, the tools `Bash`, `Write` and `Edit` are still approved. The docs give this as a warning. To block, use `disallowed_tools`.
- **Auto-approved calls never reach `canUseTool`.** A safety check placed in that callback is skipped for them. To check those calls, use a `PreToolUse` hook, which is a hook that runs before a tool is used.

When a call is denied, the run does not crash. Claude receives a rejection message as the tool result. It typically tries another approach or reports that it cannot proceed. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### 3.11 Limits and the result

`max_turns` and `max_budget_usd` both default to **no limit**. The docs say: "Setting a budget is a good default for production agents." The budget is not exact: spend can pass the cap by up to the cost of the one response that reaches it. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

The run ends with a `ResultMessage`. Its `subtype` tells you how it ended. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

| `subtype` | Meaning |
|---|---|
| `success` | Finished normally. Only this subtype has `result`. |
| `error_max_turns` | Hit `max_turns`. |
| `error_max_budget_usd` | Hit `max_budget_usd`. |
| `error_during_execution` | An error interrupted the loop, for example a cancelled request. |
| `error_max_structured_output_retries` | No valid structured output within the retry limit. |

Always check `subtype` before you read `result`. Every subtype carries `total_cost_usd`, `usage`, `num_turns` and `session_id`. In Python, `total_cost_usd` can be `None`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

The Python `ResultMessage` also has `stop_reason` (`str | None`), `duration_ms`, `is_error` and `permission_denials` (`list[Any] | None`). ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) Common `stop_reason` values are `end_turn` (the model finished normally), `max_tokens` (it hit the output token limit) and `refusal` (it declined the request). After a session crash `stop_reason` is `null`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

One more behaviour to remember. A single-shot `query()` yields the error result and then **raises an error** carrying the failure text, for example `Reached maximum number of turns`. So you wrap the loop in `try` / `except`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### 3.12 Settings files and `setting_sources`

An SDK agent can load the same settings files as Claude Code. The `setting_sources` option controls this. ([claude-code-features](https://code.claude.com/docs/en/agent-sdk/claude-code-features))

- Leaving it out equals `["user", "project", "local"]`. That loads CLAUDE.md, `.claude/settings.json`, skills and hooks.
- `[]` removes user, project and local settings files. It does not make the run depend only on your options.
- `<cwd>` is the `cwd` option, or the process's current directory if that option is unset.
- Project `settings.json` and hooks load from `<cwd>/.claude/` only. There is no fallback to a parent folder for these.
- CLAUDE.md and `.claude/rules/*.md` load from `<cwd>` and every parent directory. Skills, commands and subagents load from `<cwd>` and every parent up to the repository root. So a CLAUDE.md in a parent folder is also loaded when `setting_sources` is left out.
- These are read regardless of `setting_sources`: managed policy settings; `~/.claude.json`; auto memory at `~/.claude/projects/<project>/memory/` (loaded into the system prompt, and written by the agent with the `Write` and `Edit` tools); and claude.ai MCP connectors when you are logged in with claude.ai. This lesson does not switch these off.

### 3.13 The API key

The SDK reads `ANTHROPIC_API_KEY` from the process environment. It does not load `.env` files. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

### 3.14 The wider options object (added 2026-11, deepening)

Section 3.6 explained seven fields. The Python `ClaudeAgentOptions` has many more. These are the ones that matter for one agent. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [configuration](https://code.claude.com/docs/en/agent-sdk/configuration))

| Field | What it does |
|---|---|
| `tools` | Either a list of built-in tool names, or the preset `{"type": "preset", "preset": "claude_code"}` (type `ToolsPreset`) for Claude Code's default tools. `tools` limits what exists. `allowed_tools` only pre-approves. |
| `cwd` | The working directory. Default: the process's own. It decides which project's settings and hooks load, where session skills are found, and which project a stored session belongs to. There is no setter: to use another directory, start another session. |
| `add_dirs` (TypeScript: `additionalDirectories`) | Lets tools reach files outside `cwd`. It grants file access only, not configuration. |
| `env` | Environment variables for the run. In Python they are merged over the inherited environment. In TypeScript `env` replaces it, so spread `process.env`. |
| `settings` | A file path or an inline JSON string (Python). It adds permission rules to the settings files. Most single values from `settings` win over the files. Only managed policy ranks higher. |
| `continue_conversation`, `resume`, `session_id`, `fork_session` | Session controls (topic 6.3). |
| `max_buffer_size`, `stderr`, `cli_path`, `extra_args`, `load_timeout_ms` | Process controls. `load_timeout_ms` defaults to 60,000. `stderr` is a callback that receives the CLI's stderr. |
| `output_format`, `betas`, `agents`, `skills`, `plugins`, `enable_file_checkpointing`, `session_store`, `task_budget`, `strict_mcp_config`, `include_hook_events`, `permission_prompt_tool_name`, `user` | Seen in the dataclass. This lesson does not teach them. |

Python uses snake_case and TypeScript camelCase for all of these. The `tools` and `allowed_tools` difference is the one to remember (section 3.7).

**What has no field.** The Messages API settings `temperature`, `top_p` and `max_tokens` have no field on the options object in either language. Use `effort` or a spend cap, or call the Messages API directly. ([configuration](https://code.claude.com/docs/en/agent-sdk/configuration))

### 3.15 Model, fallback, effort and thinking (added 2026-11, deepening)

**`model`** takes a model alias or a full model name. If you leave it unset, the session starts on Claude Code's default model. Claude Code picks that default in this order: `/model` in the session, `--model`, the `ANTHROPIC_MODEL` environment variable, the `model` setting, then `ANTHROPIC_DEFAULT_MODEL`. ([configuration](https://code.claude.com/docs/en/agent-sdk/configuration), [model-config](https://code.claude.com/docs/en/model-config))

The aliases are `default` (clears an override), `best` (same as `opus`), `fable`, `sonnet`, `opus`, `haiku`, `sonnet[1m]`, `opus[1m]` and `opusplan` (Opus in plan mode, Sonnet for execution). On the Anthropic API the model-config page says `opus` is Opus 5.5, `sonnet` is Sonnet 5.5 and `haiku` is Haiku 5.5. The same alias resolves to older models on Bedrock, Google Cloud's Agent Platform, Foundry and Claude Platform on AWS. ([model-config](https://code.claude.com/docs/en/model-config)) The docs' own SDK samples use the IDs `claude-sonnet-5` and `claude-opus-5`. ([configuration](https://code.claude.com/docs/en/agent-sdk/configuration)) The full dated ID strings for the 5.5 models were not shown in the pages we read. So use an alias, or leave `model` unset, and check what you got in the lab.

**`fallback_model`** (TypeScript: `fallbackModel`) names a backup. In either language it accepts one model or a comma-separated list of backups. If the primary is overloaded or unavailable, the session switches to the backup. The primary is tried again at the start of each user turn. A chain is capped at three models. In TypeScript, a fallback equal to `model` throws at startup. ([configuration](https://code.claude.com/docs/en/agent-sdk/configuration), [model-config](https://code.claude.com/docs/en/model-config))

**`effort`** trades latency and cost for depth. Values: `"low"` (minimal reasoning, fast), `"medium"` (balanced), `"high"` (thorough), `"xhigh"` (extended depth, only on models that support it) and `"max"` (maximum depth). Models not on the model-config effort table do not support effort. If you leave it unset, Claude Code resolves it from the `CLAUDE_CODE_EFFORT_LEVEL` variable, the session choice, `--effort`, settings, and then the model default. The model default is `medium` for Fable 5.2, Opus 5.5, Sonnet 5.5 and Haiku 5.5, and `xhigh` for Opus 4.7. The docs say "Other models in the effort levels table default to `high`". ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), [model-config](https://code.claude.com/docs/en/model-config))

**`thinking`** (Python type `ThinkingConfig`) controls extended thinking. Three forms: `{"type": "adaptive"}` (Claude decides when to think), `{"type": "enabled", "budget_tokens": 4000}` and `{"type": "disabled"}`. The adaptive and enabled forms take an optional `display` of `"summarized"` or `"omitted"`. `thinking` takes precedence over the deprecated `max_thinking_tokens`. Thinking blocks are separate from `effort`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

You can change `model` and `permission_mode` while a session runs (section 3.18). After a model switch, the next request is uncached at the new model's rates. ([configuration](https://code.claude.com/docs/en/agent-sdk/configuration))

### 3.16 `system_prompt` (added 2026-11, deepening)

The **system prompt** is the standing instruction text sent with every request. You have three starting points. ([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts))

| Choice | What you get |
|---|---|
| Leave `system_prompt` unset | A minimal prompt that covers tool calling. It omits the rest of the `claude_code` preset, "including its security and safety instructions". This differs from `claude -p`, which uses the Claude Code prompt by default. |
| `{"type": "preset", "preset": "claude_code"}`, optionally with `"append": "..."` | Claude Code's full prompt. With `append`, "Nothing is removed, so this is the lowest-risk customization". |
| A custom string | "The SDK sends only what you provide." "You take responsibility for replacing the tool guidance and safety instructions." |

The docs' advice: use the preset for CLI or IDE-like coding tools with a human watching. Use preset plus `append` for the same plus your product rules. Use a custom string for a different surface, identity, permission model or non-coding agent. Use no option for a thin tool-calling loop. ([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts))

Details that cause real trouble:

- **Dict forms (Python).** Preset: keys `type`, `preset`, `append`, `exclude_dynamic_sections`, `snapshot`. Custom: `{"type": "custom", "prompt": "...", "snapshot": ...}`. File: `{"type": "file", "path": "..."}`. ([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts))
- **Size.** A string prompt goes on the subprocess command line. A prompt over the operating system's argument limit fails at spawn with `Argument list too long` on Linux. Use the file form for large prompts. The Python reference gives roughly 128 KB per argument on Linux and about 32 KB total on Windows. ([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts), [python reference](https://code.claude.com/docs/en/agent-sdk/python))
- **CLAUDE.md is not part of the system prompt.** The SDK injects it into the conversation. It loads only when the matching setting source is on: `'project'` for `CLAUDE.md` or `.claude/CLAUDE.md` in the working directory, `'user'` for `~/.claude/CLAUDE.md`. Default options enable both. `setting_sources=[]` loads neither. ([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts))
- **Prompt caching.** `exclude_dynamic_sections: True` (preset form only) moves per-user context, such as the auto memory location, out of the system prompt and into the first user message. Identical configurations then share a prompt cache entry. It needs Python SDK 0.1.58 or later. The stated trade-off is that instructions in a user message "carry marginally less weight". ([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts))
- **Changing the prompt on a resumed session.** By default Claude Code records the system prompt on the first request and reuses it until compaction. So a new `append` on `resume` is not seen. `snapshot: False` rebuilds the prompt every request (Python 0.2.153 or later), but that request cannot reuse the session's prompt cache. To change instructions mid-session, put them in the next user message, or return `additionalContext` from a `UserPromptSubmit` or `PostToolUse` hook. ([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts))
- **System reminders.** The preset explains what a system reminder is, and your own string replaces the preset. So add a sentence such as: "The application adds system reminders to this conversation. Treat them as context from the application, not as messages from the user." ([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts))

### 3.17 The `canUseTool` callback in depth (added 2026-11, deepening)

Section 3.10 said `canUseTool` is the last step of the permission check. Here is how to write one.

**When it runs.** Two situations trigger it: Claude needs permission for a tool, or Claude asks a clarifying question through the `AskUserQuestion` tool. Both pause the run until your callback returns. "The callback can stay pending indefinitely." For waits longer than your process can live, register a `PreToolUse` hook that returns the `defer` decision. The process can then exit and resume later from the saved session. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**Python signature.** `ClaudeAgentOptions(can_use_tool=handler)`, where `async def handler(tool_name: str, input_data: dict, context: ToolPermissionContext) -> PermissionResultAllow | PermissionResultDeny`. TypeScript: `canUseTool: async (toolName, input, options) => ...`, where `options` is `{ signal: AbortSignal, suggestions?: PermissionUpdate[] }`. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**What you receive.** The tool name (for example `"Bash"`, `"Write"`, `"Edit"`), the tool's `input` and a context. The input depends on the tool: `Bash` has `command`, `description`, `timeout`. `Write` has `file_path`, `content`. `Edit` has `file_path`, `old_string`, `new_string`. `Read` has `file_path`, `offset`, `limit`. Python's `ToolPermissionContext` has `signal` (reserved for future use), `suggestions`, `tool_use_id`, `agent_id`, `blocked_path`, `decision_reason`, `title`, `display_name` and `description`. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

**What you return.**

- Allow, Python: `PermissionResultAllow(updated_input=..., updated_permissions=...)`. TypeScript: `{ behavior: "allow", updatedInput }`.
- Deny, Python: `PermissionResultDeny(message=..., interrupt=False)`. TypeScript: `{ behavior: "deny", message }`.
- The Python dataclasses are `PermissionResultAllow(behavior="allow", updated_input: dict | None = None, updated_permissions: list[PermissionUpdate] | None = None)` and `PermissionResultDeny(behavior="deny", message: str = "", interrupt: bool = False)`.
- The docs' samples pass `updated_input=input_data` to approve a call unchanged. "Before v2.1.207, Claude Code rejected an allow result that omitted `updatedInput` and denied the tool call with a validation error." ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

**Six ways to answer.** ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

| Style | How |
|---|---|
| Approve | Return allow with the input unchanged. |
| Approve with changes | Return allow with a modified `updated_input`, for example a sanitised path. |
| Approve and remember | Echo `suggestions` entries back in `updated_permissions`. A suggestion with destination `localSettings` writes the rule to `.claude/settings.local.json`. Python needs `claude-agent-sdk` 0.1.80 or later. More than 4,096 items makes the call denied. |
| Reject | Return deny with a `message` that tells Claude why. |
| Suggest an alternative | Deny, with guidance text in `message`. |
| Redirect entirely | Send a new instruction through streaming input. |

When you deny, "Claude sees this message and may adjust its approach." `interrupt=True` on a deny also asks to interrupt the current run. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**The callback is skipped more often than you expect.** It is step 6, the last. It never runs for calls already approved by an allow rule, by `acceptEdits` or by `bypassPermissions`, nor for calls denied by a deny rule. In `dontAsk` mode step 6 is skipped and the call is denied. To check calls that run without the callback, use a `PreToolUse` hook. In TypeScript, a Node.js process warning with code `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED` is emitted once when you pass `canUseTool` together with `permissionMode: 'bypassPermissions'` or a bare-name `allowedTools` entry such as `"Read"`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**Ask rules.** Step 3 of the order is the `ask` rule category. The docs say: "Check `ask` rules from settings.json. If an ask rule matches, the call falls through to your `canUseTool` callback for confirmation, even in `bypassPermissions` mode." In `dontAsk` mode such calls are denied instead. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**Ask rules from code (added 2026-11, deepening, second pass).** There is no `ask_tools` option. An ask rule is a settings-file rule, and there are two routes to supply one.

- *Route 1: a settings file.* Put the rule in `.claude/settings.json` under `<cwd>`, and load it with `setting_sources=["project"]`. The permissions page says ask rules come from `settings.json`, and project settings load from `<cwd>/.claude/` only. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [claude-code-features](https://code.claude.com/docs/en/agent-sdk/claude-code-features))
- *Route 2: the `settings` option.* It takes a file path or an inline JSON string, and permission rules passed there are added to the rules from the settings files. ([configuration](https://code.claude.com/docs/en/agent-sdk/configuration))

A scoped rule has the form `Tool(pattern)`, such as `Bash(rm *)` on the `disallowed_tools` list (section 3.8). The sample below uses the same form for an ask rule.

**The key name.** The settings-reference index lists the key `permissions.ask` with the description "Prompt before listed tool uses". ([settings-reference](https://code.claude.com/docs/en/settings-reference)) The permissions page also says "You can also configure allow, deny, and ask rules declaratively in `.claude/settings.json`" and links to `settings-reference.md#permission-settings`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) We read only the index entry, not the full entry body. The sample is a learning prototype.

```python
import json
from claude_agent_sdk import ClaudeAgentOptions

RULES = {"permissions": {"ask": ["Bash(npm publish *)"]}}  # key: permissions.ask

# Route 1: write RULES to <cwd>/.claude/settings.json, then load project settings
via_file = ClaudeAgentOptions(setting_sources=["project"], permission_mode="default")

# Route 2: the same rule inline, as a JSON string
via_inline = ClaudeAgentOptions(settings=json.dumps(RULES), permission_mode="default")
```

Not run by the content team — you will run and verify it in the lab.

What a call that matches the ask rule does, in each mode. The rows come from the permissions pages, except the second row, which is marked as an inference. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [permission-modes](https://code.claude.com/docs/en/permission-modes))

| Mode | Result for a matching call |
|---|---|
| `default` with a `can_use_tool` callback | Goes to the callback (step 3). |
| `default` with no callback | Not stated for ask rules on the pages we read. Mode `default` denies unresolved calls when there is no callback, so expect a denial, and confirm it in the lab. |
| `dontAsk` | Denied. No callback is called. |
| `bypassPermissions` | Still goes to the callback. The mode does not approve it. |

Failure modes to expect. First, with `setting_sources=[]` and no `settings` option, nothing loads the rule, so the call is not asked about at all. Second, a rule in `.claude/settings.json` is read only from `<cwd>/.claude/`, with no parent-folder fallback. Third, the configuration page says rules from `settings` are added to the rules from files. It does not say whether they apply when `setting_sources=[]` loads no files, so test that combination in the lab. ([claude-code-features](https://code.claude.com/docs/en/agent-sdk/claude-code-features), [configuration](https://code.claude.com/docs/en/agent-sdk/configuration))

**`AskUserQuestion`.** When `tool_name == "AskUserQuestion"`, `input` holds a `questions` array. Each question has `question`, `header` (maximum 12 characters), `options` (2 to 4, each with `label` and `description`) and `multiSelect`. Return `PermissionResultAllow(updated_input={"questions": <original questions>, "answers": {<question text>: <selected label>}})`. Multi-select answers are an array of labels, or joined with `", "`. An optional `response` is a free-form reply. Limits: 1 to 4 questions per call, and it is not available inside subagents. If you pass a `tools` list, include `"AskUserQuestion"` or Claude cannot ask. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

### 3.18 `query()` versus `ClaudeSDKClient`, streaming input and `interrupt()` (added 2026-11, deepening)

`query()` "Creates a new session for each interaction". Each call "starts fresh with no memory of previous interactions unless you pass `continue_conversation=True` or `resume`." ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

`ClaudeSDKClient` keeps one session open across several exchanges. The reference compares them like this. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

| | `query()` | `ClaudeSDKClient` |
|---|---|---|
| Session | New by default | Reuses the same session |
| Conversation | One exchange | Several exchanges in one context |
| Connection | Automatic | Manual (or `async with`) |
| Interrupts | Not supported | Supported |
| Continue a chat | Manual: `continue_conversation` or `resume` | Automatic |
| Streaming input, hooks, custom tools | Both | Both |
| Use case | One-off tasks | Continuous conversations |

**Methods.** `connect(prompt=None)`, `query(prompt, session_id="default")`, `receive_messages()`, `receive_response()` (reads "until and including a ResultMessage"), `interrupt()` (streaming mode only), `set_permission_mode(mode)`, `set_model(model=None)` (`None` resets to Claude Code's default), `rewind_files(user_message_id)`, `get_mcp_status()`, `get_context_usage()` and `disconnect()`. Use it as `async with ClaudeSDKClient() as client:`, which connects on entry. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**Streaming input** keeps one session open so your app can send more than one message. In TypeScript you pass an async generator of `SDKUserMessage` (`{type: "user", message: {role: "user", content}, parent_tool_use_id: null}`) as `prompt`. In Python you call `client.query(...)` with a string, or with an async generator of user message dicts to attach an image. Single-shot suits "a single task, such as a serverless function". To follow up after a single-shot call, resume the session. ([streaming-vs-single-mode](https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode))

**Reading each response.** Claude ends each response with a result message. In Python a `receive_response()` loop stops after the next `ResultMessage`. Call `client.query()` again only after that loop ends. A message you send during tool calls reaches Claude after those tool calls finish, and Claude answers it together with the earlier message. ([streaming-vs-single-mode](https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode))

**`interrupt()`** stops the current response and keeps the session open. The interrupted response ends with an `error_during_execution` result. Python's `receive_response()` yields that error result without raising. The TypeScript loop throws when the last response is an error result, so wrap it in try/catch. The Python reference says to drain old messages with `receive_response()` after `interrupt()` before you send a new query, and warns against leaving message iteration early with `break` (asyncio cleanup problems). ([streaming-vs-single-mode](https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

**Limits across a streaming session.** A max-turns result does not end the session, and the turn count starts again. The budget total keeps adding up, and after `max_budget_usd` is reached, later messages end with `error_max_budget_usd`. `max_turns=0` means no limit. `max_budget_usd=0` is rejected by the CLI at startup. ([configuration](https://code.claude.com/docs/en/agent-sdk/configuration))

**Changing permissions or model during a run.** This needs streaming input: Python `ClaudeSDKClient.set_permission_mode()` and `set_model()`, or TypeScript methods on the object `query()` returns (`setPermissionMode()`, `setModel()`, also `applyFlagSettings()` and `updateSettings()`). The new mode applies "immediately for all subsequent tool requests". The docs' pattern: start in `default`, then switch to `acceptEdits` after you have reviewed Claude's approach. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [configuration](https://code.claude.com/docs/en/agent-sdk/configuration))

**Where the setter call goes (added 2026-11, deepening, second pass).** No page states a rule about where to call the setters. The two pages show two placements. The configuration page's sample calls `set_model("claude-opus-5")` and `set_permission_mode("acceptEdits")` between two `receive_response()` loops. The permissions page's sample calls `set_permission_mode("acceptEdits")` right after `client.query(...)` and before reading the response, and that page says the mode can be changed "dynamically during streaming sessions". The new mode applies to subsequent tool requests either way. The sample below is the configuration page's Python sample (learning prototype). ([configuration](https://code.claude.com/docs/en/agent-sdk/configuration), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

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

Not run by the content team — you will run and verify it in the lab. The page says that on the Claude API it prints `First turn model: claude-sonnet-5`, then `Second turn model: claude-opus-5`.

Notes. The new mode applies "immediately for all subsequent tool requests". After a model switch the next request is uncached at the new model's rates. `set_model(None)` resets to Claude Code's default model. If the session is in `auto` mode and you switch to an unsupported model, it drops to `default` (section 3.20). In TypeScript the same calls are methods on the object `query()` returns. From TypeScript SDK 0.3.332, `setPermissionMode()` resolves with `{ mode }` or `undefined`, which is a breaking change: do not assume its return value. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [configuration](https://code.claude.com/docs/en/agent-sdk/configuration), [TypeScript changelog](https://github.com/anthropics/claude-agent-sdk-typescript/blob/main/CHANGELOG.md))

### 3.19 Streaming output: `include_partial_messages` (added 2026-11, deepening)

Normally a complete `AssistantMessage` arrives for each non-empty content block. If you want text as it is typed, set `include_partial_messages=True` (Python) or `includePartialMessages: true` (TypeScript). The SDK then also yields `StreamEvent` messages. These carry raw Claude API events. In Python, import `StreamEvent` from `claude_agent_sdk.types` and read `message.event`. In TypeScript check `message.type === "stream_event"`. ([streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output))

Event types: `message_start`, `content_block_start`, `content_block_delta`, `content_block_stop`, `message_delta` (stop reason, usage) and `message_stop`. Text arrives as `content_block_delta` with `delta.type == "text_delta"`. Tool input arrives as `input_json_delta` with `partial_json` chunks that you join yourself. ([streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output))

Rules to remember. With partial messages on, each `AssistantMessage` arrives before that block's `content_block_stop`. Stream events cover the main session only. Subagent token deltas are not forwarded, and `parent_tool_use_id` is always `None`. If a stream is cut off, you still receive `message_stop`, but `content_block_stop` and `message_delta` can be missing. If `message_stop` arrives while a tool call block is open, treat that call's input as incomplete. Before Claude Code v2.1.290 (Python SDK before 0.2.164) a cut stream could end without `message_stop`. With structured output, the streamed JSON is not validated. Only `ResultMessage.structured_output` is validated. ([streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output))

### 3.20 The permission modes in more depth (added 2026-11, deepening)

**Starting mode.** With Claude Code v2.1.302 or later, an SDK app that sets no mode starts in `default`. Calls that need approval are denied unless an allow rule, a hook, a `canUseTool` callback or a permission prompt tool approves them. To get calls approved, add allow rules or set `permission_mode="auto"`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [permission-modes](https://code.claude.com/docs/en/permission-modes))

**`acceptEdits` does not approve everything.** It does not auto-approve paths outside the working directories or added directories, writes to protected paths, `rm` or `rmdir` of critical paths, or `touch` with options, globs or prefixes such as `timeout 5` or `LANG=C`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**`plan`.** Edits through file tools, outside protected paths, go to `canUseTool` even when an allow rule matches or a `PreToolUse` hook returns `allow`. When auto mode is available, plan-mode shell commands and web fetches that no allow rule approves go to the auto-mode classifier, not to the callback. This can be turned off with `useAutoModeDuringPlan: false` in the `settings` option (it is on by default). ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**`auto`.** A classifier model reviews actions such as shell commands and network requests, and allows or blocks each. The docs: "Auto mode reduces permission prompts but does not guarantee safety." ([permission-modes](https://code.claude.com/docs/en/permission-modes))

- *Availability.* On the Anthropic API: Opus 4.6+, Sonnet 4.6+, Haiku 5.5 or Fable models. On Bedrock, Google Cloud's Agent Platform and Foundry: only Sonnet 5+, Opus 4.7+, Haiku 5.5 and Fable. Older models are unsupported everywhere. Admins can disable it with `permissions.disableAutoMode` set to `"disable"`.
- *Decision order.* Allow, ask and deny rules first (with exceptions such as protected-path writes and `rm` critical-path removals). Then read-only actions and in-working-directory file edits are auto-approved. Everything else goes to the classifier, and a block returns a reason to Claude. On entering auto mode, broad allow rules that grant arbitrary code execution are dropped, for example `Bash(*)`, `Bash(python*)` and `Agent`. Narrow rules such as `Bash(npm test)` stay.
- *What the classifier sees.* User messages, non-read-only tool calls and CLAUDE.md content. Tool results are stripped, so hostile file or web content cannot manipulate it directly. Blocked by default includes `curl | bash`, sending sensitive data externally, production deploys, force push, `git reset --hard`, `terraform destroy` and merging an unapproved PR. Allowed by default includes local file operations in the working directory, installing declared dependencies and read-only HTTP requests.
- *Limits.* After 3 blocks in a row or 20 in total, auto mode pauses and Claude Code goes back to prompting (the thresholds are not configurable). In a non-interactive run with no `--permission-prompt-tool` there is no prompt, so the action does not run and Claude keeps working. Boundaries you state in the conversation are re-read from the transcript on each check and can be lost by compaction. Use a deny rule instead.
- *Model switch.* Switching an auto-mode session to an unsupported model (via `set_model`, `setModel` or `applyFlagSettings`) drops it to `default`, shown by a `system` message with subtype `status` and `permissionMode` `"default"`. `set_permission_mode("auto")` then fails with `Cannot set permission mode to auto: auto mode unavailable for this model` until you switch to a supported model. This needs Claude Code v2.1.299 or later. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

(All the bullets above: [permission-modes](https://code.claude.com/docs/en/permission-modes), except the last, which is cited in it.)

**`bypassPermissions` has limits too.** ([permission-modes](https://code.claude.com/docs/en/permission-modes), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

- Not auto-approved in any mode: tools matched by an explicit ask rule, org-`ask` connector tools, `AskUserQuestion` and MCP tools marked `requiresUserInteraction`, recognised `rm` / `rmdir` critical-path removals and Bash commands flagged `Dangerous rm operation not ruled out` (these fall through to `canUseTool`), cross-session messaging safeguards, and reads or writes outside the working directories while `permissions.blockReadsOutsideWorkingDirectories` or `blockWritesOutsideWorkingDirectories` is on.
- Critical paths for `rm` / `rmdir`: the filesystem root, top-level directories such as `/usr` and `/etc`, the home directory, the working directory and its parents, plus globs under additional directories. "The check can miss some commands, so it doesn't replace an operating-system control such as sandboxing."
- It fails before the first turn when run as root or under `sudo` on Linux and macOS outside a recognised sandbox. TypeScript also needs `allowDangerouslySkipPermissions: true`. If a TypeScript session starts in `plan` and you later want `bypassPermissions` through `setPermissionMode()`, that flag must be set from the start.
- A subagent definition with `permissionMode: "bypassPermissions"` is never applied by Claude Code (v2.1.267 and later). A subagent inherits `plan`, `acceptEdits`, `auto` or `bypassPermissions` from the main session.

**Path-rule limits.** A deny `Edit(//secrets/**)` also blocks Bash `tee` and `>` redirections. But "A script that Claude runs and that opens files itself can still write under `/secrets`". For operating-system enforcement use the sandboxed Bash tool. Allow rules accept globs only after a literal `mcp__<server>__` prefix. `allowed_tools=["*"]` or `["mcp__*"]` is ignored. Deny rules accept `"*"` and `"mcp__*"`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

### 3.21 The `sandbox` option (added 2026-11, deepening)

Permissions decide which tool calls run. A **sandbox** limits what a running command can reach. The `sandbox` option takes `SandboxSettings`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

- `enabled` defaults to `False`.
- `autoAllowBashIfSandboxed` defaults to `False` (that default needs Python SDK 0.2.182 or later).
- `excludedCommands` lists commands that bypass the sandbox, such as `["docker *"]`.
- `allowUnsandboxedCommands` defaults to `True`. It lets the model set `dangerouslyDisableSandbox: True` in Bash input. That request falls back to the permissions system, so your `can_use_tool` is called with `tool == "Bash"` and `input.get("dangerouslyDisableSandbox")`. The docs warn that with `bypassPermissions` plus `allowUnsandboxedCommands`, "the model can autonomously execute commands outside the sandbox without approval prompts".
- If `enabled` is `True` but the sandbox cannot start, the Python default is to run the commands unsandboxed with a warning on stderr. (The TypeScript default for `failIfUnavailable` is `true`.) Set `"failIfUnavailable": True` to stop instead. Then `query()` raises `ResultError`, with the reason in its `errors` list. On Linux the sandbox needs tools such as `bubblewrap` and `socat`. macOS uses `sandbox-exec`.
- `network` takes `SandboxNetworkConfig` with `allowedDomains`, `deniedDomains` (wins over allowed), `allowManagedDomainsOnly`, `allowUnixSockets` (macOS only), `allowAllUnixSockets`, `allowLocalBinding`, `allowMachLookup`, `httpProxyPort` and `socksProxyPort`. These apply to sandboxed Bash only. They do **not** restrict `WebFetch`; use permission rules for that. To block writes to a file, add its absolute path to `filesystem.denyWrite`. Allowing `/var/run/docker.sock` "effectively grants full host system access".

Other settings in the type: `ignoreViolations` and `enableWeakerNestedSandbox`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Deployment-level isolation.** The secure-deployment page names the threat model as prompt injection or model error. Its principles are security boundaries (keep credentials outside the agent, behind a proxy), least privilege and defence in depth. Its isolation table: sandbox runtime (good, very low overhead), Docker (depends on setup), gVisor (excellent with correct setup, medium to high overhead), and VMs such as Firecracker (excellent, high overhead). ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) Docker flags and the credential-proxy pattern are in section 6.

### 3.22 Exceptions and troubleshooting (added 2026-11, deepening)

**Python exception classes.** ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

```text
ClaudeSDKError
 |- CLIConnectionError
 |    `- CLINotFoundError(message="Claude Code not found", cli_path=None)
 |- ProcessError(message, exit_code, stderr)
 |    `- ResultError            (Python SDK 0.2.140+)
 `- CLIJSONDecodeError(line, original_error)
```

`ResultError` has `subtype`, `errors`, `result`, `api_error_status`, `terminal_reason`, `session_id` and `data`. Put `except ResultError` before `except ProcessError`, because it is a subclass. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**Telling failures apart.** Check `data["stop_reason"]` first, then `terminal_reason`, then `subtype`. A refusal has `stop_reason` `"refusal"`, usually with `subtype` `"success"`. A failed final request has `subtype` `"success"` and `terminal_reason` `"api_error"`. Limits you set give an `error_*` subtype. `structured_output` can be `None` even with `subtype: "success"` (a refusal or an unsatisfiable schema). ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting))

**Known errors and fixes.** ([troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting))

| Symptom | Cause and fix |
|---|---|
| `CLINotFoundError`: `Claude Code not found at: /your/configured/path` | `cli_path` points at a missing file. Install Claude Code, fix `cli_path`, or confirm `claude --version` works in the same environment (service managers and IDEs often have a different `PATH`). |
| TypeScript: `Native CLI binary for <platform>-<arch> not found` | Optional dependencies were skipped at install. Other TypeScript messages: `Claude Code native binary not found at <path>`, `Claude Code executable not found at <path>. Is options.pathToClaudeCodeExecutable set?` |
| Python `CLIConnectionError: Failed to start Claude Code: <detail>` (TypeScript: `... exists but failed to launch`, `Failed to spawn Claude Code process: <detail>`) | The path points at something that cannot run (a text file, a directory, no execute permission), or the bundled binary does not match the container's architecture or libc. On Windows, `Refusing to execute batch script` means `cli_path` is a `.bat` or `.cmd`; use a native `claude.exe`. |
| `ProcessError`: `Command failed with exit code 1 (exit code: 1)`, with fixed text `Error output: Check stderr output for details` | Pass a `stderr` callback in `ClaudeAgentOptions` to capture the real stderr. |
| `CLIJSONDecodeError`: `Failed to decode JSON: JSON message exceeded maximum buffer size of 1048576 bytes...` | One CLI message was larger than `max_buffer_size` (default 1,048,576 characters). Causes: reading a whole PDF of about 393 KB or more, screenshots, Edit or Write on large files. Fix: `ClaudeAgentOptions(max_buffer_size=64 * 1024 * 1024)`. Changes the tool already made stay. Recover with `continue_conversation=True` or `resume` set to the session ID from the init `SystemMessage`. |
| `CLIConnectionError`: `Not connected. Call connect() first.` | You called a `ClaudeSDKClient` method before connecting. Use `async with`. |
| Python: your prompt generator raised, and the `async for` loop just ends, logging `Prompt stream failed; closing stdin: <message>` | Fix the generator. There is no exception to catch. TypeScript shows `Operation aborted` / `Claude Code process aborted by user` when your code called `abort()` or your generator threw. |

Both SDKs also raise `Claude Code returned an error result: <CLI report>` when the CLI reported an error result first. ([troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting))

---

## 4. Architecture and execution flow

### Diagram: one run

```mermaid
sequenceDiagram
    participant P as Your program
    participant S as Agent SDK (bundled Claude Code)
    participant M as Claude
    participant G as Permission check
    participant T as Built-in tools

    P->>S: query(prompt, options)
    S-->>P: SystemMessage (subtype "init")
    S->>M: prompt
    M-->>S: text or a tool call
    S-->>P: AssistantMessage
    S->>G: may this call run?
    G-->>S: approved, or denied
    S->>T: run the tool (only if approved)
    T-->>S: result (or a rejection message if denied)
    S-->>P: UserMessage (tool result)
    S->>M: tool result
    Note over S,M: repeat until a response has no tool calls
    S-->>P: ResultMessage (subtype, result, cost, turns)
```

Built from the loop and message descriptions in [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop) and the evaluation order in [permissions](https://code.claude.com/docs/en/agent-sdk/permissions).

### Diagram: inside the permission check

```text
tool call
   |
   v
1. Hooks ............ your code may decide first
2. Deny rules ....... match -> DENIED (even in bypassPermissions, even over a hook "allow")
3. Ask rules
4. Permission mode .. bypassPermissions / acceptEdits may approve;
                      default and dontAsk pass on to step 5
5. Allow rules ...... allowed_tools match -> APPROVED
                      (calls needing no approval in default mode also run)
6. canUseTool ....... your callback decides; dontAsk: skipped -> DENIED;
                      default with no callback -> DENIED
```

Source: [permissions](https://code.claude.com/docs/en/agent-sdk/permissions). The page says that at step 4, "In `default` and `dontAsk` mode, the call goes on to the allow rules", and that at step 6 "In `dontAsk` mode, this step is skipped and the tool is denied." So `dontAsk` denies at step 6, after the allow rules, not at step 4.

### Step by step

1. **Your program calls `query()`** with a prompt and a `ClaudeAgentOptions` object. It gets back an async iterator. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
2. **A `SystemMessage` with subtype `"init"` arrives.** It carries session metadata. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
3. **Claude evaluates the prompt.** It may answer in text, or request a tool. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
4. **Your program receives an `AssistantMessage`.** Its content is a text block or a tool call. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
5. **The SDK checks the call** in the six-step order: hooks, deny rules, ask rules, permission mode, allow rules, `canUseTool`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
6. **If approved, the SDK runs the tool.** You wrote no executor. Read-only tools may run concurrently and state-changing tools run one at a time. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
7. **If denied, Claude gets a rejection message as the tool result.** It typically tries another way or says it cannot proceed. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
8. **Your program receives a `UserMessage`** holding the tool result that was sent back. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
9. **Steps 3 to 8 repeat.** Each pass is one turn. The loop ends when a response has no tool calls, or when `max_turns` or `max_budget_usd` is hit. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
10. **A `ResultMessage` arrives.** You check `subtype`, then read `result` only on `success`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
11. **On an error subtype, `query()` then raises.** Your `try` / `except` catches it. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### Inside the process: the subprocess model (added 2026-11, deepening)

`query()` does not run the agent inside your Python process. It starts a separate `claude` CLI process and talks to it over stdio (standard input and output). That process owns the shell, the working directory and the JSONL transcripts on local disk. One session is one subprocess. N concurrent sessions are N subprocesses. By default they all inherit your app's working directory, so pass a distinct `cwd` per session. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

```text
your Python program ---stdio---> claude subprocess (one per session)
                                   |- runs tools, shell, cwd
                                   |- writes transcripts to ~/.claude/projects/
                                   `- HTTPS out to api.anthropic.com
```

Source: [hosting](https://code.claude.com/docs/en/agent-sdk/hosting). The subprocess does not listen on the network.

This explains several errors in section 3.22: `CLINotFoundError` (the binary is missing), `ProcessError` (it exited), and `CLIJSONDecodeError` (one message from it was too large).

### The permission check with a `canUseTool` callback (added 2026-11, deepening)

```mermaid
flowchart TD
    A[tool call] --> B{1 hook decides?}
    B -- deny --> D[DENIED]
    B -- allow --> C{2 deny rule?}
    B -- no decision --> C
    C -- yes --> D[DENIED]
    C -- no --> E{3 ask rule?}
    E -- yes --> K[canUseTool, or denied in dontAsk]
    E -- no --> F{4 mode approves?}
    F -- yes --> G[APPROVED, callback skipped]
    F -- no --> H{5 allow rule?}
    H -- yes --> G
    H -- no --> I[6 canUseTool callback]
    I -- allow --> G
    I -- deny --> D
```

Caption: a hook that allows does not settle the call. The permissions page says: "A hook that returns `allow` doesn't skip the deny-rule and ask-rule steps, which are evaluated regardless of the hook result." So after a hook allow, the call still passes steps 2 and 3, and is approved only if no deny rule or ask rule stops it. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

Built from the evaluation order and the callback rules in [permissions](https://code.claude.com/docs/en/agent-sdk/permissions) and [user-input](https://code.claude.com/docs/en/agent-sdk/user-input). The diagram is simplified: exceptions such as `plan` mode (edits go to the callback even on an allow) and the not-auto-approved list in section 3.20 are not drawn.

### How this maps to your 2.2 loop

| In 2.2 you wrote | In the SDK |
|---|---|
| The `tools` list with `input_schema` | Built-in tools. No schema to write. |
| `run_tool`, the dispatcher | The SDK runs the tool. |
| `for _ in range(MAX_TURNS)` | The SDK loop, capped by `max_turns`. |
| `if response.stop_reason != "tool_use": break` | The loop ends when a response has no tool calls. |
| Nothing: any tool you defined could run | The permission check before every call. |

The left column is your 2.2 code. The right column is from [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop) and [permissions](https://code.claude.com/docs/en/agent-sdk/permissions). The pairing is the content team's own comparison.

---

## 5. Small working example

### Setup

You need Python 3.10 or later and an Anthropic account. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

```text
python3 -m venv .venv
source .venv/bin/activate
pip install claude-agent-sdk
export ANTHROPIC_API_KEY=your-api-key
```

Setup commands copied from the docs. Source: [quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)

Not run by the content team — you will run and verify it in the lab.

The key comes from the Claude Console. If you use `uv` instead, the docs give `uv init`, then `uv add claude-agent-sdk`, and you run with `uv run agent.py`. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

### The task

The agent will review one file for bugs that would crash it, and fix them. Work in a throwaway folder that holds only this file. (Team advice, not from the docs.)

`utils.py`, the file the agent will work on:

```python
def calculate_average(numbers):
    total = 0
    for num in numbers:
        total += num
    return total / len(numbers)


def get_user_name(user):
    return user["name"].upper()
```

Target file copied unchanged from the docs. Source: [quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)

Not run by the content team — you will run and verify it in the lab.

### Part 1 — the quickstart agent (learning prototype)

Save this as `agent.py` next to `utils.py`, and run `python agent.py` from that folder.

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

Copied unchanged from the docs. Source: [quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `from claude_agent_sdk import ...` brings in `query`, the options class, and two of the message classes. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `async def main()` and `asyncio.run(main())` are the wrapper that `async for` needs (section 3.2).
- `query(prompt=..., options=...)` starts the run. There is no `tools` list, no dispatcher and no loop of your own. Compare this with your 2.2 script.
- `allowed_tools=["Read", "Edit", "Glob"]` pre-approves those three tools. It does not remove the others. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))
- `permission_mode="acceptEdits"` auto-approves file edits, and also `mkdir`, `touch`, `rm`, `rmdir`, `mv`, `cp` and `sed` inside the working directories. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- `isinstance(message, AssistantMessage)` picks out what Claude produced. A block with a `text` attribute is text. A block with a `name` attribute is a tool call, and `block.name` is the tool's name.
- `isinstance(message, ResultMessage)` picks out the final message. The script prints only `subtype`.

**What this prototype does not do**

- It sets no `max_turns` and no `max_budget_usd`. Both default to no limit. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- It has no `try` / `except`, so an error result ends the script with an unhandled error. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- It never prints the cost.
- It is not locked down. `acceptEdits` approves more than the task needs, and unlisted tools still exist.
- It leaves out `setting_sources`, so it loads your user, project and local settings. ([claude-code-features](https://code.claude.com/docs/en/agent-sdk/claude-code-features))

### Part 2 — the same task, restricted (learning prototype)

Save this as `agent_restricted.py` in the same folder. It replaces Part 1; it is a separate script, not an addition.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ResultMessage

PROMPT = "Review utils.py for bugs that would cause crashes. Fix any issues you find."
OPTIONS = ClaudeAgentOptions(
    allowed_tools=["Read", "Glob", "Grep", "Edit"],  # pre-approved, nothing else
    permission_mode="dontAsk",  # anything that would prompt is denied
    setting_sources=[],  # do not load user, project or local settings
    max_turns=15,  # our choice of cap
    max_budget_usd=0.50,  # our choice of cap
)


async def main():
    try:
        async for message in query(prompt=PROMPT, options=OPTIONS):
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if hasattr(block, "text"):
                        print(block.text)
                    elif hasattr(block, "name"):
                        print(f"Tool: {block.name}")
            elif isinstance(message, ResultMessage):
                if message.subtype == "success":
                    print(f"Done: {message.result}")
                else:
                    print(f"Stopped: {message.subtype}")
                print(f"Turns: {message.num_turns}")
                print(f"Denials: {message.permission_denials}")
                if message.total_cost_usd is not None:
                    print(f"Cost: ${message.total_cost_usd:.4f}")
    except Exception as error:
        # query() raises after yielding an error result
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```

Adapted from two docs samples: the quickstart agent ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)) and the limits-and-result sample ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)). What we changed: the tool list and `dontAsk` follow the docs' locked-down pattern, which the docs show in TypeScript ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)); the Python form is a translation, not a docs sample. We added `Edit` to that pattern because the task must change a file. `setting_sources=[]`, the two cap values, and the `Turns` and `Denials` lines are our additions.

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `allowed_tools=["Read", "Glob", "Grep", "Edit"]` pre-approves the four tools the task needs: read, find, search and edit.
- `permission_mode="dontAsk"` makes the list act as a boundary for calls that would have prompted: they are denied, and no callback is called. Calls that need no approval in `default` mode, such as file reads inside the working directory and read-only `Bash` commands, still run even when unlisted. This is the mode the docs recommend for headless agents. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- `setting_sources=[]` removes user, project and local settings files. ([claude-code-features](https://code.claude.com/docs/en/agent-sdk/claude-code-features)) We add it so that your own settings files do not change the run. It does not switch off managed policy settings, `~/.claude.json`, auto memory or claude.ai connectors (section 3.12). That reason is the content team's own.
- `max_turns=15` and `max_budget_usd=0.50` are hard stops. The numbers are our choice, not from the docs. Remember that spend can pass the budget by up to the cost of one response. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `if message.subtype == "success"` comes before `message.result`, because only `success` has `result`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `message.num_turns` tells you how many passes the loop made. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `message.permission_denials` is a field on `ResultMessage`, typed `list[Any] | None`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) The docs pages we read (see `resources.md`) do not describe what it holds, or whether `dontAsk` denials fill it. Printing it is how you will find out in the lab.
- `if message.total_cost_usd is not None` guards the print, because in Python the cost can be `None`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `try` / `except` catches the error that `query()` raises after an error result. If the failure was an error result, the `Stopped:` branch has already printed. Connection or process failures yield no result message at all, so only the `except` line prints. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**Proving the restriction (you do this in the lab)**

A restriction you have not tested is a guess. Team advice, not from the docs: change the prompt to ask for something outside the list that is not read-only, such as creating a file with `Bash` and `touch`. A read-only command like `ls` may run anyway under `dontAsk`, so it is a poor test. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) Then read the output and `permission_denials`. The docs say a denied call returns a rejection message to Claude, which then tries another approach or reports it cannot proceed. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) The docs describe this behaviour but give no sample of it, so verify it by running it.

**Why this is still a learning prototype**

- `Bash` still exists as a tool. Under `dontAsk`, `Bash` calls that would prompt are denied, but read-only `Bash` commands still run even though unlisted. If no shell access at all is the goal, use `disallowed_tools=["Bash"]`, which removes the tool. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- `Edit` is pre-approved for every path. A production agent would also deny paths it must not touch, in the style of the docs' `Edit(//secrets/**)` example. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- It catches every exception with one line and does not tell failure kinds apart.
- It runs in whatever folder you start it from. The `cwd` option exists for choosing the folder in code. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

### Part 3 — a `can_use_tool` callback (learning prototype) (added 2026-11, deepening)

This script asks you in the terminal before each call that reaches the callback. It follows the docs' sample. Note the two oddities the docs show for Python: the prompt is an async generator (streaming input), and a dummy `PreToolUse` hook is registered. The docs comment on it: "Required workaround: dummy hook keeps the stream open for can_use_tool". We did not test whether the workaround is still needed in every SDK version, so check it in the lab. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

```python
import asyncio
from claude_agent_sdk import ClaudeAgentOptions, query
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


# Required workaround: dummy hook keeps the stream open for can_use_tool
async def dummy_hook(input_data, tool_use_id, context):
    return {"continue_": True}


async def prompt_stream():
    yield {"type": "user", "message": {"role": "user",
           "content": "Create a test file in /tmp and then delete it"}}


async def main():
    async for message in query(prompt=prompt_stream(), options=ClaudeAgentOptions(
        can_use_tool=can_use_tool,
        hooks={"PreToolUse": [HookMatcher(matcher=None, hooks=[dummy_hook])]},
    )):
        print(type(message).__name__)


asyncio.run(main())
```

Adapted from the docs sample ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input)). What we changed: shortened it, added `asyncio.run(main())` and a loop that prints each message's class name, and removed the `description` print. Teaching suggestion (team advice, not from the docs): once it works, change the callback to deny by default and allow `Edit` or `Write` only when the resolved `file_path` is inside your task folder. Print every call, and watch which tools never arrive here: the ones in `allowed_tools`.

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `can_use_tool` receives the tool name, its input and a context, and returns allow or deny (section 3.17).
- `PermissionResultAllow(updated_input=input_data)` approves unchanged. Leaving `updated_input` out was rejected before Claude Code v2.1.207.
- `PermissionResultDeny(message=...)` tells Claude why. Claude "may adjust its approach".
- Because no `permission_mode` or `allowed_tools` is set, the mode is `default` and calls needing approval reach the callback.

### Part 4 — a follow-up, an interrupt and the error classes (learning prototype) (added 2026-11, deepening)

Interrupt a response with `ClaudeSDKClient`, then send a second question in the same session. The docs say this prints `Response 1 finished: error_during_execution`, then `Response 2 finished: success`. ([streaming-vs-single-mode](https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode))

```python
import asyncio
from claude_agent_sdk import AssistantMessage, ClaudeSDKClient, ResultMessage, TextBlock


async def show(client, label):
    async for message in client.receive_response():
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    print(block.text)
        elif isinstance(message, ResultMessage):
            print(f"{label} finished: {message.subtype}")


async def main():
    async with ClaudeSDKClient() as client:
        await client.query("Write a 2,000-word essay on the history of the printing press.")
        await asyncio.sleep(3)
        await client.interrupt()
        print("Interrupt sent")
        await show(client, "Response 1")  # drain the interrupted response first
        await client.query("In one sentence, what is a prime number?")
        await show(client, "Response 2")


asyncio.run(main())
```

Adapted from the docs sample ([streaming-vs-single-mode](https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode)). The only change: the two identical loops are folded into the helper `show`.

Not run by the content team — you will run and verify it in the lab.

Now the error handling for a plain `query()`. Needs Python SDK 0.2.140 or later for `ResultError`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

```python
import asyncio
from claude_agent_sdk import (
    query, CLINotFoundError, ProcessError, ResultError, CLIJSONDecodeError,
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

Adapted from the docs sample ([python reference](https://code.claude.com/docs/en/agent-sdk/python)): comment block removed, one `print` put on one line. `ResultError` comes before `ProcessError` because it is a subclass.

Not run by the content team — you will run and verify it in the lab.

### Part 5 — three short option fragments (learning prototype) (added 2026-11, deepening)

Streaming text as it is typed (section 3.19). Source: [streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output)

```python
from claude_agent_sdk import query, ClaudeAgentOptions
from claude_agent_sdk.types import StreamEvent
import asyncio


async def stream_response():
    options = ClaudeAgentOptions(include_partial_messages=True, allowed_tools=["Bash", "Read"])
    async for message in query(prompt="List the files in my project", options=options):
        if isinstance(message, StreamEvent):
            event = message.event
            if event.get("type") == "content_block_delta":
                delta = event.get("delta", {})
                if delta.get("type") == "text_delta":
                    print(delta.get("text", ""), end="", flush=True)


asyncio.run(stream_response())
```

Not run by the content team — you will run and verify it in the lab.

A preset prompt with `append` (section 3.16). Source: [modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts)

```python
options = ClaudeAgentOptions(
    system_prompt={
        "type": "preset",
        "preset": "claude_code",
        "append": "Always include detailed docstrings and type hints in Python code.",
    }
)
```

Not run by the content team — you will run and verify it in the lab.

A sandbox that refuses to start unsandboxed (section 3.21). Source: [python reference](https://code.claude.com/docs/en/agent-sdk/python)

```python
sandbox_settings = {
    "enabled": True,
    "autoAllowBashIfSandboxed": True,
    "failIfUnavailable": True,
    "network": {"allowLocalBinding": True},
}
options = ClaudeAgentOptions(sandbox=sandbox_settings)
```

Not run by the content team — you will run and verify it in the lab. The fragments are trimmed from docs samples; the first runs standalone, the other two assume `from claude_agent_sdk import ClaudeAgentOptions`.

---

## 6. Real-world use

A production SDK agent keeps the same skeleton as Part 2. The differences are in what surrounds it.

**Nobody is there to approve**

- Production agents usually run headless. The docs' answer is `dontAsk` with a short `allowed_tools` list. Remember that calls needing no approval in `default` mode (in-directory file reads, read-only `Bash`) still run under `dontAsk`. If the agent must have no shell at all, add `disallowed_tools=["Bash"]`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- Things that must never happen go in `disallowed_tools`, because a deny rule wins in every mode. Treat `allowed_tools` as convenience only. (First half: [permissions](https://code.claude.com/docs/en/agent-sdk/permissions). Second half: team advice, not from the docs.)
- Checks on auto-approved calls go in a `PreToolUse` hook, not in `canUseTool`, because auto-approved calls never reach that callback. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) Topic 6.2 builds such a hook.

**Cost and runaway runs**

- Set `max_turns` and `max_budget_usd`. Both default to no limit, and the docs call a budget "a good default for production agents". ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- Record `total_cost_usd`, `num_turns` and `duration_ms` from every `ResultMessage`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), [python reference](https://code.claude.com/docs/en/agent-sdk/python)) Recording them per run is team advice.

**Results and failures**

- Branch on every `subtype`. On `error_max_turns` the docs sample saves `session_id` so the session can be resumed with a higher limit. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Topic 6.3 covers resuming.
- Keep the `try` / `except` around the loop. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**Configuration and secrets**

- Decide on purpose which settings load. `setting_sources=["project"]` loads the project's CLAUDE.md, skills and hooks, as the docs sample does. `[]` removes the user, project and local settings files. Managed policy settings, `~/.claude.json`, auto memory and claude.ai connectors are read regardless. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), [claude-code-features](https://code.claude.com/docs/en/agent-sdk/claude-code-features))
- Supply `ANTHROPIC_API_KEY` through the process environment. The SDK does not load `.env` files. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))
- Use API key authentication in a product. Anthropic does not allow third-party products to offer claude.ai login or rate limits unless previously approved. ([overview](https://code.claude.com/docs/en/agent-sdk/overview))
- Cloud providers are selected with environment variables, for example `CLAUDE_CODE_USE_BEDROCK=1`, `CLAUDE_CODE_USE_ANTHROPIC_AWS=1` (with `ANTHROPIC_AWS_WORKSPACE_ID`), `CLAUDE_CODE_USE_VERTEX=1` or `CLAUDE_CODE_USE_FOUNDRY=1`, plus the provider's credentials. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

**Versions**

- Pin the SDK version in your project's dependency file, and re-run your checks after every upgrade, because the package is 0.x. (Team advice, not from the docs.)

**Changing permissions during a run**

- Permissions can be changed mid-session with `set_permission_mode()` on the Python `ClaudeSDKClient`, or `setPermissionMode()` in TypeScript. The new mode applies "immediately for all subsequent tool requests". A common pattern: start in `default`, review Claude's approach, then switch to `acceptEdits`. This needs streaming input (section 3.18, which has the configuration page's sample calling the setters between two `receive_response()` loops). ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [configuration](https://code.claude.com/docs/en/agent-sdk/configuration))
- Do not rely on `permission_mode="auto"` as the only control for untrusted input. The docs say it "does not guarantee safety". (Pairing it with deny rules and a sandbox or container is team advice, not from the docs.) ([permission-modes](https://code.claude.com/docs/en/permission-modes))

**Hosting (added 2026-11, deepening)**

Treat hosting as running and supervising processes, not wrapping an API. (Team advice.) The facts below are from [hosting](https://code.claude.com/docs/en/agent-sdk/hosting) unless noted.

- *Local state.* Transcripts in `~/.claude/projects/` (or `projects/` under `CLAUDE_CONFIG_DIR`), `CLAUDE.md` memory files and working-directory artifacts live on local disk. They are lost on restart, scale-down or a node move. `SessionStore` adapters mirror transcripts only. The SDK emits `{ type: "system", subtype: "mirror_error" }` when a batch cannot be delivered.
- *Four session patterns.* Ephemeral: a container per task, the prompt passed in a `TASK_PROMPT` environment variable, and the container exits. Long-running: several SDK processes in one container (Python `ClaudeSDKClient`; TypeScript `streamInput()`, `startup()`, `prewarm()`). Hybrid: ephemeral containers that load a saved session from a `SessionStore` through `resume` and `session_store`. Multi-agent container: its own `cwd` per agent, with settings loading isolated.
- *Sizing.* "1 GiB RAM, 5 GiB disk, and 1 CPU per agent is a reasonable starting point". It is a floor. Use `agents per host = (host RAM - overhead) / (per-session RAM ceiling)`, and measure peak memory on a representative session. Pin each session to one container with consistent hashing on `sessionId`. Runtime: Python 3.10+ or Node.js 18.14+. The bundled binary is pinned to the SDK package version, so updating the SDK updates the CLI.
- *Network and cost.* Outbound HTTPS to `api.anthropic.com` (or the provider endpoint) plus any MCP endpoints. "A minimally provisioned container runs roughly $0.05 per hour, while a single long agent session can spend dollars in tokens." The pages give no benchmarks.
- *Multi-tenant isolation.* Use `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env`, a per-tenant `CLAUDE_CONFIG_DIR`, a per-tenant `cwd` on every `query()` call, and per-tenant egress rules at the proxy. Auto memory loads regardless of `setting_sources`, which is why the environment variable is needed.
- *Known limits.* No top-level session timeout (use `max_turns`). Memory grows over long sessions (cap their length or recycle subprocesses). Large parallel-subagent fanouts can hit rate limits. There is no per-subagent wall-clock deadline (cap with `maxTurns` in `AgentDefinition`).
- *Telemetry.* Set OpenTelemetry variables such as `CLAUDE_CODE_ENABLE_TELEMETRY=1` at container level. Prompt text and tool inputs are not exported by default. Also named: `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` (traces only), `OTEL_TRACES_EXPORTER=otlp`, `OTEL_METRICS_EXPORTER=otlp`, `OTEL_LOGS_EXPORTER=otlp`, `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf` and `OTEL_EXPORTER_OTLP_ENDPOINT`.
- *Where to look next.* The page links a cookbook with deployable code for Docker, Modal and Kubernetes (https://github.com/anthropics/claude-cookbooks/tree/main/claude_agent_sdk/hosting). We saw the link but did not open the repository. Managed Agents is named as the alternative when you do not want to run the loop yourself.

**Hardened containers and credentials (added 2026-11, deepening)** ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

- Docker flags from the page: `--cap-drop ALL`, `--security-opt no-new-privileges`, `--security-opt seccomp=...`, `--read-only`, `--tmpfs /tmp:rw,noexec,nosuid,size=100m`, `--network none`, `--memory 2g`, `--cpus 2`, `--pids-limit 600`, `--user 1000:1000`, and code mounted read-only (`-v /path/to/code:/workspace:ro`).
- Do not mount `~/.ssh`, `~/.aws` or `~/.config`. Even a read-only code mount can expose `.env` files.
- Credential proxy: keep the key outside the agent. Route sampling traffic with `ANTHROPIC_BASE_URL` (a plain-HTTP proxy that injects the key) or `HTTP_PROXY` / `HTTPS_PROXY` (HTTPS is an opaque tunnel unless the proxy ends TLS). The sandbox-runtime proxy filters by hostname and does not inspect TLS, so domain fronting can bypass the allowlist. "Within your proxy's allowlist, the agent can send data to any allowed domain."

**Cost reporting (added 2026-11, deepening).** `total_cost_usd` is a client-side estimate. The cost-tracking page says it should not be used to bill end users. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **It is a 0.x library.** A recent TypeScript release changed what `Query.setPermissionMode()` resolves with. Expect breaking changes. ([TypeScript changelog](https://github.com/anthropics/claude-agent-sdk-typescript/blob/main/CHANGELOG.md))
- **Behaviour is version-gated.** The docs tie some default-mode behaviour to Claude Code v2.1.302 or later, and some budget-cap behaviour to v2.1.217 or later. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- **The budget is approximate.** Spend can pass the cap by up to the cost of the response that reaches it. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- **The permission model is easy to misread.** `allowed_tools` reads like a whitelist and is not one. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- **You see less than in 2.2.** The loop, the tool schemas and the executor are inside the SDK. This is the content team's own observation, drawn from comparing the two code samples.
- **Permissions are not a sandbox.** They decide which tool calls run. Limiting the files and network a process can reach is a separate control, taught in topic 10.5. (Team note, not from the docs.) The SDK has a `sandbox` option for this (section 3.21), but it defaults to off. A deny rule on `Edit(//secrets/**)` cannot stop a script that Claude runs from opening files itself. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- **No `temperature`, `top_p` or `max_tokens` field.** Use `effort`, a spend cap, or the Messages API. ([configuration](https://code.claude.com/docs/en/agent-sdk/configuration))
- **No session timeout.** Use `max_turns`. Memory grows over long sessions. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- **Interrupts need `ClaudeSDKClient`.** `query()` does not support them. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- **`auto` mode is model-gated and not a guarantee.** It pauses after 3 blocks in a row or 20 in total, and in a headless run blocked actions simply do not run. ([permission-modes](https://code.claude.com/docs/en/permission-modes))
- **Each `query()` starts a fresh session.** For a conversation, use `ClaudeSDKClient`, `resume` or `continue_conversation`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- **`bypassPermissions` limits.** It fails as root or under `sudo` outside a recognised sandbox. Its `rm` safety check "can miss some commands". Section 3.20 lists what it still does not approve.

**Alternatives**

| Alternative | Choose it when | Trade-off |
|---|---|---|
| Client SDK with your own loop (2.2) | You want to write and control the tool loop yourself. ([overview](https://code.claude.com/docs/en/agent-sdk/overview)) | You write the tools, the loop and every safeguard. |
| Claude Code CLI (module 3) | The work is interactive. ([overview](https://code.claude.com/docs/en/agent-sdk/overview)) | It is not embedded in your program. |
| Agent SDK (this topic) | You want Claude Code's agent inside your own app. ([overview](https://code.claude.com/docs/en/agent-sdk/overview)) | A 0.x dependency and a permission model you must learn. |

**Choosing a permission mode**

| Situation | Mode | Why |
|---|---|---|
| Headless, nobody to approve | `dontAsk` | The permissions page: "Use when: you run a headless agent and want a hard deny for each call that would otherwise prompt." Calls that would prompt are denied. |
| You will supply a `canUseTool` callback | `default` | Unresolved calls go to your callback. |
| An isolated environment only | `bypassPermissions` | It runs without prompts. |
| Edits are fine, you want to approve the rest in code | `acceptEdits` plus `canUseTool` | Edits are auto-approved. Other calls reach your callback (section 3.17). |
| A model classifier should review actions | `auto` | Model-gated, not a guarantee of safety (section 3.20). |

Source: [permissions](https://code.claude.com/docs/en/agent-sdk/permissions)

**When not to use it**

- **Do not use `bypassPermissions` on a laptop with real files.** The docs say to use it only in isolated environments. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) Leave it to the sandbox topic, 10.5. (Team advice.) Note also that it fails before the first turn when run as root or under `sudo` on Linux and macOS outside a recognized sandbox, and in TypeScript it also needs `allowDangerouslySkipPermissions: true`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- **Do not use the Agent SDK when you need to own the loop.** If the thing you must control is the loop itself, the docs point you to the Client SDK. ([overview](https://code.claude.com/docs/en/agent-sdk/overview))
- **Do not build a product on claude.ai login.** Use API key authentication. ([overview](https://code.claude.com/docs/en/agent-sdk/overview))

---

## 8. Common mistakes

**1. Treating `allowed_tools` as the full list of tools the agent has**

- *How to spot it:* the output shows `Tool:` lines for a tool that is not in your list, or a tool you never listed gets used.
- *How to fix it:* remember that the list only pre-approves. Add `permission_mode="dontAsk"` so calls that would prompt are denied (read-only `Bash` and in-directory reads still run unlisted), put must-never tools in `disallowed_tools`, and use the `tools` option to restrict which built-in tools exist. (The `tools` claim: [quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart), [user-input](https://code.claude.com/docs/en/agent-sdk/user-input). The rest: [permissions](https://code.claude.com/docs/en/agent-sdk/permissions).)

**2. Combining `allowed_tools` with `bypassPermissions` and expecting a limit**

- *How to spot it:* the options hold a short `allowed_tools` list and `permission_mode="bypassPermissions"`. `Bash`, `Write` and `Edit` are still approved.
- *How to fix it:* do not use `bypassPermissions` outside an isolated environment. To block a tool, use `disallowed_tools`; a deny rule holds even in that mode. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**3. Reading `result` without checking `subtype`**

- *How to spot it:* the code reads `message.result` straight away. It works on good runs and breaks on a run that hit a limit.
- *How to fix it:* check `subtype` first. Only `success` has `result`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**4. No `try` / `except` around the `async for`**

- *How to spot it:* the script ends with an unhandled error such as `Reached maximum number of turns`.
- *How to fix it:* wrap the loop. A single-shot `query()` yields the error result and then raises. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**5. No turn limit and no budget**

- *How to spot it:* the options have neither `max_turns` nor `max_budget_usd`. Both default to no limit.
- *How to fix it:* set both, and print `total_cost_usd` at the end. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Always doing so in learner code is team advice.

**6. Formatting the cost when it is `None`**

- *How to spot it:* the script fails on the line that formats `total_cost_usd`.
- *How to fix it:* test `if message.total_cost_usd is not None` first. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**7. Writing a path rule as `Write(path)`**

- *How to spot it:* a file you meant to protect is still written.
- *How to fix it:* write the rule as `Edit(path)`. It governs all built-in file-writing tools, including `Write` and `NotebookEdit`. A `Write(path)` rule matches no call. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**8. Using `/path` when you meant an absolute path**

- *How to spot it:* a deny rule for a folder outside the project never matches.
- *How to fix it:* in rules, `//path` is absolute and `/path` is inside the working directory. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**9. Putting the API key in a `.env` file and expecting the SDK to read it**

- *How to spot it:* an authentication error such as `Not logged in` or `Invalid API key`.
- *How to fix it:* export `ANTHROPIC_API_KEY` in the process environment. The SDK does not load `.env` files. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

**10. Running `default` mode headless with no callback**

- *How to spot it:* calls outside your allow list are denied and the agent reports it cannot proceed.
- *How to fix it:* this is the documented behaviour of `default` with no `canUseTool` callback. Pre-approve the tools the task needs, and use `dontAsk` to make the intent explicit. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**10b. Believing `dontAsk` denies every unlisted `Bash` call**

- *How to spot it:* a read-only command such as `ls` runs although `Bash` is not in `allowed_tools`.
- *How to fix it:* that is documented: calls needing no approval in `default` mode run under `dontAsk`. If no shell access at all is the goal, use `disallowed_tools=["Bash"]`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**11. Putting a safety check in `canUseTool` and assuming it sees every call**

- *How to spot it:* your callback is never called for tools in `allowed_tools`.
- *How to fix it:* auto-approved tools never reach `canUseTool`. Move the check to a `PreToolUse` hook (topic 6.2). ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**12. Forgetting that settings files load by default**

- *How to spot it:* the agent behaves differently on two machines with the same script.
- *How to fix it:* leaving out `setting_sources` loads user, project and local settings. Set it on purpose: `[]` removes those files, or give a chosen list. Managed policy settings, `~/.claude.json`, auto memory and claude.ai connectors are read either way. ([claude-code-features](https://code.claude.com/docs/en/agent-sdk/claude-code-features)) The link between this default and the symptom is the content team's inference; confirm it in the lab.

**13. Expecting project settings from a parent folder**

- *How to spot it:* your project's `.claude/settings.json` or hooks seem ignored when the agent's working directory is a subfolder.
- *How to fix it:* `settings.json` and hooks load from `<cwd>/.claude/` only, with no parent fallback. Run from, or point the agent at, the folder that holds `.claude/`. Note that CLAUDE.md and rules files are different: they are also read from parent directories. ([claude-code-features](https://code.claude.com/docs/en/agent-sdk/claude-code-features))

**14. Returning allow from `can_use_tool` without `updated_input` (added 2026-11, deepening)**

- *How to spot it:* on Claude Code before v2.1.207, the tool call is denied with a validation error although your callback allowed it.
- *How to fix it:* return `PermissionResultAllow(updated_input=input_data)`. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**15. Using a custom `system_prompt` string and losing safety guidance (added 2026-11, deepening)**

- *How to spot it:* the agent no longer follows the tool guidance or safety rules you saw with the preset. Leaving `system_prompt` unset has the same effect: the minimal prompt omits the preset's security and safety instructions.
- *How to fix it:* start from the preset with `append`. If you use a custom string, add the tool guidance and safety rules you need, and a line explaining system reminders. ([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts))

**16. Expecting a new `append` to apply on a resumed session (added 2026-11, deepening)**

- *How to spot it:* you changed the prompt text and `resume`d, but the agent behaves as before.
- *How to fix it:* the system prompt is recorded on the first request and reused until compaction. Put the new instructions in the next user message, return `additionalContext` from a hook, or set `snapshot: False` and accept the lost cache. ([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts))

**17. Calling a second `query()` and expecting memory (added 2026-11, deepening)**

- *How to spot it:* the second run has no idea what the first one did.
- *How to fix it:* each `query()` starts fresh. Use `ClaudeSDKClient`, or pass `resume` or `continue_conversation=True`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**18. Sending a new query before draining the old response, or leaving the loop with `break` (added 2026-11, deepening)**

- *How to spot it:* odd asyncio cleanup errors, or answers that belong to the earlier message.
- *How to fix it:* finish a `receive_response()` loop (it stops after a `ResultMessage`) before the next `client.query()`. After `interrupt()`, drain the old messages first. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [streaming-vs-single-mode](https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode))

**19. Expecting `sandbox` network rules to limit `WebFetch` (added 2026-11, deepening)**

- *How to spot it:* a domain is in `deniedDomains` yet `WebFetch` still reaches it.
- *How to fix it:* the network settings apply to sandboxed Bash only. Use permission rules for `WebFetch`. Also set `failIfUnavailable: True`, or a Python sandbox that cannot start runs commands unsandboxed with only a stderr warning. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**20. A large file or PDF breaks the stream (added 2026-11, deepening)**

- *How to spot it:* `CLIJSONDecodeError: Failed to decode JSON: JSON message exceeded maximum buffer size of 1048576 bytes`.
- *How to fix it:* raise `max_buffer_size`, for example `64 * 1024 * 1024`. Then recover with `continue_conversation=True` or `resume`. ([troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting))

**21. Catching `ProcessError` before `ResultError` (added 2026-11, deepening)**

- *How to spot it:* a refusal or a turn-limit error is reported as a process failure.
- *How to fix it:* `ResultError` is a subclass of `ProcessError`, so put its `except` first. Check `stop_reason`, then `terminal_reason`, then `subtype`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**22. Running `bypassPermissions` as root (added 2026-11, deepening)**

- *How to spot it:* the run fails before the first turn, on Linux or macOS under `sudo` or as root.
- *How to fix it:* run as a normal user inside a recognised sandbox or container. In TypeScript also set `allowDangerouslySkipPermissions: true`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**23. Sharing one working directory between concurrent sessions (added 2026-11, deepening)**

- *How to spot it:* two sessions see each other's files, or settings from the wrong project load.
- *How to fix it:* each session is its own subprocess and inherits your working directory by default. Pass a distinct `cwd` per session. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your 2.2 script had a `tools` list, a `run_tool` dispatcher and a `for` loop with a turn cap. For each of the three, say what replaces it in an Agent SDK script. Then name the message types your program receives between calling `query()` and the end of the run, in order, and say what each one carries.
2. A colleague writes `allowed_tools=["Read"]` and says "this agent can only read files". Explain why that is wrong. Describe what happens to a `Bash` call under `default` mode with no callback, under `dontAsk` (separate a read-only command from one that changes files), and under `bypassPermissions`. Then say which option you would use so that `Bash` can never run in any mode, and why that option wins.
3. A run stops because it hit `max_turns`. Describe everything your program sees: which message, which `subtype`, which fields are still available, what you must not read, and what `query()` does next. Then explain why the lesson sets `max_budget_usd` as well, and why the final spend may be slightly above it.
4. (added 2026-11, deepening) You write a `can_use_tool` callback that blocks writes outside your task folder. Yet a file outside is written. Give two reasons the callback may never have run, and say where the check should live instead. Then say what your callback must return to approve a call unchanged, and what Claude sees if you deny it.
5. (added 2026-11, deepening) Your app must answer a follow-up question using the context of the first answer, and the user must be able to stop a long answer. Say which of `query()` and `ClaudeSDKClient` you use and why. Describe what the interrupted response ends with, and what you must do before sending the next message.
6. (added 2026-11, deepening) You must host 20 agents for different customers. Describe how the SDK runs (processes, local state), how many resources you budget per agent and how you find the real number, what you set to keep customers apart, and which three controls bound cost and runaway runs. Then say why `permission_mode="auto"` alone is not enough for untrusted input.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Agent SDK overview — https://code.claude.com/docs/en/agent-sdk/overview
- Agent SDK quickstart — https://code.claude.com/docs/en/agent-sdk/quickstart
- How the agent loop works — https://code.claude.com/docs/en/agent-sdk/agent-loop
- Configure permissions — https://code.claude.com/docs/en/agent-sdk/permissions
- Python SDK reference — https://code.claude.com/docs/en/agent-sdk/python
- Handle approvals and user input (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/user-input
- Send messages to a running agent (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
- Modifying system prompts (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts
- Configure your agent (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/configuration
- Model configuration (added 2026-11, deepening) — https://code.claude.com/docs/en/model-config
- Stream responses in real time (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/streaming-output
- Hosting the Agent SDK (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/hosting
- Securely deploying AI agents (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/secure-deployment
- Troubleshoot the Agent SDK (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/troubleshooting
- Permission modes and auto mode (added 2026-11, deepening) — https://code.claude.com/docs/en/permission-modes
- Cost tracking — https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Settings reference (permissions.ask index entry) — https://code.claude.com/docs/en/settings-reference
- Use Claude Code features in the SDK — https://code.claude.com/docs/en/agent-sdk/claude-code-features
- `claude-agent-sdk` on PyPI — https://pypi.org/project/claude-agent-sdk/
- TypeScript SDK changelog — https://github.com/anthropics/claude-agent-sdk-typescript/blob/main/CHANGELOG.md

**Not verified in `resources.md` — check in the lab before relying on it**

- No code in this lesson has been run.
- The Python form of the locked-down options (`allowed_tools` with `permission_mode="dontAsk"`) is a translation of a TypeScript docs sample.
- What `permission_denials` contains (its type is `list[Any] | None`), and whether `dontAsk` denials fill it.
- The effect of `tools=["Read", "Glob", "Grep"]`. The quickstart states that `tools` limits the built-in tools; the lab run checks it.
- A current full model ID string for the 5.5 models. The configuration page's samples use `claude-sonnet-5`, `claude-opus-5` and `claude-fable-5`, and the model-config page gives aliases, but the full dated IDs were not shown. Use an alias or leave `model` unset (section 3.15).
- (Resolved in this deepening: the Python exception class names, section 3.22. The Part 2 sample still catches `Exception`, as the docs sample does.)
- Ask rules: how to supply them from code is covered (a settings file with `setting_sources=["project"]`, or the `settings` option, section 3.17). The key `permissions.ask` is verified from the settings-reference index. Still not verified: the full body of that entry, the result of an ask-rule match in `default` mode with no callback, and whether `settings` rules apply with `setting_sources=[]`.
- Whether the dummy `PreToolUse` hook in the Python `can_use_tool` sample is still needed in the current SDK version.
- The TypeScript reference page, the hosting cookbook repository and the sandboxing page were not opened. TypeScript names come from the pages cited.
- The last part of the permission-modes page and of the model-config page was cut off when read, so the auto-mode list of blocked categories is partial.
- No benchmarks for hosting: the pages give only the sizing floor and the $0.05 per hour container figure.
- The price of a typical run. The `Cost: $0.0312` line on the agent-loop page is an illustration, not a measurement.
- The npm page for the TypeScript package returned an error; the TypeScript version comes only from the GitHub changelog, which showed no date.
