# Review — 15.4 Enterprise architecture for agentic systems: reference patterns, quality requirements, decision records

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 0
- Open items: 4 (Blockers: 0)
- New problems from the fixes: The fix left a split inside the topic. lesson.md (3.7 line 225, mistake 15 line 854), resources.md fact 44, quiz Q11, the cheatsheet and the lab Step 13 'Why' paragraph now say access comes back at 00:00 UTC on the 1st or sooner after a tier increase. The lab Step 13 code note and its expected output (lines 475 and 535) and solution.md line 834 still give only the 1st as the way back. This is listed above as the remaining part of item 1. LINKS CHECKED: https://platform.claude.com/docs/en/api/rate-limits matched: it says 'unless you request a higher limit sooner', 'Moving to a higher tier restores access' and 'Request tier increase'.

### Open items

1. [Should fix] lab.md (Step 13, errors_triage.py line 475 and the 'You should see' line 535); solution.md (Symptom 4 Fault paragraph, line 834): Most of item 1 is fixed. resources.md fact 44, lesson 3.7 and mistake 15, quiz Q11, the cheatsheet and the lab Step 13 'Why' paragraph now give both ways back, and both match the rate-limits page. Two places still say the old thing. The triage() note string in Step 13, and the expected output line copied from it, still read 'retries fail until 00:00 UTC on the 1st'. This is the exact Step 13 triage-note wording the fix named. solution.md line 834 still says retries fail 'until 00:00 UTC on the first of next month' and does not mention a tier or limit increase. So the lab's code and the solution still say something different from the corrected lesson and its source. FIX: In lab.md line 475, change the note string to 'spend cap: no retry-after, retries fail until access resumes (1st 00:00 UTC or after a tier increase)'. Put the same text in the expected-output line 535 so the code and its output still agree. In solution.md line 834, change it to 'retries fail until access resumes (00:00 UTC on the first of next month, or sooner after a person requests a tier or limit increase)'.
2. [Minor] lesson.md section 3.14 third bullet (line 328); resources.md fact 74 (line 111): The 'durable messaging substrate' quote is still tied to AGENTREL01-BP01. It actually comes from the Capability intent section of the AGENTREL01 index page. Left alone on purpose because it is Minor. FIX: Reword to 'AWS AGENTREL01, capability intent (the theme of BP01 Implement a resilient messaging layer): ...' in both files.
3. [Minor] lesson.md line 215; lab.md Step 12 Why (line 454); quiz.md Q12 (line 102): '14.4 x 1 hour = 14.4 hours of budget' is still loose wording. It can read as more than the whole budget. Left alone on purpose because it is Minor. FIX: Reword as: 'burning at 14.4 for 1 hour uses what 14.4 hours at burn rate 1 would use; 14.4 / 720 hours = 2% of the budget'.
4. [Minor] lab.md Part C Step 8 (line 265): The step still says 'Append two rows', but the code block has three rows (E9, E10 and E11). Left alone on purpose because it is Minor. FIX: Change 'two rows' to 'three rows'.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 10 passed, 1 reported failures before fixes; not run: solution.md A3.3 platform_check.py (solution_L573) was not verified against its PASS condition: it needs a refarch/ folder that does not exist in this lesson. It was only run on an empty folder as a crash check (3 FAIL lines, exit 1, no traceback). lab.md Step 19 threat_check (lab_L959) ran with a fixture: threats.md taken from the lab text and name-only ADR placeholders, not the student's real ADR files. No block was skipped for packages, Docker, or network; no block bound a port.
- Links checked: https://platform.claude.com/docs/en/api/rate-limits: matched. The Sonnet 5.5 tier numbers, spend caps, ramp_limit_exceeded, cache-aware ITPM and the 80% example, Batch limits, the 60 RPM / 1 per second note and the 400 for a self-set limit all agree. One part did not: the page also says a tier increase restores access before the 1st (item 1). https://docs.aws.amazon.com/lambda/latest/dg/durable-execution-idempotency.md: matched. Steps run at least once, replay returns checkpointed results, idempotency keys are advised for payments, the execution name acts as the key, DurableExecutionAlreadyStartedException is raised, and event source mappings do not support idempotency. https://quality.arc42.org/articles/specify-quality-requirements: matched. It has the six-element SEI template, the Q42 two-tier format, and the 180-second, 5-minute rollback and 5%/1-minute/3-second examples, and it does not mention usage/change/stress types, as the lesson says. A fourth page, https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentrel01.md, matched on the BP01 to BP05 titles and the named issues, but the quote comes from Capability intent, not from BP01 (item 2).

### Open items

1. [Should fix] lesson.md (also resources.md fact 44, quiz.md Q11 answer, lab.md Step 13 triage note) — lesson.md section 8, mistake 15 ('access resumes only at 00:00 UTC on the first of next month'); section 3.7 'Spend cap 429 is different' paragraph: The lesson says access resumes only at 00:00 UTC on the first of next month. The rate-limits page, opened in this review, gives two other ways back: usage pauses 'unless you request a higher limit sooner', and 'Moving to a higher tier restores access'. Fact 44 in resources.md leaves this out, so the lesson overstates what its source says. A learner would think the only choice is to wait for the month to end. FIX: In fact 44, add: 'unless you request a higher limit sooner; moving to a higher tier restores access (Request tier increase on the Console Rate limits page)'. In 3.7 and mistake 15, delete 'only' and add that the recovery path is a tier or limit increase request, made by a person. Keep the advice to stop retrying and alert. In quiz Q11 and the lab Step 13 note, change 'retries fail until 00:00 UTC on the 1st' to 'retries fail until access resumes (the 1st at 00:00 UTC, or sooner after a tier increase)'.
2. [Minor] lesson.md — Section 3.14, third bullet ('A resilient messaging layer. AGENTREL01-BP01: ...'): The quote 'runs through a durable messaging substrate' with 'persistence, retry, and dead-letter handling' comes from the Capability intent section of the AGENTREL01 index page (agentrel01.md, checked in this review). It does not come from the BP01 page. Section 10 and resources.md section 8 both say the AGENTREL01-BP01 page was not opened, so tying the quote to BP01 does not match those notes. FIX: Reword to 'AWS AGENTREL01, capability intent (the theme of BP01 Implement a resilient messaging layer): agent communication runs through ...'. Make the same change in resources.md fact 74.
3. [Minor] lesson.md, lab.md, quiz.md — lesson 3.7 under the burn-rate table; lab Step 12 'Why' first bullet; quiz Q12 answer: '14.4 x 1 hour = 14.4 hours of budget' is loose wording. At a 99.9% SLO over 30 days the whole budget equals about 0.72 hours of full outage, so '14.4 hours of budget' can read as more than the whole budget. The 2% result is correct. The middle step is what is unclear. FIX: Reword as: 'burning at 14.4 for 1 hour uses what 14.4 hours at burn rate 1 would use; 14.4 / 720 hours = 2% of the budget'.
4. [Minor] lab.md — Part C, Step 8, first sentence ('Append two rows to evidence.md'): The text says two rows, but the code block below it has three (E9, E10 and E11), and the step uses E11. FIX: Change 'two rows' to 'three rows'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.4-enterprise-architecture/resources.md using Edit only. Existing content is unchanged. I added key facts 31-84 (subsections A-L plus the three shallow sections), setup facts, 3 reference samples, versions, resources, maturity, team advice and could-not-verify items. Each added heading is marked "(added 2026-11, deepening)". The resources table has 8 rows, not the 3-6 the template asks for. Several facts rest on summarising fetches, flagged in section 8.

Audit bullets:
- Deployment layer: VERIFIED. "Shadow" and "blue/green" are not sourced; they are team advice.
- Availability/scale (SLOs, failover, TPM/RPM, back-pressure, degradation): VERIFIED.
- Quality attribute scenarios (ATAM style): PARTLY VERIFIED. The six-element template is verified; ATAM steps are not.
- Architecture description standards (C4, arc42): PARTLY VERIFIED. C4 levels are named but not defined on the page.
- Multi-tenancy and isolation: VERIFIED.
- Platform components (LLM gateway, MCP gateway/tool registry, prompt registry, agent registry and identity): PARTLY VERIFIED. No source describes a prompt registry, and the Entra Agent Registry page was not opened.
- Threat modelling as an architecture input: PARTLY VERIFIED. OWASP ASI01-ASI10 names only; the OWASP Threats and Mitigations PDF was unreadable.
- Idempotency, exactly-once, durable execution: PARTLY VERIFIED. At-least-once plus idempotency keys is verified; no vendor-neutral definition of exactly-once; Temporal pages not opened.
- Event-driven and async agents: VERIFIED.
- Build vs buy / managed-service choice as ADR: PARTLY VERIFIED. Facts on the options are verified; "standard ADR" content is team advice.
- Governance (review board, fitness functions, versioning the reference architecture): PARTLY VERIFIED. The Thoughtworks entries are off the current Radar; the AWS fitness-function blog body was truncated; nothing found on versioning a reference architecture.
- Y-statement format: VERIFIED. The InfoQ template has no "neglected" clause.
- Shallow 3.1 (nine layers not from a published reference): PARTLY VERIFIED. No published nine-layer reference exists; the Azure baseline and AWS lens component lists were added to cross-check against.
- Shallow 3.3 (pillars named, intro page only): VERIFIED. AWS Agentic AI Lens added.
- Shallow section 6 (reliability/security bullets, no numbers): VERIFIED. Example numbers added, labelled as examples.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.4-enterprise-architecture/.

I did not read the "#### 15.4" audit section by search, because Grep was disabled. I read lines 587-605 of DEPTH_AUDIT.md directly instead.

Added to lesson.md, each marked "(added 2026-11, deepening)":
- Sections 3.1b, 3.3b, 3.6-3.17 in the concept section (all 12 missing subtopics plus the 3 shallow sections).
- Diagrams 3 and 4, and samples 4-6.
- Real-world, limits, mistakes 14-22, explain-it-back 4-6, and sources.
- Replaced the "no deployment source" and "Y-statement not taught" statements.

Cheatsheet: new key-facts block and two explain-it-back prompts.

code-check.md: no failures, so no fixes. I did not read CODE_CHECK.md; code-check.md is the per-folder result.

Still unverified in the sources: ATAM steps, C4 level definitions, OWASP T1-T15, Temporal, Entra Agent Registry, versioning a reference architecture, review-board charters.

Unsure: the 30-day window in my burn-rate arithmetic is my inference, and the "Strong"/"Medium" labels in the tenancy table are my shorthand. Both are flagged in the text.
- Practice Builder: 15.4 deepening: the lesson, lab Part F (steps 12-21), exercise Part 3 and debug Symptom 4 already existed from an earlier pass. I filled the gaps and edited only the files below. Grep was disabled, so I could not find the audit's "#### 15.4" section. I worked from the lesson and resources instead.

Written, all in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.4-enterprise-architecture/:
- solution.md: added the Part 3 reference answers (A3, `throttle.py`, `platform_check.py`) and the Symptom 4 fix with its test.
- rubric.md: added Part 3 items (M13-M20, Q11-Q17) and gaps under architecture, code, security and performance.
- quiz.md: added Q11-Q17 with answers.
- interview.md: added four senior questions (6-9) with strong and weak answers.

Not run. I hand-checked the lab Part F outputs and the throttle tests T1-T6, and found no defects. code-check.md lists no real failures. The `platform_check.py` reference is not hand-traced against the 12 planted-fault tests.


- Status: PASS with minor items
- Review rounds: 2
- Open items: 9 (Blockers: 0)
- Links checked by reviewer: https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record matched (append-only, 'Don't go back and edit accepted records', Proposed/Accepted/Superseded, confidence level, one record per phase, pithy/assertive style, 'decision that's made but never recorded'). https://adr.github.io/madr/ matched (4.0.0 released 2024-09-17, the heading order, YAML status/date/decision-makers/consulted/informed, no confidence field). https://www.anthropic.com/engineering/building-effective-agents matched (workflow and agent definitions, 'maximum number of iterations', 'compounding errors', 'understand the underlying code', five workflow patterns). Also matched: Azure agent patterns page (lowest level of complexity, 'often the right default', failure modes, three or fewer agents, four guardrail points, security trimming, 180-day cycle, 'also known as' names); adr.github.io; Azure pillars page; AWS Generative AI Lens page (six pillars, 'excessive agency', 'optimize vector stores and agent workflows', Bedrock and SageMaker AI scope, publication date November 19, 2025); Google Cloud patterns page (start with a single agent, exit conditions, Agent Gateway/Identity/Registry).

## Open items

1. [Should fix] solution.md — A1, the Project 3 ADR-002 example versus the qr.md sample and the architecture.md sample: The QR numbers do not agree. The ADR-002 example cites QR-2 as 'no answer cites a document the user may not see' and QR-4 as cost. The qr.md sample defines QR-2 as the allow list and QR-3 as cost, and has no QR-4. The samples also give different ADR numbers to the same decisions: the iteration cap is ADR-001 in the qr.md table and the architecture sample, but the single-agent record is ADR-002. A learner who copies the samples together will fail their own C3 and C4. FIX: Use one numbering across the three samples. For example, make the qr.md sample rows match the QRs cited in the ADR-002 example, or say that the samples are independent excerpts.
2. [Should fix] lesson.md and lab.md — lesson section 5 (Sample 3, QR-5 'p95 latency'; QR-2 'allow list'); lab Step 2 and Step 3 (QR-4 p95); lab E8: 'p95' and 'allow list' are used without a definition. Sample 3 and the lab rely on them as everyday terms. The brief says to assume nothing beyond the prerequisites, and the 14.3 chain defines neither p95 nor the allow-list idea for a learner who skipped them. FIX: Add a one-line gloss at first use. For p95: 'the time within which 95 of every 100 requests finish'. For allow list: 'the list of tools an agent may call; anything else is refused'.
3. [Minor] lesson.md — section 7, Limits, 'Pillars trade against each other' (and the 'stricter approval gate' example): The cited page, the Azure pillars page, only links to a Tradeoffs page for each pillar. The example that a stricter approval gate 'helps security and costs speed' is not on that page, and the lesson does not label it as the team's own. FIX: Add 'This example is the content team's, not from the page.' Alternatively, put it in the lesson's 'not from the docs' notes.
4. [Minor] lesson.md — section 5, Sample 2 provenance paragraph ('so the linter can parse them'): 'The linter' is mentioned before any linter exists. The lesson never introduces one. The lab's check_adr.py comes later, and reflint.py only appears in the exercise. FIX: Change to 'so the lab's checker script can parse them' (or name check_adr.py).
5. [Minor] lesson.md and exercise.md — lesson section 6 'Compliance'; exercise Part 1 item 6: 15.3 is not a prerequisite of 15.4. The lesson says unconditionally 'Link to your 15.3 data-handling review'. The exercise has a placeholder, but the lesson does not. FIX: Add to lesson section 6: 'If you have not done 15.3 yet, write a placeholder or mark the rule ASSUMED.' This matches the exercise.
6. [Minor] solution.md — A2 reflint.py, SECRET regex `sk-[A-Za-z0-9_-]{16,}`: There is no word boundary, so ordinary prose such as 'risk-based-approval-gate' or 'task-management-agent-loop' matches 'sk-' plus 16 or more characters. This gives a false FAIL C9 on an honest architecture document. The solution does not mention it. FIX: Add a `\b` or `(?<![A-Za-z0-9])` before `sk-`, or add this false-positive risk to the 'Limits to say out loud' list. Mention it in exercise.md's C9 row.
7. [Minor] solution.md — Part B, Symptom 2 fix step 1 ('Restore ADR-002 to the text of the 2026-10-15 pack'): The debug file only shows the old title and says the cap was 8. It does not show the original outcome or Confirmation text, so the learner cannot restore the 2026-10-15 wording exactly. The solution says the Confirmation 'still reads like the old one', but that is not visible in debug.md. FIX: Say 'restore from version control or the pack. If you cannot, reconstruct the 8-round text and mark it ASSUMED'. Remove the Confirmation remark or support it.
8. [Minor] quiz.md — Q7: 'Sequential pipeline' is not a distinct pattern name. The Microsoft page says Sequential is 'also known as pipeline, prompt chaining, or linear delegation'. The question reads as if there are three names when there are two. FIX: Reword to 'Prompt chaining (Anthropic) and Sequential (Microsoft, also called pipeline)'.
9. [Minor] review.md — header: Status NOT REVIEWED, Review rounds: 1, Links checked: none: The record is stale for round 2. It also says the Practice Builder gave 'no reply', although lab, exercise, debug, solution, rubric, quiz and interview all exist. FIX: Update the status, round count and links-checked line after this review. Remove or correct the 'no reply' note.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.4-enterprise-architecture/resources.md. It has all 8 sections and 30 key facts. Sources: Microsoft ADR and agent-orchestration pages, Anthropic "Building effective agents", Google Cloud pattern page, adr.github.io and MADR 4.0.0, Azure and AWS Well-Architected. Could not verify: the AWS ADR blog body (cut off), the MADR repo templates, the AWS Gen AI Lens agent sub-pages, a date on the Google page, and 12.x/14.x lesson content (folders don't exist yet). Fact 6 status glosses are my inference, noted in section 8. The reference code is a skeleton I assembled from the MADR heading list, not a verbatim file.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.4-enterprise-architecture/lesson.md

Missing from the brief (flagged in the lesson, not filled from memory):
- No source definition of "reference architecture"; lesson uses a labelled content-team definition.
- No deployment-layer facts.
- Y-statement format not described.
- MADR status-line placement unknown.
- No real project numbers; samples use {placeholders}.

Unsure of:
- Cross-vendor pattern table: Google column and the orchestrator-workers/Magentic row are matched by name only (labelled).
- Status meanings are inferred.
- "Code" samples are Markdown, not programs; the "Not run" line is kept under each.
- R9 wording was taken from curriculum/JD.md, not the brief.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.4-enterprise-architecture/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

- **Not run:** I could not run any code. That covers lab check_adr.py and the reference reflint.py in solution.md.
- **Format:** the topic is mostly writing, so the lab uses synthetic Northwind evidence. The exercise has the learner write a linter (reflint.py) from a blank file and use it on their own three projects. The debug task is a flawed decision log with 3 planted faults.
- **Gaps:** no project data exists, so all example numbers are labelled synthetic or ASSUMED. Nothing was verified beyond lesson.md and resources.md. review.md says the Practice Builder gave no reply.
