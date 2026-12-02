# Review record — 10.7 Audit logging

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: 1) https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html: matched. It says "when, where, who and what", does not mention UTC, and has "Synchronize time across all servers and devices". The Data to exclude list has passwords, session IDs with the hash advice, and encryption keys. The de-identification sentence, tamper detection, read-only media, read privileges, secure transmission, retention, JSON and log injection lines all match. 2) https://code.claude.com/docs/en/agent-sdk/hooks: matched. I confirmed the audit-use bullet, tool_use_id correlation, Python context "reserved for future use", permissionDecision values and deny>defer>ask>allow precedence, parallel non-deterministic order, the async "only for side effects" wording, on_failure="block" with Python v0.2.177, the PostToolUse feedback line, ^mcp__, and the Python/TypeScript-only event table. 3) https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/: matched. It says no passwords or card numbers, encrypt or anonymize usernames and birth dates, set levels in configuration and use DEBUG only outside live deployments, and the non-compliant and compliant example strings match exactly.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.7-audit-logging/resources.md — Section 1 / Section 5 (no entry for SDK telemetry); lesson.md section 6 'Using the SDK's own telemetry beside it' and section 7 alternatives table: The lesson says 9.5 showed that SDK telemetry events such as `tool_decision` and `tool_result` form a per-user audit trail, and that export failures are silent. This topic's resources.md has no fact or URL for it. The claim is sourced only in the 9.5 resources, which cite https://code.claude.com/docs/en/agent-sdk/observability. FIX: Add a key fact to resources.md that cites the observability page for the per-user audit trail and silent export failures, marked as carried over from 9.5. Or make the lesson say plainly that this is a 9.5 recap.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.7-audit-logging/lab.md — Step 9, live_run.py imports and options: `query` imported from `claude_agent_sdk`, and `ClaudeAgentOptions(can_use_tool=...)` with a streaming prompt, are not listed in resources.md. Facts 28 and 29 cover only the types and `dummy_hook`. The lab says to check the SDK reference if an import fails, but gives no source for `query` or `can_use_tool=`. FIX: Add to resources.md the user-input page sample lines that show `query(prompt=..., options=ClaudeAgentOptions(can_use_tool=...))`. Or point the lab at the 10.6 script as the source for that skeleton.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.7-audit-logging/review.md — Header and team notes: The record is stale. It says Status NOT REVIEWED, 1 review round, 'Lessons 10.6 and 9.5 don't exist yet' and 'Practice Builder: no reply'. This is review round 3, and the practice files and 10.6 now exist. FIX: Update the review record: status, round count, open items, and the links checked this round.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.7-audit-logging/lesson.md — Section 2 Prerequisites (6.2 'you wrote a hook that logs each tool call as one JSON line'), section 5 Part 1 bullet on `write_event` and 1.4: The lesson relies on claims about earlier topics (6.2 hook, 1.4 async behaviour). They are not in this topic's resources.md. I checked that 6.2 has tool_use_id content, but I did not read what it says. The async-atomicity remark is the team's reasoning and is not marked as such. FIX: Mark the 1.4 atomicity sentence '(content team reasoning)'. Confirm that 6.2 does log JSON lines joined by tool_use_id, or soften the wording.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.7-audit-logging/resources.md with all eight sections and 27 key facts. Sources: OWASP Logging Cheat Sheet, OpenSSF pyscg-0019, Agent SDK and Claude Code hooks pages, Python logging docs, PyPI (claude-agent-sdk 0.2.189).

Could not verify:
- The Python logging cookbook's JSON structured-logging section (past the fetch cut-off).
- Hooks page text beyond 200,000 characters.
- OWASP lists, which came back only as excerpts.
- Current model IDs.
- Whether the Python SDK's PostToolUse callback exposes `tool_response`. It was confirmed only on the Claude Code hooks page.
- Lessons 10.6 and 9.5 don't exist yet, so names weren't matched to them.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.7-audit-logging/lesson.md (not run).

Missing from brief:
- No reference code for the JSONL writer, hash-chain verifier, logging.Filter redactor or `can_use_tool`; these are team-written from section 7 advice and the 10.6 lesson, and flagged as such.
- `tool_response` in Python `PostToolUse` unconfirmed.
- Retention law (15.3), model IDs.

Unsure:
- `context.tool_use_id` in `can_use_tool` comes from the 10.6 lesson only.
- Which post event fires on failure or denial.
- Stdlib call behaviour (e.g. `json.dumps` newline escaping) is assumed, listed for lab checking.
- I also read curriculum/JD.md to quote R5, R10, P6.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.7-audit-logging/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Nothing was run. The reference code, the lab steps and the check kit in exercise.md are untested.

- **Cost:** lab steps 1-8, the exercise and the debug task run offline and cost nothing. Lab steps 9-10 call a real model, and I could not give a price.
- **Live checks:** lab steps 9-10 ask the learner to verify the lesson's unverified claims against the real SDK (`tool_use_id` on the gate context, `tool_response`, behaviour after a refusal, `on_failure="block"`).
- **10.6 names:** the lab reuses 10.6 names (`can_use_tool`, `READ_ONLY`, `APPROVER`) from its lesson.md.
- **No `TOPICS.md` note:** I did not open the "Notes for the content team" section, so no note naming 10.7 was applied.
