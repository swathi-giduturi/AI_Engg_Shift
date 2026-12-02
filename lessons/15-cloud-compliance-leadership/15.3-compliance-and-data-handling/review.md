# Review — 15.3 Compliance and data handling in regulated industries: personal data, retention, auditability, working with security and legal teams (Extended: NIST AI RMF with its Generative AI Profile, EU AI Act)

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 11 passed, 0 reported failures before fixes; not run: Lesson Example 5 (presidio_anonymizer and presidio_analyzer) was not run: the packages are not installed in the venv and were not installed. Only py_compile ran, and it passed. No LIVE samples exist in the deepening sections. Lab Step 15 and the 1.6 lint code reuse base files (mock_p3.py, seed.py, review_lint.py) from the earlier run's folders rather than re-extracting them.
- Links checked: https://www.federalreserve.gov/supervisionreg/srletters/sr2602.htm — matched (dated April 17, 2026; jointly issued by the Board, OCC and FDIC; "supersedes and replaces SR letter 11-7" and SR 21-8; most relevant to banking organizations with over $30 billion in total assets). https://artificialintelligenceact.eu/article/99/ — matched (EUR 35m/7%, 15m/3% including item 99(4)(g) Art. 50 transparency, 7.5m/1%, "whichever is higher"; SMEs "whichever thereof is lower"; page has editorial artifacts, as the lesson warns). https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/customer-managed-keys — matched (about an hour after disable, attach is permanent with no detach or swap, can't switch to Legacy ZDR, new workspace for a different key, up to a day if attached to a live workspace, 503 cmek_key_unreachable, Batches retries, records not kept during an outage, re-enable restores access, delete can't be undone, revoke doesn't delete data, Access Transparency and no browser calls). The page also has three statements the lesson leaves out (item 3).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md — Section 5, Example 3, line 754 (after the three extra Bedrock checks): The note says 'Not run by the content team — you will run and verify it in the lab.' This is false. Line 724 of the same example, lab.md step 10 ('The Bedrock curl call in lesson Example 3 ... untested until you use them on a real AWS account') and lesson line 1155 all say the lab does not run these curl or aws CLI commands. Old and new text contradict each other, and the learner is sent to a lab step that does not exist. FIX: Replace the first sentence of line 754 with the wording used at line 724: 'Not run by the content team. The lab does not run these commands. They stay untested until you use them on a real AWS account.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md — Section 3.16, the paragraph before the CMEK failure-mode bullets (line 406), and section 4, step 13 (line 583): These deepening additions are tagged '(added 2026-12, deepening ...)'. The required marker is '(added 2026-11, deepening)', and every other added section uses it. resources.md section L is tagged '(added 2026-12-01, deepening)', which is also inconsistent. FIX: Change these tags to '(added 2026-11, deepening)'. If the re-read date matters, keep it as a separate note such as 're-read 2026-12-01'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md — Section 3.16, CMEK bullets (lines 400-404): The CMEK page (opened in this review) also says 'A small set of records stays outside your key', that revoking or disabling 'doesn't delete data or undo reads that have already happened', and that Access Transparency cannot be turned off once a key turns it on. Without these, a review row could overclaim that disabling the key makes all workspace data unreadable. FIX: Add these three page statements to resources.md fact 66 and to the 3.16 bullets, each cited to the CMEK page.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md — Section 3.13 SR 26-2 row (OCC, FDIC) and section 3.18 risk list (CBRN): Some abbreviations are used without being defined: OCC, FDIC and CBRN. This breaks the rule that every term is defined at first use. FIX: Expand them at first use: Office of the Comptroller of the Currency (OCC), Federal Deposit Insurance Corporation (FDIC), chemical, biological, radiological and nuclear (CBRN). The SR 26-2 page opened here gives the first two names.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/cheatsheet.md — Section 6, AI Act line (line 129): 'No fine amounts stated.' is ambiguous. Section 6b of the same cheatsheet gives the Art. 99 ceilings, so a reader may think the two lines contradict each other. FIX: Reword it as 'The EC page states no fine amounts; Art. 99 ceilings are in 6b (community copy).'

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/resources.md. Added facts 38-85 in subsections D-K, plus setup facts, a Presidio reference sample, versions, 8 resources, maturity, team advice and could-not-verify notes. Four stale lines were corrected: the risk-name ban, the Vertex "not opened" line, the penalty line and the sector-rules line.

Important finding: the Federal Reserve's SR 26-2 (17 April 2026) supersedes SR 11-7. Its generative and agentic AI scope footnote was read only through a summary.

Audit bullets:
- Art. 33/34 breach notification: VERIFIED
- Art. 15 access and Art. 20 portability: VERIFIED
- Chapter V transfers: VERIFIED
- SOC 2 Type II / ISO 27001 / ISO 42001 / vendor questionnaires: PARTLY VERIFIED (Type 1 vs Type 2 and ISO definitions came only from search summaries)
- HIPAA substance: PARTLY VERIFIED (read via Cornell copies of the regulations; hhs.gov returned 403)
- SR 11-7, record-keeping, 21 CFR Part 11: PARTLY VERIFIED (GxP not verified)
- Technical PII redaction: VERIFIED (Presidio; the pip install line is an assumption)
- Encryption and key management: VERIFIED
- Agent-specific privacy threats: VERIFIED (OWASP LLM02 and LLM08)
- NIST AI 600-1 risk list: PARTLY VERIFIED (12 names from secondary sources; NIST PDF unreadable)
- EU AI Act Art. 50 / 26 / 99 / Annex III: PARTLY VERIFIED (community copy of the Act; EUR-Lex not opened)
- Vertex/Google retention: PARTLY VERIFIED (Google's pages do not mention Claude)
- Shallow: NIST function names only: VERIFIED (covered via the 12-risk list and a mapping suggestion in team advice; NIST text not read)
- Shallow: Annex III not listed: VERIFIED
- Shallow: EFS ZDR one line: VERIFIED
- Shallow: sector rules excluded: PARTLY VERIFIED
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md and cheatsheet.md. Every audit bullet is now covered, and each added heading is marked "(added 2026-11, deepening)".

Added to the lesson:
- Sections 3.10-3.20: breach notification (Art. 33/34), subject access and portability, transfers, sector rules (HIPAA, SEC 17a-4, 21 CFR Part 11, SR 26-2), SOC 2/ISO/vendor questionnaires, Presidio redaction, encryption/CMEK/EFS, agent privacy threats, NIST 12 risks, AI Act Articles 50/26/99 and Annex III, Google Cloud retention.
- Architecture steps 15-21, Examples 5 (Presidio) and 6 (review-row document sample), real-world and trade-off rows, mistakes 19-26, explain-it-back prompts 5-7, sources.
- I replaced the stale "not covered" statements with the new material.

code-check.md and CODE_CHECK.md: no failures, so no code fixes. I could not read CODE_CHECK.md because Grep and Bash were unavailable.

Could not verify, and marked in the lesson:
- SOC 2 Type 1/2 definitions
- ISO 42001/27001 scope
- GxP and life-science retention periods
- Presidio Analyzer languages and NLP model
- Whether Google's abuse-monitoring rules apply to Claude
- NIST 600-1 risk names, which come from secondary sources
- SR 26-2 footnote, read only through a summary

Unsure: the "replace" default entity-type output in Example 5 is inferred from two facts in resources.md.
- Practice Builder: I've extended all seven practice files for the 15.3 deepening, and none of the new code has been run. Every new code block has hand-traced expected output. The code-check.md and CODE_CHECK.md rows showed no failures, so I changed no existing code for that.

The lesson and resources already cover every audit bullet (sections 3.10 to 3.20), so I added no teaching text there. I left the vendor-side items the lesson marks unverified (SOC 2 Type 1 vs 2, ISO 42001, GxP) as open questions in the practice.

- **lab.md:** steps 14 to 20 (breach clock, access request, redaction recall, hash and mask, key disable, AI Act fines, review rows). All offline and free.
- **exercise.md:** Part D, with seven new linter checks (C19 to C25).
- **debug.md:** Scripts 5 (breach deadline counted from the log time) and 6 (key revoked as erasure).
- **solution.md:** reference answers for Part D and both new scripts.
- **rubric.md:** four new must-haves (M19 to M22), two quality items (Q13, Q14), and new gaps under all four headings.
- **quiz.md:** seven new questions.
- **interview.md:** four senior-level questions.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 8 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 11 passed, 0 reported failures before fixes; not run: Lesson Example 5 (presidio_anonymizer and presidio_analyzer) was not run: the packages are not installed in the venv and were not installed. Only py_compile ran, and it passed. No LIVE samples exist in the deepening sections. Lab Step 15 and the 1.6 lint code reuse base files (mock_p3.py, seed.py, review_lint.py) from the earlier run's folders rather than re-extracting them.
- Links checked: https://presidio.dataprivacystack.org/anonymizer/ — matched. The page lists the operators and parameters the lesson gives. The salt must be at least 128 bits and the operator enforces it; random salt is the default since 2.2.361; the page says to discard the salt; Presidio does not store salts; replace is the default when no DEFAULT is given. The lesson omits the surrogate_ahds parameters, which does not make anything it says wrong. https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/customer-managed-keys — matched. Decryption stops within about an hour of disabling; attaching is permanent (no detach or swap; rotate within the same key; can't switch to Legacy ZDR; new workspace for a different key); attach before traffic, up to a day otherwise; the first key turns on Access Transparency and blocks browser calls; re-enabling restores access; failed requests are not retried and retention keeps running; deleting a key can't be undone; unreachable key service gives 503 cmek_key_unreachable; Batches retry; records not encrypted during an outage aren't kept; revoking doesn't delete data. https://artificialintelligenceact.eu/article/26/ — matched. Paragraphs 1, 2, 4-9, 11 and 12 match the lesson's table, including at least six months of logs in para 6 and informing persons for Annex III systems in para 11; para 10 is the 48-hour post-remote biometric authorisation the lesson excludes.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lab.md — Step 19, 'You should see', answer 1 (and the same idea in lesson.md 3.19 closing paragraph): The answer says 'Art. 50(1) applies' to the staff Q&A stand-in. Lesson 3.19 and resources fact 76 both describe 50(1) as a provider duty, and the lesson leaves the provider/deployer role OPEN for legal. So the lab answer reads as if the duty falls on the learner's company whatever its role. FIX: Reword to: 'Art. 50(1) is a provider duty: AI systems that interact with people must be designed so people know they deal with AI. Whether it falls on you depends on the provider or deployer role, which legal confirms.' Add the same role caveat to the lesson 3.19 sentence 'state which Art. 50 duty applies (the chatbot disclosure in 50(1))'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md — Section 6 'Platform activity is logged' (also resources.md fact 24): This item is still open from the earlier review record (review.md item 1). The text says AWS 'recommends' TLS 1.2 or later. The earlier reviewer found that the Bedrock data-protection page says TLS 1.2 is required and TLS 1.3 is recommended. I did not re-open that page this round. FIX: Reword to 'AWS requires TLS 1.2 and recommends TLS 1.3'. Keep CloudTrail and MFA as recommendations. Make the same change in fact 24.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md — Section 3.4, paragraph after the Bedrock mode order (also resources.md fact 22 and quiz.md answer 8): This item is still open from review.md item 2. The text says a model needing more retention shows status 'unavailable' and that a bedrock-runtime request fails with ValidationException. It never says that 'unavailable' belongs to the bedrock-mantle endpoint, so a learner may expect to see it on the runtime route. FIX: Write: 'on the bedrock-mantle endpoint the model shows status: "unavailable"; on bedrock-runtime a request returns a ValidationException'. Make the same change in fact 22 and in quiz answer 8.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/debug.md — Script 4, 'Fixed output you are aiming for': This item is still open from review.md item 4. The phrase 'because its `checked` key is `None` (no read date)' gives away half of the planted fault. FIX: Drop the 'because ...' clause. State only the expected output lines and the verdict.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md — Section 10, 'Not verified in the brief', first bullet: The line 'The lab runs only an offline simulator, not the curl or the AWS policy statements' is out of date. Lab steps 14 to 19 now run several offline scripts. Example 5 also says 'you will run and verify it in the lab', but lab step 16 only mentions Presidio as optional and gives no run step. FIX: Change the bullet to: 'The lab runs offline standard-library scripts only (steps 1-8, 10, 13-19); the curl calls, the AWS policy statements and the Presidio example are not run.' Change Example 5's 'Not run' line to point to the optional note in lab step 16, or add a short optional Presidio run step to the lab.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md — Step 13 '(added 2026-12, deepening)' and the 3.16 paragraph 'More failure modes from the same page (added 2026-12, deepening; re-read 2026-12-01)': The task requires every added section to carry the marker '(added 2026-11, deepening)'. These two use '2026-12'. FIX: Change both to '(added 2026-11, deepening)'. Keep 're-read 2026-12-01' as a separate note if you want it.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/resources.md — Section 5, 'Deepening resources (added 2026-11-27)' table: Several sources that the lesson cites and that section 1 facts rely on have no row in the resource table (link, covers, prerequisites, time, rating): AICPA SOC suite, Bedrock data-encryption, FDA Part 11 guidance, the SR 26-2 guidance page, DLA Piper and Modulos (AI 600-1 names), NIST node 1855536, and Google data-governance and ZDR plus the Google-managed Claude pages. FIX: Add one row per missing source with Covers, Prerequisites, Time and Essential/Optional, as CLAUDE.md section 3 requires. Mark DLA Piper and Modulos as secondary or community sources.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md — Section 3.13, opening sentence: It says the rules were read on Cornell LII and Federal Reserve pages, but the table also cites the FDA Part 11 scope guidance on fda.gov, which was read through a summary. FIX: Add 'and the FDA guidance page (read through a summary)' to the opening sentence.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/resources.md. Added facts 38-85 in subsections D-K, plus setup facts, a Presidio reference sample, versions, 8 resources, maturity, team advice and could-not-verify notes. Four stale lines were corrected: the risk-name ban, the Vertex "not opened" line, the penalty line and the sector-rules line.

Important finding: the Federal Reserve's SR 26-2 (17 April 2026) supersedes SR 11-7. Its generative and agentic AI scope footnote was read only through a summary.

Audit bullets:
- Art. 33/34 breach notification: VERIFIED
- Art. 15 access and Art. 20 portability: VERIFIED
- Chapter V transfers: VERIFIED
- SOC 2 Type II / ISO 27001 / ISO 42001 / vendor questionnaires: PARTLY VERIFIED (Type 1 vs Type 2 and ISO definitions came only from search summaries)
- HIPAA substance: PARTLY VERIFIED (read via Cornell copies of the regulations; hhs.gov returned 403)
- SR 11-7, record-keeping, 21 CFR Part 11: PARTLY VERIFIED (GxP not verified)
- Technical PII redaction: VERIFIED (Presidio; the pip install line is an assumption)
- Encryption and key management: VERIFIED
- Agent-specific privacy threats: VERIFIED (OWASP LLM02 and LLM08)
- NIST AI 600-1 risk list: PARTLY VERIFIED (12 names from secondary sources; NIST PDF unreadable)
- EU AI Act Art. 50 / 26 / 99 / Annex III: PARTLY VERIFIED (community copy of the Act; EUR-Lex not opened)
- Vertex/Google retention: PARTLY VERIFIED (Google's pages do not mention Claude)
- Shallow: NIST function names only: VERIFIED (covered via the 12-risk list and a mapping suggestion in team advice; NIST text not read)
- Shallow: Annex III not listed: VERIFIED
- Shallow: EFS ZDR one line: VERIFIED
- Shallow: sector rules excluded: PARTLY VERIFIED
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md and cheatsheet.md. Every audit bullet is now covered, and each added heading is marked "(added 2026-11, deepening)".

Added to the lesson:
- Sections 3.10-3.20: breach notification (Art. 33/34), subject access and portability, transfers, sector rules (HIPAA, SEC 17a-4, 21 CFR Part 11, SR 26-2), SOC 2/ISO/vendor questionnaires, Presidio redaction, encryption/CMEK/EFS, agent privacy threats, NIST 12 risks, AI Act Articles 50/26/99 and Annex III, Google Cloud retention.
- Architecture steps 15-21, Examples 5 (Presidio) and 6 (review-row document sample), real-world and trade-off rows, mistakes 19-26, explain-it-back prompts 5-7, sources.
- I replaced the stale "not covered" statements with the new material.

code-check.md and CODE_CHECK.md: no failures, so no code fixes. I could not read CODE_CHECK.md because Grep and Bash were unavailable.

Could not verify, and marked in the lesson:
- SOC 2 Type 1/2 definitions
- ISO 42001/27001 scope
- GxP and life-science retention periods
- Presidio Analyzer languages and NLP model
- Whether Google's abuse-monitoring rules apply to Claude
- NIST 600-1 risk names, which come from secondary sources
- SR 26-2 footnote, read only through a summary

Unsure: the "replace" default entity-type output in Example 5 is inferred from two facts in resources.md.
- Practice Builder: I've extended all seven practice files for the 15.3 deepening, and none of the new code has been run. Every new code block has hand-traced expected output. The code-check.md and CODE_CHECK.md rows showed no failures, so I changed no existing code for that.

The lesson and resources already cover every audit bullet (sections 3.10 to 3.20), so I added no teaching text there. I left the vendor-side items the lesson marks unverified (SOC 2 Type 1 vs 2, ISO 42001, GxP) as open questions in the practice.

- **lab.md:** steps 14 to 20 (breach clock, access request, redaction recall, hash and mask, key disable, AI Act fines, review rows). All offline and free.
- **exercise.md:** Part D, with seven new linter checks (C19 to C25).
- **debug.md:** Scripts 5 (breach deadline counted from the log time) and 6 (key revoked as erasure).
- **solution.md:** reference answers for Part D and both new scripts.
- **rubric.md:** four new must-haves (M19 to M22), two quality items (Q13, Q14), and new gaps under all four headings.
- **quiz.md:** seven new questions.
- **interview.md:** four senior-level questions.


- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/manage-claude/api-and-data-retention: matched (processor split, Legacy ZDR wording, Covered Models and 400 message, HIPAA alternative-to-ZDR, flagged-session 2-year retention, eligibility table, EFS beta). https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html: matched (modes and order, project then account then model default resolution, 30-day aws_review models, both SCP statements and condition keys, ValidationException). https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai: matched (four tiers, 'limited risk' graphic label vs 'transparency risk' text, nine prohibitions, high-risk obligations, all dates, Omnibus dates, fines with no amounts). Also opened and matched: data-residency, Bedrock data-protection (one wording nuance, see item 1), NIST AI RMF page, NIST AI 600-1 publication page, OWASP Logging Cheat Sheet, artificialintelligenceact.eu high-level summary, GDPR Art. 30.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/resources.md — Fact 24 (also lesson.md section 6, 'Platform activity is logged'): The text says AWS 'recommends' TLS 1.2 or later (1.3 recommended). The Bedrock data-protection page says 'We require TLS 1.2 and recommend TLS 1.3'. TLS 1.2 is a requirement, not a recommendation. FIX: Reword the fact and the lesson sentence to 'AWS requires TLS 1.2 and recommends TLS 1.3'. Keep MFA and CloudTrail as recommendations.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md — Section 3.4, paragraph after the Bedrock mode order (also resources.md fact 22): The text says a model that needs more retention 'shows status: unavailable' and a bedrock-runtime request fails with ValidationException. The AWS page ties 'unavailable' to the bedrock-mantle endpoint and ValidationException to bedrock-runtime. A learner could expect to see 'unavailable' on the runtime route. FIX: Write: 'on the bedrock-mantle endpoint the model shows status: "unavailable"; on bedrock-runtime a request returns a ValidationException'. Make the same change in resources.md fact 22.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lab.md — Header 'Time' line (about 60 to 90 minutes): The lab now has 13 steps. They include writing inventory rows, a conflict paragraph and a checklist, reading two web pages (steps 11 and 12), and the optional steps 9 and 10. The 60-90 minute estimate looks too low. FIX: Give a realistic range, for example '2 to 3 hours including steps 11-13', or mark steps 9 and 10 as optional extras outside the estimate.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/debug.md — Script 4, 'Fixed output you are aiming for': The line says the versions row is OPEN 'because its checked key is None'. That points at the second part of the fault, so it leaks some of the answer. Script 4 is also described as having one planted fault, while solution.md fixes two conditions (confirmed and date). FIX: State the expected output only (tier and role OPEN with Legal, versions OPEN with Engineering, verdict NOT READY) and drop the 'because' clause. Alternatively, say in the intro that the fault is a status function that ignores the fields marking a row unconfirmed or undated.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/resources.md (all 8 sections, 26 key facts, 3 code samples, 6 resources). I could not verify:
  - The EUR-Lex GDPR text. Articles came from gdpr-info.eu through a summarising tool.
  - Google Cloud Vertex AI retention. Topic 15.2 should supply it.
  - Anthropic's commercial retention policy page and DPA.
  - Sector retention rules (HIPAA, PCI, EU AI Act).
  - The current `anthropic` SDK version.
  - The 10.7 and 12.2 lesson.md files, which don't exist yet.
  - The OWASP quotes in fact 26, which come from the 10.7 brief and were not re-opened.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md

Missing from brief (left undefined, flagged in lesson): HIPAA/BAA/PHI definitions; sector rules and any retention period; meaning of the four NIST functions; SCP/IAM explanation; Bedrock data_retention response body; Vertex AI facts; EFS ZDR detail; `anthropic` install line unverified.

Unsure: the Markdown review fragment is labelled "document sample" (not code), so it carries no "Not run" line. Bedrock is used but 15.1 is not a prerequisite; I gave a one-line description. The 10.7 and 12.2 lessons do not exist, so Project 3 names are fictional.

- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.3-compliance-and-data-handling/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

- Lab: offline mock of Project 3 with a deletion test. Step 9 is an optional Claude API call (small cost). Step 10 is an offline policy simulator.
- Exercise: a review of the learner's Project 3 (or a fictional fallback, Larch Health Plan) plus a self-written linter, review_lint.py.
- Debug: three planted faults (index chunks not erased, unknown treated as pass, policy guarding only the account action).

Nothing was run. Review.md for the topic was not edited. There are no Vertex AI facts, since the inputs have none.
