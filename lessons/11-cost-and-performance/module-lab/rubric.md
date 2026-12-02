# Lab 11 rubric: grade your own optimisation report

Grade after you finish. Be strict. Mark each line yes or no. A "yes" needs evidence you can point at, in a file. Do not give credit for intent.

Sources for the standards: `../11.1-measuring-cost-and-latency/lesson.md`, `../11.2-model-selection/lesson.md`, `../11.3-token-and-latency-optimisation/lesson.md`, `../11.4-accuracy-and-reliability/lesson.md`.

## Must-have (all of these, or the lab is not done)

1. `PASS_RULE.md` exists, has numbers, and is dated before the first measured run. The accuracy line counts whole trials.
2. The task set, the grader and the trial count were fixed before the baseline and did not change afterwards. The task set has a version name.
3. The grader is code and was checked on a known-good answer and on a wrong answer.
4. Two held-out tasks were chosen before any run, and their transcripts were not read until milestone 7.
5. The baseline was run twice. Both results files exist. The gap between them is written down as the noise.
6. Every results file holds model ID, prices date, task-set version, trial count and SDK version.
7. Every row records seconds, result subtype, turn count, `total_cost_usd` (or unknown), your own cost, pass or fail and per-step input and cache tokens.
8. Failed runs, max-turn runs and runs with no result are in the data and in the summaries. Unknown costs are counted apart, not turned into zero.
9. Steps are deduplicated by `message_id`, and missing IDs are counted.
10. The log has three changes, one from each family (model selection, tokens or latency, accuracy or reliability), each with a hypothesis written before the change.
11. Each change was a single change, with a results file of its own.
12. Each change has mechanism evidence from the API or the trajectory, not only a lower bill.
13. Each change was judged against the written pass rule, with a decision of keep, revert or re-check. A reverted change counts as done.
14. A combined run exists for the kept changes (or the report says there was no budget, and does not guess its effect).
15. Held-out results are reported apart from tuning-set results.
16. `REPORT.md` has one table, and every cell traces to a file in `results/`. Empty cells say "not measured".
17. The report lists what was not measured and why.
18. No key, secret or real data is in any file. Nothing was pushed or published.

## Quality (the difference between a pass and a good result)

1. The three changes were chosen from baseline evidence, and the log names the row or file that showed it.
2. You read the transcripts before writing hypotheses, and you checked each failure for fairness (grader bug, harness limit, ambiguity).
3. Each hypothesis can be proved wrong and names a number.
4. Cost is compared per run, not per token.
5. Cost and latency are shown together with accuracy for every change. No saving is claimed without a pass count beside it.
6. Median and p95 are shown with the trial count, and the report says that a p95 over few trials is just the worst trial.
7. The cost-surprise check is written for each change: input tokens per step, cache reads, runs not ending in success.
8. The cold trial and the warm trials are told apart wherever caching could matter.
9. The report says what the SDK route cannot give (accurate per-step output tokens and cost) and what that does to the per-step breakdown.
10. The model swap states what was held fixed and what was not (for example, the effort setting).
11. The own-cost against SDK-cost gap is shown and explained, or the report says it could not be.
12. Rollback is one config value or one variant name per kept change.
13. The "next step" names one change and the evidence that would make you stop.
14. The report is readable by someone who has not seen your code, in plain English.

## Gaps to look for

Use these headings to find what is missing. Each line is a typical gap. If you find one in your own work, fix it or write it down in the report.

### Architecture

- The agent is run by different code paths in different variants, so a difference could come from the path. There must be one door.
- A variant changes two things at once. One change per variant.
- The model ID is written in several places. A rollback is then not a one-line change.
- The metadata in a results file says one model but the agent really ran another. Check `model_usage`.
- Rows are not kept. Only summaries exist, so nothing can be re-computed.
- Results from the mock were mixed into the report.
- No separation between tuning tasks and held-out tasks.
- The baseline was measured once. There is no noise estimate.

### Code

- `total_cost_usd` of `None` is turned into zero, and runs look cheaper than they were.
- Failed runs are dropped, or cost is read only when the subtype is `success`.
- Steps are not deduplicated by `message_id`, or a missing ID silently collapses steps.
- Per-step `output_tokens` from the SDK is used as if it were exact. It is a placeholder per step.
- `usage` is used where subagents run. It leaves them out. `model_usage` includes them.
- `input_tokens` is reported as the total input on a cached run. Total input is the three input fields added.
- The price row is for the wrong model, the prices have no date, or a Haiku 5.5 run total is priced as if it were one request.
- The cost function was not unit-tested on known numbers.
- The p95 of 3 trials is shown as if it were a stable tail.
- The accuracy rule is smaller than one trial, so it cannot ever trigger.
- A second baseline is missing or the compare code mixes models without saying so.

### Security

- A key was written in a file, a log, a note or the report. The key must come from `ANTHROPIC_API_KEY` only.
- A `.env` file was created for the key.
- Real customer data, real tickets or real order numbers were used.
- Trajectory or results files with prompts and tool output were committed, pushed or shared. They are git-ignored.
- A change loosened permissions or enabled a tool the agent did not have, just to lower cost or raise accuracy.
- The tool descriptions or error messages were changed to include secrets or internal details.
- A batch run was used with data that must not leave the account. Batch work is not eligible for zero data retention.
- A fallback hides a hard failure such as a bad key or a spend cap. Those must stop the run.

### Performance

- No spending limit was set. The ledger and the per-run caps were missing, or the cap was raised just to continue.
- Per-run `max_turns` or `max_budget_usd` is absent, so one bad change could cause a bill spike.
- The budget cap was treated as exact. It is an estimate that can be passed.
- The cost of the experiment itself was not reported.
- A change that raises input tokens on every request (a longer description, examples) was not checked for cost.
- Cache behaviour was assumed, not read. Both cache columns were never inspected.
- A latency claim is based on one run, or on a mean with no spread.
- Parallel tool execution was claimed to cut cost. It cuts latency, not tokens.
- A retry setting was claimed to raise accuracy. A retry cannot fix a wrong answer.
- Batch work was used where someone is waiting, or its turnaround was not reported next to its saving.
- Tasks were run in parallel against a shared limit, so trials were not independent.

## Scoring

- All 18 must-haves "yes", and at least 10 of 14 quality items: the lab is done and good.
- All 18 must-haves, fewer than 10 quality items: done. Fix the quality gaps.
- Any must-have "no": not done. Go back to that milestone.
- Any security gap found: fix it before you do anything else.

Write down your three biggest gaps. Those are your revision items.
