# Lab 15 — Rubric

Grade yourself honestly. Mark each line Done, Partly or Not done. For each Partly or Not done, write the file or test that would prove it. A claim with no evidence counts as Not done.

Sources for what "good" means: the `lesson.md` files of topics 15.1 to 15.5 under `lessons/15-cloud-compliance-leadership/`.

## Must-have

All of these. If one is Not done, the lab is not complete.

**Route and agent (milestones 1 and 2)**
- [ ] One function builds the client and model for every route. A mistyped route raises `ValueError`.
- [ ] The loop takes the client as a parameter and stops after at most 10 turns.
- [ ] The fake route runs with no account and its record shows the expected turns and tokens.
- [ ] For each of the three routes there is a live record, or a record marked "paper".
- [ ] At least one real error text from a deliberate break, with its fix.
- [ ] `what-changed.md` lists, for each cloud route: client class, credentials, Region, model ID form, what must be enabled, what did not change, and the missing features.
- [ ] No secret appears in any file, log or document. Credentials come from environment variables only.

**Feature check (milestone 3)**
- [ ] `gaps(wanted, route)` returns the unsupported features, and an unknown feature name raises an error.
- [ ] At least four passing tests, covering both clouds, the direct route and a typo.
- [ ] `redesign.md` says what to do for each gap on the preferred route.

**Review (milestone 4)**
- [ ] The inventory covers every store in the data flow, plus evaluation data, error reports, backups and the vendor side.
- [ ] The processor is correct for each route.
- [ ] Retention and residency are written per route, with inference geography and storage geography as separate lines.
- [ ] A scan of every store for a test person found them in several stores. A naive document delete left some. A full erasure cleared the scanned stores. The review states what the scan did not cover.
- [ ] The checklist uses only PASS, FAIL and OPEN. Every PASS has evidence. Every OPEN has an owner and a date.
- [ ] A `Reject if:` line exists.
- [ ] The AI Act tier and role are written as assumptions with an owner and a date. The date you read each framework page is written down.
- [ ] The erasure against audit-log conflict is described and handed to an owner.
- [ ] `review_check.py` passes on the review, and fails when you break a row on purpose.

**Decision record (milestone 5)**
- [ ] At least three options, each with a reason it won or lost.
- [ ] `Status:` and `Confidence:` lines. The confidence level matches how much you measured.
- [ ] At least four testable quality requirements, each with evidence or the word "assumed".
- [ ] At least two bad consequences and a reopen trigger.
- [ ] `supersede.md` explains how to replace the decision without editing it.

**Leadership (milestone 6)**
- [ ] A written review with one "Good:" comment, labelled comments with reasons, and a verdict with the top changes.
- [ ] At least five of the six planted flaws found.
- [ ] A teaching log with what the listener got wrong, or a clear note that it was a stand-in.

## Quality

Score each from 0 (absent) to 2 (strong).

- [ ] **Evidence chain.** Every claim in the ADR points to a lab file. Nothing in the ADR contradicts the review or the run records.
- [ ] **Honest unknowns.** Vendor facts you did not check are OPEN, not PASS. Nothing says "the vendor keeps nothing" or "the law requires".
- [ ] **Route evidence is comparable.** The three routes use the same task, the same fields and a "Checked:" date.
- [ ] **Small, clear code.** Functions do one thing. Names say what they do. Imports are inside route branches.
- [ ] **Courteous review.** Comments are about the design, not the author. Required, Optional, Nit and FYI are used for what they mean.
- [ ] **Short documents.** The ADR stands alone and is not a design guide. The review is easy to scan.
- [ ] **Dates and re-check notes.** Framework and vendor pages carry the date you read them, because they change.

Total out of 14. Under 9: redo the weakest milestone before moving on.

## Gaps to look for

Read your own work with these four headings. Each is a gap that real teams miss.

### Architecture

- The loop builds its own client, so the route cannot change in one place.
- The decision record has one option, or the options are not really alternatives.
- The ADR picks a route without using the feature gaps or the residency evidence.
- The review covers the prompt only, not memory, traces, evaluation data, error reports, backups or the vendor.
- Quality requirements that cannot be tested ("fast", "secure").
- The architecture assumes the direct route's features exist on the cloud route.
- No note on which Bedrock endpoint (mantle or runtime) was chosen and why. The two vendors point to different defaults.

### Code

- A feature name typo passes as supported.
- A failing route crashes the whole run instead of producing a record.
- Usage is read with no `getattr` guard, so a client with no `usage` crashes.
- The scan reads the agent's answers, not the stores.
- The erasure removes the document but not its chunks, memory, traces, evaluation entries or error reports.
- `review_check.py` accepts a bare PASS or an OPEN with no owner.
- Tests only check the happy path.
- A function swallows an error and returns a default that hides the problem.

### Security

- A token, key or password in a file, a log, a commit, a screenshot or the review.
- A long-term bearer token used where a role with temporary credentials would do.
- A leftover `AWS_BEARER_TOKEN_BEDROCK` overriding role credentials.
- Real personal data in the demo, the evidence or the evaluation set.
- Personal data in a note field, a tag or a name.
- A PASS on "data is deleted" with no scan of every store.
- Writing a legal conclusion (a tier, a role, a retention period) as a fact with no owner.
- A write action (add a note) with no approval, no limit and no log.

### Performance

- No turn limit, so a loop can run and spend without end.
- More than the allowed live runs per route, with no budget alert set.
- Cost reported in money from memory. No price was verified in the topics. Report tokens.
- A multi-agent design for fixed steps, which multiplies model calls with no measured benefit.
- Prompt caching, structured outputs and tool use were not checked against the chosen route's supported list.
- No plan to measure cost per run (it is ASSUMED in the ADR), and no owner for that measurement.
- Residency chosen without noting the price effect (a 10 percent premium on some endpoint types, 1.1 times for US-only inference on the direct route).
