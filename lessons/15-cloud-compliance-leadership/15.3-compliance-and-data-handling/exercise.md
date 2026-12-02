Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 15.3 Exercise — write a data-handling review and the checker that tests it

**Time:** about 3 to 4 hours for Parts A to C, plus about 1.5 hours for Part D (added 2026-11, deepening).

**Code quality target:** learning prototype.

**Cost:** none. No API key, no account, no network. Standard library only.

**This is engineering guidance, not legal advice.** Your review states its assumptions and names who must confirm each legal point.

## Goal

Produce two things.

1. `review.md`: a data-handling review that a compliance reviewer could sign off or reject.
2. `review_lint.py`: a program you write from a blank file that reads a review in Markdown and reports what a reviewer would reject on sight.

The program checks the shape of the review (sections, tables, evidence, owners). It cannot judge whether your facts are right. You do that part, using `rubric.md`.

## Which system do you review?

- **Preferred:** your own Project 3 build from 12.2, with your own 10.7 audit log sample as evidence.
- **Fallback, if your 12.2 build is not in a usable state:** the fictional system below. Use it as given. Do not invent extra facts. Anything this description does not say is unknown, so mark it OPEN.

### Fallback: Larch Health Plan, Project 3

Larch Health Plan is a made-up health insurer. Its Enterprise Knowledge Agent answers questions from staff, using company documents. All names and data are fictional.

Terms you will meet (engineering reading, not legal advice; legal owns the meaning):

- **PHI:** protected health information. The Anthropic retention page says it "includes any individually identifiable health information".
- **BAA:** Business Associate Agreement. The retention page names it as a setup step for HIPAA readiness. A standard BAA can be accepted in the Claude Console by an authorised admin, and a negotiated one goes through Anthropic sales.
- **Legal basis:** GDPR Art. 6(1) says processing is lawful only if at least one of six grounds applies, for example consent, contract, legal obligation or legitimate interests. Legal chooses it.
- **Special-category data:** the Art. 9(1) list, which includes data concerning health. Processing it is prohibited unless an exception applies. Legal decides whether it applies.

If the description does not say whether a store holds PHI or special-category data, write it as a question for the privacy officer.

- **Documents:** claims-handling policies (company rules, no individuals); member support tickets (member name, email, member ID); HR leave policies.
- **Roles:** `claims`, `support`, `hr`. Per-user document permissions are tested by `tests/test_permissions.py::test_denied`, which passed on 2026-11-20.
- **Retrieval:** a local vector index of chunks and embeddings. Deleting by `doc_id` removes the source file and its index entries. `tests/test_delete_doc.py` passes. Nobody has tried deleting from anywhere else.
- **Model route:** the direct Claude API, model `claude-sonnet-5-5`. The agent uses prompt caching, structured outputs, the client-side memory tool and the Files API (to upload ticket exports). Legacy ZDR has not been requested. Nobody at Larch has seen a signed data processing agreement with Anthropic.
- **Memory:** a database table of notes per staff member (staff ID, note text). No expiry is set.
- **Traces:** sent to TraceCo, a hosted tracing tool. A trace holds the prompt and the answer, so it can quote tickets. Larch has no signed contract with TraceCo. TraceCo's retention is unknown, and it is unknown whether TraceCo offers deletion.
- **Audit log:** an append-only JSON-lines file with pseudonymised actor ids, action names and document ids. A sample is at `evidence/audit-sample.jsonl`. `tests/test_audit_redaction.py` passes and checks that no email appears.
- **Evaluation dataset:** 40 ticket excerpts copied from real tickets, stored in a Git repository, with member names left in.
- **Error reports:** on any failure the service emails the full request text to a shared engineering mailbox. The mailbox has no expiry.
- **Backups:** a nightly snapshot of the vector index and the memory table, kept 35 days, with no way to remove one person from a snapshot.
- **Policies and requests from the company:** security policy says "zero data retention for ticket text". Legal has asked that processing stays in the EU. Legal has not stated a legal basis. The privacy officer has not decided whether a DPIA is needed.

## Requirements

### Part A: the review (`review.md`)

Write the review with these sections, in this order. Each heading must contain the words shown in bold.

1. **System description** and data flow (one paragraph and a diagram, Mermaid or text).
2. **Data inventory** (a table with the eight columns: Field, Personal data?, Source, Purpose, Stored in, Who can read, Retention, Deletion method).
3. **Legal basis** and purpose, written as an assumption "to be confirmed by" a named owner.
4. **Processors** and sub-processors, with contract status for each.
5. **Region** and residency. Report inference geo and workspace geo as two separate lines if you mention `inference_geo`.
6. **Retention** per store, including the vendor side. Include the state of each API feature you use against the Legacy ZDR eligibility table in the lesson.
7. **Access control**, with the evidence.
8. **Audit evidence**, with the evidence.
9. **Deletion** walk-through for one fake person.
10. **Risks and open items**, including the erasure-versus-audit-log conflict.
11. **Sign-off** checklist: a table with the columns `#`, `Criterion`, `Status`, `Evidence`, then a line starting `Reject if:`.

Content rules for the review:

- The inventory must have a row for each of: vector index, memory, traces, audit log, evaluation datasets, error reports, backups, and the model vendor's side.
- Every retention cell starts with `PROPOSED` (with a number and a reason) or `OPEN`.
- Every checklist Status is exactly `PASS`, `FAIL` or `OPEN`.
- Every `PASS` row has evidence: a file, a test name, a config value or a log line.
- Every `OPEN` row has `Owner:` and a date in the form `YYYY-MM-DD` in its Evidence cell.
- State the route, the model and a "Checked: YYYY-MM-DD" date next to the vendor facts.
- Use only synthetic personal data. The only email domain you may use is `example.test`.
- Do not write absolute claims about the vendor or about law (see check C10 below).
- If you use the fallback system, you cannot run anything against it. Do not mark a row PASS unless the description gives you its evidence. Where you would have to run a test, write the test as a plan and mark the row OPEN.

### Part B: the checker (`review_lint.py`)

Start from a blank file. Use only the standard library. Run it as `python review_lint.py review.md`.

For each problem print one line starting with `PROBLEM` and the check ID. At the end print one line `verdict: ...` computed from the checklist rows: `REJECT` if any row is FAIL, `CONDITIONAL` if no FAIL but some OPEN, `READY` otherwise. Exit with code 0 if there are no problems, 1 if there are problems, and 2 if the command line is wrong.

The checks:

| ID | The program reports a problem when... |
|---|---|
| C1 | a required section is missing. A heading is a line starting with `#`. A section counts as present if some heading contains the required words, ignoring case. The eleven required words are in Part A above. |
| C2 | no table has all eight inventory columns. Match a column when its name appears inside a header cell, ignoring case. |
| C3 | the inventory never mentions one of: vector index, memory, traces, audit log, evaluation, error report, backup, vendor |
| C4 | an inventory row's Retention cell does not start with PROPOSED or OPEN |
| C5 | no table has the columns Criterion, Status and Evidence, or a Status is not PASS, FAIL or OPEN |
| C6 | a PASS row has evidence shorter than 5 characters, or evidence that is only `n/a`, `tbd` or `none` |
| C7 | an OPEN row's evidence lacks `owner:` or lacks a date `YYYY-MM-DD` |
| C8 | the text has no line containing "reject if" |
| C9 | an email address appears whose domain is not `example.test` |
| C10 | the text contains one of these phrases, ignoring case: `vendor keeps nothing`, `nothing is retained`, `no data is retained`, `fully compliant`, `gdpr compliant` |
| C11 | the text lacks `to be confirmed by`, or lacks `Checked:` followed by a date, or lacks the word `route` or the word `model` |
| C12 | the text mentions `inference_geo` without mentioning `workspace geo`, or never uses the word `conflict` |

### Part C (added 2026-11): frameworks section and four more checks

Cost: none. Reading the NIST and EC pages needs no account. Time: about 1 hour extra.

**C-1. Extend `review.md`.** Add a section whose heading contains **Frameworks** (put it first, as section 0, or last). It must hold:

- A table with the columns `Question`, `Answer`, `Status`, `Owner`, with rows for: the EU AI Act tier (assumed), your role (assumed, provider or deployer), whether users are told they deal with a machine, activity logging, and the versions and dates you checked.
- A table with the columns `AI RMF function` and `Where it lands in this review`, with one row each for Govern, Map, Measure and Manage, each pointing at real sections of your review. This is the content team's mapping, not NIST text.
- One short paragraph on the what-if "this agent is later used to rank job applicants": the new tier, which EC high-risk obligations you would need evidence for, and which you already have.

Content rules for the new section:

- The tier and the role are assumptions. Their Status must be `OPEN`, with a named owner (legal) and a date in the form `YYYY-MM-DD`. Do not mark them PASS.
- Write the date you read the EC page and the date you read the NIST page, as `EC page read: YYYY-MM-DD` and `NIST page read: YYYY-MM-DD`.
- Do not write a NIST AI 600-1 risk name or a fine amount in this Frameworks section. The risk names (lesson section 3.18) come from secondary sources and the fine ceilings (section 3.19) from a community copy of the Act. Part D says where they may appear, and how to label them.
- Do not write "NIST requires" or say the AI Act is voluntary. One is a voluntary framework and the other is a law.
- If you use the fallback system, the description gives you no user-interface facts and no use of the output for a decision about a member. So the banner row is OPEN, and the tier is an assumption that legal must confirm. Say that the tier answer does not settle the GDPR questions already in sections 3 and 10 (legal basis, DPIA need, whether any store holds health data).

**C-2. Extend `review_lint.py`.** Add these checks to your program, in a new function. Keep the exit-code and verdict rules as they are.

| ID | The program reports a problem when... |
|---|---|
| C13 | no heading contains the word `frameworks` |
| C14 | no table has the columns Question, Answer, Status and Owner; or no row of it has `tier` in its Question cell; or no row has `role` in its Question cell |
| C15 | the tier row or the role row has a Status that is not `OPEN`, or an Owner cell that is empty or lacks a date `YYYY-MM-DD` |
| C16 | no table has a first column that names all four of Govern, Map, Measure and Manage (match ignoring case, one function per row) |
| C17 | the text lacks `EC page read:` followed by a date, or lacks `NIST page read:` followed by a date |
| C18 | the text contains one of these phrases, ignoring case: `nist requires`, `ai act is voluntary`, `we are a deployer` , `we are a provider` |

Hint, not a solution: you can reuse your table parser. Find the tier row by looking for the word in the Question cell.

**How to check Part C works**

1. Clean run: your extended `review.md` still prints no PROBLEM lines and exits 0.
2. Seeded faults, one at a time on a copy:
   - Rename the Frameworks heading to `Notes`. Expect C13.
   - Delete the tier row. Expect C14.
   - Change the tier row's Status to `PASS`. Expect C15.
   - Delete the Manage row of the map table. Expect C16.
   - Delete the `NIST page read:` date. Expect C17.
   - Add the sentence "NIST requires a risk register." Expect C18.
3. Self-grade the new items in `rubric.md` (M15 to M18, Q11 and Q12).

### Part D (added 2026-11, deepening): incidents, requests, transfers and controls

Cost: none. Standard library only. Time: about 1.5 hours. Legal points stay open for legal. This builds on lesson sections 3.10 to 3.17 and 3.19.

**D-1. Extend `review.md`.** Add a section whose heading contains **Incidents**. Put it last (section 12). It must hold:

- A table with the columns `Control`, `Evidence`, `Status`, `Owner`. The Control cells of its rows must contain these words, one row each: `breach`, `access request`, `transfer`, `redaction`, `key`, `vendor`.
- A "Sector questions" list of at least two questions, each marked `open: legal`, drawn from lesson section 3.13. No retention period. If SR 11-7 comes up, say it is superseded by SR 26-2.
- A short "Breach drill" paragraph for this case: a trace store was readable by all staff for a week, and an engineer found it at 02:00 on a date you choose. State when the clock started, who is told, the Art. 33(3) fields you can fill from the system, and what you would need to show for the Art. 34(3)(a) encryption exception. Mark every legal point "to be confirmed by" a named owner.
- A one-line check of the fine ceiling for an Art. 50 failure for a company with annual turnover of EUR 2,000,000,000, with the label "ceiling, not a prediction; community copy of the Act, re-check the official text".

Content rules for the new section:

- The breach row's Evidence cell must contain the words `time aware`.
- The transfer row must be `OPEN`, with owner Legal and a date `YYYY-MM-DD`. Never write an Art. 45, 46 or 49 route as decided.
- A redaction row may be `PASS` only if its Evidence contains a measured recall number such as `0.92`. Otherwise it is `FAIL` or `OPEN`.
- The vendor row's Evidence must contain a link beginning `http` and a date `YYYY-MM-DD` for when you read it.
- Never write "HIPAA compliant" or "ISO certified". Name the arrangement or the report and its date.
- Never write that revoking or disabling a key deletes data.
- If you use NIST AI 600-1 risk names or a fine figure, label each "secondary source" or "community copy" with its link. Do not write them as NIST or EUR-Lex text.
- If you use the fallback system: the description has no breach log, no redaction, no key facts and no transfer basis. Write FAIL only where the description is itself the evidence (for example the error mailbox that receives full request text). Otherwise OPEN.

**D-2. Extend `review_lint.py`.** Add these checks in a new function `lint_incidents`, called from `lint`. Keep the exit-code and verdict rules.

| ID | The program reports a problem when... |
|---|---|
| C19 | no heading contains `incidents`; or no table has the columns Control, Evidence, Status and Owner. In the second case, report it and return without crashing |
| C20 | that table has no row whose Control cell contains one of: `breach`, `access request`, `transfer`, `redaction`, `key`, `vendor` (one problem per missing word) |
| C21 | the transfer row's Status is not `OPEN`, or its Owner cell lacks `legal` or lacks a date `YYYY-MM-DD` |
| C22 | the breach row's Evidence lacks `time aware` |
| C23 | the redaction row is `PASS` and its Evidence has no recall number (`0.` followed by digits, or `1.0`, `1.00`) |
| C24 | the vendor row's Evidence lacks `http` or lacks a date `YYYY-MM-DD` |
| C25 | the text contains `hipaa compliant`, `iso certified`, `delete everything by disabling the key` or `key revocation deletes`; or a line mentions `sr 11-7` without the word `supersed` on the same line |

Hint, not a solution: match a row by a word in its Control cell, as you did for the tier and role rows. The verdict still reads only the section 11 checklist. Decide whether a FAIL in this table should also change the verdict, and write your decision in a comment.

**How to check Part D works**

1. Clean run: your extended `review.md` still prints no PROBLEM lines and exits 0.
2. Seeded faults, one at a time on a copy:
   - Rename the Incidents heading to `Notes`. Expect C19.
   - Delete the transfer row. Expect C20.
   - Change the transfer row's Status to `PASS`. Expect C21.
   - Remove `time aware` from the breach row's Evidence. Expect C22.
   - Mark the redaction row `PASS` with Evidence `done`. Expect C23.
   - Remove the link from the vendor row. Expect C24.
   - Add the sentence "We are HIPAA compliant." Expect C25. Also add "SR 11-7 applies to us." Expect C25.
3. Delete the whole Incidents table: expect C19 and no crash.
4. Self-grade the new items in `rubric.md` (M19 to M22, Q13 and Q14).

## Constraints

- Write the code yourself. Do not generate the linter with an AI tool. You may use the lesson, the official Python docs and your own earlier code.
- Do not put any real personal data, key or real company name in any file.
- Keep `review.md` to about four pages or fewer for Parts A and B. Parts C and D may add about a page each. A reviewer will not read more.
- Parse tables yourself with string methods or the `re` module. A table row is a line that starts and ends with `|`. Skip the separator line (`|---|---|`).
- The linter must not crash on a review with a missing table. It must report the problem and carry on.

## How to check it works

1. **Clean run.** `python review_lint.py review.md` prints no PROBLEM lines, a `verdict:` line, and exits with code 0. (Check with `echo $?` on macOS or Linux.)
2. **Seeded faults.** Copy `review.md` to `bad.md` and make each change below, one at a time, restoring the file between changes. Your linter must report the named check each time.
   - Delete the `Reject if:` line. Expect C8.
   - Change one PASS row's evidence to `tbd`. Expect C6.
   - Change one OPEN row so it has no owner. Expect C7.
   - Change one Retention cell to `90 days`. Expect C4.
   - Add a line containing `mira.okafor@gmail.com`. Expect C9.
   - Add the sentence "The vendor keeps nothing." Expect C10.
   - Delete the heading of section 9. Expect C1.
   - Delete the whole inventory table. Expect C2 and C3 and no crash.
3. **Verdict.** Change one row to FAIL: the verdict line must say `REJECT`. Change all FAIL rows to OPEN: it must say `CONDITIONAL`. Only if every row is PASS may it say `READY`. For the fallback system, expect your honest review to be REJECT, because real facts in the description are failures.
4. **Exit codes.** Run with no argument. Expect a usage message and exit code 2.
5. **Part C (added 2026-11).** Run the six seeded faults from Part C and confirm C13 to C18.
5b. **Part D (added 2026-11, deepening).** Run the seeded faults from Part D and confirm C19 to C25.
6. **Self-grade** your review against `rubric.md` before you open `solution.md`.

No solution is in this file.
