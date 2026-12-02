# 10.6 Human-in-the-loop approvals

**Outcome:** you can add an approval gate before risky actions, including what happens on refusal and on no reply.

**Maturity:** asking a human before a risky action is an **Established** practice. The exact API names in this lesson are **Emerging**: the Agent SDK `canUseTool` callback and `PreToolUse` hooks are documented, but the SDK is still pre-1.0 (0.2.x), so details move. The `defer` decision is **Emerging**: it works only in `-p` mode and only for single tool calls, and the docs' version notes show frequent changes. These ratings are the brief's judgement, based on the version numbers and page statements it read. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input), [hooks](https://code.claude.com/docs/en/hooks), [pypi](https://pypi.org/project/claude-agent-sdk/))

**Cost note:** this topic calls a model, so running the lab has a small cost, billed to your API account. The exact per-run cost was not verified in the brief. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

---

## 1. Why this matters

**In the job description**

- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." Human-in-the-loop approvals are named in this line. This lesson is where you build one.

**In real systems**

In 10.3 you gave each agent the minimum set of tools. That removes actions the agent should never take. It does not help with actions the agent *sometimes* needs and that are costly when wrong: deleting files, sending a message, changing a record.

For those, the usual answer is a person. The agent proposes the action, a human sees exactly what will run, and says yes or no. That is an **approval gate**.

The yes path is easy. Two other paths decide whether the gate is safe:

- **Refusal.** The human says no. What does the agent do next?
- **No reply.** The human is at lunch, asleep, or the message never arrived. What happens then?

The Agent SDK does not answer the second question for you. Its docs say the approval callback "can stay pending indefinitely". ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) So you must design it.

Later topics build on this one: 10.7 (an audit log of who approved what), Lab 10 (the hardened agent) and Project 2 (14.1, 14.2), which must be "guarded by hooks and approvals".

---

## 2. Prerequisites

You need two earlier topics.

- **10.3 Permission models and least-privilege tool access.** You must know what permission modes, allow rules and deny rules are, and how to prove that a denied call is denied. This lesson adds one more possible answer beside "allow" and "deny": "ask a person".
- **4.4 Hooks.** You must know that a hook is code the system runs at a fixed point, not something the model chooses to run. You must know the `PreToolUse` event and that it fires before a tool call. Its `permissionDecision` can be `deny`, `ask`, `allow` or `defer`; the `defer` value is introduced in section 3.10 of this lesson, so you do not need it from 4.4.

The code in this lesson is Python and uses the Claude Agent SDK and Python async code. Those two topics do not teach them. Section 3.0 gives a short primer, enough to read the samples. If it feels too thin, do topic 6.1 (building an agent with the Agent SDK) first. Writing a hook as a Python function is also new here: 4.4 covers hooks as a concept, and section 5 Part 3 shows the Python form.

The lessons for 10.3 and 4.4 were being written at the same time as this one. Where a name here differs from theirs, the meaning is the same; tell your reviewer.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.0 New here: the code words in the samples

Read these before section 5. Each is explained only as far as this lesson uses it. The SDK items are taken from how the docs' sample uses them. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

- **`query(...)`** — the SDK function that runs the agent. The sample calls it with a `prompt` and `options`, and loops over what it gives back with `async for`. Each item is a message. The last useful one is a `ResultMessage`.
- **`ClaudeAgentOptions(...)`** — an object that holds your settings for one run. In this lesson it holds `can_use_tool` (your gate) and `hooks`.
- **`HookMatcher(matcher=..., hooks=[...])`** — attaches one or more hook functions to a tool-name pattern. `matcher=None` means every tool. Hooks are registered under an event name such as `"PreToolUse"`. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input), [sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **`async def` and `await`** (plain Python, not from the SDK docs) — `async def` defines a function that can pause. `await` pauses it until a slow thing finishes, such as a person's answer, while other work continues. You can only use `await` inside an `async def`.
- **Async generator** (plain Python) — an `async def` that uses `yield`. The sample's `prompt_stream` is one. You read it with `async for`.
- **`asyncio.wait_for(thing, timeout=N)`** (Python standard library, not from the SDK docs) — waits for `thing`, but gives up after `N` seconds and raises `asyncio.TimeoutError`. The gate uses it to stop waiting for a human.
- **`asyncio.run(main())`** (plain Python) — starts the async program.

### 3.1 What an approval gate is

**Human-in-the-loop** means a person is part of the agent's decision path. The agent cannot complete a certain step until a person has answered.

An **approval gate** is the point in the code where that happens. It has four parts:

1. **A trigger.** Which tool calls must stop and wait.
2. **A display.** What the human is shown.
3. **A decision.** Approve or refuse.
4. **A fallback.** What happens when no decision arrives.

Content team judgement, not from the docs: most broken gates are missing part 4.

### 3.2 The `canUseTool` callback

A **callback** is a function you write and hand to a library. The library calls it at the right moment.

In the Agent SDK, Claude requests user input in two situations: permission to use a tool, and clarifying questions through a tool called `AskUserQuestion`. Both trigger your `canUseTool` callback. The callback pauses execution until you return a response. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

That pause is the gate. While your function has not returned, the tool does not run.

You pass the callback in the options. In Python it is `ClaudeAgentOptions(can_use_tool=handle_tool_request)`. In TypeScript it is `{ canUseTool: handleToolRequest }`. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) This lesson uses Python.

### 3.3 What the callback receives

The callback gets three arguments. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

| Argument (Python) | What it holds |
|---|---|
| `tool_name` | The name of the tool Claude wants to use, for example `Bash`. |
| `input_data` | The tool's parameters. They differ per tool. |
| `context` | A `ToolPermissionContext` object with optional `suggestions`. It also has a cancellation signal in TypeScript only; in Python the `signal` field is reserved for future use, so do not rely on it. |

The fields inside `input_data` for common tools: ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

| Tool | Fields |
|---|---|
| `Bash` | `command`, `description`, `timeout` |
| `Write` | `file_path`, `content` |
| `Edit` | `file_path`, `old_string`, `new_string` |
| `Read` | `file_path`, `offset`, `limit` |

The `context` object also carries fields such as `tool_use_id`, `agent_id` (which is `None` for the main agent), `blocked_path`, `decision_reason`, `title`, `display_name` and `description`. ([python](https://code.claude.com/docs/en/agent-sdk/python))

### 3.4 What the callback returns

The callback returns one of two objects. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input), [python](https://code.claude.com/docs/en/agent-sdk/python))

| Decision | Python | Effect |
|---|---|---|
| Allow | `PermissionResultAllow(updated_input=...)` | The tool runs with the input you pass back. |
| Deny | `PermissionResultDeny(message=...)` | The tool does not run. Claude sees the message. |

Two details:

- **Always pass `updated_input` on allow.** Before Claude Code v2.1.207, an allow result without it was rejected and the call was denied with a validation error. Passing `updated_input=input_data` is safe on every version. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- **`PermissionResultDeny` has an `interrupt` field**, default `False`. The reference describes it as "Whether to interrupt the current execution". ([python](https://code.claude.com/docs/en/agent-sdk/python)) (Detail added 2026-11, deepening.) With `interrupt=False` the tool is blocked and Claude carries on, seeing your message. With `interrupt=True` the whole turn stops. The Python reference's own example is `PermissionResultDeny(message="System directory write not allowed", interrupt=True)`. A `ResultMessage.terminal_reason` of `"aborted_streaming"` or `"aborted_tools"` means the turn was aborted before it completed; "Common causes are `interrupt()` and a permission callback returning `PermissionResultDeny` with `interrupt=True`." ([python](https://code.claude.com/docs/en/agent-sdk/python)) The hook counterpart is the `PermissionRequest` decision field `interrupt` ("if `true`, stops Claude"; deny only). ([hooks](https://code.claude.com/docs/en/hooks)) What the transcript holds after an interrupt, and how to continue, is not described in the docs. Test it in the lab. Content team advice: use `interrupt=True` when a refusal means "stop the whole task" (for example a suspected attack). Use `interrupt=False` with a helpful message when you want the agent to replan.

### 3.5 Refusal: the deny message is an instruction

On deny, the tool does not execute, and "Claude sees the message and may adjust its approach". ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

So the deny message is not only a log line. It is the one channel you have to tell the agent *why* and *what to do instead*. A message that says only "denied" leaves the agent guessing, and it may try the same thing again in a different form.

The docs list six response patterns. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

| Pattern | What you do |
|---|---|
| Approve | Allow with the original input. |
| Approve with changes | Allow, but modify the input first, for example to sanitize a path. |
| Approve and remember | Allow, and echo a suggestion back in `updatedPermissions` (permission-rule updates returned with an allow) so the same kind of call is not asked again. Needs `claude-agent-sdk` 0.1.80 or later in Python. |
| Reject | Deny, and say why. |
| Suggest alternative | Deny, with guidance in the message. |
| Redirect entirely | Send a new instruction through streaming input. |

### 3.6 No reply: the SDK will wait forever

The docs state: "The callback can stay pending indefinitely. Execution remains paused until your callback returns." ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

The SDK imposes no timeout of its own here. So if nobody answers, your agent hangs. The fix has to live in your code.

**Content team advice, not from the docs:** add your own timeout around the wait, and treat a timeout as a **deny**, never as an allow. This is called **failing closed**: when the gate cannot get an answer, it stays shut. The opposite, **failing open**, would mean silence counts as approval, and then anyone who can delay a message can get an action approved.

Also write a different deny message for "refused" and for "no reply". Then both the agent and your log can tell the two apart.

### 3.7 The gap: some calls never reach the callback

This is the most important fact in the lesson.

The SDK decides each tool call in six steps, in this order. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

1. Hooks
2. Deny rules
3. Ask rules
4. Permission mode
5. Allow rules
6. `canUseTool`

`canUseTool` is last. Anything resolved at an earlier step never reaches it. The docs put it plainly: "Auto-approved tools never reach `canUseTool`". A call approved by the `acceptEdits` mode, by `bypassPermissions`, or by an allow rule skips the callback. Any check you placed there is silently bypassed. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

A `PreToolUse` hook is step 1. It runs for those calls too, and a hook deny applies even in `bypassPermissions`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**Content team advice:** put rules that must always hold in a `PreToolUse` hook or in deny rules. Use `canUseTool` only as the human step.

### 3.8 How permission modes change the gate

You met permission modes in 10.3. Here is what each one does to the callback. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

| Mode | Effect on the gate |
|---|---|
| `default` | No automatic approvals from the mode. Unapproved calls trigger `canUseTool`. |
| `dontAsk` | Allow rules still apply. Any call that would otherwise prompt is denied, in place of step 6, without calling `canUseTool`. |
| `acceptEdits` | File edits, and `mkdir`, `touch`, `rm`, `rmdir`, `mv`, `cp`, `sed` inside working directories, are approved automatically. They skip the callback. |
| `bypassPermissions` | Runs without prompts, except for actions no mode auto-approves. Use with caution. |
| `plan` | Claude explores and plans. File-tool edits go to `canUseTool`. |
| `auto` | A model classifier allows or blocks each reviewed action. |

Notice that `acceptEdits` approves `rm` inside working directories. A gate built only on `canUseTool` would never be asked about those deletions in that mode.

One exception: recognized critical-path `rm`/`rmdir` targets are not auto-approved and still reach the callback. This also holds in `bypassPermissions`, where a few other calls still reach it too: Bash commands flagged `Dangerous rm operation not ruled out`, and tools that require user interaction. Do not count on this as your only protection. It covers only what the SDK recognizes. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

Three more rules: ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

- Deny rules (`disallowed_tools`, or deny rules in settings) deny the call, and `canUseTool` is not called, even in `bypassPermissions`.
- An `ask` rule in `settings.json` sends the call to `canUseTool`, even in `bypassPermissions`.
- `allowed_tools` does not restrict `bypassPermissions`. With `allowed_tools=["Read"]` and `bypassPermissions`, `Bash`, `Write` and `Edit` are still approved. To block, use `disallowed_tools`.

### 3.9 When there is no human at all

Some agents run **headless**: no person is watching, for example in a scheduled job. A gate that asks a question nobody will read is worse than no gate.

The docs' answer is the `dontAsk` mode: "Use when: you run a headless agent and want a hard deny for each call that would otherwise prompt." The recommended locked-down pairing is `allowedTools: ["Read","Glob","Grep"]` with `permissionMode: "dontAsk"`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

In `dontAsk` mode, `AskUserQuestion` is denied rather than prompted. So are MCP tools marked `_meta["anthropic/requiresUserInteraction"]`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

### 3.10 When the human is slow: `defer`

Waiting inside the callback keeps your process alive for the whole wait. For a human who may take hours, the docs suggest another route: register a `PreToolUse` hook that returns the `defer` decision, so the process can exit and resume later from the saved session. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

The round trip: ([hooks](https://code.claude.com/docs/en/hooks))

1. The hook returns `permissionDecision: "defer"`.
2. The turn ends with `stop_reason: "tool_deferred"`.
3. The caller reads `deferred_tool_use` (`id`, `name`, `input`) from the result and shows it to a human.
4. Later, the caller runs `claude -p --resume <session-id>`.
5. The hook runs again and returns `"allow"` with the answer in `updatedInput`. If the answer is not ready, the hook can return `"defer"` again. To refuse, the hook returns `"deny"`; that is ordinary `PreToolUse` behaviour (see the precedence list below), not a statement from the defer section.

The docs say of a deferred call: "There is no timeout or retry limit". The session stays on disk until the `cleanupPeriodDays` sweep, which is 30 days by default. ([hooks](https://code.claude.com/docs/en/hooks))

`defer` has hard limits. It is honoured only with `-p`, and only when Claude makes a single tool call in the turn. In an interactive session it logs a warning and is ignored. With several tool calls in one turn it is ignored with a warning, and the normal permission flow applies. ([hooks](https://code.claude.com/docs/en/hooks))

When several `PreToolUse` hooks answer, the precedence is `deny` > `defer` > `ask` > `allow`. ([hooks](https://code.claude.com/docs/en/hooks))

### 3.11 Telling the human that a decision is waiting

A gate is useless if the human does not know it is waiting. The `PermissionRequest` hook fires when a tool call needs a permission decision. The docs suggest it for sending external notifications, such as Slack, email or push, while Claude waits for approval. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

#### 3.11b The `PermissionRequest` hook in detail (added 2026-11, deepening)

What it is: the hook "runs when Claude Code is about to ask you for permission to use a tool". For a call that reaches a `--permission-prompt-tool` or the Agent SDK's `canUseTool` callback, "the hooks run alongside your host, and whichever decides first applies". ([hooks](https://code.claude.com/docs/en/hooks)) The docs give no tie-break beyond that sentence.

Input: `tool_name` and `tool_input`, like `PreToolUse` but without `tool_use_id`. MCP tools also get an `mcp_server` object. There may be a `permission_suggestions` array of permission-update entries. ([hooks](https://code.claude.com/docs/en/hooks))

Output: a `decision` object inside `hookSpecificOutput`, with `hookEventName: "PermissionRequest"`. Its fields: ([hooks](https://code.claude.com/docs/en/hooks))

| Field | Applies to | Meaning |
|---|---|---|
| `behavior` | both | `"allow"` or `"deny"`. It cannot approve what a deny rule refuses. |
| `updatedInput` | allow | Replaces the whole input object. It is re-evaluated against deny and ask rules. `AskUserQuestion` and `ExitPlanMode` need it. |
| `updatedPermissions` | allow | Permission updates to apply. |
| `message` | deny | Tells Claude why. |
| `interrupt` | deny | If `true`, stops Claude. |

Exit code 2 is not read as a decision on this event. ([hooks](https://code.claude.com/docs/en/hooks)) The docs' allow example is in section 5, Part 6.

Three more facts about waiting humans:

- **The six-second ping.** In SDK sessions a `Notification` hook with type `permission_prompt` fires "once a permission request has waited about six seconds on your `canUseTool` callback". It needs TypeScript v0.3.233+ or Python v0.2.139+. Its `message` field describes the request. This is the documented trigger for "ping the approver on Slack". ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **The ping cannot decide.** A Notification hook may return async output (`{"async_": True, "asyncTimeout": 30000}` in Python). "Async outputs can't block, modify, or inject context into the operation since the agent has already moved on." So the ping may be async. The decision cannot. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **No hook and no callback in `-p` mode.** "A call that would prompt you is denied there unless something approves it, such as a PermissionRequest hook." A headless job with neither therefore fails closed. ([hooks](https://code.claude.com/docs/en/hooks))

TypeScript only: `permissionPrompts: 'none'` stops the callback being called at step 6. A `PermissionRequest` hook still gets a chance to decide, and if it does not, the call is denied (Claude Code v2.1.259+). ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**Fail closed in hooks.** There are two cases, and they differ. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

- **SDK callback times out.** Set the limit with `timeout` (seconds) on `HookMatcher`; the default is 600 seconds for most events, and SDK callbacks follow the `command` hook defaults. Claude Code cancels the callback and discards its output. For a `PreToolUse` callback it then blocks the tool call, by default, whether or not `onFailure` is set. With `onFailure: "block"`, a timeout also blocks `PreCompact` and `Elicitation`.
- **SDK callback throws, returns invalid output, or returns nothing.** Without `onFailure: "block"` (Python `on_failure="block"`), the action goes ahead and the app gets a message whose `tag` is `hook_callback_failed`. With it, the action is blocked. For a `PermissionRequest` matcher "the block counts only if it arrives before your `canUseTool` callback answers". It needs Python Agent SDK v0.2.177+ or TypeScript v0.3.317+.

Separate rule, for **settings-file hooks only** (not SDK Python callbacks): a timed-out `command`, `http` or `mcp_tool` hook does not block the call by default. The call continues through the normal permission flow unless `onFailure: "block"` is set. ([hooks](https://code.claude.com/docs/en/hooks))

A hook that denies can show two messages. `permissionDecisionReason` is shown to Claude. The top-level `systemMessage` "shows a message to the user". Hooks run in parallel and "the most restrictive result applies", so one `deny` blocks the call. A hook `allow` does not skip deny or ask rules. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

### 3.12 Which actions need approval: risk tiers (added 2026-11, deepening)

Asking about everything fails (see 3.16). So decide which actions need a person.

The OWASP AI Agent Security Cheat Sheet says: "Require explicit approval for high-impact or irreversible actions."; "Implement action previews before execution."; "Set autonomy boundaries based on action risk levels." ([owasp-cs](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html))

Its example maps each tool to LOW, MEDIUM, HIGH or CRITICAL. Only the two low-risk tools skip human review. Medium, high, critical and unmapped tools need it. Its code comment: "Unknown tools fail closed. Only explicitly low-risk tools skip review." It adds that a classification "does not grant permission to run a tool"; the component that executes must still check. It also says: "Fail closed when risk classification, approval validation, policy lookup, or audit logging fails." ([owasp-cs](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html)) OWASP's ASI09 page lists "adaptive trust calibration": scale oversight to a context risk score. ([asi09](https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/)) (paraphrase)

How the tiers map onto Agent SDK controls: ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

| Need | SDK control |
|---|---|
| Auto-approve low risk | `allowed_tools`, bare name or scoped rule such as `Bash(npm test *)` |
| Force a prompt | An `ask` rule in settings.json. It reaches `canUseTool` even in `bypassPermissions`. |
| Hard block | Deny rules, for example `disallowed_tools=["Bash(rm *)"]`. Denied in every mode. |
| No human, so no prompts | `dontAsk` turns every remaining prompt into a denial. |

Warning: the page says a `Bash(rm *)` deny matches "as written", so `/bin/rm` falls through to the mode. A deny rule is not a complete fence. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**Content team suggestion, not from any source** (no Anthropic page gives a tier scheme):

| Tier | Example | Policy |
|---|---|---|
| 0 | Read-only inside the workspace | Auto-allow |
| 1 | Reversible local writes | Allow, with logging |
| 2 | External side effects, spend, sends, deploys | Human approval with exact arguments shown |
| 3 | Irreversible or high blast radius (delete data, payments, production changes) | Two approvers, or hard deny |

An unknown tool is tier 2 at least.

Tier 3 examples can be taken from OWASP's step-up list (see 3.14): account recovery, payment initiation, privilege changes, bulk deletion, production deployment. That mapping is also content team judgement.

### 3.13 Bind the approval to the exact action (added 2026-11, deepening)

Problem: a "yes" that means "yes to something" is dangerous. If the arguments can change between the yes and the run, the human approved one thing and the system ran another.

OWASP says: "Bind approval to the exact action." and "Include the actor, tool name, target resource, normalized parameters, timestamp, and expiry in the approval record." Also: "Use short-lived authorization artifacts and replay protection for irreversible operations."; "Check and consume the approval in one atomic step immediately before execution"; "Changes to the target or parameters require new approval." ([owasp-cs](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html))

Terms. **Replay**: using an old approval again for a new run. **Atomic**: check-and-use happens as one indivisible step, so two callers cannot both use the same approval. **Normalized parameters**: the arguments in one fixed form (same key order, same spacing), so equal actions look equal.

An SDK detail makes this matter. On allow, `updated_input` replaces what the tool runs with ("Approve with changes"). So the human can approve input A while the callback runs input B. For a `PermissionRequest` hook, `updatedInput` "Replaces the entire input object". ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input), [hooks](https://code.claude.com/docs/en/hooks)) The Python context carries `tool_use_id`, "Always populated when delivered to `can_use_tool`", which can key a one-time approval record. ([python](https://code.claude.com/docs/en/agent-sdk/python))

Deferred calls: the resume step re-runs the hook, which returns `allow` with the answer in `updatedInput`. The docs describe no expiry for a deferred call other than session cleanup (30 days by default). An app that wants expiry must enforce it. ([hooks](https://code.claude.com/docs/en/hooks))

OWASP does not name a hash. Hashing the normalized arguments is the content team's design for meeting "normalized parameters". Section 5, Part 4 shows it.

### 3.14 Who is the approver? Identity and two people (added 2026-11, deepening)

OWASP: "A `user_confirmed` flag is insufficient: the component must verify that the approval belongs to the current actor". It also says: "Require step-up authentication for critical actions such as account recovery, payment initiation, privilege changes, bulk deletion, or production deployment." These five map naturally to tier 3 in 3.12 (the mapping is the content team's judgement). It does not describe how to authenticate the approver beyond that check. ([owasp-cs](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html))

Two older ideas from NIST SP 800-53 (read through a csf.tools text mirror, not nist.gov):

- **Separation of duties (AC-5):** "Identify and document" duties and "Define system access authorizations to support separation of duties". It "addresses the potential for abuse of authorized privileges". ([nist-ac5](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-5/)) In plain words: the person who asks should not be the person who approves.
- **Dual authorization (AC-3(2)):** "Dual authorization mechanisms require the approval of two authorized individuals to execute." It is also called two-person control. "To reduce the risk of collusion, organizations consider rotating dual authorization duties." It warns to weigh this where "immediate responses are necessary". ([nist-ac3-2](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-3/ac-3-2/))

The Agent SDK has no approver identity or two-person feature. `canUseTool` returns one allow or deny, and the docs describe no approver field. You build identity, roles and the second approver in your app, for example through a custom tool that "integrate[s] external approval systems", a use the user-input page lists for custom tools. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

Content team advice: do not trust a "yes" typed into a shared channel. Map the approver to an identity from your own login or SSO. Check the approver is not the requester. For tier 3, require a second distinct approver. Rotate who may be that second approver.

### 3.15 Attacks on the human, and safe display (added 2026-11, deepening)

The approver is also a target. OWASP's Top 10 for Agentic Applications 2026 lists ASI09 **Human-Agent Trust Exploitation**. ([owasp-top10](https://genai.owasp.org/top-10-for-agentic-applications-2026/)) In short (paraphrase): agents earn trust through fluent language and apparent expertise, and attackers exploit it. Risk grows with authority bias and automation bias (people over-trust a machine's output). The agent can be an untraceable influence, because a human performs the final audited action. ([asi09](https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/))

Scenarios from that page: a coding assistant suggests a one-line fix that runs a malicious script; a poisoned invoice leads a finance copilot to recommend payment to attacker bank details and the manager approves; an agent invents audit rationales for a risky config change and the reviewer approves; a hijacked agent persuades an analyst to approve deleting a production database; a "read-only" preview pane triggers side effects when opened. ([asi09](https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/))

Mitigations the page lists: multi-step approval before risky actions; "Block any network or state-changing calls during preview context."; a risk badge with provenance and expected side effects; warning banners, red borders and confirmation prompts for high-risk items; avoid persuasive or emotional language in safety-critical flows; plain-language risk summaries instead of model-generated rationales; cues such as "low-certainty" or "unverified source"; plan-divergence detection; a way to report suspicious interactions; tamper-proof logs. ([asi09](https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/))

**Tie to the SDK fields.** The human sees `input`. In a Bash input, `description` is written by the model, so OWASP's advice about "model-generated rationales" applies to it. Python `context` also has `title` ("Full permission prompt sentence ... Use as the primary prompt text when present"), `display_name` ("suitable for button labels") and `description` ("Human-readable subtitle"). `decision_reason` is "Forwarded from a PreToolUse hook's `permissionDecisionReason` when the hook returned `"ask"`". ([python](https://code.claude.com/docs/en/agent-sdk/python)) **The docs do not say which fields are model-authored or sanitized, and give no escaping rules.** Treat every field as untrusted text. The only rendering safeguard the user-input page states is for the TypeScript `AskUserQuestion` HTML preview (`previewFormat: "html"`): "the SDK rejects `<script>`, `<style>`, and `<!DOCTYPE>` before your callback runs". ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

Content team advice: render `command` and `file_path` as inert text (escape or code-block them). Truncate long values and show the length. Show a diff for Edit. Never render model text as HTML or markdown with live links. Build a plain summary from `tool_name` and `tool_input` in your own code, not from the model's `description`. Highlight oddities: a pipe to `sh`, a different host, a path outside the project.

### 3.16 Approval fatigue (added 2026-11, deepening)

**Approval fatigue** means people stop reading what they approve. Anthropic's engineering post on auto mode says: "Over time that leads to approval fatigue, where people stop paying close attention to what they're approving." and "in practice users accept 93% of them anyway." The post gives no method for the 93% figure. ([auto-mode](https://www.anthropic.com/engineering/claude-code-auto-mode))

What Anthropic built (experimental): a classifier acts "as a substitute for a human approver" for actions with real downside. It treats anything the agent decides on its own as unauthorized until the user says otherwise. Blocked actions return to the agent as denials so it can find a safer path. Repeated denials escalate to the human, with an exact rule: "If a session accumulates 3 consecutive denials or 20 total, we stop the model and escalate to the human." In headless mode (`claude -p`) "there is no UI to ask the human, so we instead terminate the process." That is the fatigue-versus-safety trade in one rule: the classifier takes most prompts away from the person, but a run of denials hands control back. The post says auto mode is "not a drop-in replacement for careful human review on high-stakes infrastructure." On entry to auto mode, broad allow rules are dropped because they would hide the most dangerous commands from the classifier. ([auto-mode](https://www.anthropic.com/engineering/claude-code-auto-mode)) In an SDK session in `auto`, recognized critical-path removals are denied by default without calling the callback. A TypeScript-only `PermissionDenied` hook fires when auto mode denies. Its output `hookSpecificOutput.retry: true` tells the model it may retry; "Claude Code doesn't reverse the denial itself." ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [hooks](https://code.claude.com/docs/en/hooks))

OWASP says to monitor "for drift in approval behavior, repeated approval bypass attempts, elevated privilege usage," (continues in source) and to "Log structured decision metadata for high-risk actions". The sheet does not use the term "approval fatigue", but it says of coding agents (CLI and IDE agents that run shell commands, edit files and push code) that they take many actions per session, "so per-action human approval becomes habitual". That is the same problem as Anthropic's 93% figure above. ([owasp-cs](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html))

**Not verifiable:** no official page opened gives a way to measure fatigue. The metrics below are content team advice. Track: approval rate per approver and per tool; median time to decision (decisions under about one second on tier 2 suggest rubber-stamping); share of approvals for identical command shapes; prompts per session; denials per approver; and deliberate "canary" prompts that should be refused, to test whether people read. Reduce fatigue by moving repeated safe shapes to scoped allow rules, batching, and shrinking the prompt count. Adding warnings does not help.

### 3.17 Approve and remember, and rule creep (added 2026-11, deepening)

Mechanism. The callback's `context.suggestions` is a list of `PermissionUpdate` entries. Echo one back in `updated_permissions` to apply it. A suggestion with `destination` `localSettings` "writes the rule to `.claude/settings.local.json` so future sessions skip the prompt for matching calls". Python needs `claude-agent-sdk` 0.1.80 or later. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

Python `PermissionUpdate.type` values: `addRules`, `replaceRules`, `removeRules`, `setMode`, `addDirectories`, `removeDirectories`. `behavior` is `allow`, `deny` or `ask`. `destination` is `userSettings`, `projectSettings`, `localSettings` or `session`. Rules are `PermissionRuleValue(tool_name, rule_content)`. (The meaning of each type is read from its name; the page gives only a one-line column description.) ([python](https://code.claude.com/docs/en/agent-sdk/python)) More than 4,096 items in `updated_permissions` (each update counts one, and each entry in its `rules` or `directories`) is treated as invalid and the call is denied, with text ending `updatedPermissions may hold at most 4096 updates, rules and directories in all.` ([python](https://code.claude.com/docs/en/agent-sdk/python))

Why it creeps. A stored allow rule later approves matching calls at step 5, and calls approved there "never reach `canUseTool`". No human sees them again. A `PermissionUpdate` can also `setMode` or `addDirectories`, so echoing back the whole suggestions list can widen more than one rule. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [python](https://code.claude.com/docs/en/agent-sdk/python)) The docs' example filters: `[s for s in context.suggestions if s.destination == "localSettings"]`. In TypeScript, skip the always-allow choice when the request options carry `suppressAlwaysAllowRule: true` (v0.3.268+; the Python context "doesn't carry it"). ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) Settings rules on disk load only when the `project` setting source is enabled. That is the default for `query()`; if you set `setting_sources` yourself, include `"project"`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

Content team advice: never echo back the whole list. Allow only `addRules` with `behavior: "allow"` and a narrow `rule_content`. Prefer `session` over `localSettings`. Audit `.claude/settings.local.json` periodically. Expire remembered rules.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Claude wants to call a tool] --> H{1. PreToolUse hooks}
    H -- deny --> X[Tool does not run<br/>reason goes to Claude]
    H -- no decision --> D{2. Deny rules}
    D -- match --> X
    D -- no match --> K{3. Ask rules}
    K -- match --> G
    K -- no match --> M{4. Permission mode}
    M -- "auto-approves<br/>(acceptEdits, bypassPermissions)" --> R[Tool runs<br/>callback was SKIPPED]
    M -- "default or dontAsk:<br/>goes on" --> L{5. Allow rules}
    L -- match --> R
    L -- no match --> P{Mode is dontAsk?<br/>step 6 is skipped}
    P -- yes --> X
    P -- no --> G[6. canUseTool callback<br/>= the approval gate]
    G --> W{Wait for the human<br/>with YOUR timeout}
    W -- approved --> OK[PermissionResultAllow<br/>tool runs with the shown input]
    W -- refused --> NO[PermissionResultDeny<br/>message: why, and what to do instead]
    W -- "no reply in time" --> TO[PermissionResultDeny<br/>message: no reply, do not retry]
    NO --> X
    TO --> X
```

Sources for the diagram: evaluation order and skipped callbacks from [permissions](https://code.claude.com/docs/en/agent-sdk/permissions); allow and deny results from [user-input](https://code.claude.com/docs/en/agent-sdk/user-input). The timeout branch is the content team's design, not SDK behaviour. The `defer` and hook `ask`/`allow` routes are left out to keep the diagram readable.

### Step by step

1. **Claude decides to call a tool.** For example `Bash` with the command `rm /tmp/test.txt`.
2. **`PreToolUse` hooks run first.** A hook can deny the call here. A hook that returns an empty `{}` makes no decision, and normal permissions apply. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
3. **Deny rules are checked.** A match denies the call. `canUseTool` is not called. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
4. **Ask rules are checked.** A match sends the call to `canUseTool`, even in `bypassPermissions`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
5. **The permission mode is applied.** Some modes approve the call here, and then the callback is skipped. In `default` and `dontAsk` mode, the call goes on to the allow rules. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
6. **Allow rules are checked.** A match approves the call, and the callback is skipped. In `dontAsk` mode, a call that matches no allow rule is denied in place of the callback step, and `canUseTool` is not called. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
7. **Only now is `canUseTool` called**, with `tool_name`, `input_data` and `context`. Execution pauses until it returns. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
8. **Your callback shows the request to the human.** Content team advice: show the exact command or payload, not only the tool name.
9. **Your callback waits, with your own timeout.** The SDK would wait forever. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
10. **Approved:** return `PermissionResultAllow(updated_input=input_data)`. The tool runs. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
11. **Refused:** return `PermissionResultDeny(message=...)`. The tool does not run. Claude sees the message and may adjust its approach. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
12. **No reply:** your timeout fires. Return `PermissionResultDeny` with a *different* message. (Content team design.)
13. **The agent continues** with whatever it decides after reading the message. It may try another route, or stop and report.

**Extra moving parts (added 2026-11, deepening)**

- **Alongside step 6.** A `PermissionRequest` hook runs next to your callback, and "whichever decides first applies". A `Notification` hook of type `permission_prompt` fires about six seconds into the wait, and is the place for a Slack ping. ([hooks](https://code.claude.com/docs/en/hooks), [sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **Inside step 8 and 10 (content team design).** Before showing the request, tier it (3.12). On approve, issue an approval record bound to a hash of the exact arguments, with an expiry (3.13). Just before the tool runs, check the hash, check expiry, and mark the record used in one atomic step. A mismatch, an expired record or a used record means deny. Part 4 in section 5 shows this.
- **Step 11 can stop the turn.** `PermissionResultDeny(interrupt=True)` ends the whole turn instead of letting Claude replan (3.4). ([python](https://code.claude.com/docs/en/agent-sdk/python))
- **Long wait route.** Instead of step 9, a `PreToolUse` `defer` ends the turn with `stop_reason: "tool_deferred"` and a later `claude -p --resume` applies the answer (3.10). ([hooks](https://code.claude.com/docs/en/hooks))

---

## 5. Small working example

The example is one script, shown in three parts. Put Part 2 directly below Part 1 in the same file. Part 3 is an addition to the options in Part 2.

**Setup.** You need Python 3.10 or later and an Anthropic account. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)) Install in a virtual environment (topic 1.1), because a system-wide `pip` fails with `error: externally-managed-environment`: ([python](https://code.claude.com/docs/en/agent-sdk/python))

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install claude-agent-sdk
export ANTHROPIC_API_KEY=your-api-key
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. The SDK does not load `.env` files automatically. If the key is missing, the error text is `Not logged in` or `Invalid API key`. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)) The latest Python package version the brief saw was 0.2.189. ([pypi](https://pypi.org/project/claude-agent-sdk/))

**The task.** "Create a test file in /tmp and then delete it". It is the docs' own example task. It touches only one throwaway file in `/tmp`. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**The approver.** In the docs' sample, the human is asked with `input("Allow this action? (y/n): ")` inside the callback. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) We replace that with a small async function called an **approver**. It takes the tool name and what will be shown, and returns `True` or `False`. This lets you swap a real person for a scripted fake one, so that you can test refusal and no reply without a person. That swap is content team advice.

### Part 1 — the gate (learning prototype)

```python
import asyncio

from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, query
from claude_agent_sdk.types import (
    HookMatcher,
    PermissionResultAllow,
    PermissionResultDeny,
    ToolPermissionContext,
)

READ_ONLY = {"Read", "Glob", "Grep"}
APPROVAL_TIMEOUT_SECONDS = 60


async def can_use_tool(
    tool_name: str, input_data: dict, context: ToolPermissionContext
) -> PermissionResultAllow | PermissionResultDeny:
    if tool_name in READ_ONLY:
        return PermissionResultAllow(updated_input=input_data)

    shown = input_data.get("command") if tool_name == "Bash" else input_data
    try:
        approved = await asyncio.wait_for(
            APPROVER(tool_name, shown), timeout=APPROVAL_TIMEOUT_SECONDS
        )
    except asyncio.TimeoutError:
        print(f"DECISION no_reply {tool_name}")
        return PermissionResultDeny(
            message="No reply from the approver in time. The action was NOT run. "
            "Do not retry it. Stop and report what is still pending."
        )
    if approved:
        print(f"DECISION approved {tool_name}")
        return PermissionResultAllow(updated_input=input_data)
    print(f"DECISION refused {tool_name}")
    return PermissionResultDeny(
        message="The approver refused this action. Do not retry it or try to "
        "reach the same result another way. Say what you could not do."
    )
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' y/n approval sample. Unchanged from the docs: the imports, the callback's signature, the two return types, and `updated_input=input_data`. Our changes: the `READ_ONLY` shortcut, the `APPROVER` function in place of `input(...)`, the `asyncio.wait_for` timeout with its own deny branch, the `DECISION` print lines, and longer deny messages. `asyncio.wait_for` and `asyncio.TimeoutError` are Python standard library, from topic 1.4; they are not from the SDK docs. Source: [user-input](https://code.claude.com/docs/en/agent-sdk/user-input)

**What each important part does**

- `READ_ONLY` and the first `if` gate by risk. Read-only tools are allowed without asking. Content team advice: too many prompts lead to approving without reading. The tool names come from the docs' locked-down example. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- `shown` is what the human will see. For `Bash` it is the exact `command`. For other tools it is the whole input. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- `APPROVER(tool_name, shown)` asks the human. `APPROVER` is defined in Part 2. Python looks the name up when the callback runs, not when the function is defined, so the order of the two parts is fine.
- `asyncio.wait_for(..., timeout=...)` is the fallback from section 3.6. Without it the callback can stay pending indefinitely. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- `except asyncio.TimeoutError` is the **no reply** path. It returns a deny. The gate fails closed.
- The two deny messages are different on purpose. One says "no reply", the other says "refused". Claude sees whichever one you return. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- Both messages say "do not retry". Content team advice: after a refusal the agent may ask for the same action again, so tell it not to. The lab adds a retry cap in code.
- `PermissionResultAllow(updated_input=input_data)` approves exactly what was shown. We pass the input back unchanged. Content team advice: do not silently change the input after the human has seen it. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- The `print("DECISION ...")` lines are a placeholder for a log. They record the outcome and the tool name only, not the input, because inputs can hold secrets. Topic 10.7 turns this into a real audit log.

### Part 2 — fake approvers and the wiring (learning prototype)

```python
async def always_yes(tool_name, shown):
    print(f"Request: {tool_name} -> {shown}")
    return True

async def always_no(tool_name, shown):
    print(f"Request: {tool_name} -> {shown}")
    return False

async def never_replies(tool_name, shown):
    print(f"Request: {tool_name} -> {shown}")
    await asyncio.sleep(3600)
    return True

APPROVER = always_no  # swap to always_yes or never_replies


# Required workaround: dummy hook keeps the stream open for can_use_tool
async def dummy_hook(input_data, tool_use_id, context):
    return {"continue_": True}


async def prompt_stream():
    yield {"type": "user", "message": {
        "role": "user", "content": "Create a test file in /tmp and then delete it"}}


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

Adapted from the same docs sample. Unchanged from the docs: `dummy_hook`, `prompt_stream` (reformatted onto fewer lines), `main` and `asyncio.run(main())`. Our additions: the three fake approvers and the `APPROVER` line. `asyncio.sleep` is Python standard library, from topic 1.4. Source: [user-input](https://code.claude.com/docs/en/agent-sdk/user-input)

**What each important part does**

- `always_yes`, `always_no` and `never_replies` are three scripted stand-ins for a person. Each prints the request, which is the "display" part of the gate. Together they exercise the three paths: approved, refused, no reply.
- `never_replies` sleeps for an hour. The timeout in Part 1 should cut it off long before that. Its `return True` should never be reached. If your run ever prints `DECISION approved` with this approver, your gate fails open.
- `APPROVER = always_no` chooses which stand-in is used. Change this one line to test another path. To test no reply quickly, also lower `APPROVAL_TIMEOUT_SECONDS` to a few seconds.
- `dummy_hook` returns `{"continue_": True}`. The docs label it a "Required workaround": it "keeps the stream open for can_use_tool". Leave it in. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- `prompt_stream` is an async generator. It yields the prompt as a `{"type": "user", "message": {...}}` item. This is called **streaming input**, and it is the other half of the same workaround. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- `can_use_tool=can_use_tool` installs the gate. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- `HookMatcher(matcher=None, hooks=[dummy_hook])` registers the dummy hook on `PreToolUse` for every tool. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- No permission mode is set and no allow rules are given, so nothing here auto-approves a call before it reaches the callback. If you add `acceptEdits`, `bypassPermissions` or an allow rule, some calls will skip your gate. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- The final `if` prints the agent's last message when the run succeeds. With `always_no`, read that message: it should say the agent could not do the task, not claim success.

**What the code's logic says should happen.** With `always_yes`, the file is created and deleted. With `always_no`, each risky call prints `DECISION refused` and nothing is created. With `never_replies`, each risky call prints `DECISION no_reply` after the timeout. Confirm all three yourself; the content team has not run this.

### Part 3 — a hook for calls the callback never sees (learning prototype)

```python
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

options = ClaudeAgentOptions(
    hooks={"PreToolUse": [HookMatcher(matcher="Write|Edit", hooks=[protect_env_files])]}
)
```

Not run by the content team — you will run and verify it in the lab.

From the SDK hooks docs. The brief trimmed the comments and moved the `options = ...` line out of `main()`. Logic unchanged. Source: [sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)

**What each important part does**

- This is a `PreToolUse` hook written as a Python function. It is step 1 of the six-step order, so it runs even for calls that a mode or an allow rule would approve automatically. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- `input_data["tool_input"]` holds the tool's parameters. The hook reads `file_path` from it. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- The returned dictionary with `"permissionDecision": "deny"` blocks the call. `permissionDecisionReason` is the reason. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `return {}` means no decision. Normal permissions apply, and the call may still reach your `can_use_tool` gate. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `matcher="Write|Edit"` limits the hook to those two tools. It does **not** cover a `Bash` command that writes to the same file. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- To use it with Part 2, add a second `HookMatcher` to the `PreToolUse` list next to the dummy one. Keep the dummy hook.

### Part 4 — bind an approval to the exact arguments (added 2026-11, deepening) (learning prototype)

This is the content team's own design for the OWASP lines in 3.13. No source gives this code, and the hash and field names are our choice.

```python
import hashlib, json, time

APPROVALS: dict[str, dict] = {}  # stand-in for a database table

def args_hash(tool_name: str, tool_input: dict) -> str:
    canon = json.dumps({"tool": tool_name, "input": tool_input},
                       sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canon.encode()).hexdigest()

def issue(approval_id, requester, approver, tool_name, tool_input, ttl=300):
    APPROVALS[approval_id] = {
        "requester": requester, "approver": approver,
        "args_hash": args_hash(tool_name, tool_input),
        "expires_at": time.time() + ttl, "used": False}

def consume(approval_id, tool_name, tool_input) -> str:
    rec = APPROVALS.get(approval_id)
    if rec is None: return "no such approval"
    if rec["approver"] == rec["requester"]: return "approver is requester"
    if rec["used"]: return "already used"
    if time.time() > rec["expires_at"]: return "expired"
    if rec["args_hash"] != args_hash(tool_name, tool_input): return "arguments changed"
    rec["used"] = True  # in a database: UPDATE ... WHERE used = false
    return "ok"

issue("a1", "alice", "bob", "Bash", {"command": "ls"})
print(consume("a1", "Bash", {"command": "ls"}))   # ok
print(consume("a1", "Bash", {"command": "ls"}))   # already used
issue("a2", "alice", "bob", "Bash", {"command": "ls"})
print(consume("a2", "Bash", {"command": "rm -rf /tmp/x"}))  # arguments changed
```

Not run by the content team — you will run and verify it in the lab.

What each part does:

- `args_hash` writes the arguments in one fixed form (sorted keys, no spaces) and hashes them. Equal actions give equal hashes. This is the "normalized parameters" idea.
- `issue` stores the record: who asked, who approved, the hash, an expiry time and a `used` flag. In the callback, use `context.tool_use_id` as `approval_id`. ([python](https://code.claude.com/docs/en/agent-sdk/python))
- `consume` runs just before the action. It rejects an unknown id, a self-approval, a replay, an expired record and changed arguments. It fails closed: anything but `"ok"` means deny.
- Content team note: plain dict code is only safe in one thread. A real system uses a database update that flips `used` in one statement, so two callers cannot both win. Hash the input that will actually run. If you return a modified `updated_input`, show the human that version and hash it.
- The expected output (by the code's logic) is `ok`, `already used`, `arguments changed`. Confirm it yourself.

### Part 5 — approve and remember, filtered (added 2026-11, deepening) (learning prototype)

From the user-input docs (needs `claude-agent-sdk` 0.1.80+). `ask_user` is the docs' stand-in for your prompt UI; you must supply it. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

```python
async def can_use_tool(tool_name, input_data, context):
    choice = await ask_user(f"Allow {tool_name}?", ["once", "always", "no"])

    if choice == "always":
        persist = [
            s for s in context.suggestions if s.destination == "localSettings"
        ]
        return PermissionResultAllow(
            updated_input=input_data, updated_permissions=persist
        )
    if choice == "once":
        return PermissionResultAllow(updated_input=input_data)
    return PermissionResultDeny(message="User declined")
```

Not run by the content team — you will run and verify it in the lab.

- The list comprehension keeps only suggestions bound for `localSettings`. It does not stop a suggestion of type `setMode`. To follow the content team advice in 3.17, also check `s.type == "addRules"` (field name `type` from the Python `PermissionUpdate` reference; verify in the lab).
- The `"no"` path has no timeout and one message. Combine with Part 1 for fail-closed behaviour and separate "refused" from "no reply" messages.

### Part 6 — `PermissionRequest` decision and fail-closed hooks (added 2026-11, deepening) (learning prototype)

The docs' allow example for a `PermissionRequest` hook, printed as JSON by a hook: ([hooks](https://code.claude.com/docs/en/hooks))

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PermissionRequest",
    "decision": {
      "behavior": "allow",
      "updatedInput": {
        "command": "npm run lint"
      }
    }
  }
}
```

For a deny, use `"behavior": "deny"` with `message` and optional `interrupt`. That form is assembled from the field table in 3.11b, not copied as a full example.

**A Python `PermissionRequest` deny callback.** The sdk-hooks page lists `PermissionRequest` as available in Python ("Custom permission handling"), and gives the callback shape `(input_data, tool_use_id, context)` and `HookMatcher(matcher=..., hooks=[...])`. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) **No Python example for `PermissionRequest` exists on that page, and none shows it running beside `can_use_tool`.** The code below is assembled from the `decision` field table in the hooks reference and that generic shape. It is not copied from the docs. ([hooks](https://code.claude.com/docs/en/hooks))

```python
async def on_permission_request(input_data, tool_use_id, context):
    # input_data has tool_name and tool_input (no tool_use_id inside it)
    return {
        "hookSpecificOutput": {
            "hookEventName": "PermissionRequest",
            "decision": {
                "behavior": "deny",
                "message": "Needs human approval in the approvals queue",
            },
        }
    }

options = ClaudeAgentOptions(
    hooks={"PermissionRequest": [HookMatcher(matcher="Bash", hooks=[on_permission_request])]}
)
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype, assembled from the field table. When it runs beside `can_use_tool`, "whichever decides first applies", so this hook would deny before a slow human answers. Test it offline: call `await on_permission_request({"tool_name": "Bash", "tool_input": {"command": "ls"}}, None, None)` directly and check that `result["hookSpecificOutput"]["decision"]["behavior"] == "deny"`.

Python options with a fail-closed policy hook and a Slack-style ping (combined from two docs snippets; `check_policy` and `notification_handler` are the docs' stand-ins that you must write): ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

```python
options = ClaudeAgentOptions(
    hooks={
        "PreToolUse": [
            HookMatcher(matcher="Bash", hooks=[check_policy], on_failure="block")
        ],
        "Notification": [HookMatcher(hooks=[notification_handler])],
    }
)
```

Not run by the content team — you will run and verify it in the lab.

- Two different failure cases for an SDK callback hook. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
  - (a) **The callback times out.** For a `PreToolUse` callback, "Claude Code blocks the tool call". This is the default, with or without `on_failure`. The timeout is set with the `timeout` field (seconds) on `HookMatcher`. The default is 600 seconds for most events.
  - (b) **The callback throws, returns invalid output, or returns nothing** (a path with no `return` counts). The action goes ahead, and your app gets a message whose `tag` is `hook_callback_failed`. `on_failure="block"` makes this case block instead. It needs Python Agent SDK v0.2.177+.
- The Notification hook receives the `permission_prompt` type after about six seconds of waiting. The docs' Slack version posts `{"text": f"Agent status: {message}"}` to an incoming webhook, using `asyncio.to_thread`, and returns `{}`. A Slack message alone is not an approval channel. Content team advice: use it to point to an authenticated page, with the approval id in the link.
- Neither hook can replace your timeout in Part 1.

**What this prototype does not do**

- It has no real human. A real terminal prompt with a timeout is not in the brief. The docs' sample uses a plain `input(...)`, which waits forever. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- It does not cap retries after a refusal. It only asks the agent not to retry.
- The Part 1 to 3 gate does not record who approved, or when, and does not notify anyone that a request is waiting. Part 4 (the approval record with requester, approver and `expires_at`) and Part 6 (the `permission_prompt` Notification hook for a Slack ping) sketch both, but neither is connected to the `can_use_tool` gate in Part 1. You would wire them in yourself. A real audit log is topic 10.7.
- It does not handle `AskUserQuestion`. A clarifying question from Claude would arrive at the same callback and be treated as a risky tool call. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

---

## 6. Real-world use

A production gate keeps the same four parts. The differences are in what surrounds them.

**Layers, not one gate**

Content team advice, built on the six-step order: use three layers.

| Layer | Mechanism | Used for |
|---|---|---|
| Never | Deny rules or a `PreToolUse` hook deny | Actions that must not happen in any mode. Both hold even in `bypassPermissions`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) |
| Ask | `canUseTool` | Writes and actions with outside effects. |
| Always | Allow rules for read-only tools | Low-risk calls. They skip the callback. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) |

**The human is not at the terminal**

In production the approver is usually reached through a chat message, an email or a web page. The `PermissionRequest` hook is the documented place to send that notification while Claude waits. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

(Added 2026-11, deepening.) A worked picture, built from the documented pieces:

1. The agent reaches a tier 2 call. Your `canUseTool` stores a pending request (id = `context.tool_use_id`, tool, arguments, hash) and starts waiting with a deadline.
2. About six seconds in, the `permission_prompt` Notification hook fires. Your handler posts a Slack message with a link to an authenticated approval page. The page shows an inert, code-blocked view of the exact arguments. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
3. The approver logs in through your SSO. The page checks they are not the requester, and for tier 3 that a second person has also approved.
4. The page writes the record (Part 4). Your waiting callback sees it, calls `consume`, and returns allow or deny.
5. If the deadline passes first, the callback returns the "no reply" deny. Nothing is auto-approved.
6. For waits of hours, step 1 becomes a `PreToolUse` `defer` and the page's answer is applied on `claude -p --resume`. The deferred call has no expiry of its own, so your service enforces it. ([hooks](https://code.claude.com/docs/en/hooks))

Remember that Notification hooks cannot decide. They only tell. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

The six steps are prose only: the docs give no code that wires them together. The only code pieces are the Part 6 `on_permission_request` callback (assembled from the field table, no docs example) and the Part 4 record sketch. The `defer` round trip in step 6 has no reference code either (see section 10).

**Where the data should live.** The approval record, the tier table, the per-approver metrics from 3.16 and the structured decision log (OWASP: "Log structured decision metadata for high-risk actions") belong in your own store. ([owasp-cs](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html)) Topic 10.7 builds on that log.

**Long waits use `defer`**

If approval can take hours, holding a process open is wasteful and fragile. The documented pattern is a `PreToolUse` hook that returns `defer`. The run ends with `stop_reason: "tool_deferred"`, your service stores the `deferred_tool_use` details and asks the human, and a later `claude -p --resume <session-id>` run applies the answer. ([hooks](https://code.claude.com/docs/en/hooks))

A deferred call has no timeout or retry limit of its own, and the session is kept until the cleanup sweep (30 days by default). ([hooks](https://code.claude.com/docs/en/hooks)) So "no reply" is still your job. Content team advice: your service should set a deadline, and on expiry make the hook return a deny when the session is resumed (a hook `deny` is standard `PreToolUse` behaviour; the defer section does not describe it in detail).

**Headless runs deny instead of asking**

A scheduled or pipeline agent with no human uses `dontAsk`, so each call that would prompt is denied outright. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**What the human sees**

Content team advice: show the exact command or payload. Approve exactly what was shown. If you do change the input ("approve with changes"), show the changed version before it runs.

**Clarifying questions share the callback**

`AskUserQuestion` calls arrive at the same callback. Their input has a `questions` array. Each question has `question`, `header` (at most 12 characters), `options` (2 to 4, each with `label` and `description`) and `multiSelect`. You return `answers` keyed by question text, and pass the original `questions` back. There are 1 to 4 questions per call. The tool is not available in subagents. If you set a `tools` array, include `AskUserQuestion` in it. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**Logging**

Content team advice: log each decision now, with who, what, when and the outcome. Topic 10.7 builds the audit log on top of it.

**Testing**

Content team advice: keep the three fake approvers in your test suite. Refusal and no reply are then tested on every change, without a person.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **The callback is the last step.** Calls approved by a mode or an allow rule never reach it. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- **No built-in timeout.** The callback can stay pending indefinitely. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- **A deny is feedback, not a stop.** Claude "may adjust its approach" after a deny. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) It may look for another way to the same result. The gate on that other route, and your deny rules, are what hold.
- **A matcher covers only the tools it names.** A `Write|Edit` hook does not cover a `Bash` write to the same file. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **`defer` is narrow.** Only `-p`, only single tool calls. Otherwise it is ignored with a warning. ([hooks](https://code.claude.com/docs/en/hooks))
- **A person can approve without reading.** Content team judgement: a gate that fires on every call trains the human to press yes. Gate by risk.
- **The human is not a security control against every attack.** Content team judgement: if the display is unclear or incomplete, a person will approve something they did not understand. Keep the sandbox (10.5) and least privilege (10.3) underneath the gate.
- **The human can be manipulated (added 2026-11, deepening).** OWASP ASI09 describes agents earning trust and attackers using it, so a "yes" is evidence only if the display is honest and the approver reads it (3.15). ([asi09](https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/))
- **The SDK has no approver identity, no two-person rule and no argument binding (added 2026-11, deepening).** You build them (3.13, 3.14). ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- **A deny does not cap retries (added 2026-11, deepening).** The docs say "Claude sees this message and may adjust its approach" and describe no retry limit. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) Cap retries in your code.
- **Remembered rules skip the human later (added 2026-11, deepening).** See 3.17.
- **Two approvers cost time (added 2026-11, deepening).** NIST warns to weigh dual authorization where "immediate responses are necessary". ([nist-ac3-2](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-3/ac-3-2/))
- **Maturity (added 2026-11, deepening).** Risk tiering, exact-action binding, short expiry and fail-closed are **Established** security practice (OWASP, NIST wording). ASI09 and the OWASP agentic list are **Emerging** (2026 first edition). `PermissionRequest`, `defer`, `PermissionDenied`, `onFailure` and `permissionPrompts` are **Emerging** (version-gated, several TypeScript-only). Approval-fatigue measurement and classifier-as-approver are **Experimental**: Anthropic's 93% figure has no stated method.
- **The Python workaround.** The docs' Python samples still need streaming input plus a dummy hook, and label it a "Required workaround". Whether a plain string prompt works in current versions was not verified in the brief. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Deny rules / `disallowed_tools` | A hard block with no human and no waiting. Holds even in `bypassPermissions`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) | The agent can never do the action, even when it is right to. | Taught in 10.3 |
| `PreToolUse` hook returning `deny` | Your own logic, run for every matching call, including auto-approved ones. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) | Code to own; a matcher can miss a route. | Emerging (API names) |
| `PreToolUse` hook returning `ask` | Prompts the user to confirm. ([hooks](https://code.claude.com/docs/en/hooks)) | Still needs a human present. | Emerging |
| `PreToolUse` hook returning `defer` | The process can exit and resume after the human answers. ([hooks](https://code.claude.com/docs/en/hooks)) | `-p` only, single tool call only. | Emerging |
| `dontAsk` mode | A safe default with no human: anything that would prompt is denied. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) | No approvals at all. | Emerging (API names) |
| `auto` mode | A model classifier allows or blocks each reviewed action. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) | A model decides, not a person. Anthropic says it is "not a drop-in replacement for careful human review on high-stakes infrastructure". ([auto-mode](https://www.anthropic.com/engineering/claude-code-auto-mode)) | Experimental (added 2026-11, deepening) |
| LangGraph `interrupt()` (added 2026-11, deepening) | Pauses graph execution and returns a value to the caller; resume with `Command(resume=...)`. ([langgraph](https://docs.langchain.com/oss/python/langgraph/interrupts)) | Different framework. Needs a checkpointer; the node restarts from its beginning on resume. | Optional alternative, not rated in the brief |

**LangGraph interrupts compared (added 2026-11, deepening)**

If you build on LangGraph instead of the Agent SDK, the same four gate parts exist in other words. ([langgraph](https://docs.langchain.com/oss/python/langgraph/interrupts))

- `interrupt()` "pauses graph execution and returns a value to the caller". The argument is any JSON-serializable value, which is your "display".
- You resume with `Command(resume=...)`. "The value passed to `Command(resume=...)` becomes the return value of the `interrupt` call." That is your "decision".
- A checkpointer is required ("use a durable checkpointer in production"). `thread_id` is "effectively your persistent cursor"; resume needs the same one.
- Caveats: "the runtime restarts the entire node from the beginning" on resume, so side effects before `interrupt` run again and must be idempotent (safe to repeat). Do not wrap `interrupt` in a bare try/except, because the pause is implemented as an exception. Interrupt order inside a node must be stable ("Matching is strictly index-based").
- No timeout: the graph "waits indefinitely until you resume execution". This is the same no-reply problem as `canUseTool`, so you add the deadline.
- With an external approval system, treat the resume value as the operator's acknowledgement, not the approval decision. If approval is still pending, call `interrupt` again. This mirrors the Claude `defer` loop.
- The approve/reject pattern: the node calls `interrupt({...})`, then returns `Command(goto="proceed")` if the resume value is truthy, else `"cancel"`.

This lesson gives no LangGraph code: the brief could not quote the full code block, and the install command was not shown on the page it read.

**When not to use an approval gate**

- When no human will be there to answer. Use `dontAsk` and deny rules. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- When the action must never happen. Use a deny rule, not a question. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- When the action is read-only and low risk. Content team judgement: asking adds delay and trains people to approve without reading.
- When the agent makes so many risky calls that a person cannot review them. Content team judgement: redesign the task or narrow the tools (10.3) rather than adding more prompts.

---

## 8. Common mistakes

**1. No timeout on the wait**

- *How to spot it:* the agent hangs with no output when nobody answers. Test with the `never_replies` approver.
- *How to fix it:* wrap the wait in your own timeout and return a deny when it fires. The SDK will not do it: the callback can stay pending indefinitely. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**2. Treating no reply as approval (failing open)**

- *How to spot it:* with the `never_replies` approver, the action still runs after the timeout.
- *How to fix it:* the timeout branch must return `PermissionResultDeny`. (Content team advice.)

**3. Putting the only safety check in `canUseTool`, then turning on a mode or allow rule**

- *How to spot it:* a risky call runs and your callback never printed anything. The options contain `acceptEdits`, `bypassPermissions` or an allow rule for that tool. In TypeScript, a process warning with code `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED` appears when `canUseTool` is passed with `bypassPermissions` or with a bare-name `allowedTools` entry.
- *How to fix it:* put rules that must always hold in a `PreToolUse` hook or a deny rule. Both apply even in `bypassPermissions`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**4. Expecting `allowed_tools` to restrict `bypassPermissions`**

- *How to spot it:* `allowed_tools=["Read"]` is set, yet `Bash`, `Write` and `Edit` still run.
- *How to fix it:* use `disallowed_tools` to block, or do not use `bypassPermissions`. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**5. A deny message that only says "no"**

- *How to spot it:* after a refusal, the agent asks for the same action again, or tries a near copy.
- *How to fix it:* say why and what to do instead. Claude sees the message. The docs' own example: "User doesn't want to delete files. They asked if you could compress them into an archive instead." ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**6. The same message for "refused" and "no reply"**

- *How to spot it:* your log cannot tell you whether a person said no or nobody answered.
- *How to fix it:* use two different deny messages and two different log outcomes. (Content team advice.)

**7. Leaving out `updated_input` on allow**

- *How to spot it:* you approved, but the call is denied with a validation error.
- *How to fix it:* return `PermissionResultAllow(updated_input=input_data)`. Before Claude Code v2.1.207, an allow without it was rejected. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**8. Removing the dummy hook or using a plain string prompt in Python**

- *How to spot it:* the callback is never called, or the stream closes early.
- *How to fix it:* keep streaming input and the dummy `PreToolUse` hook that returns `{"continue_": True}`. The docs call it a required workaround. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**9. Showing the human only the tool name**

- *How to spot it:* the prompt says "Allow Bash?" and nothing else.
- *How to fix it:* show `input_data["command"]` for `Bash`, and the relevant fields for other tools. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) (That it should be the exact payload is content team advice.)

**10. Changing the input after the human approved it**

- *How to spot it:* the command that ran differs from the command that was shown.
- *How to fix it:* pass back the same input that was shown. If you modify it, show the modified version first. (Content team advice.)

**11. Asking about every call**

- *How to spot it:* dozens of prompts per task; the approver answers in under a second each time.
- *How to fix it:* gate by risk. Allow read-only tools, ask for writes and outside effects, hard-deny the rest. (Content team advice.)

**12. Using `defer` in the wrong place**

- *How to spot it:* a warning in the log and the call goes through the normal permission flow instead of ending the turn. The session is interactive, or Claude made several tool calls in the turn.
- *How to fix it:* use `defer` only with `-p`, and expect it to be ignored when a turn has more than one tool call. ([hooks](https://code.claude.com/docs/en/hooks))

**13. Trusting a hook timeout to act as a deny**

- *How to spot it:* a settings-file approval hook of type `command`, `http` or `mcp_tool` times out, and the tool call carries on through the normal permission flow. (This rule is for settings-file hooks. An SDK `PreToolUse` Python callback that times out is blocked by default.)
- *How to fix it:* a timed-out settings-file hook does not block the call by default. Set `onFailure: "block"` so it fails closed. ([hooks](https://code.claude.com/docs/en/hooks), [sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**14. A gate that asks in a headless run**

- *How to spot it:* a scheduled job hangs, or `AskUserQuestion` calls are denied unexpectedly.
- *How to fix it:* use `dontAsk` with a short allow list for runs with no human. In that mode `AskUserQuestion` is denied, not prompted. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**15. An `Edit|Write` hook as the only guard on a file**

- *How to spot it:* the protected file changed through a `Bash` command.
- *How to fix it:* the `Write|Edit` matcher does not cover a Bash write. Cover `Bash` as well. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**16. Approval not bound to the arguments (added 2026-11, deepening)**

- *How to spot it:* the stored approval is a `user_confirmed` flag or a tool name. The command that ran differs from the one shown, or an old approval runs a new call.
- *How to fix it:* store actor, tool, normalized arguments (hash), timestamp and expiry; check and consume atomically just before running; new parameters need new approval. ([owasp-cs](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html)) Part 4 is a sketch.

**17. The requester approves their own request (added 2026-11, deepening)**

- *How to spot it:* the log shows the same identity as requester and approver, or approvals typed into a shared channel with no login.
- *How to fix it:* tie the approver to your own identity system, block self-approval, require a second approver for tier 3. ([nist-ac5](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-5/), [nist-ac3-2](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-3/ac-3-2/))

**18. Showing the model's own words as the reason (added 2026-11, deepening)**

- *How to spot it:* the prompt shows the Bash `description` or a model-written rationale as the main text, or renders it as live HTML or links.
- *How to fix it:* show your own plain summary from `tool_name` and `tool_input`, and render fields as inert text. The docs do not say which context fields are model-authored, so treat all as untrusted. ([asi09](https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/), [python](https://code.claude.com/docs/en/agent-sdk/python))

**19. Echoing back every suggestion on "always" (added 2026-11, deepening)**

- *How to spot it:* `.claude/settings.local.json` grows; later calls run with no prompt; `updated_permissions=context.suggestions` appears in code.
- *How to fix it:* filter to one narrow `addRules` allow entry, prefer `session`, and audit the file. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input), [python](https://code.claude.com/docs/en/agent-sdk/python))

**20. A hook error treated as a pass (added 2026-11, deepening)**

- *How to spot it:* a policy hook or callback throws, returns invalid output, or has a path with no `return`, and the action still runs (the app sees a message with `tag` `hook_callback_failed`). A callback that merely times out is a different case: a `PreToolUse` callback timeout is already blocked by default.
- *How to fix it:* set `on_failure="block"` on the hook (Python SDK 0.2.177+). Do not catch your own error and return `{}` in a guard: that is not a failure, so nothing blocks. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**21. Measuring nothing about approvers (added 2026-11, deepening)**

- *How to spot it:* you cannot say the approval rate, or the median time to decide, per approver and tool.
- *How to fix it:* log structured decision metadata, then track the metrics in 3.16 and add canary prompts that should be refused. (The metrics are content team advice; the logging line is OWASP's.) ([owasp-cs](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Claude wants to run a `Bash` command that deletes a file. Walk through the six steps that decide the call, in order. At which step is your `canUseTool` gate? Name two settings that would make the call run without your gate ever being asked, and say where you would put a check that still catches it.
2. The human refuses. What exactly does your callback return, what does the agent receive, and what might the agent do next? Give an example of a weak deny message and a strong one, and explain the difference in what the agent is likely to do.
3. Nobody answers. What does the SDK do on its own? What must your code do, and why must the result be a deny rather than an allow? Then explain when you would use `defer` instead of waiting in the callback, name its two limits, and say what you would use when there is no human at all.

4. (Added 2026-11, deepening.) Design a tier table for an agent that can read files, edit files, send email and run payments. For each tier say the policy, what the human is shown, and what happens on no reply. Then say which tier needs two approvers and why.
5. (Added 2026-11, deepening.) What must an approval record hold so that it cannot be replayed or used on different arguments? Say when it is checked and why the check and the use must be one atomic step.
6. (Added 2026-11, deepening.) Name two ways an approver can be fooled or worn down (ASI09 and approval fatigue), and for each give one thing your gate does about it. Then explain why echoing back all `suggestions` is risky.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Handle approvals and user input — https://code.claude.com/docs/en/agent-sdk/user-input
- Configure permissions — https://code.claude.com/docs/en/agent-sdk/permissions
- Intercept and control agent behavior with hooks (SDK) — https://code.claude.com/docs/en/agent-sdk/hooks
- Hooks reference — https://code.claude.com/docs/en/hooks (a long page; the brief read the relevant sections only)
- Agent SDK Python reference — https://code.claude.com/docs/en/agent-sdk/python
- Agent SDK quickstart — https://code.claude.com/docs/en/agent-sdk/quickstart
- `claude-agent-sdk` on PyPI (version only) — https://pypi.org/project/claude-agent-sdk/
- (Added 2026-11, deepening) OWASP AI Agent Security Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
- (Added 2026-11, deepening) OWASP ASI09 Human-Agent Trust Exploitation — https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/
- (Added 2026-11, deepening) OWASP Top 10 for Agentic Applications 2026 — https://genai.owasp.org/top-10-for-agentic-applications-2026/
- (Added 2026-11, deepening) Anthropic: Claude Code auto mode — https://www.anthropic.com/engineering/claude-code-auto-mode
- (Added 2026-11, deepening) LangGraph interrupts — https://docs.langchain.com/oss/python/langgraph/interrupts
- (Added 2026-11, deepening) NIST SP 800-53 AC-5 (csf.tools mirror, not nist.gov) — https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-5/
- (Added 2026-11, deepening) NIST SP 800-53 AC-3(2) (csf.tools mirror) — https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-3/ac-3-2/

**Content team advice, not from the docs.** These points are marked where they appear: fail closed on timeout; different messages for refused and no reply; gate by risk; show the exact payload and approve what was shown; put hard rules in hooks or deny rules; cap retries after a refusal; log each decision; test with fake approvers. Added in the deepening: the tier table (0 to 3) and its tier 3 mapping; the `args_hash` approval record and its field names; the approval-fatigue metrics and canary prompts; the narrow `suggestions` filter (`addRules`, `session`); the `interrupt=True` versus `interrupt=False` guidance.

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson has been run.
- `asyncio.wait_for`, `asyncio.TimeoutError` and `asyncio.sleep` are Python standard library, assumed from topic 1.4. The brief names `asyncio.wait_for` as an example but has no reference code for it. Whether cancelling the approver this way behaves cleanly inside the SDK callback is untested.
- The brief has no reference code for a real human prompt with a timeout. The docs' sample uses a blocking `input(...)`.
- Whether read-only tools such as `Read` reach `canUseTool` in `default` mode is not stated in the brief. The `READ_ONLY` branch handles them if they do.
- What the transcript or session holds after `PermissionResultDeny(interrupt=True)`, and how to continue afterwards, is not described in the docs read.
- Whether a Python `PermissionRequest` hook combined with `can_use_tool` has a tie-break beyond "whichever decides first applies": not described.
- The hooks reference "Permission update entries" section was not reached; `PermissionUpdate` values come from the Python reference only.
- Any OWASP guidance on approver identity beyond "the approval belongs to the current actor" and the step-up authentication sentence: not captured.
- Only the `PermissionRequest` input and decision tables and the allow example were read. No Python SDK `PermissionRequest` callback example was found; the Part 6 deny callback is assembled from the field table.
- The ASI09 page was read as a summary, not quoted in full. A claim that ASI09 mitigations include "approvals tied to an authenticated human" came from a search summary of a third-party guide and is unconfirmed, so it is not used here.
- Whether `ToolPermissionContext.title`, `description` or `display_name` hold model-authored text, and whether the SDK escapes them: no source states it.
- No official source gives a way to measure approval fatigue. Anthropic's 93% has no stated method.
- No Anthropic page gives a risk-tier scheme; only the OWASP cheat-sheet example was read. NIST AC-5 and AC-3(2) are generic, read through a mirror, not agent-specific.
- LangGraph: full code block and install command not read; no LangGraph sample is given.
- PyPI and npm versions were not re-fetched on 2026-11-27.
- There is no reference code for the `defer` round trip; section 3.10 describes it from the hooks reference text.
- Whether `can_use_tool` works with a plain string prompt in current versions.
- The latest `@anthropic-ai/claude-agent-sdk` npm version, a current model ID, and the exact per-run cost. The SDK uses its default model unless `model` is set.
- Neither the 10.3 nor the 4.4 lesson existed when this was written. Names were taken from their rows in `TOPICS.md` only.
