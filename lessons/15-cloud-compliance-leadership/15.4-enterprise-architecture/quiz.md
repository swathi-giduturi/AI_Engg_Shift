# 15.4 Quiz — enterprise architecture for agentic systems

10 questions, easy to hard. Answer on paper first. Answers and short reasons are at the end. Score 8 or more to move on. Below 8, re-read the lesson section named next to each answer.

---

**Q1 (easy).** What does an architecture decision record capture?
A. The whole design of the system
B. A single architectural decision and its rationale
C. A list of all tools an agent can call
D. The test results for a release

**Q2 (easy).** Which are the three status values the lesson names for a decision record?
A. Draft, Final, Deleted
B. Open, Closed, Merged
C. Proposed, Accepted, Superseded
D. Low, Medium, High

**Q3 (easy).** According to the lesson, which level of complexity should you start from?
A. Multi-agent orchestration, then remove agents
B. The lowest level that reliably meets the requirements
C. Whichever the framework offers
D. A group chat of three agents

**Q4 (easy-medium).** Which requirement is written as a testable statement?
A. "The agent must be secure."
B. "The system should be fast."
C. "No tool call outside the agent's allow list."
D. "Costs should be reasonable."

**Q5 (medium).** An accepted record says the loop cap is 8. New evidence shows 20 is better. What do you do?
A. Edit the number in the accepted record
B. Delete the record and write a new one with the same number
C. Write a new record that supersedes it, link both, and change only the old record's status
D. Add a footnote to the old record

**Q6 (medium).** Anthropic calls a system where "LLMs and tools are orchestrated through predefined code paths" by what name?
A. An agent
B. A workflow
C. A swarm
D. A gateway

**Q7 (medium).** True or false, and why: "Prompt chaining (Anthropic) and Sequential (Microsoft, also called pipeline) are different patterns, so a reference document should use both names interchangeably."

**Q8 (medium-hard).** Name the four points where the lesson says guardrails should be placed, and name the extra control that is scoped to specific tool calls.

**Q9 (hard).** A team's decision record says "Confidence: High", lists one option (multi-agent), and shows no measurement. Give three things that are wrong, each tied to a rule from the lesson, and say what you would ask the team to add.

**Q10 (hard).** Your three projects are a small sample. Write one sentence for a reference architecture that states this limit, and name two other things in the lesson that make the document go stale or limit what you can copy from vendor guidance.

---

## Added questions (added 2026-11, deepening)

Questions 11 to 17 cover lesson sections 3.6 to 3.17. Numbers are vendor examples as of 2026-11-27. If you take the whole quiz, 17 questions, 14 or more is a pass.

**Q11 (medium).** A Claude API call returns 429 with `error.details.error_code` = `enforced_spend_limit_reached` and no `retry-after` header. What should your system do, and why is a normal retry loop wrong here?

**Q12 (medium).** For a 99.9% SLO, the SRE workbook pages at burn rate 14.4 over a 1-hour window, with a 5-minute short window. What share of the error budget has been used when that alert fires (assume a 30-day window), and what does the short window prevent?

**Q13 (medium-hard).** A tier allows 2,000,000 ITPM. Which token fields count toward ITPM, and about how many total input tokens a minute can you process at an 80 percent cache-hit rate?

**Q14 (hard).** A tool `read_doc(doc_id, tenant_id)` is exposed to the model, and a semantic cache is keyed by query text only. Name two faults and the fix for each. Then say why a cross-tenant test that passes because the model said "I can't help with that" is not a pass.

**Q15 (medium-hard).** An async agent API gets the same `Idempotency-Key` twice because the client timed out and retried. What should it return? Why must the tool handlers still be idempotent when the API already de-duplicates starts?

**Q16 (medium).** Your release pins `claude-sonnet-4-5-20250929`, which the deprecations page says retires on 2026-11-30. What happens to requests after that date, what two things go into your release record, and what do you export to find callers still using the model?

**Q17 (hard).** Your cutoff opens a tool after 5 consecutive timeouts. Two hours after the dependency recovers, the tool is still blocked. What is the fault, what is it called in the lesson, and what is the fix? Then write the Y-statement skeleton in five parts.

---

## Answers

**Q1 — B.** An ADR "captures a single AD and its rationale". The whole design is not in it, and a design guide inside a record is mistake 4. (Lesson 3.4.)

**Q2 — C.** Proposed, Accepted, Superseded. The lesson says the meanings are inferred (not defined on the page): not yet decided, in force, replaced by a newer linked record. Low, Medium, High are confidence levels, not status. (3.4.)

**Q3 — B.** "Use the lowest level of complexity that reliably meets your requirements." Single agent with tools is often the right default. (3.2.)

**Q4 — C.** It can pass or fail a check. A, B and D have no number and no test (mistake 8). (3.3.)

**Q5 — C.** The log is append-only: "Don't go back and edit accepted records." The only change to the old record is its status line, which becomes "Superseded by ..." and both records link. (3.4, 5, mistake 2.)

**Q6 — B.** A workflow. An agent is a system where "LLMs dynamically direct their own processes and tool usage". (3.2.)

**Q7 — False.** They are the same pattern under two vendor names (Anthropic's "prompt chaining" and Microsoft's "Sequential", which Microsoft also calls "pipeline"). Pick one name, state the others once in a glossary. Mixing them confuses readers who each learned a different vendor's name (mistake 11). The lesson also warns that some matches, such as the Google Cloud column, are by name only, so label those "near neighbour".

**Q8 — User input, tool calls, tool responses, final output.** The extra control is the approval gate (human input), scoped to specific tool calls so low-risk actions proceed on their own. Persist state at mandatory gates. (4, steps 2 to 8.)

**Q9 — Any three of these:**
1. One option only. The record must list the alternatives considered, including the ones ruled out (mistake 1).
2. Confidence High with no measurement is false certainty (mistake 5). Ask for the honest level and what is unmeasured.
3. Multi-agent chosen as the starting point with no record of why a single agent would not do (mistake 10). Ask for the lowest levels to be listed as options and a reason (prompt complexity, tool overload or security requirements) for the step up.
4. No evidence. Ask for a measurement or the word ASSUMED (mistake 9).
Also acceptable: no bad consequences, if the example had none.

**Q10 — Model answer.** "This reference architecture draws on three projects. That is a small sample, so confidence levels are stated in each record." Two others: the multi-agent patterns and agent governance products are Emerging and vendor pages are on update cycles (the Microsoft page is on a 180-day cycle), so date the document and the sources; and vendor guidance has a vendor's scope (the AWS lens covers Bedrock and SageMaker AI; the Azure and Google pages describe their own platforms), so take the ideas and check before copying product choices. Also acceptable: pillars trade against each other. (7.)

**Q11 (added 2026-11, deepening) — stop and alert.** The code says the monthly spend cap was reached. There is no `retry-after`, and SDK retries fail until access resumes (the 1st at 00:00 UTC, or sooner after a tier increase, which a person requests). A loop that treats it as a normal 429 spins for weeks and hides the real problem. Read the error code, raise a distinct error, alert a person. (3.7, mistake 15.)

**Q12 — 2 percent.** 14.4 x 1 hour = 14.4 hours of budget; 14.4 / 720 hours = 2 percent (the 720 comes from the 30-day assumption). The short window stops a page for an incident that is already over: the long window can still show a high burn while the last 5 minutes are healthy. (3.7, lab Step 12.)

**Q13 — 10,000,000.** Only `input_tokens` and `cache_creation_input_tokens` count toward ITPM; `cache_read_input_tokens` do not. With 80 percent hits, 2,000,000 / 0.2 = about 10,000,000 total input tokens a minute. `max_tokens` does not factor into OTPM. (3.7, mistake 16.)

**Q14 — Any two of these faults, each with its fix.** (1) The model fills in a tenant id: remove the argument and set the tenant by deterministic code from the validated JWT claim; add a test that fails if any tool schema has `tenant_id`. (2) The cache key has no tenant: put the tenant id in the key (`vary-by` in the Azure example). The refusal-only pass is a failure because isolation must not depend on model behaviour; the next prompt may not be refused. (3.10, mistake 19.)

**Q15 — the existing status resource.** Return the same status (HTTP 202 with the existing `Location`), not a second work item. Handlers must still be idempotent because delivery and replay are at-least-once: a queue can redeliver, or a step can be re-run after a crash, with the API never seeing a second request. "Exactly-once" is not a verified mechanism; use at-least-once plus idempotent handlers. (3.13, 3.14, mistake 20.)

**Q16 — they fail with 404 `not_found_error`.** Record the retirement date and the replacement model in the release record (with the check date). Export usage from the Console Usage page: the "Export" gives a CSV by API key and model. Migrate before the date. (3.6, mistake 14.)

**Q17 — no probe.** The cutoff "opens on failure but never closes after recovery because no probe re-enables access". Fix: after a recovery interval (the example is 30 seconds), let one probe call through; success closes the cutoff, failure restarts the wait. Y-statement: In the context of ..., facing ... we decided for ... to achieve ..., accepting .... (3.7, 3.17, mistake 17.)

**Scoring (first ten questions):** 9 to 10 strong. 8 pass. 5 to 7 re-read sections 3.2 to 3.5 and redo debug Symptom 2. Under 5 repeat the lab.
