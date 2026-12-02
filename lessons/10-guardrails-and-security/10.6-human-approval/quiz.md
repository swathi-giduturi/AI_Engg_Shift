# 10.6 Quiz — self-check

10 questions, easy to hard, plus 5 added in the 2026-11 deepening (questions 11 to 15). Answer in writing before you look at the answers at the end.

---

**1. (easy)** What are the four parts of an approval gate?

**2. (easy)** In the Agent SDK, which two situations trigger your `canUseTool` callback?

**3. (easy)** What must an allow result pass back in Python, on every version, and why?

**4. (easy)** The human refuses. What does your callback return, and who reads the message you put in it?

**5. (medium)** The callback's human never answers. What does the SDK do on its own, and what must your code do?

**6. (medium)** Why must a timeout produce a deny and not an allow? What is the name for this design?

**7. (medium)** Your gate checks a rule inside `canUseTool`. You then set `permission_mode="acceptEdits"` and the agent runs `rm` on a file in the working directory. Is your callback called? Why? Where should the rule live?

**8. (medium)** You set `allowed_tools=["Read"]` and `permission_mode="bypassPermissions"`. Can the agent run `Bash`? What do you use to block it?

**9. (hard)** A scheduled agent runs at night with nobody watching. Which permission mode do you use, what happens to a call that would otherwise prompt, and what does the recommended locked-down setup look like?

**10. (hard)** The human may take hours to answer. Describe the `defer` round trip in order, then give its two limits and say what "no reply" still means for your own service.

**11. (medium, added 2026-11, deepening)** What does `PermissionResultDeny(interrupt=True)` do differently from the default `interrupt=False`? Give one case for each.

**12. (medium, added 2026-11, deepening)** The human approved `ls` through your gate, and `rm -rf /tmp/x` ran. Name two things in the SDK or your code that make this possible, and say what an approval record must hold to prevent it.

**13. (hard, added 2026-11, deepening)** The agent asks for a payment tool. Which tier is it (using the lesson's table), who must approve, and why is the requester not allowed to be the approver? Which source ideas support each rule?

**14. (hard, added 2026-11, deepening)** Your approvers accept 99% of prompts, the median time to decide is 0.6 seconds, and a canary prompt that should be refused was approved. What does this suggest, what would you change first, and what would you not do?

**15. (hard, added 2026-11, deepening)** A teammate writes `updated_permissions=context.suggestions` for the "always" button. Give two things that can go wrong, and the filter you would use instead. Also say why the docs' own `localSettings` filter is not enough.

---

## Answers

**1.** A trigger (which tool calls stop and wait), a display (what the human sees), a decision (approve or refuse), and a fallback (what happens when no decision arrives). Most broken gates miss the fourth.

**2.** Permission to use a tool, and clarifying questions through the `AskUserQuestion` tool. Both arrive at the same callback, and execution pauses until you return.

**3.** `PermissionResultAllow(updated_input=input_data)`. Before Claude Code v2.1.207 an allow without `updated_input` was rejected and the call was denied with a validation error. Passing it is safe on every version, and it means the approved input is the input the human saw.

**4.** `PermissionResultDeny(message=...)`. The tool does not run. Claude sees the message and may adjust its approach, so the message should say why and what to do instead, not only "denied".

**5.** The SDK waits: the callback can stay pending indefinitely, and execution stays paused. Your code must add its own timeout (for example `asyncio.wait_for`) and return a deny when it fires, with a message different from the refusal message.

**6.** Because silence is not consent. If silence counted as approval, anyone who can delay or drop the message could get an action approved. Keeping the gate shut when it cannot get an answer is called failing closed. The opposite is failing open.

**7.** No. `canUseTool` is step 6 of 6 (hooks, deny rules, ask rules, permission mode, allow rules, `canUseTool`), and `acceptEdits` approves `rm` inside working directories at the mode step. "Auto-approved tools never reach `canUseTool`." Put the rule in a `PreToolUse` hook (step 1, runs for these calls) or a deny rule. Both hold even in `bypassPermissions`.

**8.** Yes. `allowed_tools` does not restrict `bypassPermissions`: `Bash`, `Write` and `Edit` are still approved. Use `disallowed_tools` (a deny rule), or do not use `bypassPermissions`.

**9.** `dontAsk`. Any call that would otherwise prompt is denied outright, without calling `canUseTool`. The locked-down pairing from the docs is `allowedTools: ["Read", "Glob", "Grep"]` with `permissionMode: "dontAsk"`. In this mode `AskUserQuestion` is denied rather than prompted.

**10.** (1) A `PreToolUse` hook returns `permissionDecision: "defer"`. (2) The turn ends with `stop_reason: "tool_deferred"`. (3) The caller reads `deferred_tool_use` (`id`, `name`, `input`) and shows it to a human. (4) Later the caller runs `claude -p --resume <session-id>`. (5) The hook runs again and returns `allow` (with `updatedInput`) or `deny`. Limits: honoured only with `-p`, and only when Claude makes a single tool call in the turn; otherwise it is ignored with a warning and normal permissions apply. A deferred call has no timeout or retry limit, and the session stays on disk until the cleanup sweep (30 days by default), so your service must set its own deadline and resume with a deny when it passes.

**11.** With `interrupt=False` (the default) the tool is blocked and Claude carries on, reading your message and replanning. Use it when you want the agent to find a safer route (for example, "compress instead of delete"). With `interrupt=True` the whole turn stops; a `ResultMessage.terminal_reason` of `aborted_streaming` or `aborted_tools` can result. Use it when a refusal means stop everything, such as a suspected attack. The docs do not say what the transcript holds after an interrupt, so test it.

**12.** (1) On allow, `updated_input` replaces what the tool runs with, so the callback can approve input A and run input B. (2) The approval was stored as a flag or a tool name, not tied to the arguments, so any later input matched it. (A replayed old approval is the same weakness.) The record must hold the actor, tool name, target and normalized parameters (for example a hash of sorted JSON), a timestamp and an expiry, plus a used flag; at run time recompute the hash from the input that will really run, check expiry, and flip `used` in one atomic step. Changed parameters need a new approval (OWASP AI Agent Security Cheat Sheet).

**13.** Payments are tier 3 in the lesson's table (irreversible or high blast radius): two approvers, or a hard deny. The requester must not approve their own request because of separation of duties (NIST AC-5: the person who asks should not be the person who approves). The second approver comes from dual authorization (NIST AC-3(2): approval of two authorized individuals; rotate the duty to reduce collusion). OWASP adds that a `user_confirmed` flag is not enough: the approval must belong to the current actor, so identity must come from your own login. The tier table itself is content team advice, not from an Anthropic page.

**14.** It looks like rubber-stamping, which is approval fatigue: a decision in about half a second is not a read, and approving a canary that should have been refused shows people are not reading. These thresholds are content team advice, not official numbers. First change: cut the number of prompts (move repeated safe command shapes to scoped allow rules, batch, keep prompts for tier 2 and 3), and keep canaries and the metrics running. Do not just add warnings or longer text; the lesson says that does not help. Anthropic's own post reports 93% acceptance without giving a method, and says its classifier approver is not a replacement for human review on high-stakes infrastructure.

**15.** Any two of: the list can contain a `setMode` update, so one click can change the permission mode; it can contain `addDirectories` entries; it can contain a rule broader than the one command shown; a stored allow rule later approves matching calls at step 5, which never reach `canUseTool`, so no human sees them again; the `localSettings` destination writes to `.claude/settings.local.json` which persists across sessions. Use an allow-list: only `addRules` with behavior `allow`, a narrow non-empty `rule_content`, destination `session`. The docs' filter keeps entries by destination only, so a `setMode` bound for `localSettings` passes it. Audit `.claude/settings.local.json` and expire remembered rules.
