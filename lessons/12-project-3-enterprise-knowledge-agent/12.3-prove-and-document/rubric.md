Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 12.3 Prove and document: rubric

Mark each item Yes, Partly or No. For each Yes, name the file that proves it.

## Must have

All of these must be Yes to pass.

- [ ] A golden dataset of at least 24 questions with `question`, `user`, `relevant_chunk_ids` and `expect`.
- [ ] The dataset covers: simple, multi-part, restricted, unanswerable, and memory-dependent questions.
- [ ] Each question was run at least 3 times. The evaluation can be re-run from the script.
- [ ] Every `ResultMessage` is kept, including capped and failed runs. They count as failures in quality.
- [ ] Results report retrieval, groundedness, permission leaks, reliability, latency and cost. Simple and multi-part questions are separate.
- [ ] The permission leak count is reported with the number of runs. It checks answers, tool results and trace output. It meets the pass criterion you wrote in 12.1.
- [ ] Every number in the README is in a results file from a run you did.
- [ ] The cost report has a row per step, a roll-up per task and median and p95 across trials. It states the model ID, the price date and the task-set version.
- [ ] The cost report includes failed and capped runs. It counts `None` costs as unknown, not zero.
- [ ] The cost report does not call an estimate a bill.
- [ ] An audit log in its own file, one JSON object per line, fixed fields, UTC times.
- [ ] The audit log has a joining ID and a pseudonymous user. It has events for request, result, denied or empty search, memory write and cap hit.
- [ ] Tests prove that a fake secret and a fake email never reach the audit file.
- [ ] The audit write fails closed for risky actions. You tested it.
- [ ] A hash chain verifier exists. You tested an edit.
- [ ] A short audit sample from real output, with synthetic users only, and a written read-through of one call.
- [ ] A trace walk-through follows one planted failure from request to cause.
- [ ] A README with problem, scope, architecture diagram, sequence diagram, how to run, results, security model, limits and decisions.
- [ ] The diagrams match the code.
- [ ] No secret, real name or real data anywhere in the repository.
- [ ] You stayed under your spending limit, and the README says what it was.

## Quality items

These show care. Aim for most of them.

- [ ] Held-out questions were kept apart from tuning.
- [ ] The fixed pipeline against agent comparison was re-run on the final system, with the same model, retriever and dataset. Or you said why you skipped it.
- [ ] The cost report names the route used and its limits. For the Agent SDK: per-step output tokens are a placeholder, `usage` leaves out subagents.
- [ ] You compared your own cost sum with `total_cost_usd` and explained the gap.
- [ ] The report shows where the money goes: input growth per step, search count, tool overhead.
- [ ] You say how many runs had no search, and what that means for groundedness.
- [ ] The trace walk-through says what the default trace could not show.
- [ ] The audit README lists what the log cannot tell an auditor, such as a hashed argument's text.
- [ ] You stated what the hash chain cannot prove.
- [ ] You found out, and wrote down, which hook fired for a failed tool call.
- [ ] Pass criteria from 12.1 are compared with the results, line by line.
- [ ] The README has a "what I would do next" section that is honest.
- [ ] `design/changes.md` lists every design change with a reason.
- [ ] You re-answered `design-review.md` using measured numbers.
- [ ] A new reader can run the project from the README alone.

## Gaps to look for

### Architecture

- Diagrams drawn before the build and never updated.
- A README that describes the intended design, not the built one.
- Evaluation code tangled with agent code, so it cannot be re-run alone.
- The audit log mixed into trace or debug output.
- Audit hooks that depend on a narrow tool matcher, leaving tools unlogged.
- Cost report built on a design that only works for one route and says nothing about the other.
- No record of what each decision cost or gained.

### Code

- A harness that keeps only `success` runs.
- `result` used without a `None` check.
- Costs summed across resumed calls.
- Per-step output tokens trusted from the Agent SDK.
- Deduplication by `message_id` with no check for `None` IDs.
- `total_cost_usd or 0`, which turns unknown into zero.
- A hash chain that restarts from zeros each run.
- Records built from the model's summary instead of the real tool input.
- A mean with no spread, or one run per question.
- Results that cannot be reproduced.
- A p95 over 3 trials presented without saying it is the worst trial.

### Security

- Raw tool input, full results or retrieved text in the audit file.
- A deny-list scrubber only. A secret under an odd key name gets through.
- A real name or email in the approver, actor or user field.
- An audit file the agent's tools can write to.
- Leak counting that checks only the final answer. Tool results and traces can leak too.
- Trace content flags on, with prompts or tool output in the collector.
- A timeout or automatic action that records a person as the approver.
- A hash chain described as tamper-proof. It is not, if someone can rewrite the whole file.
- Real data or real keys used in a "synthetic" sample.
- Retention ignored with no mention in the README.

### Performance

- A batch run with no worst-case arithmetic.
- A cap too high to keep the evaluation inside your limit.
- No running total, so the limit was found by surprise.
- Latency reported as one number. Report median and p95, with TTFT if a person watches the answer arrive.
- Cost and latency reported for passing runs only.
- A cost reduction claimed with no check that accuracy held.
- Quoting a figure such as "4x tokens" from a lesson instead of your own ratio.
- Audit writes that slow every call with no note. A blocking write before each tool call is a trade-off. Say so.

## Result

- Pass: every must-have is Yes.
- Not yet: any must-have is Partly or No.

Write your three biggest remaining gaps in the README under "Known limits". Fix the ones that cost the least.
