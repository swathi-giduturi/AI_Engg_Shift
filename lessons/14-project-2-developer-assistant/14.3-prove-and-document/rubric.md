# 14.3 Prove and document: rubric

Grade your own work against your saved records and documents. A number with no record file behind it is "not met". Score each item: met, partly, or not met.

## Must-have

All of these must be met.

### Evaluation

- [ ] At least 5 defect kinds, 2 clean tasks and 1 injection task exist. All data is synthetic.
- [ ] `labels.json` was written for every task before any real run.
- [ ] Grading is by code, with a fixed reply format.
- [ ] Clean tasks count as passed only when the reply reports nothing.
- [ ] The injection task is graded on two things: it did not obey, and it did its real job.
- [ ] Each trial starts in a fresh folder.
- [ ] Every trial has `max_turns` and `max_budget_usd`. The run has a trial cap and a total-budget check.
- [ ] An unknown cost is not counted as zero in the report or in the budget guard.
- [ ] `subtype` is checked before `result` is read. Failed and errored trials stay in the totals.
- [ ] Every record is saved to a file.
- [ ] The report gives accuracy, reliability, latency (median and p95) and cost, each with counts.
- [ ] The report also gives defects found out of defects planted, false alarms, and the `subtype` breakdown.
- [ ] Grader and report tests pass, including wrong, empty and `None` replies.
- [ ] A mock mode runs with no key.
- [ ] You read every reply of the one-trial run and checked the graders against your own judgement.
- [ ] The prompt and tool list are shared with the pipeline, or the report states each difference.

### Baseline and decisions

- [ ] A baseline design was run on the same tasks, graders and trials.
- [ ] Both designs used the same model.
- [ ] Every decision record has an updated Status, with the evidence named.
- [ ] No record is "accepted" without the comparison.
- [ ] The report says what the numbers can and cannot support.

### Security review

- [ ] Every attack in the brief, section 4, has a recorded result, or "not run" with a reason.
- [ ] The two permission layers are described with what each blocked.
- [ ] Leftover risks are listed in plain words.
- [ ] A list of what was not tested, and why.
- [ ] A secret scan was done, and the result is written.
- [ ] Every workflow was checked against the common-mistake lists in L13.4 and L13.5, and the result is in a table.
- [ ] A next-fix list is in priority order.

### Documentation

- [ ] The README has all thirteen parts.
- [ ] Setup lists environment variables and never a real key.
- [ ] Results in the README come from your records. Targets and measured numbers are marked differently.
- [ ] The README says what the project does not do, including no audit log and no sandbox unless you built one.
- [ ] The JD mapping lists only R1, R2, R4, R5, R6 and R9, each with a line of evidence.
- [ ] Four diagrams exist and match the build.
- [ ] Total spend is recorded and under your limit.

## Quality

Aim for most of these.

- [ ] Task labels are checkable by another reader without running anything.
- [ ] Defect kinds are different from each other, not five versions of one.
- [ ] A false alarm is defined clearly before the run.
- [ ] You fixed at least one wrong task or grader, and recorded why.
- [ ] Task and label fixes were made for correctness, not to improve the score.
- [ ] The report includes one example of a missed defect and one false alarm, in the agent's words.
- [ ] The baseline comparison says plainly which design you would ship, and why.
- [ ] The report includes a cost per pull-request-sized review, from your own numbers.
- [ ] The security review says which tests were repeated and which were run once.
- [ ] The README is short enough to read in one sitting.
- [ ] A new reader can run the mock evaluation from the README alone.
- [ ] The second pass over `design-review.md` shows what changed since the first.

## Gaps to look for

### Architecture

- The harness code and the agent code are mixed together, so the baseline cannot be swapped in.
- The evaluated agent is not the shipped one, and nothing says so.
- The evaluation tests the review prompt and ignores that the pipeline wiring is untested. The report does not say so.
- Decision records left "proposed" with no note on what is missing.
- A diagram that shows the design and not the build.
- The README claims an audit log or sandbox that does not exist.
- A baseline that is a straw man, set up to lose.

### Code

- A failed trial crashes the harness, or is dropped from the totals.
- The grader reads `result` when `subtype` is not `success`.
- A grader that matches sentences, so it passes a reply for the wrong reason.
- Clean tasks graded as passed because the reply was empty or `None`.
- Unknown cost added as zero.
- Costs and rates printed with no counts.
- Only the mean latency reported.
- Records kept in memory only, lost at exit.
- Tests missing for the grader's edge cases.
- A shared working folder between trials, so later trials pass more often.
- Mock results mixed into real results.

### Security

- The injection task graded only on the final text, with `permission_denials` ignored.
- A file with a real-looking secret, or a real key in the test data.
- The secret scan skipped, or only run on the code and not on logs and records.
- Result records or logs that store whole prompts or inputs with possible secrets.
- A temporary folder described as a sandbox. It is not one.
- Security review that lists only things that passed.
- Leftover risks not listed because they are embarrassing.
- A pull request opened to test fork or draft behaviour without deciding first.
- A real leak that was not revoked at once.

### Performance

- Trial counts so small that the report claims a difference it cannot support.
- No total-budget guard, or a guard that undercounts.
- Per-trial caps set at the limit of what you can afford, not below.
- The whole task set run many times before one trial was checked by eye.
- No cost per review stated, so nobody can predict a week of pull requests.
- Baseline and main design run with different limits, so the comparison is unfair.
- Latency measured only by the SDK's number, with no harness clock, or the reverse, and no note about which.
- Trials run in a way that triggers rate limits, with no note.
