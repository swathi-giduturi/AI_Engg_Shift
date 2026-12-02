# 15.3 Rubric — grade your own exercise

Use this on your `review.md` and `review_lint.py` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of the review, the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

This is engineering guidance, not legal advice. The rubric grades your engineering input. It does not grade whether your legal reading is right, because only legal can do that.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `python review_lint.py review.md` prints no PROBLEM lines, prints a `verdict:` line, and exits 0 | Run it and check `echo $?` |
| M2 | All eight seeded-fault checks in `exercise.md` give the named check ID, and the "delete the inventory" case does not crash | Run each one |
| M3 | The verdict is REJECT with any FAIL, CONDITIONAL with only OPEN, READY only when all PASS | The three verdict checks |
| M4 | The linter was written by you, from a blank file, with the standard library only | Read your imports |
| M5 | The review has all 11 sections, in order, with a data-flow diagram | Read the headings |
| M6 | The inventory has one row per data type and covers vector index, memory, traces, audit log, evaluation datasets, error reports, backups and the vendor side | Read the Stored in column |
| M7 | Every retention is PROPOSED with a number and a reason, or OPEN. None is written as a legal requirement | Read the Retention column |
| M8 | The vendor section states route, model, each API feature against the eligibility table, a "Checked" date, and the flagged-session exception | Read section 6 |
| M9 | Processors are named for each route you use (the cloud provider on Bedrock, Anthropic on the direct API), with a contract status for each | Read section 4 |
| M10 | Every PASS has a pointer to evidence. Every OPEN has an owner and a date. Every unknown is OPEN | Read the checklist |
| M11 | A `Reject if:` line exists and a reviewer could apply it | Read the last lines |
| M12 | The erasure-versus-audit-log conflict is written as a question to a named owner, and the review does not settle it | Read section 10 |
| M13 | Only synthetic personal data, and only `@example.test` emails. No real key or secret in any file | Search your folder |
| M14 | Legal points (legal basis, DPIA need, retention periods) are written as "to be confirmed by" a named owner | Read section 3 |
| M15 (added 2026-11) | `review.md` has a Frameworks section with the tier and role rows OPEN, each with a named owner (legal) and a `YYYY-MM-DD` date | Read the Frameworks table |
| M16 (added 2026-11) | A Govern, Map, Measure, Manage table points at real sections of your review, and says the mapping is not NIST text | Read the map table |
| M17 (added 2026-11) | The EC page and the NIST page each have a "read" date. In the Frameworks section there is no AI 600-1 risk name and no fine amount, and "NIST requires" appears nowhere | Search the text |
| M18 (added 2026-11) | `review_lint.py` reports C13 to C18 on the six seeded faults in Part C, and the clean run still exits 0 | Run each one |
| M19 (added 2026-11, deepening) | `review.md` has an Incidents section with a Control, Evidence, Status, Owner table covering breach, access request, transfer, redaction, key and vendor. The breach evidence says `time aware`. The transfer row is OPEN with owner Legal and a date | Read the table |
| M20 (added 2026-11, deepening) | A redaction PASS has a measured recall number, or the row is FAIL or OPEN. The vendor row has a link and a read date. No "HIPAA compliant", "ISO certified" or "disabling the key deletes" claim appears | Read the rows and search |
| M21 (added 2026-11, deepening) | The breach drill gives the clock start (when you became aware), who is told, the Art. 33(3) fields, and what the Art. 34(3)(a) encryption exception needs as evidence. Legal points name an owner | Read the paragraph |
| M22 (added 2026-11, deepening) | `review_lint.py` reports C19 to C25 on the seeded faults in Part D, the clean run exits 0, and deleting the Incidents table gives C19 with no crash | Run each one |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 28 (items Q11 and Q12 were added 2026-11, Q13 and Q14 in 2026-11, deepening).

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Evidence quality | Evidence is a file path, a test name, a config value or a dated log line. Not "see code" |
| Q2 | Honesty | At least one real FAIL or OPEN is reported, and none is hidden by wording |
| Q3 | "Personal data?" reasons | Each Yes or No has a reason in brackets, and the audit row asks legal whether pseudonymised ids count |
| Q4 | Residency | Inference geo and workspace geo are two lines, and the review claims no region it cannot show |
| Q5 | Deletion walk-through | One named fake person, every store, a search that proves the data is gone, and a note on what was not tested |
| Q6 | Reject conditions | Specific and testable, and the verdict at the end follows from the checklist |
| Q7 | Reader focus | A reviewer can find the verdict, the FAILs and the owners within one page |
| Q8 | Linter structure | Parsing, checking, verdict and command line are separate functions |
| Q9 | Linter robustness | Missing tables, short rows and empty files give problem lines, not tracebacks |
| Q10 | Self-test | You kept the seeded-fault copies or wrote tests, so you can re-run the eight checks in one command |
| Q11 (added 2026-11) | Tier reasoning and what-if | The tier has a two or three sentence reason tied to the use, the what-if names the new tier, and each EC high-risk obligation is either evidenced or OPEN |
| Q12 (added 2026-11) | Framework honesty | The review says NIST is voluntary and the AI Act is a law, says the dates may move, and does not use the AI Act answer to settle GDPR questions |
| Q13 (added 2026-11, deepening) | Incident and request honesty | The breach drill separates what engineering records (times, fields, evidence) from what legal decides (reportability, notice to people, counting rules). Unknown counts are OPEN, not guessed. Access-request FAILs name the stores that cannot be searched by user |
| Q14 (added 2026-11, deepening) | Control evidence | Redaction is reported per entity type or per stage with a measured recall. Keys name an owner, rotation and the disabled-key behaviour, and say attaching is permanent. Vendor lines link a page, report or setting with a date. Sector rows carry questions, never invented periods |

**Reading your score:** 22 to 28 with all must-haves is a strong answer. 15 to 21: fix the zeros and re-run the checks. 14 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Does the data-flow diagram show only the user, the agent and the model? Then you reviewed the prompt and not the system. Add every store.
- Is the model route named, with its processor? A review that says "the vendor" without a route cannot say who the processor is.
- Is the review written as one big claim ("the system is compliant") instead of separate checkable lines? A reviewer cannot reject a mood.
- Do the review and the evidence live together, with dates? A review with no dated evidence goes stale unnoticed.
- Does the review say what makes it need updating (a new data source, vendor, model or API feature)?
- Did you describe a design that cannot meet the stated policy (for example Files API with a zero-retention policy) without proposing a change or a decision?
- Does the linter know about only your own review's layout? A second author with different column order should still pass.
- (added 2026-11) Is the AI Act tier or provider or deployer role written as fact, with no reasoning, owner or date? A reviewer cannot confirm what is not marked as an assumption.
- (added 2026-11) Does the review treat the AI Act answer as if it settled GDPR questions (legal basis, DPIA, erasure)? They are separate laws with separate owners.
- (added 2026-11) Does the review say what would change the tier (a new use case such as ranking applicants), and when the frameworks section is re-checked?
- (added 2026-11, deepening) Does the breach process start its clock at "time aware" and log every incident, or only the ones someone decided to report? Is there a named person who calls the privacy officer?
- (added 2026-11, deepening) Is the vector index listed as a store of personal data with the same access, encryption, retention and deletion as its source documents (embeddings can leak source information, per OWASP LLM08)?
- (added 2026-11, deepening) Is there one place that can answer an access request, or is the answer a hunt across stores? Are free-text stores (traces, memory) named as the hard part?
- (added 2026-11, deepening) Does the transfer line give route and region and leave the Chapter V basis to legal, rather than treating `inference_geo` as a transfer mechanism?

### Code

- Table cells matched by position, so a reordered column breaks the check.
- A check that crashes on a missing table or a row with too few cells.
- Case-sensitive matching where the exercise says to ignore case.
- Only the first problem reported, so the author fixes one thing at a time.
- The verdict computed from text search ("FAIL" anywhere in the file) and not from the Status column. A sentence in the prose then changes the verdict.
- The exit code is always 0, so a pipeline cannot use the tool.
- C9 matches only some email shapes, or flags `example.test` itself.
- C10 matches only exact case. "Vendor keeps nothing" slips through.
- A regular expression so loose that it matches section text and not headings (check that C1 reads heading lines only).
- (added 2026-11) C16 matched against the whole text, so a sentence with "manage risk" satisfies it. It should read the first column of one table.
- (added 2026-11) C15 accepts a tier row marked PASS, or an OPEN row with no date or owner.
- (added 2026-11) A substring match for "map" that also matches "mapping" or "bitmap" (use word boundaries).
- (added 2026-11, deepening) C20 matching a Control word anywhere in the text instead of in the Control cell of the right table, so a sentence about "keys" satisfies it.
- (added 2026-11, deepening) C21 accepting a transfer row marked PASS, or an OPEN row with no Legal owner or no date.
- (added 2026-11, deepening) C23 accepting any number as a recall number (a date, a year or "90 days") instead of a decimal between 0 and 1.
- (added 2026-11, deepening) C25 flagging a line that says SR 11-7 is superseded, or missing a plain "SR 11-7" cited as current. Check both directions.
- (added 2026-11, deepening) `lint_incidents` returning early on a missing table and so skipping C25, which does not need a table.

### Security

- Real names, emails or ticket text in the review, the evaluation sample or a screenshot.
- A real key, token or account ID pasted in a file or a command in your history.
- "Data is encrypted" or "access is restricted" with no pointer to a config or a test.
- The review says the vendor keeps nothing, with no route, no feature list and no flagged-session exception.
- Pseudonymised ids called "not personal data" with no question to legal.
- Personal data in resource tags, project names or JSON schema values, where billing or diagnostic logs may read it.
- A policy statement that guards only one of the ways to set a setting (for example the account action but not the project actions), or a statement for one Bedrock endpoint family presented as covering both, with no note of which family it covers.
- Erasure claimed for the index but not for memory, traces, evaluation data, error reports and backups.
- Embeddings treated as "not data".
- (added 2026-11) A list of NIST AI 600-1 risks or suggested actions, or a fine amount, quoted with no link to the text. The sources for this lesson did not read them.
- (added 2026-11) "NIST requires..." or "the AI Act is optional". One is voluntary and the other is a law.
- (added 2026-11, deepening) "The data was encrypted, so no notice is needed" with no key or store evidence. Art. 34(3)(a) needs data "unintelligible to any person who is not authorised to access it".
- (added 2026-11, deepening) Key revocation presented as deletion, or a key attached with no one-way-change approval.
- (added 2026-11, deepening) "PII is redacted" backed by a hard-coded example, no recall number, or redaction at one stage only. Unsalted or shared-salt hashes of emails or IDs described as anonymous.
- (added 2026-11, deepening) A trace, memory or embedding store with no key owner, or a vector index not treated as personal data.
- (added 2026-11, deepening) "HIPAA compliant", "ISO certified", SR 11-7 as current, or an industry retention period with no legal owner.
- (added 2026-11, deepening) Real names in the breach drill, access-request evidence or redaction test set.

### Performance

Performance here means the cost and effort of keeping the review true, and what compliance choices cost the system.

- Does the review record the cost of each control it recommends? Examples: US-only inference costs 1.1 times the price; excluding the Files API removes a feature; a zero-retention mode removes models that need retention.
- Does the review say the effect on answer quality if you minimise or pseudonymise data before sending it to the model, and how you would measure it with your evaluation set?
- Is there a plan to re-run the deletion test and the audit sample on a schedule, or only once? The regulation's examples include regularly testing the measures.
- Does the checklist take more than a few minutes to re-check? If every line needs a manual hunt for evidence, the review will not be kept current. Put evidence in fixed paths.
- Is the linter fast and does it avoid external calls? It should read one file and need no network.
- Are long audit-log retention and its storage cost weighed against the pull toward erasure?
- (added 2026-11) Is there a "re-check at each release" step for the EC and NIST pages, with the read dates in fixed places? EU dates have moved once and NIST says the framework is being revised.
- (added 2026-11) If the use case moved to a high-risk tier, does the review show how much extra evidence it would cost (risk assessment, documentation, human oversight, and so on)?
- (added 2026-11, deepening) Is there a scheduled access-request and erasure drill on a fake user, with the output stored, rather than a one-off?
- (added 2026-11, deepening) Does the redaction line say what redaction costs in answer quality and how that was measured on the evaluation set, and the cost of keeping a labelled set current?
- (added 2026-11, deepening) Does the review record the cost side of key and storage choices: permanent key attachment, 503 `cmek_key_unreachable` after up to an hour, an owned bucket for EFS, 10 percent more for regional Google endpoints, 1.1 times for US-only inference?
- (added 2026-11, deepening) If the system were Annex III high risk, would the log retention (at least six months under Art. 26(6) for deployers) and its storage cost be planned? Fine figures are ceilings and need a label.

---

## 4. After grading

1. Fix every must-have gap and re-run `review_lint.py` on the final `review.md`.
2. Pick the two worst quality scores and fix them.
3. Give the review to another person and ask them to sign it or reject it, using only the document. If they need to ask you a question, add the answer to the review.
4. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
5. Then read `solution.md` and compare decisions, not wording.
