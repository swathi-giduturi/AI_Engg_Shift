# 10.6 Human-in-the-loop approvals: cheat sheet

**What it is:** an approval gate in front of risky tool calls, where a person says yes or no, with a defined result for refusal and for no reply.

**Maturity:** the practice is **Established**. The exact API names (`canUseTool`, `PreToolUse` hooks; SDK is 0.2.x, pre-1.0) are **Emerging**. `defer` is **Emerging** (`-p` only, single tool call only). Code is a learning prototype, **not run by the content team**: verify it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Approval gate | Point in code where a step waits for a human. Four parts: trigger, display, decision, fallback. |
| `canUseTool` (`can_use_tool`) | Callback the SDK calls to ask permission or clarifying questions; execution pauses until it returns. |
| Fail closed / open | No answer means deny (closed). No answer means allow (open, unsafe). |
| Approver | Small async function (tool name, shown payload) returning True/False; swap a fake in for tests. |
| `PreToolUse` hook | Code at step 1 of the order; runs even for auto-approved calls; a deny holds in `bypassPermissions`. |
| `defer` | Hook decision that ends the turn so the call can resume later after a human answers. |
| `dontAsk` | Mode that denies any call that would otherwise prompt; for headless runs. |
| Headless | No person watching (for example a scheduled job). |
| `PermissionRequest` hook | Fires when a call needs a decision; runs alongside `canUseTool`, first to decide wins. Output: `hookSpecificOutput.decision` with `behavior` allow/deny, `updatedInput`, `updatedPermissions` (allow), `message`, `interrupt` (deny). Exit code 2 is not a decision. |
| `Notification` `permission_prompt` | Fires ~6 s into a `canUseTool` wait (SDK; TS 0.3.233+, Python 0.2.139+). For a Slack ping. Async output cannot decide. |
| Risk tiers | Content team scheme: 0 read-only, 1 reversible local, 2 external effects (human, exact args), 3 irreversible (two approvers or deny). Unknown tool = tier 2+. OWASP: unknown tools fail closed. |
| Bound approval | Record: actor, tool, normalized args (hash), timestamp, expiry; check and consume atomically; new args need new approval. Hash is our design, not OWASP's. |
| ASI09 | OWASP Human-Agent Trust Exploitation: the approver is a target. Show your own risk summary, not model rationales. |
| Approval fatigue | Anthropic: users accept 93% of prompts (no method given); auto mode escalates after 3 consecutive or 20 total denials (`-p`: process terminates). OWASP: per-action approval "becomes habitual". No official way to measure it. |
| `interrupt` | On deny: `False` = tool blocked, Claude replans; `True` = whole turn stops (`terminal_reason` `aborted_tools`/`aborted_streaming`). |
| `suggestions` / `updated_permissions` | Approve-and-remember. Filter to one narrow `addRules` allow; never echo the whole list. Max 4,096 items. |

## 2. How it works (the six-step order)

Claude picks a tool call, then six steps decide it, in order:

1. **Hooks** (`PreToolUse`) run first and can deny.
2. **Deny rules**: match means denied, callback not called.
3. **Ask rules**: match means go to `canUseTool`, even in `bypassPermissions`.
4. **Permission mode**: `acceptEdits` / `bypassPermissions` can approve here; the callback is skipped.
5. **Allow rules**: match means approved, callback skipped. In `dontAsk`, no match means denied.
6. **`canUseTool`** (last): show the exact payload, wait with YOUR timeout, then Allow / Deny (refused) / Deny (no reply).

"Auto-approved tools never reach `canUseTool`." Hard rules go in hooks or deny rules; the callback is the human step only.

## 3. Syntax and commands

```python
ClaudeAgentOptions(can_use_tool=can_use_tool, hooks={"PreToolUse": [HookMatcher(matcher=None, hooks=[dummy_hook])]})
PermissionResultAllow(updated_input=input_data)   # always pass updated_input
PermissionResultDeny(message="why, and what to do instead")  # also has interrupt=False
```

```python
APPROVAL_TIMEOUT_SECONDS = 60
try:
    approved = await asyncio.wait_for(
        APPROVER(tool_name, shown), timeout=APPROVAL_TIMEOUT_SECONDS)
except asyncio.TimeoutError:   # the "no reply" path: fail closed
    return PermissionResultDeny(
        message="No reply from the approver in time. The action was NOT run. "
        "Do not retry it. Stop and report what is still pending.")
```

```python
# Required workaround (Python): streaming input + dummy hook keeps the stream open
async def dummy_hook(input_data, tool_use_id, context):
    return {"continue_": True}
```

```python
# Hook deny (empty {} = no decision)
return {"hookSpecificOutput": {"hookEventName": input_data["hook_event_name"],
        "permissionDecision": "deny", "permissionDecisionReason": "Cannot modify .env files"}}
HookMatcher(matcher="Write|Edit", hooks=[protect_env_files])   # does not cover a Bash write to the same file
```

```bash
python3 -m venv .venv && source .venv/bin/activate && pip install claude-agent-sdk
export ANTHROPIC_API_KEY=your-api-key
claude -p --resume <session-id>      # defer: resume after the human answers
```

```python
# Approval record (content team design, not run): bind to exact args
canon = json.dumps({"tool": name, "input": tool_input}, sort_keys=True, separators=(",", ":"))
args_hash = hashlib.sha256(canon.encode()).hexdigest()
# at execution: check approver != requester, not used, not expired, hash equal; then flip used atomically
# approve-and-remember, filtered (docs): [s for s in context.suggestions if s.destination == "localSettings"]
# fail closed on hook error: HookMatcher(matcher="Bash", hooks=[check_policy], on_failure="block")  # Python 0.2.177+
```

```json
{"hookSpecificOutput": {"hookEventName": "PermissionRequest",
  "decision": {"behavior": "allow", "updatedInput": {"command": "npm run lint"}}}}
```

Other names: `permissionDecision` values `deny`, `defer`, `ask`, `allow`; `stop_reason: "tool_deferred"`; `deferred_tool_use` (`id`, `name`, `input`); `disallowed_tools`; `allowed_tools`; `permissionMode: "dontAsk"`; TypeScript `canUseTool`, `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED`. Callback args: `tool_name`, `input_data`, `context` (Python `signal` is reserved; do not rely on it).

## 4. Decision rules

- Use `canUseTool` for writes and outside effects; not for read-only calls (allow `Read`, `Glob`, `Grep`) or must-never actions.
- Use a deny rule or `PreToolUse` hook deny for actions that must never happen; not a question.
- Use `dontAsk` + short allow list when no human is there; not an asking gate.
- Use `defer` when the human may take hours; not in interactive sessions or turns with several tool calls (ignored with a warning).
- Use `disallowed_tools` to block under `bypassPermissions`; not `allowed_tools` (does not restrict it).
- Use a hook matcher that covers `Bash` too; not `Write|Edit` alone.
- Gate by risk; not every call (people approve without reading).
- Use `PermissionRequest` hook or `Notification` `permission_prompt` to tell a human; not to decide (Notification async output cannot block).
- In `-p` with no hook and no callback, a would-prompt call is denied (fails closed).
- Use `interrupt=True` to stop the whole task; `False` plus a helpful message to let the agent replan.
- Use `on_failure="block"` on policy hooks: a callback that throws, returns invalid output or returns nothing lets the action go ahead by default (`hook_callback_failed`). A `PreToolUse` SDK callback that times out is already blocked by default (timeout set on `HookMatcher`, default 600 s). Only settings-file `command`/`http`/`mcp_tool` hooks continue on timeout.
- Tier 3 actions: two distinct approvers (NIST AC-3(2) dual authorization), approver not requester (AC-5); the SDK has no built-in for either.
- Do not rely on `Bash(rm *)` deny alone: it matches "as written", so `/bin/rm` falls through to the mode.

## 5. Common mistakes

- No timeout on the wait → wrap in your own timeout; the SDK waits indefinitely.
- Timeout returns allow (fails open) → timeout branch returns `PermissionResultDeny`.
- Only safety check in `canUseTool` plus `acceptEdits` / allow rule → move it to a `PreToolUse` hook or deny rule.
- Allow without `updated_input` → `PermissionResultAllow(updated_input=input_data)`.
- Deny message just "no" → say why, that nothing ran, what to do instead.
- Same message for refused and no reply → two messages, two log outcomes.
- Human sees only the tool name → show the `command` or full payload.
- Input changed after approval → pass back what was shown, or show the changed version first.
- Removed dummy hook or plain string prompt (Python) → keep streaming input + dummy hook.
- Settings-file hook timeout assumed to deny → set `onFailure: "block"` (default lets the call continue). SDK `PreToolUse` callback timeout already blocks.
- Asking in a headless run → `dontAsk` (`AskUserQuestion` is denied there).
- Approval not bound to args / replayable → hash args, expiry, one-time atomic consume.
- Requester approves own request → identity from SSO, block self-approval, second approver for tier 3.
- Model's `description` shown as the reason → your own summary; render all fields as inert text (docs do not say which are model-authored).
- Echoing all `suggestions` on "always" → filter to narrow `addRules`; prefer `session`; audit `.claude/settings.local.json`.
- Hook callback that throws or returns nothing treated as pass → `on_failure="block"`.
- No approver metrics → track approval rate, time to decide, repeated shapes, canary prompts (our advice).

## 6. Numbers and limits

- Callback timeout: none from the SDK ("can stay pending indefinitely"). Lesson example uses 60 s.
- Deferred call: no timeout or retry limit; session kept until `cleanupPeriodDays` sweep, 30 days by default (hooks docs via resources.md).
- Hook precedence: `deny` > `defer` > `ask` > `allow`.
- Allow without `updatedInput` rejected before Claude Code v2.1.207; "Approve and remember" needs `claude-agent-sdk` 0.1.80+ (Python).
- Python 3.10+; latest PyPI version seen 0.2.189 (checked 2026-11-25).
- `AskUserQuestion`: 1-4 questions, `header` max 12 chars, 2-4 options; not in subagents.
- Per-run cost not verified.
- Min versions: `on_failure="block"` Python 0.2.177+ / TS 0.3.317+; `permission_prompt` Notification TS 0.3.233+ / Python 0.2.139+; `suppressAlwaysAllowRule` TS 0.3.268+; TS `permissionPrompts: 'none'` Claude Code v2.1.259+.
- `updated_permissions` over 4,096 items: call denied.
- Deferred call: no expiry besides session cleanup (30 days); enforce your own.
- Not verified: whether `title`/`description` in the context are model-authored; transcript after `interrupt=True`; any official fatigue metric; any Anthropic tier scheme.
- LangGraph alternative: `interrupt()` + `Command(resume=...)`, needs checkpointer and same `thread_id`; node restarts on resume (side effects must be idempotent); waits forever, so add a deadline.

## 7. Interview one-liners

1. **How do you gate file deletion?** Allow read-only, ask for risky via `canUseTool`, hard-deny forbidden; show exact payload; four parts: trigger, display, decision, fallback.
2. **Human refuses, then?** Return `PermissionResultDeny` with why and what to do instead; cap retries in code and cover other routes with deny rules or hooks.
3. **Nobody answers?** The SDK waits forever; add a timeout that denies (fail closed), log it apart from refusals; `defer` for long waits; `dontAsk` with no human.
4. **We enabled `acceptEdits`; problem?** Yes: `canUseTool` is step 6, so mode-approved `rm` and edits skip it; put rules in a `PreToolUse` hook or deny rules.
5. **How to test without a person or model cost?** Use fake approvers (always yes, always no, never replies) in place of a person.

6. **Which actions need approval?** Tier by risk; only explicitly low-risk tools skip review; unknown tools fail closed; irreversible ones need exact-argument, expiring, one-time approval, ideally two people.
7. **How can an approver be attacked?** ASI09: fluent, persuasive agent output, fabricated rationales, previews with side effects; plus fatigue (users accept 93%). Show own summaries, canaries, metrics.

## 8. Links

- https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html (tiers, binding, fail closed)
- https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/ (attacks on the human)
- https://www.anthropic.com/engineering/claude-code-auto-mode (approval fatigue)
- https://code.claude.com/docs/en/hooks (PermissionRequest, defer)
- https://docs.langchain.com/oss/python/langgraph/interrupts (LangGraph alternative)

- https://code.claude.com/docs/en/agent-sdk/user-input (Essential: `canUseTool`, allow/deny, indefinite pending)
- https://code.claude.com/docs/en/agent-sdk/permissions (Essential: six-step order, modes, `dontAsk`)
- https://code.claude.com/docs/en/agent-sdk/hooks (Essential: `PreToolUse` deny, matchers)

## 9. Explain it back

Say each answer in your own words, without looking:

1. Walk the six steps that decide a `Bash` delete, in order. Which step is `canUseTool`? Name two settings that skip your gate, and where a check that still catches the call goes.
2. Human refuses: what does the callback return, what does the agent receive, and what might it do next? Weak versus strong deny message.
3. Nobody answers: what does the SDK do, what must your code do, and why deny not allow? When use `defer` (two limits), and what when there is no human?
4. Design a tier table and say which tier needs two approvers.
5. What must an approval record hold to stop replay and changed arguments?
6. Two ways an approver is fooled or worn down, and your gate's answer to each; why not echo all `suggestions`?
