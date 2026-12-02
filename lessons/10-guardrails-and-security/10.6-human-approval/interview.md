# 10.6 Interview questions

Practise answering each aloud in about two minutes. Each has notes on what a strong answer contains and a common weak answer.

---

## 1. "Your agent can delete files. How do you put a human approval step in front of that?"

**Strong answer contains:**
- Gate by risk: read-only calls allowed, risky calls ask, forbidden calls hard-denied.
- The `canUseTool` callback pauses the tool until you return allow or deny.
- The human sees the exact command or payload, and the approved input is the input that runs.
- The four parts: trigger, display, decision, fallback.
- A named fallback for refusal and for no reply.

**Common weak answer:** "I would print a message and ask yes or no before the tool." No fallback, no mention of what the agent does next, and no thought about which calls skip the prompt.

---

## 2. "The reviewer says no. What happens next?"

**Strong answer contains:**
- The callback returns a deny with a message. The tool does not run.
- The agent sees the message and may adjust, so the message must say why, that nothing ran, and what to do instead (the docs' example: offer to compress into an archive instead).
- The agent may still look for another route to the same result, so the real stops are a retry cap in code and deny rules or hooks on the other routes.
- A different message and log outcome for "refused" and "no reply".

**Common weak answer:** "It returns deny." Nothing about the message being the only channel to the agent, no retry cap, and the agent is assumed to give up.

---

## 3. "What if nobody answers the approval request?"

**Strong answer contains:**
- The SDK does not time out: the callback can stay pending indefinitely, so the run hangs.
- Add your own timeout and treat it as a deny. Fail closed, because silence is not consent.
- Silence is not a refusal either: log it separately and do not count it toward a refusal cap.
- For long waits, a `PreToolUse` hook returning `defer` so the process can exit; `-p` only and single tool calls only; the service must set its own deadline because a deferred call has none.
- With no human at all, `dontAsk` and a short allow list.

**Common weak answer:** "Default to allow after a while so the agent does not get stuck." That is failing open. Another weak answer: "The SDK handles timeouts."

---

## 4. "We built the approval in `canUseTool`, then turned on `acceptEdits` to reduce prompts. Is there a problem?"

**Strong answer contains:**
- Yes. `canUseTool` is step 6 of the six-step order. Mode and allow-rule approvals happen first and never reach it.
- `acceptEdits` auto-approves file edits and `rm`, `mv`, `cp` and similar inside working directories, so those skip the gate silently.
- Rules that must always hold go in a `PreToolUse` hook (step 1) or deny rules; both apply even in `bypassPermissions`. The callback is only the human step.
- How to detect it: a risky call ran and the callback never logged. (TypeScript also warns with `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED`.)
- A hook matcher covers only the tools it names, so cover `Bash` as well as `Write|Edit`.

**Common weak answer:** "It should still work, since the callback is still registered." Missing the evaluation order. Or a fix of "add more checks to the callback".

---

## 5. "How would you test an approval gate without a person and without paying for model calls?"

**Strong answer contains:**
- Make the human step a function you pass in (an approver), so a scripted fake can replace it: always yes, always no, never replies.
- Build the gate with a factory so timeout and refusal limit are arguments; use a tiny timeout in tests.
- Call the callback directly with a tool name and an input dictionary. It is an ordinary async function.
- Assert on: allow with unchanged input, deny on refusal, deny on timeout and on approver crash, different messages, retry cap, and that the log holds no payload.
- Keep these in the test suite so refusal and no reply are checked on every change. A few live runs on top, with a throwaway task.
- Limit: offline tests do not show how the model reacts to a deny message; only a live run does.

**Common weak answer:** "I would run it and click no." Manual, unrepeatable, covers only one path, and the no-reply path is never tried.

---

## Senior questions (added 2026-11, deepening)

## 6. "Design the approval flow for an agent that can send emails and issue refunds. Who approves what?"

**Strong answer contains:**
- Tiers by risk and blast radius: read-only auto; reversible local writes logged; external effects (email) with a human who sees the exact recipient and body; irreversible or financial (refunds above a limit) with two distinct approvers or a hard deny. Says plainly that the tier table is their own design, not a standard.
- Unknown tools default to human review (OWASP fail-closed idea).
- Approval bound to the exact arguments: actor, tool, normalized parameters (hash), expiry, one use, checked and consumed atomically just before running. Changed parameters mean a new approval.
- Identity from your own login or SSO, requester is not approver (separation of duties), second approver for tier 3 and rotating that duty (NIST AC-5, AC-3(2)); notes the SDK gives none of this.
- A no-reply policy per tier: deadline then deny with a distinct message, durable wait via `defer` for long waits, never auto-approve on timeout.
- Names the cost: two approvers slow things; NIST warns to weigh it.

**Common weak answer:** "Ask the user yes or no before each tool." No tiers, no binding, no identity, and no timeout policy.

---

## 7. "Our approvers accept almost everything in under a second. Is the human-in-the-loop control working?"

**Strong answer contains:**
- Probably not: approval fatigue. Cites Anthropic's auto-mode post (people stop paying attention; 93% accepted, no method given) and treats the number with care.
- Metrics, labelled as their own advice: approval rate and median decision time per approver and per tool, share of identical command shapes, prompts per session, denials per approver, and canary prompts that should be refused.
- Fixes: fewer prompts through scoped allow rules for repeated safe shapes, batching, prompts only for tier 2 and 3; not more warnings.
- Mentions that the human can also be misled (ASI09: fluent model rationale, authority and automation bias), so show your own plain summary and risk flags, not the model's `description`, and render fields as inert text.
- Keeps hard rules in hooks and deny rules so a tired human is not the only control; mentions the classifier approver (auto mode) as Experimental and not a replacement for review on high-stakes systems.

**Common weak answer:** "Train people to read more carefully" or "add a bigger warning." No measurement, no reduction in prompts, and nothing about the display.

---

## 8. "We added an 'always allow' button. What could go wrong?"

**Strong answer contains:**
- Mechanism: the callback gets `context.suggestions`; echoing entries into `updated_permissions` applies them, and a `localSettings` destination writes `.claude/settings.local.json`, so future sessions skip the prompt.
- Why it creeps: a stored allow rule later approves at step 5, and those calls never reach `canUseTool`, so nobody sees them again.
- Not just rules: `PermissionUpdate` also has `setMode` and `addDirectories`, so echoing the whole list can widen more than one thing. Python needs `claude-agent-sdk` 0.1.80 or later.
- Fix: an allow-list filter (only `addRules`, allow, narrow `rule_content`), prefer `session`, audit the file, expire rules; the docs' destination filter alone is not enough.
- Notes the 4,096-item limit exists but is not the control; the control is your filter.

**Common weak answer:** "Store what the user clicked." Nothing about suggestion types, scope, persistence or audit.

---

## 9. "The reviewer is on holiday and the request has been waiting for two days. What should the system do?"

**Strong answer contains:**
- The SDK will not time out the callback ("can stay pending indefinitely"), and a deferred call has no timeout or retry limit either, so the deadline is your service's job.
- Deny with a message that says no reply and not to retry without a new request, and log it as a separate outcome, not a refusal. Never auto-approve.
- For long waits use `defer` (`-p` only, single tool call only; the turn ends with `tool_deferred`; resume with `claude -p --resume`), and have the hook return `deny` after the deadline.
- Escalate or reassign to another approver, and send a notification. The `permission_prompt` Notification hook fires after about six seconds; it can tell but not decide.
- States what was not verified: what the transcript holds after an interrupt, and any tie-break between a `PermissionRequest` hook and the callback beyond "whichever decides first applies".

**Common weak answer:** "Auto-approve after 24 hours so work does not block." Fails open.
