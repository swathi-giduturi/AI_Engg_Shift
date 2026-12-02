# 6.1 Interview questions — Agent SDK basics

Five questions an interviewer may ask for an agent engineering role. They map to JD lines R1 (design and develop agents with the Claude Agent SDK) and R5 (guardrails: permission models and least-privilege tool access).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my log-report agent I ..." is stronger than a general statement.

---

## Question 1 — Walk me through one run of an Agent SDK agent, from your call to the final result

*The interviewer may hand you a pen and ask you to draw it.*

**A strong answer contains**

- Your program calls `query()` with a prompt and an options object. It gets back an async iterator and reads messages as they arrive.
- The SDK runs the loop: Claude evaluates the prompt and may request tools, the SDK runs them and feeds the results back, and this repeats until a response has no tool calls. One pass is a turn.
- What your program sees: a `SystemMessage` with subtype `init`, then `AssistantMessage`s (text or a tool call), `UserMessage`s (tool results going back), and at the end a `ResultMessage`.
- The permission check sits between the model's request and the tool running. A denied call does not crash the run. Claude gets a rejection as the tool result and tries another way or reports it cannot proceed.
- The `ResultMessage` has a `subtype`. You check it before you read `result`.
- The link to a hand-written loop: the SDK replaces your tool schemas, your dispatcher and your loop, and adds the permission check that your own loop did not have.

**A common weak answer**

"You call `query` with a prompt and it does the task and gives you the answer." This treats the SDK as one function call. It names no message types, no loop and no permission check, so the interviewer cannot tell whether the candidate could debug a run that went wrong.

---

## Question 2 — You have to run an agent with nobody at the keyboard. How do you give it the least access it needs?

**A strong answer contains**

- Start from the task: list what the agent must do, and pre-approve only those tools in `allowed_tools`. For a read-only agent that is `Read`, `Glob`, `Grep`.
- Set the permission mode to `dontAsk`. Anything that would have prompted is denied. The docs recommend it for headless agents.
- Put must-never actions in `disallowed_tools`, because a deny rule wins in every mode, including `bypassPermissions`, and over a hook that allows. A bare name removes the tool. A scoped rule denies matching calls.
- Protect paths with `Edit(path)` rules, which cover all built-in file-writing tools. Know that `//path` is absolute and `/path` is inside the working directory.
- Decide on purpose which settings files load, with `setting_sources`.
- Test the restriction: ask the agent to do a blocked thing and check that the file did not change. An untested restriction is a guess.
- A limit stated plainly: permissions decide which tool calls run. They are not a sandbox.

**A common weak answer**

"I'd set `allowed_tools` to just the tools it needs." This is the most common misreading. The list pre-approves and restricts nothing by itself. A second weak answer is "I'd tell it in the system prompt not to touch those files", which confuses asking with enforcing.

---

## Question 3 — A colleague set `allowedTools` to `Read` only, and the agent still ran a shell command. Explain what happened and how you would fix it

**A strong answer contains**

- `allowed_tools` pre-approves. Unlisted tools still exist, and calls to them fall through to the permission mode and then to `canUseTool`.
- So the first question is: what was the mode? With `bypassPermissions`, every call runs without a prompt, and the allow list does not constrain it. The docs warn about exactly this combination. `acceptEdits` also auto-approves file edits and some file commands inside the working directories.
- The evaluation order, to show why: hooks, deny rules, ask rules, permission mode, allow rules, `canUseTool`. The mode is consulted before the allow rules.
- A second thing to check: settings files. With `setting_sources` left out, user, project and local settings load, so the run does not depend only on the options in the script.
- The fix: `dontAsk` for a headless agent, plus `disallowed_tools=["Bash"]` so that the block holds whatever the mode is. To remove built-in tools entirely, the `tools` option.
- How you would confirm it: look at the tool calls the run printed, and at `permission_denials` on the result.

**A common weak answer**

"That must be a bug in the SDK" or "the model ignored the setting." Both blame something else before reading the options. An interviewer hears someone who has not learned the difference between pre-approving and restricting.

---

## Question 4 — How can an agent run end, and what does your code do in each case?

**A strong answer contains**

- The run ends with a `ResultMessage`, and its `subtype` says how: `success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries`.
- Only `success` has `result`, so the code checks `subtype` first.
- Every subtype carries `total_cost_usd`, `usage`, `num_turns` and `session_id`. You record cost and turns for failed runs too. In Python the cost can be `None`, so you test before formatting.
- A single-shot `query()` yields the error result and then raises. The loop is wrapped in `try` / `except`. Connection or process failures yield no result message at all, so the code must also cope with "no result".
- Limits: `max_turns` and `max_budget_usd` both default to no limit. You set both. The budget is approximate, by up to the cost of one response.
- What the caller gets: a status it can branch on, and an exit code, not prose. On `error_max_turns` the session ID can be kept, so the session can be resumed with a higher limit.

**A common weak answer**

"I print the result at the end, and wrap it in a try/except in case it fails." This reads `result` on every ending, treats all failures as one, and never mentions limits or cost.

---

## Question 5 — When would you use the Agent SDK, when would you write the loop yourself, and when would you use the Claude Code CLI?

**A strong answer contains**

- Agent SDK: you want Claude Code's agent, with its built-in tools, loop and context management, embedded in your own program.
- Client SDK with your own loop: the loop itself is the thing you must control.
- CLI: the work is interactive, at the keyboard.
- The trade-off of the Agent SDK: you write far less code and get a permission system, but you see less of each step, and you take on a permission model that is easy to misread.
- Maturity, said honestly: it is Anthropic's official library and well documented, but the packages are 0.x versions with recent breaking changes and version-gated behaviour. So you pin the version and re-run your checks after an upgrade.
- A product concern: use API key authentication. Third-party products may not offer claude.ai login unless previously approved.
- An example from your own work: something you had to write by hand in your own loop that the SDK did for you, and something you could see in your own loop that the SDK now hides.

**A common weak answer**

"I'd always use the SDK, it's less code." Or the opposite: "I prefer my own loop, I don't trust frameworks." Both give a preference with no trade-off and no mention of maturity.

---

## Senior-level questions 6 to 9 (added 2026-11, deepening)

These four go deeper. An interviewer for a senior role may spend ten minutes on one of them. Use your lab, exercise Part B and the debug Part 2 as examples.

## Question 6 (added 2026-11, deepening) — Design a human-approval layer for an agent that edits files. Where do checks go, and where do they silently not run?

**A strong answer contains**

- The six-step order: hooks, deny rules, ask rules, permission mode, allow rules, `canUseTool`. The callback is last.
- What reaches `canUseTool`: calls that nothing earlier settled. It does not run for calls approved by an allow rule, `acceptEdits` or `bypassPermissions`, nor for calls denied by a deny rule. In `dontAsk` it is skipped and the call is denied. In TypeScript a `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED` process warning appears when you combine a callback with `bypassPermissions` or a bare-name `allowedTools` entry.
- So a check that must see every call goes in a `PreToolUse` hook (6.2), and a must-never action goes in a deny rule.
- The callback contract: `(tool_name, input_data, context)` returning `PermissionResultAllow(updated_input=...)` or `PermissionResultDeny(message=..., interrupt=False)`. Allow with `updated_input=input_data` to approve unchanged. Approve with changes to sanitise a path. A deny message is guidance, and Claude "may adjust its approach".
- Approve and remember: echo `suggestions` back in `updated_permissions`. A `localSettings` destination writes `.claude/settings.local.json`. Needs 0.1.80 or later, and over 4,096 items is denied.
- The second trigger: `AskUserQuestion` also arrives at the callback, with `questions` and an `answers` mapping to return. Pass `AskUserQuestion` in `tools` or Claude cannot ask.
- Waiting: the callback "can stay pending indefinitely", but a process that must exit uses a `PreToolUse` hook that returns `defer`, then resumes from the saved session.
- Ask rules (step 3) come from `settings.json`, and send even `bypassPermissions` calls to the callback. You can say honestly that the rule syntax is on a page you have not read.
- A test habit: call the callback directly with fake inputs, then prove with a live run that it is reached.

**A common weak answer**

"I'd write a `can_use_tool` function that checks the path and denies bad ones." It does not know the callback is skipped for pre-approved calls, so the design has a hole the author cannot see. It also gives no way to test that the callback is ever reached.

---

## Question 7 (added 2026-11, deepening) — An agent will read untrusted documents and has a shell. How do you contain it? What does each layer not stop?

**A strong answer contains**

- The threat model from the secure-deployment page: prompt injection or model error. Defence in depth, least privilege and security boundaries (credentials outside the agent).
- Layer 1, permissions: `dontAsk`, a short `allowed_tools`, bare-name deny for tools that must not exist, scoped deny rules such as `Bash(rm *)`. Limit: permissions decide which calls run. A script Claude runs can open files itself and write under a path the deny rule covers.
- Layer 2, the SDK `sandbox` option: off by default. `enabled`, `failIfUnavailable: True` (Python otherwise runs unsandboxed with a stderr warning), `allowUnsandboxedCommands: False` (otherwise the model can request `dangerouslyDisableSandbox`, which with `bypassPermissions` runs without a prompt), `excludedCommands`, network allow and deny lists. Limit: network rules cover sandboxed Bash only, not `WebFetch`.
- Layer 3, the container: the page's flags (`--cap-drop ALL`, `--read-only`, `--network none`, memory and pids limits, `--user 1000:1000`, code mounted read-only). Do not mount `~/.ssh` or `~/.aws`. A read-only mount can still expose `.env` files. Isolation options trade overhead: sandbox runtime, Docker, gVisor, a VM such as Firecracker.
- Layer 4, a credential proxy: `ANTHROPIC_BASE_URL` or `HTTP_PROXY`. Limit: a hostname-filtering proxy does not inspect TLS, domain fronting can bypass the list, and within the allowlist the agent can send data to any allowed domain.
- `auto` mode is not the control: the docs say it does not guarantee safety.
- System prompt: use the preset with `append`, because a custom string drops the safety instructions.
- Honest limit: the `rm` critical-path check "can miss some commands, so it doesn't replace an operating-system control".

**A common weak answer**

"I'd use `bypassPermissions` in a Docker container and tell the model not to do bad things." It drops permissions, relies on the prompt, names no flags, and does not know that a sandbox or a network rule has gaps.

---

## Question 8 (added 2026-11, deepening) — You must host the Agent SDK for 20 customers. Describe the runtime, the state, the sizing and the isolation.

**A strong answer contains**

- The runtime: `query()` spawns a separate `claude` CLI process over stdio. One session is one subprocess, so N sessions are N processes. All inherit your working directory unless you pass a distinct `cwd`. The subprocess does not listen on the network. Outbound HTTPS to `api.anthropic.com` (or the provider) and MCP endpoints.
- The state: transcripts under `~/.claude/projects/` (or `CLAUDE_CONFIG_DIR`), memory files and working-directory artifacts live on local disk and are lost on restart, scale-down or a node move. `SessionStore` mirrors transcripts only, and a `mirror_error` system message signals a failed batch.
- Four session patterns: ephemeral, long-running, hybrid, multi-agent container, with a reason to pick each.
- Sizing: 1 GiB RAM, 5 GiB disk and 1 CPU per agent is a floor. `agents per host = (host RAM - overhead) / per-session ceiling`. Measure peak memory on a representative session. Pin each session to a container with consistent hashing on `sessionId`.
- Isolation per tenant: `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, a per-tenant `CLAUDE_CONFIG_DIR`, a per-tenant `cwd`, per-tenant egress rules at the proxy. Say why auto memory needs its own switch.
- Known limits: no top-level session timeout (use `max_turns`), memory grows over long sessions, large subagent fanouts hit rate limits, no per-subagent deadline (`maxTurns` in the definition).
- Cost and observability: a container is about $0.05 per hour at minimum and a long session can spend dollars in tokens. `total_cost_usd` is a client-side estimate, not billing data. OpenTelemetry through `CLAUDE_CODE_ENABLE_TELEMETRY=1`. Prompt text and tool inputs are not exported by default.
- Version: the bundled binary is pinned to the SDK package version.
- Alternative: Managed Agents, when you do not want to run the loop. The docs give no hosting benchmarks, and you say so.

**A common weak answer**

"Wrap `query()` in a FastAPI endpoint and scale it with Kubernetes." It treats the SDK as a stateless API. It does not know about the subprocess, the local transcript, memory growth or tenant isolation.

---

## Question 9 (added 2026-11, deepening) — A production run failed at 3 a.m. Walk me through triaging it from the exception and the result.

**A strong answer contains**

- The exception tree: `ClaudeSDKError` over `CLIConnectionError` (`CLINotFoundError` below), `ProcessError` (`ResultError` below, Python SDK 0.2.140 or later) and `CLIJSONDecodeError`. Put `except ResultError` before `except ProcessError`.
- For a result error: `stop_reason` first (`refusal`), then `terminal_reason` (`api_error`), then `subtype` (`error_max_turns`, `error_max_budget_usd`, `error_during_execution`). Refusals and failed final requests carry `subtype` `"success"`. `ResultError` also holds `errors`, `result`, `api_error_status`, `session_id` and `data`.
- Process failures: `ProcessError` shows `Command failed with exit code 1` and fixed text, so you pass a `stderr` callback to see the real cause. `CLINotFoundError`: missing `cli_path`, or a different `PATH` under a service manager. `CLIConnectionError: Failed to start Claude Code`: a path that cannot run, or an architecture or libc mismatch in the container.
- Oversized message: `CLIJSONDecodeError` when one message exceeds `max_buffer_size` (default 1,048,576). Causes: large PDFs, screenshots, big Edit or Write. Fix: raise it, and recover with `continue_conversation=True` or `resume` using the `session_id` from the init message. Changes already made stay.
- Silent ones: a prompt generator that raises ends the Python `async for` with no exception, only a log line. `structured_output` can be `None` with `success`. A sandbox that cannot start runs unsandboxed with a warning unless `failIfUnavailable` is set.
- What you record per run: status, `num_turns`, `total_cost_usd` (an estimate), `session_id`. And what you do next: resume after a limit, never read `result` on an error subtype.
- Prevention: caps, a typed summary the scheduler reads, offline tests with a scripted stand-in.

**A common weak answer**

"I'd look at the logs and catch `Exception`." It cannot tell a refusal from a crash, never mentions `stderr` or the buffer limit, and has no recovery plan.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes. (Added 2026-11, deepening: for questions 6 to 9, "strong" means at least five of the listed points.)
