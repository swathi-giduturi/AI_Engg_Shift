# Review — 10.6 Human-in-the-loop approvals

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 14 run, 11 passed, 1 reported failures before fixes; not run: Syntax only, not run: lab.md Step 16 live run (needs Claude API, LIVE) and lesson.md Part 6 options fragment (undefined names ClaudeAgentOptions, HookMatcher, check_policy). Also: cheatsheet.md has no deepening-heading Python blocks; code-check.md named no failure blocks (its Failures section says None). Counts: 14 blocks found, 11 ran and passed (8 matched expected output in text, 3 ran with no expected output stated), 2 syntax only, 1 failed. Extra composed check of the Fault D fix passed. Results appended as '## Deepening run (2026-11-27)' to /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/code-check.md. Work folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.6/
- Links checked: https://code.claude.com/docs/en/agent-sdk/permissions: MATCHED. The six-step order, 'Auto-approved tools never reach canUseTool', the acceptEdits operations and exclusions, dontAsk 'Use when', the Bash(rm *) 'as written' and /bin/rm note, permissionPrompts 'none' (v2.1.259+), the setting_sources 'project' note and CLAUDE_SDK_CAN_USE_TOOL_SHADOWED are all present as the lesson states. The page also shows that step 5 resolves reads inside working directories, which the lesson's 'not verified' note understates (item 2). https://code.claude.com/docs/en/agent-sdk/user-input: MATCHED. 'can stay pending indefinitely', the defer advice, PermissionRequest for Slack/email/push, the six response patterns, the localSettings sentence, 0.1.80, suppressAlwaysAllowRule v0.3.268, the v2.1.207 note, the 'Required workaround' dummy hook, the HTML preview rejecting <script>/<style>/<!DOCTYPE>, and custom tools to 'Integrate external approval systems' are all present. https://code.claude.com/docs/en/hooks (PermissionRequest and Defer sections): MATCHED. 'whichever decides first applies', the input fields without tool_use_id plus mcp_server and permission_suggestions, the decision table (behavior, updatedInput, updatedPermissions, message, interrupt 'if true, stops Claude'), exit code 2 not read, the -p denial sentence, defer honoured only with -p and a single tool call, 'no timeout or retry limit' and cleanupPeriodDays 30 days are all present. Extra check: https://code.claude.com/docs/en/permission-modes protected paths do not include .env.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/solution.md — Part 2, Fault D, 'Fix (smallest change)' code block: The block is labelled the 'smallest change' and its comment says to keep the existing checks. But the code replaces the whole can_use_tool body with one unconditional PermissionResultAllow. A learner who copies it loses the ask_user call and the 'once' and 'no' branches, so the gate approves every call. That is a fail-open gate in the reference answer. FIX: Show the full existing callback and change only the 'always' branch argument: updated_permissions=narrow(context.suggestions) instead of updated_permissions=context.suggestions. Keep the ask_user call and the 'once' and 'no' branches.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/lesson.md — Section 10 'Not verified' bullet ('Whether read-only tools such as Read reach canUseTool in default mode is not stated'); section 5 Part 1 READ_ONLY bullet: The lesson says the sources do not settle this, but they do. Step 5 of the permissions page says 'A call the tool approves on its own is resolved at this step too, with no rule needed: for example a file read inside your working directories'. The user-input page also names 'file reads inside your working directories' as calls that run without your callback. The lesson understates its own sources. FIX: Add a resources.md key fact that quotes permissions step 5 and the user-input warning. Then rewrite the lesson note: reads inside working directories are approved at step 5 and never reach can_use_tool, so the READ_ONLY branch only covers reads outside them, such as /tmp.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/resources.md — Key facts (no entry on protected paths); affects lab.md Steps 7 and 8 and debug.md Symptom C: The lab and Symptom C assume acceptEdits auto-approves a Write to .env. The permissions page says acceptEdits does not auto-approve writes to a 'protected path', and resources.md has no protected-path fact. I opened permission-modes#protected-paths: .env is not on the list (.envrc, .bashrc, .git, .claude and others are), so the expected results hold. That check is still not recorded. FIX: Add a key fact citing https://code.claude.com/docs/en/permission-modes#protected-paths: protected-path writes are prompted in default and acceptEdits, and .env is not on the list (.envrc is). Add a one-line note to lab Step 8 that this was checked, and warn learners not to switch to a listed name such as .envrc.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/lesson.md — Section 3.16, sentence 'On entry to auto mode, broad allow rules are dropped...'; also resources.md facts 57 and 80: This was found in an earlier round and is still open. The auto-mode post says the rules that 'grant arbitrary code execution' (blanket shell access, wildcarded interpreters) are dropped and narrow rules are kept. 'Broad allow rules' is looser than what the page says. FIX: Reword in all three places: 'On entry to auto mode, permission rules that grant arbitrary code execution (such as blanket shell access or wildcarded script interpreters) are dropped; narrow rules are kept.'
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/exercise.md — Optional stretch, asyncio.to_thread bullet and 'Unverified' paragraph: No source in resources.md backs asyncio.to_thread or the claim that a thread blocked in input() cannot be cancelled. This item is still open from earlier rounds. FIX: Label both as 'Python standard library, from topic 1.4, not from the SDK docs', the same way the lesson labels its asyncio items. Or add the Python asyncio docs URL (docs.python.org asyncio-task, to_thread) to resources.md.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/review.md — History > Earlier review record > 'Practice Builder: no reply': The status record is stale. It says the practice files were not produced, but all nine files exist, including the deepening additions. FIX: Replace the line with the list of practice files and their deepening additions (lab Steps 10-16, exercise Part B, debug Fault D, solution Part 3, rubric M13-M20/Q11-Q14, quiz 11-15, interview 6-9).

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/resources.md. I added key facts 31-87 (57 new, in subsections A-H), setup facts, reference code samples 4-6, 6 resources, maturity notes, team advice and could-not-verify items. Every addition is marked "(added 2026-11, deepening)". Existing content is unchanged, and none of it contradicted the new facts.

Audit bullets:
- Risk-tiering policy: PARTLY VERIFIED. Only the OWASP cheat-sheet example was found. No Anthropic tier scheme exists.
- Binding to exact arguments, expiry, replay: PARTLY VERIFIED. OWASP states bind, expiry, replay protection and atomic consume. It names no hash, so the hash is team advice.
- Approver authentication, separation of duties, two-person rule: PARTLY VERIFIED. Only generic NIST AC-5 / AC-3(2) text (csf.tools mirror), plus a truncated OWASP step-up sentence.
- ASI09 and safe rendering: VERIFIED for ASI09. PARTLY VERIFIED for rendering. The SDK docs state no escaping rules.
- Approval fatigue: PARTLY VERIFIED. Anthropic's post gives the 93% figure with no method. No official measurement guidance exists.
- Approvals outside the terminal, PermissionRequest hook: VERIFIED. Input and decision schema, `-p` behaviour, `onFailure` and the `permission_prompt` Notification are covered.
- LangGraph interrupt: PARTLY VERIFIED. Mechanism and caveats are covered, but the fetch tool would not quote the full code block, so there is no code sample.
- Approve-and-remember / updatedPermissions creep: VERIFIED. The creep risk itself is my inference, in the advice section.
- 3.11 Telling the human no: VERIFIED for the schemas and code. Which context fields are model-authored is unconfirmed.
- Human not at the terminal: VERIFIED.
- `PermissionResultDeny.interrupt` effect: PARTLY VERIFIED. The docs say it aborts the turn (`terminal_reason` `aborted_streaming` / `aborted_tools`). What is left in the transcript afterwards is not stated.

Not verified: the hooks page "Permission update entries" section, the full ASI09 PDF, and today's PyPI and npm versions.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/lesson.md and cheatsheet.md. Nothing was run.

Closed all audit items, each marked "(added 2026-11, deepening)":
- risk tiers
- argument binding, with a hash/expiry/replay sketch
- approver identity, separation of duties, two-person rule
- ASI09 attacks and safe display
- approval fatigue
- approve-and-remember creep
- PermissionRequest and Notification hooks, plus fail-closed hooks
- LangGraph interrupt comparison
- `interrupt` effect

Also added samples (Parts 4–6), mistakes 16–21, explain-it-back prompts 4–6, sources and a refreshed "not verified" list.

Gaps, unverified in resources.md:
- Whether the context title/description fields are model-authored.
- What the transcript holds after `interrupt=True`.
- Any official fatigue metric.
- Any Anthropic tier scheme.
- The LangGraph code and install command.

I could not search CODE_CHECK.md because Grep was disabled. code-check.md lists no failures for this folder.
- Practice Builder: I extended all seven practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/. Nothing was run. lesson.md and resources.md already carried the deepening, so I changed only the practice files.

- **lab.md:** new Steps 10-16, with the old Step 10 renumbered to 17. Steps 10-15 are offline, with expected output shown. Step 16 is an optional live deny with `interrupt` that costs a little.
- **exercise.md:** Part B, an offline `approvals.py` with a 34-check script.
- **debug.md:** fourth planted fault, in a separate offline file (echoing back every `context.suggestions` entry on "always").
- **solution.md:** reference `approvals.py` and the Fault D answer.
- **rubric.md:** items M13-M20 and Q11-Q14, plus new gaps under all four headings.
- **quiz.md:** questions 11-15.
- **interview.md:** four new senior questions (6-9).

- **Audit bullets:** I couldn't find the 10.6 section of DEPTH_AUDIT.md (Grep was unavailable). I covered the lesson's new sections 3.4 and 3.11b-3.17 instead.
- **Code-check:** code-check.md reports no failures, so I fixed none.
- **Unverified:** the `PermissionUpdate` field names are taken from resources.md only.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 14 run, 11 passed, 1 reported failures before fixes; not run: Syntax only, not run: lab.md Step 16 live run (needs Claude API, LIVE) and lesson.md Part 6 options fragment (undefined names ClaudeAgentOptions, HookMatcher, check_policy). Also: cheatsheet.md has no deepening-heading Python blocks; code-check.md named no failure blocks (its Failures section says None). Counts: 14 blocks found, 11 ran and passed (8 matched expected output in text, 3 ran with no expected output stated), 2 syntax only, 1 failed. Extra composed check of the Fault D fix passed. Results appended as '## Deepening run (2026-11-27)' to /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/code-check.md. Work folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.6/
- Links checked: https://code.claude.com/docs/en/agent-sdk/python matched: the PermissionResultDeny fields and interrupt description, the terminal_reason 'aborted_streaming'/'aborted_tools' sentence, the interrupt=True example, the ToolPermissionContext field descriptions, the PermissionUpdate types and destinations, and the 4,096-item limit are all quoted as the lesson says. https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html matched: all 11 quoted sentences are present (bind, record fields, short-lived/replay, atomic consume, new approval, user_confirmed, step-up authentication, unknown tools fail closed, habitual approval, fail closed, explicit approval). https://www.anthropic.com/engineering/claude-code-auto-mode matched: approval fatigue, 93%, the '3 consecutive or 20 total' denials rule, headless termination, 'substitute for a human approver' and 'not a drop-in replacement' all match. One small difference: the page says rules that 'grant arbitrary code execution' are dropped, where the lesson says 'broad allow rules' (item 5).

### Open items

1. [Minor] solution.md — Part 2, Fault D, 'Fix (smallest change)' code block: The fix is called the 'smallest change', and its comment says to keep the existing signature and checks. But the code shown replaces the whole can_use_tool body with one unconditional allow. If a learner copies it, the 'once' and 'no' branches and the ask_user call are lost, so every call is approved. FIX: Show only the one-line change inside the existing 'always' branch: `updated_permissions=narrow(context.suggestions)` in place of `updated_permissions=context.suggestions`. Keep the ask_user call and the 'once' and 'no' branches in the snippet, or say plainly that only that argument changes.
2. [Minor] lesson.md — Section 10 'Not verified' bullet on Read reaching canUseTool; section 5 Part 1 READ_ONLY bullet: Still open from round 1. The lesson says it is not stated whether Read reaches canUseTool in default mode. Step 5 of the permissions page says reads inside the working directories are approved at the allow-rule step, so they never reach the callback. FIX: Add a resources.md key fact that cites permissions step 5. Then change the lesson note to say reads inside working directories are approved at step 5, so the READ_ONLY branch only covers reads outside them.
3. [Minor] lab.md / debug.md — lab Step 8 expected result; debug Symptom C: Still open from round 1. Both assume acceptEdits auto-approves a Write to .env. The permissions page says acceptEdits does not auto-approve writes to protected paths, and resources.md has no list of those paths. If .env is a protected path, the learner will see Request and DECISION lines that the lab and Symptom C say will not appear. FIX: Open the permission-modes 'protected paths' section and add it to resources.md. If .env is on the list, use an unprotected file name (and adjust the hook) or describe what the learner will actually see. If it is not, add a note that this was checked.
4. [Minor] exercise.md — Optional stretch, asyncio.to_thread bullet and 'Unverified' paragraph: Still open from round 1. asyncio.to_thread, and the claim that a thread blocked in input() cannot be cancelled, have no source in resources.md. FIX: Label them like the lesson's asyncio items ('Python standard library, from topic 1.4, not from the SDK docs'), or add the Python asyncio docs URL to resources.md.
5. [Minor] lesson.md — Section 3.16, sentence 'On entry to auto mode, broad allow rules are dropped because they would hide the most dangerous commands from the classifier' (also resources.md facts 57 and 80): The auto-mode post says Claude Code drops the rules that 'grant arbitrary code execution' (blanket shell access, wildcarded script interpreters) and keeps narrow rules. The lesson's 'broad allow rules' is looser than what the page says. FIX: Reword to: 'On entry to auto mode, permission rules that grant arbitrary code execution (such as blanket shell access or wildcarded script interpreters) are dropped; narrow rules are kept.' Make the same change in facts 57 and 80.
6. [Minor] review.md — History, 'Practice Builder: no reply': Still open from round 1. The status record says the practice files were not produced, but all of them exist, including the deepening Part B, Step 10 to 16 and Fault D material. FIX: Update the Practice Builder note to list the practice files and the deepening additions.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/resources.md. I added key facts 31-87 (57 new, in subsections A-H), setup facts, reference code samples 4-6, 6 resources, maturity notes, team advice and could-not-verify items. Every addition is marked "(added 2026-11, deepening)". Existing content is unchanged, and none of it contradicted the new facts.

Audit bullets:
- Risk-tiering policy: PARTLY VERIFIED. Only the OWASP cheat-sheet example was found. No Anthropic tier scheme exists.
- Binding to exact arguments, expiry, replay: PARTLY VERIFIED. OWASP states bind, expiry, replay protection and atomic consume. It names no hash, so the hash is team advice.
- Approver authentication, separation of duties, two-person rule: PARTLY VERIFIED. Only generic NIST AC-5 / AC-3(2) text (csf.tools mirror), plus a truncated OWASP step-up sentence.
- ASI09 and safe rendering: VERIFIED for ASI09. PARTLY VERIFIED for rendering. The SDK docs state no escaping rules.
- Approval fatigue: PARTLY VERIFIED. Anthropic's post gives the 93% figure with no method. No official measurement guidance exists.
- Approvals outside the terminal, PermissionRequest hook: VERIFIED. Input and decision schema, `-p` behaviour, `onFailure` and the `permission_prompt` Notification are covered.
- LangGraph interrupt: PARTLY VERIFIED. Mechanism and caveats are covered, but the fetch tool would not quote the full code block, so there is no code sample.
- Approve-and-remember / updatedPermissions creep: VERIFIED. The creep risk itself is my inference, in the advice section.
- 3.11 Telling the human no: VERIFIED for the schemas and code. Which context fields are model-authored is unconfirmed.
- Human not at the terminal: VERIFIED.
- `PermissionResultDeny.interrupt` effect: PARTLY VERIFIED. The docs say it aborts the turn (`terminal_reason` `aborted_streaming` / `aborted_tools`). What is left in the transcript afterwards is not stated.

Not verified: the hooks page "Permission update entries" section, the full ASI09 PDF, and today's PyPI and npm versions.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/lesson.md and cheatsheet.md. Nothing was run.

Closed all audit items, each marked "(added 2026-11, deepening)":
- risk tiers
- argument binding, with a hash/expiry/replay sketch
- approver identity, separation of duties, two-person rule
- ASI09 attacks and safe display
- approval fatigue
- approve-and-remember creep
- PermissionRequest and Notification hooks, plus fail-closed hooks
- LangGraph interrupt comparison
- `interrupt` effect

Also added samples (Parts 4–6), mistakes 16–21, explain-it-back prompts 4–6, sources and a refreshed "not verified" list.

Gaps, unverified in resources.md:
- Whether the context title/description fields are model-authored.
- What the transcript holds after `interrupt=True`.
- Any official fatigue metric.
- Any Anthropic tier scheme.
- The LangGraph code and install command.

I could not search CODE_CHECK.md because Grep was disabled. code-check.md lists no failures for this folder.
- Practice Builder: I extended all seven practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/. Nothing was run. lesson.md and resources.md already carried the deepening, so I changed only the practice files.

- **lab.md:** new Steps 10-16, with the old Step 10 renumbered to 17. Steps 10-15 are offline, with expected output shown. Step 16 is an optional live deny with `interrupt` that costs a little.
- **exercise.md:** Part B, an offline `approvals.py` with a 34-check script.
- **debug.md:** fourth planted fault, in a separate offline file (echoing back every `context.suggestions` entry on "always").
- **solution.md:** reference `approvals.py` and the Fault D answer.
- **rubric.md:** items M13-M20 and Q11-Q14, plus new gaps under all four headings.
- **quiz.md:** questions 11-15.
- **interview.md:** four new senior questions (6-9).

- **Audit bullets:** I couldn't find the 10.6 section of DEPTH_AUDIT.md (Grep was unavailable). I covered the lesson's new sections 3.4 and 3.11b-3.17 instead.
- **Code-check:** code-check.md reports no failures, so I fixed none.
- **Unverified:** the `PermissionUpdate` field names are taken from resources.md only.


- Status: PASS with minor items
- Review rounds: 1 (final review 2026-11)
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: Not listed in the final review (2026-11); the earlier record lists none.

## Open items

1. [Minor] lab.md (Step 7, Step 8) and debug.md (Symptom C): The expected results assume `acceptEdits` auto-approves a `Write` to `.env` in the working directory. The permissions page says `acceptEdits` does not auto-approve writes to a 'protected path', and the list of protected paths is on a page not in resources.md. If `.env` is a protected path, the Write reaches the callback, and the learner sees a Request/DECISION line where the lab and Symptom C say there is none. FIX: Have the researcher open the permission-modes 'protected paths' section and add it to resources.md. If `.env` is on that list, change the Step 8 and Symptom C file name to an unprotected name (for example `secret.txt`, and adjust the hook) or say what the learner will see instead. If it is not on the list, add a note saying it was checked.
2. [Minor] lesson.md section 10 'Not verified' (and section 5 Part 1 READ_ONLY bullet): The lesson says it is not stated whether `Read` reaches `canUseTool` in default mode. The permissions page (step 5) says a file read inside the working directories is resolved at the allow-rule step without any rule, so it never reaches the callback. The note understates what the source says. FIX: Add this to resources.md as a key fact, citing the permissions page step 5, and change the lesson's note to say that reads inside working directories are approved at step 5. Then the READ_ONLY branch covers only reads outside them.
3. [Minor] exercise.md, Optional stretch: `asyncio.to_thread` and the claim that a thread blocked in `input()` cannot be cancelled are not backed by resources.md. They are Python standard-library behaviour, and the claim is marked unverified, but no source is given. FIX: Label it like the lesson's asyncio items ('Python standard library, from topic 1.4, not from the SDK docs'), or add the Python asyncio docs URL to resources.md.
4. [Minor] review.md: The notes say 'Practice Builder: no reply' even though lab, exercise, debug, solution, rubric, quiz and interview all exist. The status record is stale. FIX: Update the Practice Builder note to list the files it wrote when the review record is next updated.

Older review blocks, oldest first, kept as written. Headings are moved down two levels so they sit under this section. Items still open were moved to the Open items list above; a note marks where each one was.

### Earlier review record (header superseded by the one above)

- Status: NOT REVIEWED
- Review rounds: 1
- Open items: 0 (Blockers: 0)
- Links checked by reviewer: none

#### Open items

None.

#### Notes from the team

- Researcher: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/resources.md. It has 28 key facts, 3 code samples, 6 resources, all 8 sections. No note in "Notes for the content team" names 10.6.

Could not verify:
- The npm version of the TypeScript SDK.
- The input and output schema of the `PermissionRequest` hook (the hooks reference page was too long to read in full).
- A current model ID for this topic.
- The exact cost per run.
- Whether `can_use_tool` works with a plain string prompt (the docs still show a streaming-input workaround for Python).
- The contents of lessons 10.3 and 4.4 (not yet written).
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.6-human-approval/lesson.md

Missing from brief (not filled from memory): reference code for a real human prompt with a timeout; reference code for the `defer` round trip; `PermissionRequest` hook schema; effect of `interrupt=True`; model ID and per-run cost.

Unsure: the timeout sample uses `asyncio.wait_for`/`TimeoutError`/`sleep` (standard library, assumed from 1.4; brief only names `wait_for` as team advice) and is untested inside the SDK callback. Whether `Read` reaches `canUseTool` in default mode. 10.3 lesson absent, so its names were not cross-checked.
- Practice Builder: no reply

---

### Final review — 10.6 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 4 (Blockers: 0)

#### Open items

(Items 1, 2, 3, 4 are still open and moved to the Open items list at the top of this file.)
