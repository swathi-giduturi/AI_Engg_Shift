Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 11: milestones

You build each milestone yourself. Each one has requirements, hints and a check. Hints point at the topic files. They are not answers. The fallback code is in `starter.md`. The reference design is in `solution.md`. Read it last.

All code in this lab is a learning prototype, not production code.

Paths below are from this folder. `11.1` means `../11.1-measuring-cost-and-latency/`, `11.2` means `../11.2-model-selection/`, `11.3` means `../11.3-token-and-latency-optimisation/`, and `11.4` means `../11.4-accuracy-and-reliability/`.

The one rule for the whole lab: **measure, change one thing, measure again.** (`11.3/lesson.md`, section 3.1.)

---

## Milestone 0. Setup and one clean run (0.25 h)

**Requirements**

1. Finish the setup in `README.md`. Copy `ledger.py`, `prices.py` and `tests_free.py` from `starter.md`, Part A.
2. Put your Lab 6 agent and your Lab 9 task set and code grader in the folder. Or copy the fallbacks from `starter.md`, Parts B and C.
3. The agent must run behind one function, a single door, that takes a task and returns the final result. Lab 9 calls it `run_agent`. Everything else in this lab calls that door.
4. Run one task once. Print the result subtype, the turn count and `total_cost_usd`.

**Hints**

- The door idea is milestone 0 of Lab 9: `../../09-evaluation-and-observability/module-lab/README.md` and `starter.md`, Part S2.
- Read cost from the result message whatever the subtype. Failed runs still cost money. (`11.1/resources.md`, fact 22.)
- `total_cost_usd` may be `None`. Treat `None` as unknown, not zero. (`11.1/lesson.md`, mistake 5.)

**Check it works**

- `python tests_free.py` prints "All free tests passed". It makes no model call.
- The key check prints "key set" and never prints the key.
- One real run prints a subtype and a cost. Open your Console usage page. The run should show there (it may lag).
- `git status` (if you use git) shows no key, no `spend.jsonl`, no `results/`.

---

## Milestone 1. Freeze the test and write the pass rule (0.25 h)

**Requirements**

1. Fix the task set. Use the Lab 9 set (8 tasks) or your own. Give the set a version name, for example `triage-v1`. If you change a task later, change the name.
2. Fix the grader. It must be code. Check the grader on a known-good answer for every task, with no model call. (A reference answer that passes proves the task is solvable and the grader is wired right: `11.4/lesson.md`, section 3.2.)
3. Fix the number of trials per task. Use 3 unless your budget says otherwise.
4. Pick 2 tasks as **held-out**. You will not read their transcripts until milestone 7. Pick them now, before any run, and write down why. Do not pick only the easy ones.
5. Write `PASS_RULE.md` **before any measured run**. It holds numbers for every change you will make:
   - Accuracy: the lowest pass rate you accept, in whole trials.
   - Cost: the largest median cost per run you accept, or the saving you need to bother.
   - Latency: the largest median and p95 wall-clock time per run you accept.
   - Noise: how far two runs of the same variant may differ before you call a difference real.
6. Write down what stays fixed in every experiment: prompt, tools, task set, grader, trials, turn cap.

**Hints**

- A pass rule is a numeric rule written before you see numbers. (`11.2/lesson.md`, section 3.6.) The topic's example is "accuracy no more than 2 points below baseline over N runs". Count first. With 24 trials, one trial is about 4 points. Can your rule even see 2 points?
- Success criteria should be specific and measurable. They can cover task fidelity, consistency, latency and price. (`11.2/resources.md`, fact 23.)
- You cannot pin the output down with `temperature`. Repeat runs instead. (`11.2/lesson.md`, section 3.7.)
- Held-out cases are kept aside and never looked at while tuning. (`11.2/lesson.md`, section 4, step 10.)

**Check it works**

- The grader check passes for every task and fails for a deliberately wrong answer.
- `PASS_RULE.md` has numbers, not words like "about the same". Its date is earlier than the first file in `results/`.
- Count the trials. Your accuracy threshold is a whole number of trials.
- The held-out ids and the reason are in the file.

---

## Milestone 2. A measured baseline, twice (0.5 h)

**Requirements**

1. Write a measured run: one function that runs the agent once and returns one row. Write a variant runner that runs every task for every trial and saves one results file.
2. Every row has, at least: variant name, task id, trial number, wall-clock seconds, result subtype, turn count, `total_cost_usd`, your own cost, pass or fail, and the per-step input and cache tokens.
3. Per-step rows: one row per step. Deduplicate steps by `message_id`. Keep the three input fields in three columns. Do not add them up yet.
4. Own cost: compute it from `model_usage` with your dated `PRICES` table. Put it next to `total_cost_usd`. A gap is a finding, not a bug in your harness.
5. Keep failed runs, max-turn runs and runs with no result message. Mark them. Do not drop them.
6. The results file also holds: model ID, the date the prices were read, task-set version, number of trials, SDK version.
7. Run the baseline **twice**. Save `results/baseline_a.json` and `results/baseline_b.json`.
8. Print a summary for each: runs, passed, tasks where all trials passed, median and p95 cost, median and p95 latency, runs with unknown cost, runs that did not end in success, total estimated spend.
9. Print the step table for one trial. Read down the input column.

**Hints**

- The Agent SDK route and its limits are in `11.1/lesson.md`, section 3.7 and Part 6. Per step you get accurate input and cache tokens. Output tokens and cost come only per run and per model. A true per-step cost needs your own loop. Say so in your report.
- `message_id` is typed `str | None`. If it is `None`, steps can collapse. Count how many are missing. (`11.1/lesson.md`, Part 6.)
- `usage` leaves out subagent activity. `model_usage` includes it. Use `model_usage` for your own cost. (`11.1/resources.md`, fact 19.)
- `model_usage` keys are camelCase, for example `inputTokens` and `cacheReadInputTokens`. Print one before you rely on the names. (`11.1/resources.md`, fact 21.)
- Print the keys of `model_usage` once. Do they match the keys of your price table? If not, your own cost will be unknown.
- Haiku 5.5 is priced by each request's prompt length. Run totals hide that. Check the largest per-step input to see that you stay under 100,000. (`11.1/resources.md`, fact 8.)
- Cost cross-check example from the topic: 40,000 cache-read tokens on Opus 5.5 at $4 x 0.05 per MTok is $0.008. (`11.1/lesson.md`, Part 1.) Use tests like it in `tests_free.py`.
- `duration_ms` and `duration_api_ms` are listed in the reference but not defined in the topic. Print them beside your own seconds. Do not assume what they include. (`11.1/resources.md`, section 8.)
- Cost is trials x tasks x turns. Run one task once before the full run. (`11.4/resources.md`, setup facts.)

**Check it works**

- 24 rows per variant (8 tasks x 3 trials), failed runs included.
- Your own cost and `total_cost_usd` are both shown for every row. The gap is small, or you have a written reason.
- Total input per run is the sum of three columns. Check it against `usage` on one run.
- The two baselines are saved and their summaries differ a little. That difference is your noise estimate. Write it in `NOTES.md`. If it is larger than your pass rule allows, your rule is too tight for this sample size. Loosen the rule now, before any change, and say why.
- `spend.jsonl` total matches your summaries within a few percent. It will not match your Console exactly. Both are estimates.

---

## Milestone 3. Read the baseline and choose three changes (0.25 h)

**Requirements**

1. Read the transcripts and grades of the failed runs on the **tuning tasks** (not the held-out ones). Also read two passed runs.
2. For each failure, ask: is it fair? Rule out a grader bug, a harness limit (such as a turn cap that is too low) and an ambiguous task before you blame the agent.
3. Label each failure with one category and count the categories.
4. From the step table, find where the money and the time go: input growth, the biggest tool result, the cache-read share, model seconds against tool seconds.
5. Choose **three changes**, one from each family:
   - **A. Model selection (11.2):** move the agent, or one step, to a cheaper model.
   - **B. Tokens or latency (11.3):** trim at the source, shorten output, run tools in parallel, or batch work that nobody waits for.
   - **C. Accuracy or reliability (11.4):** a tool description, a cap on tool errors, a retry or timeout setting, or a counted fallback.
6. Start `LOG.md`. One row per change, written **before** you make it: the evidence, the hypothesis, the one change, the numbers you expect to move, and the number that would make you revert.

**Hints**

- Which lever fits which symptom: `11.3/lesson.md`, section 4, step 2. Which fix fits which transcript pattern: `11.4/lesson.md`, section 4, step 6.
- A task that fails every time is most often a broken task or grader. Fix that first and re-run the baselines. (`11.4/resources.md`, fact 3.)
- Do not read the held-out transcripts. You need them clean for milestone 7.
- A hypothesis is a sentence you can prove wrong. (`11.4/lesson.md`, section 3.4.)
- If nothing is wasteful and nothing fails, you may be saturated. (`11.4/lesson.md`, section 7.) You still run all three changes. A "no gain, keep the current setting" result is valid. Say so in the report.
- Check which changes can run on the Agent SDK route. The SDK uses prompt caching automatically, so you track the cache columns instead of switching caching on. (`11.1/resources.md`, fact 25.) Parallel tool execution is your choice only in your own loop.

**Check it works**

- `LOG.md` has 3 rows with a hypothesis each, written before the change.
- Each hypothesis names a number that can be seen in the next summary.
- The three changes are different kinds. Each one touches one thing only.
- You can say, for each failure category, whether you fixed it, left it or ruled it a grader fault.

---

## Milestone 4. Change 1: model selection (0.4 h)

Do this one if you chose family A. If your order differs, do the milestones in your own order. Keep the rule: one change per variant.

**Requirements**

1. Put the model ID in one config value. A swap and a rollback must be a one-line change.
2. Make the variant: same prompt, same tools, same tasks, same grader, same trials. Only the model ID changes.
3. Run it and save `results/model_<name>.json`.
4. Price it with the right price row for that model. Cross-check against `total_cost_usd`. Check `costBasis` if your version provides it.
5. Check that no run died from a setting the new model rejects.
6. Compare it with `baseline_a` on accuracy, all-trials-passed, cost, latency and failed runs. Use the per-task view too.
7. Apply your pass rule. Write the decision in `LOG.md`: keep, revert, or keep and re-check.
8. If you can, run the rival: the current model with lower effort. If you cannot set effort on your route, say so in the log and call it a gap.

**Hints**

- Sonnet 5.5 defaults to effort `high`. Haiku 5.5 defaults to `medium`. A model swap with no effort setting changes two things. (`11.2/resources.md`, fact 14.) The topic sets effort through `output_config` on the raw API. This lab's topics do not show how to set effort in the Agent SDK. Check the current SDK reference. If you cannot hold it fixed, record that.
- Cheaper does not mean the step costs less. A cheaper model may make more calls. Compare cost per run, not price per token. (`11.2/lesson.md`, section 3.8.)
- Thinking-related settings behave differently per model. A request that works on one model can return a 400 on another. (`11.2/lesson.md`, section 6.)
- Haiku 5.5 guidance: in long agent prompts it is more likely to skip a search, stop early or skip a check at `low` effort. (`11.2/resources.md`, fact 16.)
- Your Lab 6 agent may use subagents. Then the swap may apply to the main agent only. Read `model_usage` for the whole tree. (`11.1/resources.md`, fact 19.)
- The topics do not say whether a model swap affects an existing cache. Watch `cache_read` after the swap. (`11.2/lesson.md`, section 10.)
- The topics found no published accuracy figure for Haiku 5.5 against Sonnet 5.5 on general agent steps. Do not assume one. (`11.2/resources.md`, section 8.)

**Check it works**

- The only difference in the two results files' metadata is the model (and any effort value).
- `model_usage` in the new rows shows the new model.
- Your pass rule gives a clear keep or revert. A decision that sits just on the edge is a signal to run more trials, not to argue.
- The log row records the model ID of both sides for rollback.

---

## Milestone 5. Change 2: fewer tokens or less latency (0.4 h)

**Requirements**

1. Pick one lever from family B, based on the evidence in your step table. Write the hypothesis first.
2. Make the one change. Run it. Save `results/<lever>.json`.
3. Show the mechanism worked with API evidence, not only with a lower bill. Say which number proves it.
4. Compare with `baseline_a`: accuracy, cost, latency. Report the cache-read share before and after.
5. Say whether the change cut tokens, time or both. Say why that is what you expected.
6. Apply your pass rule. Log the decision.

**Hints**

- Trim at the source first: let your own tool return only what the agent needs. Nothing is removed later, so the prefix never changes after the fact. (`11.3/lesson.md`, section 3.4.)
- Ask for output limits in sentences, not in words. Do not use `max_tokens` to shorten answers: it cuts off mid-sentence. (`11.3/lesson.md`, section 3.4.)
- Parallel tool calls cut latency, not tokens. They help only if the model returns several `tool_use` blocks in one turn. (`11.3/lesson.md`, section 3.5.) On the Agent SDK route the SDK runs the tools, so this lever fits your own raw loop better.
- Caching only pays when the prefix repeats within its lifetime. A cache write costs more than normal input. (`11.3/lesson.md`, section 3.3.) With the SDK you cannot switch it on or off here, so read the cache columns.
- Batch work: 50 percent cheaper, slower for any one request, not for an interactive agent loop. It fits evaluation and bulk jobs. Test one request through the normal API first, because batch errors show only at the end. (`11.3/lesson.md`, section 3.6.) Example: send your model-judge calls from Lab 9 as a batch. Report the cost saving and the turnaround as two separate numbers. This is an option, and it needs `pip install anthropic`.
- Trimming can drop information the agent still needs. That is why accuracy sits in the same table. (`11.3/lesson.md`, section 3.2.)
- Fewer prompt tokens and fewer output tokens give a faster response. (`11.1/lesson.md`, section 3.3.)
- Keep cost calculated from the `usage` fields, never from prompt length. (`11.3/lesson.md`, section 3.1.)

**Check it works**

- The per-step input column is lower (for a trim), or the step count is lower, or the seconds are lower. Whichever your hypothesis named.
- Total input still equals the sum of the three input columns.
- Accuracy held within your pass rule.
- If you tried batch: `request_counts` shows every request ended, you handled errored and expired results, and the 0.5 factor is in your batch cost.

---

## Milestone 6. Change 3: accuracy or reliability (0.4 h)

**Requirements**

1. Pick one fix from family C, based on the failure categories from milestone 3. Write the hypothesis first.
2. Make the one change. Run it. Save `results/<fix>.json`.
3. Show that the number named in the hypothesis moved. For example: fewer wrong-tool calls, fewer invalid inputs, fewer runs ending in an error.
4. Show the cost side: the change may add input tokens on every request. Report the change in input tokens per step.
5. Apply your pass rule. Log the decision.
6. If you add a fallback, count how often it triggers. Report that count beside the pass rate, never inside it.

**Hints**

- A good tool description says what the tool does, when to use it and when not to, what each parameter means, and its limits. Aim for 3 to 4 sentences. (`11.4/lesson.md`, section 3.5.) Descriptions come before `input_examples`. Each example adds roughly 100 to 200 input tokens on every request. (`11.4/resources.md`, fact 14.)
- Tool definitions count as input tokens on every request. A longer description costs every time. (`11.4/lesson.md`, section 3.8.)
- Changing the `tools` list changes the start of the prompt. In the cache order (`tools`, then `system`, then `messages`) a change at one level invalidates that level and all later ones. So expect the first runs after a description change to start cold. (`11.3/lesson.md`, section 3.3.)
- A retry cannot fix a wrong answer. It only fixes a failed call. Do not expect retries to move accuracy. (`11.4/lesson.md`, section 3.1.)
- A fallback can hide the main failure rate. (`11.4/lesson.md`, section 3.7.)
- Cap the turns and the tool errors so a bad change cannot cause a bill spike. (`11.4/resources.md`, section 7.)
- The topics do not show how to set retry or timeout values for the Agent SDK. Their `max_retries` and `timeout` settings are shown for the raw `anthropic` client. Check the Agent SDK reference before you rely on them.
- If a transcript shows the same failed call repeated, the error message may be too thin. Make it actionable: say what went wrong and what to try next. (`11.4/lesson.md`, section 3.5.)

**Check it works**

- The number in your hypothesis moved, and not just the pass rate.
- You can state the input-token change per step and the cost change per run. No surprise.
- If a fallback exists, the report shows its trigger count.
- Task and grader are unchanged since milestone 1.

---

## Milestone 7. Combined run and held-out check (0.25 h)

**Requirements**

1. Combine only the changes you decided to keep. Run them as one variant. Save `results/combined.json`.
2. Compare it with `baseline_a`. Compare it with what you would expect from adding the single effects.
3. Now read the held-out transcripts. Report the held-out pass rate for the baseline and for the combined variant separately.
4. Say whether any two changes worked against each other.
5. Keep a rollback for every kept change: the old value, in one place.

**Hints**

- Clearing or changing the start of the prompt can break cache prefixes. Two good changes can partly cancel. (`11.3/lesson.md`, section 3.4.)
- A tuned change should hold on cases you never looked at. (`11.2/lesson.md`, section 4, step 10.)
- Report the cold run and warm runs separately when caching matters. (`11.3/lesson.md`, section 8, mistake 6.)
- If you have no budget for a combined run, say so in the report. Do not guess its effect from the single runs.

**Check it works**

- The combined row is in the table with its own trial count.
- The held-out rates are shown apart from the tuning-set rates.
- You can say, with numbers, whether the sum of single effects matched the combined effect.

---

## Milestone 8. The optimisation report (0.3 h)

**Requirements**

Write `REPORT.md`. Keep it to one page plus the table. It has:

1. The setup: agent, model IDs, SDK version, task-set version, trials, prices date, date of the runs.
2. One results table with one row per variant: baseline a, baseline b, each change, combined. Columns: runs, pass rate, tasks with all trials passed, median cost per run, p95 cost, median latency, p95 latency, runs with unknown cost, runs not ending in success, and the evidence that the mechanism worked.
3. For each change: hypothesis, change, result, decision (keep, revert, re-check), and the rollback.
4. A cost-surprise check: for each change, say what could have raised cost or latency and what you measured.
5. The noise: the difference between the two baselines, and what that means for each claimed effect.
6. What you could not measure and why: for example per-step output tokens on the SDK route, an effort setting you could not hold fixed, unknown costs, a held-out set of only 2 tasks.
7. Total estimated spend for the lab, and a note that these are estimates and not a bill.
8. Next step: the one change you would try next, and the evidence that would tell you to stop.

**Hints**

- A production report is a baseline with a label: model ID, prices date, task-set version. (`11.1/lesson.md`, section 6.)
- Report median and p95 with the trial count beside them. A p95 over 3 trials is the worst trial. (`11.1/lesson.md`, section 7.)
- Report both tokens or cost and latency, plus a quality check, for every change. (`11.3/lesson.md`, section 3.1.)
- Do not use `total_cost_usd` as a bill. (`11.1/lesson.md`, section 7.)
- Failed and max-turn runs belong in the table. (`11.1/lesson.md`, section 6.)

**Check it works**

- Every number in the report comes from a file in `results/`. Pick three at random and trace them back.
- No cell is invented. Empty cells say "not measured".
- A reader who has not seen your code can tell what changed, what it cost and what to do next.
- The report holds no key, no secret and no real data.
- Nothing has been pushed or published.
