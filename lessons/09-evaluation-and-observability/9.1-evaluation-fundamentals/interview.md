# 9.1 Interview questions — evaluation fundamentals

Five questions. Practise answering each out loud in about two minutes. The notes say what a strong answer contains and what a common weak answer sounds like. Maturity reminder: task sets, criteria and repeated trials are Established. pass^k and outcome-versus-transcript grading are Emerging, and come from one engineering article.

---

## 1. "How would you evaluate an agent you just built?"

**A strong answer contains**

- A task set: each task is an input plus written pass criteria, mirroring real work, with edge cases (missing input, ambiguous cases). 20 to 50 simple tasks from real failures is a good start. For hand scoring, fewer.
- Both directions: tasks where the behaviour should occur and tasks where it should not, including do-nothing cases.
- Criteria written before running, task set frozen before tuning.
- Several trials per task, because outputs vary. Counts reported with the rates.
- All four measures: accuracy, reliability, latency, cost.
- Reading the transcripts, especially of the failures.

**A common weak answer:** "I'd try it on a few examples and see if the answers look good." There are no written criteria, one run, and one opinion instead of a number.

---

## 2. "Why isn't one successful run enough?"

**A strong answer contains**

- Agent behaviour varies between runs, so a task that passed once may fail next time.
- Each task has its own success rate. A task that passes 3 in 5 looks fine on a single run 3 times in 5, and looks broken 2 times in 5.
- The useful question is how often the agent succeeds across repeated trials.
- A concrete number: 75% per trial gives about 42% for three in a row.

**A common weak answer:** "Because LLMs are random." True but empty. It does not say what you do about it (repeated trials, counts, pass^k) or what a single run would have concluded wrongly.

---

## 3. "What is the difference between a transcript and an outcome, and which do you grade?"

**A strong answer contains**

- Transcript: the complete record of a trial (outputs, tool calls, reasoning, intermediate results). For the Anthropic API it is the `messages` array.
- Outcome: the final state of the environment, for example whether the reservation exists in the database, not whether the agent said it was booked.
- Grade what the agent produced and what state it left, not the exact path it took. Checks on step order are brittle.
- An example of a claim differing from the outcome: `created: false` while the transcript shows a create call. An honest note that a stub with no state makes the transcript only a stand-in.

**A common weak answer:** "I check that the agent's final message says it worked." That grades the claim. Or: "I check the tool calls match the expected sequence." That grades the path.

---

## 4. "Which measures do you report, and how do you combine trials?"

**A strong answer contains**

- Four measures: accuracy (trials passed over all trials), reliability (tasks that passed every trial), latency (middle and worst), cost (tokens times price, per trial and in total). The grouping is the curriculum's own, from the job description; the sources name the pieces under other words.
- pass@k: at least one success in k tries, rises with k, right when one success is enough.
- pass^k: all k succeed, falls with k, right when consistency matters, for example customer-facing agents.
- Why not one number: an agent can be accurate and slow, accurate on average and unreliable on one task, fast and too expensive.
- Reports counts such as "3 of 5", and says pass^k and the vocabulary around it are Emerging.

**A common weak answer:** "I report accuracy." Or confusing the two metrics, for example reporting pass@k for a customer-facing agent because the number is higher.

---

## 5. "Your task set shows 0 of 5 on one task. What do you do?"

**A strong answer contains**

- A 0% pass rate across many trials usually signals a broken task, not an incapable agent.
- Read the transcripts. Do the answers look right to a person?
- Run the reference solution through the criteria. If it fails, the task or the grader is broken.
- Check whether the criterion is too strict about format (for example "9:00 AM" against a check for `09:00`) or unclear, using the two-experts test.
- Fix the task, re-score every trial of it, and record that you changed it. Only if the task is sound do you change the agent, and then you run the same frozen set again and compare.

**A common weak answer:** "The agent is bad at that one, so I'll rewrite the prompt." This skips reading the transcripts, and tuning to a task that might be wrong wears out the set.

---

## Senior-level questions (added 2026-11, deepening)

These three go beyond the lesson's basics. A strong answer separates what the sources say from what is team practice, and says plainly what was not verified. Maturity: error bars on a pass rate and the pass@k estimator are Established. pass^k as a per-task estimator and Batch for agent evals are Emerging. The clustering reading, the 2-SE rule, versioning and held-out habits are team advice, not from the cited pages.

## 6. "You changed a prompt and the score went from 72% to 78%. Do you ship it?"

**A strong answer contains**

- Not on the headline numbers. Run both versions on the same tasks and take the per-task paired difference, then the mean difference and its standard error. A ratio under about 2 is not evidence (team advice).
- Why paired: when the two agents' per-task scores are positively correlated, the paired standard error is smaller than the unpaired one, so the paired test is more sensitive and more honest.
- Trials of a task are related, so tasks x trials is not n independent questions. Use the standard error across tasks (the team's reading of the clustering advice) and say it is a reading.
- Power: n goes with 1 / delta squared (Eq. 9 of the error-bars paper), so detecting half the difference needs about four times the questions. A set of 10 tasks can see only large changes. The paper's example needed about 969 questions to detect 0.03.
- Overfitting: if you tuned the prompt on these tasks, re-score a held-out subset you did not look at. Also check for saturation and for state leaking between trials.
- Honesty about limits: bootstrap intervals and McNemar tests were not verified in the sources, so you do not claim them. Anthropic's article gives no confidence intervals.

**A common weak answer:** "78 is higher than 72, so yes." Or "run it a few more times until it's significant." The first has no error bar. The second re-runs the same tasks, which does not remove the error that comes from the choice of tasks.

---

## 7. "Design the evaluation programme for a customer-facing agent, from first task to production."

**A strong answer contains**

- Sourcing: start from real failures (the bug tracker and the support queue), turn user-reported failures into tasks, mirror the real distribution and include edge cases. 20 to 50 simple tasks is a start. Scrub real user data from tasks.
- Balance and difficulty: both the cases where a behaviour should happen and where it shouldn't, and hard enough problems. Clear specs: everything the grader checks should be in the task description. Two experts reach the same verdict.
- Metrics: the four measures. pass^k for consistency (customer-facing), reported per task, with intervals. Outcome checks on the environment, not on the agent's words. Partial credit for multi-part tasks, with weights written down before the run (no source gives a scheme).
- Hygiene: clean environment for each trial, retry infrastructure failures and count the trial once, read transcripts to verify graders, treat a 0% task as a broken task first.
- Maintenance: clear ownership, a living artefact, tasks that saturate graduate to the regression suite and harder tasks are added. Labels, versioning (ids never change meaning, commit hash on every sheet) and a held-out subset are team practice and should be labelled so.
- Offline plus online: the offline set gives fast iteration but can create false confidence. Production monitoring is reactive but gives ground truth about drift. Add user feedback, A/B testing and periodic human review, the Swiss cheese idea: no single layer catches everything.

**A common weak answer:** "Build a benchmark of a few hundred prompts and track accuracy." It names no source of tasks, one metric, no consistency measure, no environment hygiene and no plan for the set going stale or for real traffic.

---

## 8. "How would you cost and time a large eval run, and when would you use caching or the Batch API?"

**A strong answer contains**

- The bill is tasks x trials x cost per trial, worked out before the run from the response `usage` field (`input_tokens`, `output_tokens`) times the model's price. Include the extra tokens the `tools` parameter adds. Use the cheapest model that fits.
- Prompt caching: cache writes cost 1.25x (5 minutes) or 2x (1 hour) the base input price, reads 0.1x on most models and 0.05x on Sonnet 5.5. Savings start after one read for the 5-minute duration. Trials stop costing the same, so record whether caching was on and split first-trial and later-trial cost.
- Batch API: 50% off input and output, can combine with caching, most batches within an hour but up to 24, results kept 29 days, `custom_id` to match results, not eligible for zero data retention, limits of 100,000 requests or 256 MB. A loop that uses client-side tools (your own code between calls) cannot run inside one batch request (team reasoning). Server-tool loops do run inside a batch request and can return `pause_turn` (batch-processing page). Use it for single-call grading, such as a judge scoring saved transcripts.
- Report cost per trial and cost per successful task (total cost over tasks passed). Latency: median and "slowest of N", not a p95 at small N. TTFT by streaming when the interface streams. Wall-clock per trial from your own timer. Separate infrastructure failures from agent failures.
- Honesty: p95 guidance, wall-clock versus API time and TTFT across a tool loop have no verified source and are team practice.

**A common weak answer:** "Use the Batch API for everything because it's 50% cheaper." This ignores that an agent loop with client-side tools needs your code between calls, the 24-hour worst case, retention, and that caching changes per-trial cost. Another weak answer: "average latency is fine".
