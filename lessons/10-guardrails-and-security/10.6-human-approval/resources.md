# Resources for 10.6 Human-in-the-loop approvals

Topic row: 10.6, module 10, prerequisites 10.3 (least-privilege permissions) and 4.4 (hooks), JD R5. Outcome: add an approval gate before risky actions, including what happens on refusal and on no reply. Researched 2026-11-25. No note in "Notes for the content team" names 10.6. Folder 10.3 and 4.4 had no lesson.md yet, so names are taken from their TOPICS.md rows only.

Primary sources (all opened this run):
- A = https://code.claude.com/docs/en/agent-sdk/user-input
- B = https://code.claude.com/docs/en/agent-sdk/permissions
- C = https://code.claude.com/docs/en/agent-sdk/python
- D = https://code.claude.com/docs/en/hooks
- E = https://code.claude.com/docs/en/agent-sdk/hooks
- F = https://code.claude.com/docs/en/agent-sdk/quickstart

## 1. Key facts

1. Claude requests user input in two situations: permission to use a tool, and clarifying questions via the `AskUserQuestion` tool. Both trigger your `canUseTool` callback, which pauses execution until you return a response. https://code.claude.com/docs/en/agent-sdk/user-input
2. You pass the callback in options: Python `ClaudeAgentOptions(can_use_tool=handle_tool_request)`; TypeScript `{ canUseTool: handleToolRequest }`. https://code.claude.com/docs/en/agent-sdk/user-input
3. The callback receives three arguments: `toolName` / `tool_name`, `input` / `input_data` (tool-specific parameters), and `options` (TS) / `context` (Python, a `ToolPermissionContext`) carrying optional `suggestions` (proposed `PermissionUpdate` entries) and a cancellation signal: in TypeScript `signal` is an `AbortSignal`; in Python "the signal field is reserved for future use" (so do not rely on a cancellation signal in Python). https://code.claude.com/docs/en/agent-sdk/user-input
4. Common tool input fields: `Bash` has `command`, `description`, `timeout`; `Write` has `file_path`, `content`; `Edit` has `file_path`, `old_string`, `new_string`; `Read` has `file_path`, `offset`, `limit`. https://code.claude.com/docs/en/agent-sdk/user-input
5. Return shapes. Allow: Python `PermissionResultAllow(updated_input=...)`, TS `{ behavior: "allow", updatedInput }`. Deny: Python `PermissionResultDeny(message=...)`, TS `{ behavior: "deny", message }`. https://code.claude.com/docs/en/agent-sdk/user-input
6. On deny, the tool does not execute and "Claude sees the message and may adjust its approach". The deny message is therefore the way to tell the agent why and what to do instead. https://code.claude.com/docs/en/agent-sdk/user-input
7. Response patterns the docs list: Approve; Approve with changes (modify the input, e.g. sanitize paths); Approve and remember (echo a suggestion in `updatedPermissions`); Reject (block and say why); Suggest alternative (block, with guidance in the message); Redirect entirely (send new instruction via streaming input). https://code.claude.com/docs/en/agent-sdk/user-input
8. Python dataclasses: `PermissionResultAllow(behavior="allow", updated_input=None, updated_permissions=None)` and `PermissionResultDeny(behavior="deny", message="", interrupt=False)`. `interrupt` means "Whether to interrupt the current execution". https://code.claude.com/docs/en/agent-sdk/python
9. Python type: `CanUseTool = Callable[[str, dict[str, Any], ToolPermissionContext], Awaitable[PermissionResult]]`. `ToolPermissionContext` fields include `suggestions`, `tool_use_id`, `agent_id` (None for the main agent), `blocked_path`, `decision_reason`, `title`, `display_name`, `description`. https://code.claude.com/docs/en/agent-sdk/python
10. NO REPLY: "The callback can stay pending indefinitely. Execution remains paused until your callback returns." The SDK imposes no timeout of its own here, so the app must add one (see section 7). https://code.claude.com/docs/en/agent-sdk/user-input
11. For slow humans, the docs say to register a `PreToolUse` hook returning the `defer` decision instead of waiting in the callback, so the process can exit and resume later from the persisted session. https://code.claude.com/docs/en/agent-sdk/user-input
12. `PreToolUse` `permissionDecision` values: `"allow"` skips the permission prompt, "except for actions no mode auto-approves and reads from network paths" (it also does not skip approval for tools an Agent SDK app marks `always_ask`, unless the permission mode approves the call); `"deny"` prevents the call and the reason is shown to Claude; `"ask"` prompts the user to confirm; `"defer"` ends the turn so the tool can be resumed later (needs non-interactive `-p` mode). Precedence across several hooks: `deny` > `defer` > `ask` > `allow`. https://code.claude.com/docs/en/hooks
13. Defer round trip: hook returns `permissionDecision: "defer"`; the turn ends with `stop_reason: "tool_deferred"`; the caller reads `deferred_tool_use` (`id`, `name`, `input`) from the result; later runs `claude -p --resume <session-id>`; step 5: "The hook returns `permissionDecision: "allow"` with the answer in `updatedInput`. The tool executes and Claude continues." If the answer is not ready, "the hook can return `"defer"` again"; the page says to resume without a prompt "until the hook returns `"allow"` or `"deny"`". The page does not describe in detail what a resume-time `"deny"` does; that a hook `deny` refuses a call is ordinary `PreToolUse` behaviour (fact 12), not a statement from the defer section. "There is no timeout or retry limit"; the session stays on disk until the `cleanupPeriodDays` sweep (30 days by default). https://code.claude.com/docs/en/hooks
14. `"defer"` is honoured only with `-p` and only when Claude makes a single tool call in the turn; in interactive sessions it logs a warning and is ignored; with several tool calls it is ignored with a warning and the normal permission flow applies. https://code.claude.com/docs/en/hooks
15. Evaluation order (six steps): 1 Hooks, 2 Deny rules, 3 Ask rules, 4 Permission mode, 5 Allow rules, 6 `canUseTool`. `canUseTool` is the last step, so anything resolved earlier never reaches it. https://code.claude.com/docs/en/agent-sdk/permissions
16. Gap warning: "Auto-approved tools never reach `canUseTool`". A call approved by `acceptEdits`, `bypassPermissions` or an allow rule skips the callback, so checks placed there are silently bypassed. To check such calls use a `PreToolUse` hook, which runs for them too; a hook deny applies even in `bypassPermissions`. https://code.claude.com/docs/en/agent-sdk/permissions
17. Deny rules (`disallowed_tools`, settings) deny the call and `canUseTool` is not called, even in `bypassPermissions` mode. An `ask` rule in settings.json sends the call to `canUseTool` even in `bypassPermissions`. https://code.claude.com/docs/en/agent-sdk/permissions
18. Permission modes: `default` = no mode auto-approvals, unapproved calls trigger `canUseTool`; `dontAsk` = any call that would prompt is denied without calling `canUseTool`; `acceptEdits` = auto-approves file edits and `mkdir`, `touch`, `rm`, `rmdir`, `mv`, `cp`, `sed` inside working directories; `bypassPermissions` = runs without prompts except actions no mode auto-approves (use with caution); `plan` = Claude explores and plans, file-tool edits go to `canUseTool`; `auto` = a model classifier allows or blocks each reviewed action. https://code.claude.com/docs/en/agent-sdk/permissions
19. `dontAsk` is the headless "no human" answer: "Use when: you run a headless agent and want a hard deny for each call that would otherwise prompt." Recommended locked-down pairing: `allowedTools: ["Read","Glob","Grep"]` with `permissionMode: "dontAsk"`. https://code.claude.com/docs/en/agent-sdk/permissions
20. `allowed_tools` does not constrain `bypassPermissions`: with `allowed_tools=["Read"]` and `bypassPermissions`, `Bash`, `Write`, `Edit` are still approved. Use `disallowed_tools` to block. https://code.claude.com/docs/en/agent-sdk/permissions
21. TypeScript emits process warning code `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED` when `canUseTool` is passed with `bypassPermissions` or with a bare-name `allowedTools` entry (callback will not be invoked for those). https://code.claude.com/docs/en/agent-sdk/permissions
22. In `dontAsk` mode, `AskUserQuestion` and MCP tools marked `_meta["anthropic/requiresUserInteraction"]` are denied, not prompted. https://code.claude.com/docs/en/agent-sdk/permissions
23. Python workaround required for `can_use_tool` with a string-free stream: use streaming input (an async generator of `{"type":"user","message":{...}}`) plus a dummy `PreToolUse` hook returning `{"continue_": True}` "keeps the stream open for can_use_tool". https://code.claude.com/docs/en/agent-sdk/user-input
24. `AskUserQuestion`: input has a `questions` array (each with `question`, `header` max 12 chars, `options` 2-4 with `label` and `description`, `multiSelect`); return `answers` keyed by question text; pass the original `questions` back. Not available in subagents; 1-4 questions per call. If you set a `tools` array, include `AskUserQuestion`. https://code.claude.com/docs/en/agent-sdk/user-input
25. SDK hook that blocks a call: return `{"hookSpecificOutput": {"hookEventName": ..., "permissionDecision": "deny", "permissionDecisionReason": "..."}}`; an empty `{}` means no decision, normal permissions apply. The `Write|Edit` matcher does not cover a Bash write to the same file. https://code.claude.com/docs/en/agent-sdk/hooks
26. `PermissionRequest` hook fires when a tool call needs a permission decision (Python and TS); the docs suggest it to send external notifications (Slack, email, push) while Claude waits for approval. https://code.claude.com/docs/en/agent-sdk/user-input
27. Settings-file hooks only (not SDK Python callbacks): a timed-out `command`, `http` or `mcp_tool` hook does not block the call by default; the call continues through the normal permission flow unless `onFailure: "block"` is set. For SDK callback hooks the rule differs, see facts 88 to 91 (a timed-out `PreToolUse` callback blocks the call by default). https://code.claude.com/docs/en/hooks
28. Before Claude Code v2.1.207 an allow result omitting `updatedInput` was rejected and the call denied with a validation error; pass `updated_input=input_data` to be safe. https://code.claude.com/docs/en/agent-sdk/user-input
29. `acceptEdits` does not auto-approve a request when Claude "Removes a path that Claude Code recognizes as a critical path with `rm` or `rmdir`" (also: paths outside the working directory/added dirs, protected paths, some `touch` forms). Recognized critical-path `rm`/`rmdir` removals are not approved by an allow rule either; in `default`, `acceptEdits` and `bypassPermissions` they still fall through to `canUseTool`, where `decisionReason` starts with `Dangerous rm`. Under `bypassPermissions`, these also still reach `canUseTool`: Bash commands flagged `Dangerous rm operation not ruled out`, tools that require user interaction (`AskUserQuestion`, MCP tools with `_meta["anthropic/requiresUserInteraction"]`), org-`ask` connector tools, and (outside cloud sessions) custom tools marked `always_ask`. In `dontAsk` mode recognized critical-path removals are denied. A `PreToolUse` hook `allow` cannot approve them either. https://code.claude.com/docs/en/agent-sdk/permissions
30. WHERE `dontAsk` DENIES. Step 4 (permission mode) says: "In `default` and `dontAsk` mode, the call goes on to the allow rules." Step 5 (allow rules): "If a rule matches, the tool is approved." Step 6 (`canUseTool`): "In `dontAsk` mode, this step is skipped and the tool is denied". So in `dontAsk` the allow rules still apply; a call matching no allow rule is denied in place of step 6, and `canUseTool` is not called. https://code.claude.com/docs/en/agent-sdk/permissions

## 1b. Key facts: deepening additions (added 2026-11, deepening)

Extra sources opened 2026-11-27: G = https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/ ; H = https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html ; I = https://www.anthropic.com/engineering/claude-code-auto-mode ; J = https://docs.langchain.com/oss/python/langgraph/interrupts ; K = https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-5/ and https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-3/ac-3-2/ (NIST SP 800-53 text mirror, not nist.gov).

### A. Risk-tiering policy: which actions need approval (added 2026-11, deepening)

31. OWASP AI Agent Security Cheat Sheet, human-in-the-loop section: "Require explicit approval for high-impact or irreversible actions."; "Implement action previews before execution."; "Set autonomy boundaries based on action risk levels." https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
32. The same sheet's example maps tools to LOW, MEDIUM, HIGH and CRITICAL levels. Only the two mapped low-risk tools skip human review; medium, high, critical and unmapped tools need it. Its code comment: "Unknown tools fail closed. Only explicitly low-risk tools skip review." It adds that a classification "does not grant permission to run a tool"; the execution component must still check. https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
33. The same sheet: "Fail closed when risk classification, approval validation, policy lookup, or audit logging fails." https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
34. How tiers map onto Claude Agent SDK controls (all from the permissions page): auto-approve low risk with `allowed_tools` (bare name or scoped rule such as `Bash(npm test *)`); force a prompt with an `ask` rule in settings.json (reaches `canUseTool` even in `bypassPermissions`); hard-block with deny rules (`disallowed_tools=["Bash(rm *)"]`, denied in every mode); `dontAsk` turns every remaining prompt into a denial. Note the page says `Bash(rm *)` deny matches "as written", so `/bin/rm` falls through to the mode. https://code.claude.com/docs/en/agent-sdk/permissions
35. OWASP ASI09 mitigation list includes "adaptive trust calibration": scale autonomy and required oversight to contextual risk scores. https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/ (paraphrase; page text could not be quoted at length)

### B. Binding approval to exact arguments, expiry, replay (added 2026-11, deepening)

36. OWASP cheat sheet: "Bind approval to the exact action." and "Include the actor, tool name, target resource, normalized parameters, timestamp, and expiry in the approval record." https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
37. Same sheet: "Use short-lived authorization artifacts and replay protection for irreversible operations."; "Check and consume the approval in one atomic step immediately before execution"; "Changes to the target or parameters require new approval."; abuse-case test "Approval bypass: High-impact actions cannot execute without a valid, unexpired, parameter-bound approval". https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
38. Same sheet: "A `user_confirmed` flag is insufficient: the component must verify that the approval belongs to the current actor". https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
39. The cheat sheet does NOT name a hash. Hashing the normalized arguments is one way to meet "normalized parameters"; that is my design choice (section 7), not a documented requirement.
40. SDK detail that matters for binding: on allow, `updated_input` / `updatedInput` replaces what the tool runs with ("Approve with changes"). So the human can approve input A and the callback can run input B. For a PermissionRequest hook `updatedInput` "Replaces the entire input object" and "is re-evaluated against deny and ask rules". https://code.claude.com/docs/en/agent-sdk/user-input , https://code.claude.com/docs/en/hooks
41. Python callback context carries `tool_use_id` ("Identifier of the specific tool call this prompt is for. Always populated when delivered to `can_use_tool`"), so it can be a key for a one-time approval record. https://code.claude.com/docs/en/agent-sdk/python
42. Deferred tool calls (PreToolUse `defer`): the resume step re-runs the hook, which returns `allow` with the answer in `updatedInput`. (From existing fact 13.) The page does not describe any expiry of a deferred call other than session cleanup at `cleanupPeriodDays` (30 days default), so an app that wants expiry must enforce it itself. https://code.claude.com/docs/en/hooks

### C. Approver authentication, separation of duties, two-person rule (added 2026-11, deepening)

43. OWASP cheat sheet, full sentence (re-opened 2026-12-01): "Require step-up authentication for critical actions such as account recovery, payment initiation, privilege changes, bulk deletion, or production deployment." These five are natural tier 3 examples (mapping is my judgement, section 7). The sheet does not describe how to authenticate the approver beyond checking the approval belongs to the current actor. https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
44. OWASP ASI09 mitigation commentary (secondary summary, not the OWASP page itself): approvals tied to an authenticated human and tamper-proof logs linking prompt, recommendation and action. Source was a search summary only; treat as unconfirmed. See section 8.
45. NIST SP 800-53 AC-5 Separation of Duties: "Identify and document" duties and "Define system access authorizations to support separation of duties"; discussion: "Separation of duties addresses the potential for abuse of authorized privileges". https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-5/
46. NIST AC-3(2) Dual Authorization: "Enforce dual authorization for [Assignment: organization-defined privileged commands and/or other actions]."; "Dual authorization mechanisms require the approval of two authorized individuals to execute."; also called two-person control; "To reduce the risk of collusion, organizations consider rotating dual authorization duties."; it warns to weigh dual authorization where "immediate responses are necessary". https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-3/ac-3-2/
47. Claude Agent SDK has no built-in approver identity or two-person feature: `canUseTool` returns one allow/deny and the docs describe no approver field. Identity, roles and the second approver have to be built in the app (for example via a custom tool that "integrate[s] external approval systems", which the user-input page lists as a use for custom tools). https://code.claude.com/docs/en/agent-sdk/user-input

### D. Attacks on the human (ASI09) and safe rendering (added 2026-11, deepening)

48. OWASP Top 10 for Agentic Applications 2026 lists ASI01 Agent Goal Hijack, ASI02 Tool Misuse and Exploitation, ASI03 Identity and Privilege Abuse, ASI04 Agentic Supply Chain Vulnerabilities, ASI05 Unexpected Code Execution (RCE), ASI06 Memory & Context Poisoning, ASI07 Insecure Inter-Agent Communication, ASI08 Cascading Failures, ASI09 Human-Agent Trust Exploitation, ASI10 Rogue Agents. https://genai.owasp.org/top-10-for-agentic-applications-2026/
49. ASI09 in short (paraphrase of the OWASP entry): agents earn trust through fluent language, empathy and perceived expertise; attackers or misaligned designs exploit it; risk grows with authority bias and automation bias; the agent can be an untraceable influence because a human performs the final audited action. https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/
50. ASI09 example scenarios from the page: a coding assistant suggests a one-line fix that runs a malicious script; a poisoned invoice leads a finance copilot to recommend payment to attacker bank details and the manager approves; an agent fabricates audit rationales for a risky config change and the reviewer approves; a hijacked agent persuades an analyst to approve deleting a production database; a "read-only" preview pane triggers side effects when opened. https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/
51. ASI09 mitigations from the page: explicit confirmations / multi-step approval before sensitive access or risky actions; "Block any network or state-changing calls during preview context."; show a risk badge with provenance and expected side effects; warning banners, red borders and confirmation prompts for high-risk recommendations; avoid persuasive or emotional language in safety-critical flows; show plain-language risk summaries rather than model-generated rationales; confidence cues such as "low-certainty" or "unverified source"; plan-divergence detection; a way for users to report suspicious interactions; tamper-proof logs. https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/
52. Safe rendering of untrusted fields, tied to SDK names: the human sees `input` (Bash `command`, `description`, `timeout`; Write `file_path`, `content`). In the Bash input, `description` is written by the model. The OWASP advice to prefer risk summaries over "model-generated rationales" applies to it. In Python `context.title`, `display_name` and `description` also exist ("Full permission prompt sentence, such as `Claude wants to read foo.txt`. Use as the primary prompt text when present"; `display_name` "suitable for button labels"; `description` "Human-readable subtitle"). `context.decision_reason` is "Forwarded from a PreToolUse hook's `permissionDecisionReason` when the hook returned `"ask"`". https://code.claude.com/docs/en/agent-sdk/python
53. The docs do not say which of those fields are model-authored or sanitized, and they give no escaping rules. Whether `title`/`description` can carry model-influenced text is NOT stated (section 8). Treat every field as untrusted text.
54. The `AskUserQuestion` HTML preview (TypeScript, `toolConfig.askUserQuestion.previewFormat: "html"`): "the SDK rejects `<script>`, `<style>`, and `<!DOCTYPE>` before your callback runs"; the page tells you to check for `undefined` before rendering. This is the only rendering safeguard the user-input page states. https://code.claude.com/docs/en/agent-sdk/user-input

### E. Approval fatigue: measure and mitigate (added 2026-11, deepening)

55. Anthropic engineering post on auto mode: "Over time that leads to approval fatigue, where people stop paying close attention to what they're approving." and "in practice users accept 93% of them anyway." The post gives no method for the 93% figure. https://www.anthropic.com/engineering/claude-code-auto-mode
56. Mitigation Anthropic built: a classifier acts "as a substitute for a human approver" for actions with real downside; it treats anything the agent decides on its own as unauthorized until the user says otherwise; blocked actions go back to the agent as denials so it can find a safer path; repeated denials escalate to the human, with exact rule (re-opened 2026-12-01): "If a session accumulates 3 consecutive denials or 20 total, we stop the model and escalate to the human." and "In headless mode (`claude -p`) there is no UI to ask the human, so we instead terminate the process."; and the post says auto mode is "not a drop-in replacement for careful human review on high-stakes infrastructure." https://www.anthropic.com/engineering/claude-code-auto-mode
57. Same post, on approvals: broad allow rules that suit manual approval are dropped on entry to auto mode because they would hide the most dangerous commands from the classifier; "one earlier approval is not treated as a pattern" (paraphrase). https://www.anthropic.com/engineering/claude-code-auto-mode
58. SDK mode `auto`: "A model classifier reviews actions such as shell commands and network requests, allowing or blocking each one it reviews." In an SDK session in `auto`, recognized critical-path removals are denied by default without calling the callback. `PermissionDenied` hook (TypeScript only) fires when auto mode denies; JSON `hookSpecificOutput.retry: true` tells the model it may retry; "Claude Code doesn't reverse the denial itself." https://code.claude.com/docs/en/agent-sdk/permissions , https://code.claude.com/docs/en/hooks
59. OWASP cheat sheet says to monitor "for drift in approval behavior, repeated approval bypass attempts, elevated privilege usage," (continues in source) and to "Log structured decision metadata for high-risk actions". The sheet does not use the term "approval fatigue" but says (re-opened 2026-12-01): "Coding agents (CLI and IDE agents that run shell commands, edit files and push code) take many actions per session, so per-action human approval becomes habitual". https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
60. No official page opened gives a way to measure approval fatigue. Metrics are in section 7 (team advice).

### F. Approvals outside the terminal, durable long waits, PermissionRequest hook (added 2026-11, deepening)

61. `canUseTool` "can stay pending indefinitely"; for slow humans use the PreToolUse `defer` decision. (Existing facts 10, 11, 13, 14.) https://code.claude.com/docs/en/agent-sdk/user-input
62. `PermissionRequest` hook: "Runs when Claude Code is about to ask you for permission to use a tool. For a call that reaches a `--permission-prompt-tool` or the Agent SDK's `canUseTool` callback, the hooks run alongside your host, and whichever decides first applies." https://code.claude.com/docs/en/hooks
63. `PermissionRequest` input: `tool_name` and `tool_input` like PreToolUse but without `tool_use_id`; MCP tools also get an `mcp_server` object; optional `permission_suggestions` array of permission update entries (for example adding an allow rule or changing the permission mode). https://code.claude.com/docs/en/hooks
64. `PermissionRequest` output is a `decision` object inside `hookSpecificOutput` with `hookEventName: "PermissionRequest"`: `behavior` (`"allow"` or `"deny"`; it cannot approve what a deny rule refuses unless a mod overrides), `updatedInput` (allow only; replaces the whole input object; re-evaluated against deny and ask rules; `AskUserQuestion` and `ExitPlanMode` need it), `updatedPermissions` (allow only), `message` (deny only; tells Claude why), `interrupt` (deny only; "if `true`, stops Claude"). Exit code 2 is not read as a decision on this event. https://code.claude.com/docs/en/hooks
65. `-p` mode: "A call that would prompt you is denied there unless something approves it, such as a PermissionRequest hook." (page wording, in a run with neither `--permission-prompt-tool` nor `canUseTool`, outside `dontAsk`). So a headless job with no hook and no callback fails closed. https://code.claude.com/docs/en/hooks
66. With a PermissionRequest hook set `onFailure: "block"` (Python `on_failure="block"`) and a failed hook denies the request; for SDK matchers on `PermissionRequest` "the block counts only if it arrives before your `canUseTool` callback answers." Requires Python Agent SDK v0.2.177+ or TypeScript v0.3.317+. Without it, a callback that throws lets the action go ahead (the app gets a message whose `tag` is `hook_callback_failed`). https://code.claude.com/docs/en/agent-sdk/hooks
67. `Notification` hook with notification type `permission_prompt` fires "once a permission request has waited about six seconds on your `canUseTool` callback" in SDK sessions (TypeScript v0.3.233+, Python v0.2.139+). This is the documented trigger for "ping the approver on Slack". The hook's `message` field carries a human-readable description. https://code.claude.com/docs/en/agent-sdk/hooks
68. Notification hooks can return async output (`{"async_": True, "asyncTimeout": 30000}` in Python; `{ async: true, asyncTimeout: 30000 }` in TS): "Async outputs can't block, modify, or inject context into the operation since the agent has already moved on." So a Slack ping may be async, but the decision cannot be. https://code.claude.com/docs/en/agent-sdk/hooks
69. TypeScript only: `permissionPrompts: 'none'` stops the callback being called at step 6; a `PermissionRequest` hook still gets a chance to decide, and if it does not, the call is denied (Claude Code v2.1.259+). https://code.claude.com/docs/en/agent-sdk/permissions
70. Python SDK hooks available: `PermissionRequest` yes (Python and TS); `PermissionDenied` TypeScript only; `Notification` yes (both). https://code.claude.com/docs/en/agent-sdk/hooks
71. LangGraph alternative: `interrupt()` "pauses graph execution and returns a value to the caller"; the argument is any JSON-serializable value; resume with `Command(resume=...)` and "The value passed to `Command(resume=...)` becomes the return value of the `interrupt` call." A checkpointer is required ("use a durable checkpointer in production"); `thread_id` is "effectively your persistent cursor" and resume needs the same one. https://docs.langchain.com/oss/python/langgraph/interrupts
72. LangGraph caveats: "the runtime restarts the entire node from the beginning" on resume; side effects before `interrupt` re-run so must be idempotent; do not wrap `interrupt` in bare try/except (pause is implemented as an exception); interrupt order within a node must be stable ("Matching is strictly index-based"); the graph "waits indefinitely until you resume execution" (so no built-in timeout, same as `canUseTool`). Approve/reject pattern: node calls `interrupt({...})`, then returns `Command(goto="proceed")` if the resume value is truthy else `"cancel"`. https://docs.langchain.com/oss/python/langgraph/interrupts
73. LangGraph on external approval systems: treat the resume value as the operator's acknowledgement, not the approval decision; if approval is still pending, call `interrupt` again. This mirrors the Claude `defer` loop ("the hook can return `defer` again"). https://docs.langchain.com/oss/python/langgraph/interrupts

### G. Approve-and-remember and updatedPermissions creep (added 2026-11, deepening)

74. Mechanism: the callback's context carries `suggestions` (list of `PermissionUpdate`). Echo one back in `updated_permissions` to apply it. A suggestion with `destination` `localSettings` "writes the rule to `.claude/settings.local.json` so future sessions skip the prompt for matching calls". https://code.claude.com/docs/en/agent-sdk/user-input
75. Python `PermissionUpdate.type` values: `addRules` (add rules), `replaceRules`, `removeRules`, `setMode`, `addDirectories`, `removeDirectories`; `behavior` is `allow`, `deny` or `ask`; `destination` is `userSettings`, `projectSettings`, `localSettings` or `session`; rules are `PermissionRuleValue(tool_name, rule_content)`. (The one-line meaning of each type is from the names; the page gives a table row "The type of permission update operation" only.) https://code.claude.com/docs/en/agent-sdk/python
76. Limit: more than 4,096 items in `updated_permissions` (each `PermissionUpdate` counts one, and each entry in its `rules` or `directories`) makes Claude Code treat the result as invalid and deny the call; the denial text ends `updatedPermissions may hold at most 4096 updates, rules and directories in all.` https://code.claude.com/docs/en/agent-sdk/python
77. Why it is a creep risk (documented parts): a stored allow rule later approves matching calls at step 5, and allow-rule-approved calls "never reach `canUseTool`", so no human sees them again. A `PermissionUpdate` can also `setMode` or `addDirectories`, not only add a rule, so echoing back an unfiltered suggestions list can widen more than one rule. https://code.claude.com/docs/en/agent-sdk/permissions , https://code.claude.com/docs/en/agent-sdk/python
78. Docs example filters suggestions: `[s for s in context.suggestions if s.destination == "localSettings"]`. TypeScript: skip the always-allow choice when the request options carry `suppressAlwaysAllowRule: true` (needs v0.3.268+; Python context "doesn't carry it"). https://code.claude.com/docs/en/agent-sdk/user-input
79. Settings rules on disk are read when the `project` setting source is enabled, which it is for default `query()` options; if you set `setting_sources` explicitly, include `"project"`. So a rule remembered into `.claude/settings.local.json` takes effect in later runs only if that source is loaded. https://code.claude.com/docs/en/agent-sdk/permissions
80. Auto-mode counterpart: Anthropic drops broad allow rules on entry to auto mode because they hide dangerous commands from the classifier (fact 57). https://www.anthropic.com/engineering/claude-code-auto-mode

### I. SDK callback hook failure vs timeout (added 2026-12-01, fix round)

Source for 88 to 91: https://code.claude.com/docs/en/agent-sdk/hooks (sections "Block the action when a callback fails" and "Hook timeout"), re-opened 2026-12-01.

88. Two different cases. (a) Callback exceeds its timeout: follows "Hook timeout". (b) Callback throws, returns output that fails validation, or returns nothing: "the action goes ahead and your app receives an `SDKInformationalMessage` warning whose `tag` is `hook_callback_failed`" (Python: read `tag` from `SystemMessage.data`). "A callback that returns nothing, such as a path with no `return`, also counts as failing." Set `on_failure="block"` (Python) / `onFailure: "block"` (TS) on the matcher to block instead; test result text: `failed; blocking because onFailure is "block"`. Do not catch your own error and return `{}` in a guard: that is not a failure.
89. Hook timeout: set with the `timeout` field (seconds) on `HookMatcher`; default "600 seconds for most events, 30 seconds for `UserPromptSubmit`, `PreModelSwitch`, and `PostModelSwitch`, and 10 seconds for `MessageDisplay`" (`SessionEnd` has its own 1.5 s budget). "Your SDK callbacks follow the `command` hook defaults."
90. On timeout Claude Code "cancels it and discards its output". For `PreToolUse`: "Claude Code blocks the tool call." This is by default, with or without `onFailure`. If every other hook returned nothing or only `allow`, the tool result tells Claude the hook didn't respond before its timeout and the turn continues; if another hook already denied, that deny reason still reaches Claude. Before v2.1.210 the timeout was reported to Claude as a user rejection, which stalled unattended sessions.
91. Other timeout outcomes: `PostToolUse`/`PostToolUseFailure` keep the tool result; `PreModelSwitch` blocks; `Stop`/`SubagentStop` count as no decision; `Notification`, `PreCompact`, `PostModelSwitch` log and continue. "With `"block"` set, a timeout also blocks `PreCompact` and `Elicitation`." For `PermissionRequest` with `"block"`, "the block counts only if it arrives before your `canUseTool` callback answers." Interrupting the query while a callback is pending cancels the pending tool call (before v2.1.208 the call could still proceed).

### H. Telling the human no (schema and code) and what a deny does (added 2026-11, deepening)

81. Deny result fields in Python: `PermissionResultDeny(behavior="deny", message="", interrupt=False)`. `message` = "Message explaining why the tool was denied"; `interrupt` = "Whether to interrupt the current execution". TypeScript: `{ behavior: "deny", message }`. https://code.claude.com/docs/en/agent-sdk/python
82. Effect of `interrupt=True`: the Python reference's `ClaudeSDKClient` permission example returns `PermissionResultDeny(message="System directory write not allowed", interrupt=True)`. `ResultMessage.terminal_reason` of `"aborted_streaming"` or `"aborted_tools"` means the turn was aborted before completing; "Common causes are `interrupt()` and a permission callback returning `PermissionResultDeny` with `interrupt=True`." So `interrupt=False` (default): the tool is blocked and Claude continues, seeing the message. `interrupt=True`: the whole turn stops. Exactly what is left in the transcript after an interrupt is not described. https://code.claude.com/docs/en/agent-sdk/python
83. For a hook the same idea: PermissionRequest `decision.interrupt` "if `true`, stops Claude" (deny only). https://code.claude.com/docs/en/hooks
84. A deny does not stop the agent retrying: the docs say "Claude sees this message and may adjust its approach", with no retry cap described. The page's example message for a refusal that redirects: `"User doesn't want to delete files. They asked if you could compress them into an archive instead."` https://code.claude.com/docs/en/agent-sdk/user-input
85. A deny from a PreToolUse hook shows `permissionDecisionReason` to Claude; `systemMessage` (top-level hook output) "shows a message to the user". Use both: reason for the model, systemMessage for the person. https://code.claude.com/docs/en/agent-sdk/hooks
86. Hooks run in parallel and for permission decisions "the most restrictive result applies"; one hook's `deny` blocks the call. https://code.claude.com/docs/en/agent-sdk/hooks
87. Multi-hook precedence for PreToolUse is `deny` > `defer` > `ask` > `allow` (existing fact 12), and a hook `allow` does not skip deny or ask rules (step 1 of the evaluation order). https://code.claude.com/docs/en/agent-sdk/permissions

## 2. Setup facts

- Prerequisites: Node.js 18.14+ or Python 3.10+; an Anthropic account. https://code.claude.com/docs/en/agent-sdk/quickstart
- Python install (venv; system pip fails with `error: externally-managed-environment`): `python3 -m venv .venv`, `source .venv/bin/activate`, `pip install claude-agent-sdk`. https://code.claude.com/docs/en/agent-sdk/python
- uv alternative: `uv init` then `uv add claude-agent-sdk`. https://code.claude.com/docs/en/agent-sdk/quickstart
- TypeScript: `npm install @anthropic-ai/claude-agent-sdk` and `npm install --save-dev tsx`; run `npx tsx ask.ts`. https://code.claude.com/docs/en/agent-sdk/quickstart
- Env var: `export ANTHROPIC_API_KEY=your-api-key`. The SDK does not load `.env` files automatically. Error text if missing: `Not logged in` or `Invalid API key`. https://code.claude.com/docs/en/agent-sdk/quickstart
- Both SDKs bundle a native Claude Code binary; usually no separate install. https://code.claude.com/docs/en/agent-sdk/quickstart
- Cost: model calls bill to the API account (small per run). The y/n example in a run creates and deletes a file in /tmp, so no other cost. Source for billing: account requirement only on the quickstart page; per-run cost figure not stated there.
- Model ID: not needed; the SDK uses its default model unless `model` is set. No model ID was verified for this topic.
- Required for "Approve and remember": `claude-agent-sdk` 0.1.80 or later (Python); TS `suppressAlwaysAllowRule` hint needs Agent SDK v0.3.268 or later. https://code.claude.com/docs/en/agent-sdk/user-input

### Setup facts: deepening additions (added 2026-11, deepening)

- Minimum SDK versions for the new features (all from the pages named): `onFailure: "block"` / `on_failure="block"` needs Python Agent SDK 0.2.177+ or TypeScript 0.3.317+; `permission_prompt` Notification needs TS 0.3.233+ or Python 0.2.139+; `suppressAlwaysAllowRule` needs TS 0.3.268+; Python `updated_permissions` needs 0.1.80+; TS `permissionPrompts: 'none'` needs Claude Code v2.1.259+. https://code.claude.com/docs/en/agent-sdk/hooks , https://code.claude.com/docs/en/agent-sdk/user-input , https://code.claude.com/docs/en/agent-sdk/permissions
- Slack ping needs a Slack incoming webhook URL (add an app to a Slack workspace and enable incoming webhooks). Free to create; no cost stated. https://code.claude.com/docs/en/agent-sdk/hooks
- LangGraph comparison needs `langgraph` and a checkpointer (`InMemorySaver` for learning; "use a durable checkpointer in production"). The install command was not shown on the page opened; not verified. https://docs.langchain.com/oss/python/langgraph/interrupts
- No new account or API key is needed beyond `ANTHROPIC_API_KEY`. Model ID still not required (SDK default).

## 3. Reference code

### Sample 1: y/n approval gate (Python)
Source: https://code.claude.com/docs/en/agent-sdk/user-input

```python
import asyncio

from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, query
from claude_agent_sdk.types import (
    HookMatcher,
    PermissionResultAllow,
    PermissionResultDeny,
    ToolPermissionContext,
)


async def can_use_tool(
    tool_name: str, input_data: dict, context: ToolPermissionContext
) -> PermissionResultAllow | PermissionResultDeny:
    # Display the tool request
    print(f"\nTool: {tool_name}")
    if tool_name == "Bash":
        print(f"Command: {input_data.get('command')}")
        if input_data.get("description"):
            print(f"Description: {input_data.get('description')}")
    else:
        print(f"Input: {input_data}")

    # Get user approval
    response = input("Allow this action? (y/n): ")

    # Return allow or deny based on user's response
    if response.lower() == "y":
        # Allow: tool executes with the original (or modified) input
        return PermissionResultAllow(updated_input=input_data)
    else:
        # Deny: tool doesn't execute, Claude sees the message
        return PermissionResultDeny(message="User denied this action")


# Required workaround: dummy hook keeps the stream open for can_use_tool
async def dummy_hook(input_data, tool_use_id, context):
    return {"continue_": True}


async def prompt_stream():
    yield {
        "type": "user",
        "message": {
            "role": "user",
            "content": "Create a test file in /tmp and then delete it",
        },
    }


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
Changes: Unchanged.

### Sample 2: Suggest alternative on refusal (Python)
Source: https://code.claude.com/docs/en/agent-sdk/user-input

```python
async def can_use_tool(tool_name, input_data, context):
    if tool_name == "Bash" and "rm" in input_data.get("command", ""):
        # User doesn't want to delete, suggest archiving instead
        return PermissionResultDeny(
            message="User doesn't want to delete files. They asked if you could compress them into an archive instead."
        )
    return PermissionResultAllow(updated_input=input_data)
```
Changes: Unchanged.

### Sample 3: PreToolUse hook that denies (covers calls canUseTool never sees)
Source: https://code.claude.com/docs/en/agent-sdk/hooks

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
Changes: Trimmed comments; moved the `options = ...` registration out of `main()` into a top-level line (the original builds it inside `main()`). Logic unchanged.

### Sample 4: Approve and remember, filtered to localSettings (Python) (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/agent-sdk/user-input (needs `claude-agent-sdk` 0.1.80+; `ask_user` is the docs' stand-in for your prompt UI)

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
Changes: Unchanged.

### Sample 5: PermissionRequest hook decision JSON (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/hooks (PermissionRequest section, Example)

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
Changes: Unchanged. For a deny the page's field table says use `"behavior": "deny"` with `message` and optional `interrupt`; that deny JSON is assembled from the field table, not copied as a full example.

### Sample 5b: Python PermissionRequest deny callback (added 2026-12-01, fix round). ASSEMBLED, NOT FROM DOCS
Sources for the pieces: https://code.claude.com/docs/en/hooks (PermissionRequest `decision` field table) and https://code.claude.com/docs/en/agent-sdk/hooks (callback signature `(input_data, tool_use_id, context)`; `HookMatcher(matcher=..., hooks=[...])`; table row `PermissionRequest` Python Yes, "Custom permission handling"). The sdk-hooks page, re-opened 2026-12-01, contains NO Python `PermissionRequest` example and no code showing it alongside `can_use_tool`.

```python
async def on_permission_request(input_data, tool_use_id, context):
    # input_data has tool_name and tool_input (no tool_use_id inside input_data)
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
Changes: written from the field table and the generic callback shape, not copied. Offline lab step: call `await on_permission_request({"tool_name": "Bash", "tool_input": {"command": "ls"}}, None, None)` directly and assert `result["hookSpecificOutput"]["decision"]["behavior"] == "deny"`. Not run against a live SDK session here. When used with `can_use_tool`, fact 62 applies ("whichever decides first applies").

### Sample 6: Fail-closed hook guard and Slack ping on a waiting approval (Python) (added 2026-11, deepening)
Sources: https://code.claude.com/docs/en/agent-sdk/hooks (onFailure block example; Slack Notification example)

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
Changes: Combined two docs snippets into one `options` object. `check_policy` and `notification_handler` are the docs' stand-in callbacks (the Slack one posts `{"text": f"Agent status: {message}"}` to an incoming webhook via `asyncio.to_thread`). Per the page, the Notification hook receives `permission_prompt` after about six seconds of waiting on `canUseTool` and should return `{}`.

## 4. Versions (checked 2026-11-25)

- `claude-agent-sdk` (PyPI) latest 0.2.189, released 2026-11-25, requires Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- TypeScript package `@anthropic-ai/claude-agent-sdk`: current version number not shown on the docs pages opened.
- Docs mention Claude Code versions: v2.1.207 (allow without `updatedInput`), v2.1.246 (defer in plan mode), v2.1.302 (app starts in `default` mode). https://code.claude.com/docs/en/agent-sdk/user-input , https://code.claude.com/docs/en/hooks , https://code.claude.com/docs/en/agent-sdk/permissions

Versions re-check 2026-11-27 (added 2026-11, deepening): the SDK versions above were not re-fetched from PyPI today. Minimum versions for newer features are listed under "Setup facts: deepening additions". OWASP Top 10 for Agentic Applications is the 2026 edition (published December 2025 per the OWASP post URL date 2025/12/09). LangGraph version not shown on the page opened.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Handle approvals and user input | https://code.claude.com/docs/en/agent-sdk/user-input | `canUseTool`, allow/deny shapes, AskUserQuestion, indefinite pending, defer advice | 4.4, 10.3 | 40 min | Essential |
| Configure permissions | https://code.claude.com/docs/en/agent-sdk/permissions | Six-step evaluation order, modes, why callbacks are skipped, `dontAsk` | 3.4 | 40 min | Essential |
| Intercept and control agent behavior with hooks (SDK) | https://code.claude.com/docs/en/agent-sdk/hooks | `PreToolUse` deny, `PermissionRequest`, matchers | 4.4 | 30 min | Essential |
| Hooks reference: defer a tool call | https://code.claude.com/docs/en/hooks | `permissionDecision` values, `defer`, `tool_deferred`, resume | 4.4 | 30 min (long page; section only) | Optional |
| Agent SDK Python reference | https://code.claude.com/docs/en/agent-sdk/python | `PermissionResultAllow/Deny`, `CanUseTool`, `ToolPermissionContext` | Python basics | 20 min | Optional |
| Agent SDK quickstart | https://code.claude.com/docs/en/agent-sdk/quickstart | Install, API key, first agent | none | 20 min | Optional |

### Resources: deepening additions (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| OWASP ASI09 Human-Agent Trust Exploitation | https://genai.owasp.org/agentic-applications-2026/asi09-human-agent-trust-exploitation/ | Attacks on the approver, scenarios, preview and risk-badge mitigations | 10.1 | 15 min | Essential |
| OWASP AI Agent Security Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html | Risk tiers, binding approval to action, expiry, replay, fail closed | 10.3 | 25 min (long page; HITL and integrity sections) | Essential |
| Anthropic: Claude Code auto mode (engineering) | https://www.anthropic.com/engineering/claude-code-auto-mode | Approval fatigue, 93% figure, classifier as approver substitute | 3.4 | 20 min | Essential |
| Claude Code hooks reference (PermissionRequest section) | https://code.claude.com/docs/en/hooks | PermissionRequest input and `decision` output, `-p` behaviour | 4.4 | 20 min (very long page; one section) | Essential |
| LangGraph interrupts | https://docs.langchain.com/oss/python/langgraph/interrupts | `interrupt()`, `Command(resume=...)`, checkpointer, restart-from-node caveat | Python | 25 min | Optional |
| NIST SP 800-53 AC-5 and AC-3(2) (csf.tools mirror) | https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-3/ac-3-2/ | Separation of duties, dual authorization wording | none | 10 min | Optional |

## 6. Maturity

Approval gates (human-in-the-loop before risky actions) are Established as a practice. The Agent SDK `canUseTool` callback and `PreToolUse` hooks are documented and stable-looking but the SDK is pre-1.0 (0.2.x), so API details move; treat as Emerging for exact API names. `defer` is Emerging: it is limited to `-p` mode and single tool calls, and the docs' own version notes show frequent changes. Basis for the rating: version numbers above and the page statements; the rating itself is my judgement.

### Maturity: deepening additions (added 2026-11, deepening)

- Risk tiering, exact-action binding, short expiry, fail closed: Established as security practice (OWASP cheat sheet, NIST AC-5 and AC-3(2) wording).
- ASI09 and the OWASP agentic list: Emerging (2026 first edition).
- PermissionRequest hook, `defer`, `PermissionDenied`, `onFailure`, `permissionPrompts`: Emerging (version-gated features, several TypeScript-only).
- Approval fatigue measurement and classifier-as-approver (auto mode): Experimental; Anthropic's own figure comes with no stated method and the post says it is not a replacement for human review on high-stakes infrastructure.
- Rating basis is my judgement from the page statements above.

## 7. Team advice, not from the docs

- The docs say the callback may pend forever, so the app must add its own timeout (for example `asyncio.wait_for` around the prompt) and treat a timeout as a deny, not an allow. Fail closed. Write a different deny message for "refused" and "no reply" so the log and the agent can tell them apart.
- Gate by risk, not every call: auto-allow read-only tools, ask for writes and external side effects, hard-deny the rest with deny rules. Too many prompts leads to approving without reading.
- Show the human the exact command or payload, not the tool name alone, and approve exactly what was shown (do not mutate input silently).
- Put the real control in a `PreToolUse` hook or deny rules, since `canUseTool` is skipped for auto-approved calls; use `canUseTool` as the human step only.
- After a refusal, cap retries so the agent does not re-ask the same action in a loop.
- Log each decision (who, what, when, outcome) now; topic 10.7 builds on it.
- Test with a scripted fake approver (always yes, always no, never replies) so refusal and no-reply paths are tested without a person.

### Team advice: deepening additions (added 2026-11, deepening). None of this is stated by a source.

- Tier table (my suggestion): tier 0 read-only inside the workspace = auto-allow; tier 1 reversible local writes = allow with logging; tier 2 external side effects, spend, sends, deploys = human approval with exact arguments shown; tier 3 irreversible or high blast radius (delete data, payments, prod changes) = two approvers or hard deny. Unknown tool = tier 2 at least (OWASP's fail-closed idea).
- Approval record sketch: `{approval_id, tool_use_id, actor, approver, tool_name, args_hash, issued_at, expires_at, used}`. `args_hash = sha256(canonical_json(tool_input))` with sorted keys. At execution, recompute the hash from the input that will actually run, check `expires_at`, and flip `used` in one atomic step (for example a database `UPDATE ... WHERE used = false`). A mismatch, an expired record or `used = true` means deny. This implements OWASP's "bind", "short-lived", "replay protection" and "atomic" lines; the hash and field names are my design.
- Because `updated_input` can change what runs, either return the original `input_data` unchanged or show the human the modified input and hash that.
- Approver authentication: do not trust a "yes" typed into a shared channel. Map the approver to an identity from your own login or SSO, check the approver is not the requester (separation of duties), and for tier 3 require a second distinct approver (two-person rule). Rotate who may be the second approver as NIST suggests.
- Render untrusted fields as inert text: escape or code-block `command` and `file_path`, truncate long values and show the length, show a diff for Edit, never render model text as HTML or markdown with live links, and show a plain-language summary your code generates from `tool_name` and `tool_input` rather than the model's `description`. Highlight oddities (a pipe to `sh`, a different host, a path outside the project).
- Measure fatigue yourself: approval rate per approver and per tool; median time-to-decision (decisions in under about one second on tier 2 suggest rubber-stamping); share of approvals for identical command shapes; number of prompts per session; denials per approver; deliberate "canary" prompts that should be refused, to test whether people read. Mitigate by moving repeated safe shapes to scoped allow rules, batching, raising the bar only on tier 2 and 3, and shrinking the prompt count rather than adding warnings.
- "Remember" hygiene: never echo back the whole `suggestions` list; allow only `addRules` with `behavior: "allow"` and a narrow `rule_content`; send to `session` rather than `localSettings` by default; review `.claude/settings.local.json` in version control hooks or a periodic audit; expire remembered rules.
- Decide the no-reply policy per tier: tier 0 to 1 never wait; tier 2 wait with a deadline then deny with a distinct message such as "approval timed out, do not retry without a new request"; tier 3 durable wait via `defer` or a ticket, never auto-approve on timeout. Combine with a retry cap so the agent cannot re-ask in a loop.
- Use `interrupt=True` when a refusal means "stop the whole task" (for example a suspected attack); use `interrupt=False` with a helpful message when you want the agent to replan.
- A Slack message alone is not an approval channel; use it to point at an authenticated page or button, and put the approval id in the link.
- Test the paths with a fake approver (always yes, always no, never replies, approves a different argument hash, replays an old approval).

## 8. Could not verify

- Latest `@anthropic-ai/claude-agent-sdk` npm version.
- Only the PermissionRequest input/decision tables and the allow example were read; no Python SDK callback example for PermissionRequest was found on the sdk-hooks page (re-checked 2026-12-01).
- A current model ID for this topic (not stated on pages opened).
- Exact per-run cost.
- Whether `can_use_tool` with a plain string prompt works in current versions; the docs' Python samples still show the streaming-input plus dummy-hook workaround and label it "Required workaround".
- Contents of lessons 10.3 and 4.4 (not yet written).

### Could not verify: deepening additions (added 2026-11, deepening)

- The hooks reference "Permission update entries" section (type meanings, fields) was not reached in three page ranges; `PermissionUpdate` values come from the Python reference only.
- (Resolved 2026-12-01: the full step-up sentence is now in fact 43.) What the OWASP sheet says about approver identity beyond "approval belongs to the current actor" was not confirmed.
- The ASI09 page text was summarised by the fetch tool, not quoted in full; the PDF (https://genai.owasp.org/wp-content/uploads/2026/11/OWASP-Top-10-for-Agentic-Applications-2026-12.6-1-1.pdf) was seen as a link only and not opened.
- The claim "approvals tied to an authenticated human" for ASI09 came from a search-result summary of a third-party guide, not an opened page.
- Whether `ToolPermissionContext.title`, `description` or `display_name` contain model-authored text, and whether the SDK escapes them: no source states this.
- What the transcript or session holds after `PermissionResultDeny(interrupt=True)`, and how to continue afterwards: not described on pages opened.
- Whether a Python SDK `PermissionRequest` hook can be combined with `can_use_tool` in a way that has a documented tie-break beyond "whichever decides first applies": not described beyond that sentence.
- LangGraph: full approve/reject code block could not be quoted by the fetch tool (only summarised), so no LangGraph code sample is given; install command not shown; the `stream_events(... version="v3")` call form was seen in the summary only.
- Any official guidance or number for approval-fatigue measurement: none found. Anthropic's 93% (the post) has no method; a later 97% figure appeared only in a search summary of another Anthropic page, not opened.
- Risk-tiering policy: only the OWASP cheat-sheet example was opened; no Anthropic page gives a tier scheme.
- Approver authentication and two-person rule for AI agents specifically: only generic NIST AC-5 / AC-3(2) text (csf.tools mirror, not nist.gov) was opened.
- PyPI and npm versions were not re-fetched on 2026-11-27.
