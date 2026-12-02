# 9.1 Quiz — evaluation fundamentals

10 questions, easy to hard. Answer on paper first. Answers are at the end. Prices where needed: `claude-sonnet-5-5` is $2 per million input tokens and $10 per million output tokens.

---

**Q1.** In this lesson, what is a trial?

**Q2.** What are the two halves of a task?

**Q3.** Which of these is a good pass criterion, and why are the others not?

- (a) "The agent should handle clashes sensibly."
- (b) "For the prompt 'Add a 30-minute review at 2pm tomorrow unless I have a clash.', `created` is false."
- (c) "The agent should be fast."

**Q4.** A colleague runs the agent once on one task, sees a correct answer, and says it is ready. Give two reasons that run proves little.

**Q5.** Look at this score sheet: 5 trials per task.

| Task | Passes out of 5 |
|---|---|
| A | 5 |
| B | 4 |
| C | 0 |
| D | 5 |

Work out accuracy and reliability, with counts. Then say what you would do about task C before blaming the agent.

**Q6.** An agent returns `created: false` and `reason: "clash"` for a request, but the transcript shows it called `create_calendar_event`. Which of the claim, the transcript and the outcome is wrong here, which one would a check on the `created` field look at, and why does the lesson read the transcript as a stand-in for the outcome?

**Q7.** Per-trial success is 75%. Work out pass^k for k = 3 (the lesson's figure) and for k = 5, to the nearest whole percent. What does the second number tell you about an agent that "looks 75% good"?

**Q8.** One trial of your agent uses 2,000 input tokens and 500 output tokens on `claude-sonnet-5-5`. Work out the cost of one trial, and of a full run of 8 tasks x 5 trials.

**Q9.** Name the four measures. For each, say how you get it from a score sheet with one row per trial. Then explain why a set can be "90% accurate" and still be unreliable.

**Q10.** Your agent runs a customer-facing refund flow. A teammate reports "it succeeds within 5 tries, so pass@5 is high" and wants to ship. Which metric should you report instead, and why? Name a second reason this report is not enough on its own.

---

## Questions on the deepening material (added 2026-11, deepening)

Q11 to Q17 cover lesson sections 3.12 to 3.20. Answers are in the second answers block at the end.

**Q11.** A task passed 4 of 5 trials. Work out pass@3 and pass^3 with the count-based formulas, and the naive p^3. Say why the last one differs.

**Q12.** A task passed 3 of 5. A colleague reports the 95% interval as 0.17 to 1.03 using the normal formula. What is wrong with that, which method would you use instead, and what can you honestly say about the true pass rate?

**Q13.** You have 10 tasks and ran each 5 times. Someone computes an interval treating this as 50 independent questions. Why is that over-confident, and what do you do for the headline interval instead?

**Q14.** Old agent and new agent, same four tasks. Per-task pass rates, old: 0.6, 0.6, 1.0, 0.8. New: 0.6, 0.8, 1.0, 1.0. Work out the per-task differences, their mean, the standard error of the mean difference, and the ratio. What do you conclude?

**Q15.** Your report has 8 trials with times 2.0, 2.2, 2.2, 2.4, 2.4, 2.6, 2.8 and 9.8 seconds. What do you report instead of "p95", and why is the mean a poor summary? What is TTFT and when does it matter?

**Q16.** You want to cut the cost of an eval run. Which of these can use the Batch API: (a) the tool loop of your agent, where the tools are your own client-side code, (b) a model-judge grading 200 saved transcripts, one call each? What does the batch discount cost you in waiting? Name one thing you must match results on.

**Q17.** During a run, trial 2 of task T3 ends with a 429 rate-limit error, and 2 other trials fail on wrong answers. How do you score trial 2, and what do you write on the sheet? Then name one way a leftover file from trial 1 could spoil trial 2.

---

## Answers

**A1.** One attempt at a task. You run several trials of each task because the agent's outputs vary between runs.

**A2.** The input (what you give the agent) and the success criteria (what counts as a pass).

**A3.** (b). It names the exact input and the exact check, so two people reach the same verdict. (a) uses "sensibly", which has no number or named check, so two people could disagree. (c) has no number or scale, so it cannot be measured.

**A4.** Any two of: agent behaviour varies between runs, so a task that passed once may fail next time. Each task has its own success rate, and one run only samples it. One run says nothing about the other tasks or about edge cases. A task that passes 3 times in 5 shows a pass on a single run 3 times in 5, so you could wrongly conclude it works.

**A5.** Accuracy: 5 + 4 + 0 + 5 = 14, so 14 of 20 trials passed. Reliability: 2 of 4 tasks (A and D) passed every trial. A 0 of 5 usually means a broken task, not an incapable agent. Read the transcripts of task C. Check the reference solution against the criteria. If the reference fails, or the answers look right to a person, fix the task.

**A6.** The claim says false: `created: false` is what the agent said. The outcome is wrong, because an event was created. The outcome is the final state of the environment. A check on the `created` field looks only at the claim, so it would pass the trial. The transcript is the record of the trial, and it is where we see the `create_calendar_event` call. The stubs hold no state, so there is no calendar to inspect, and that call in the transcript is our stand-in for the outcome. With a real calendar you would check the calendar itself.

**A7.** k = 3: 0.75 x 0.75 x 0.75 = 0.42, so about 42%. k = 5: 0.75 multiplied by itself five times is about 0.237, so about 24%. An agent that looks 75% good delivers five correct runs in a row less than a quarter of the time. pass^k falls as k grows.

**A8.** Input: 2,000 / 1,000,000 x $2 = $0.004. Output: 500 / 1,000,000 x $10 = $0.005. One trial: $0.009. A full run is 40 trials: 40 x $0.009 = $0.36.

**A9.** Accuracy: trials passed out of all trials. Reliability: per task, passes out of k, then the number of tasks that passed every trial. Latency: seconds per trial from your own timing, reported as the middle value and the worst. Cost: tokens per trial times the model's price per token, totalled and per trial. "90% accurate" is an average across tasks and trials. One task can fail often while the others pass every time, so the average looks good while the set is not reliable. One number hides the others.

**A10.** Report pass^k, the probability that all k trials succeed, because consistency matters for a customer-facing agent. pass@k rises with k and flatters an agent that has to be right every time. A second reason: the report says nothing about the outcome (did the refund really happen), latency or cost. Most use cases need more than one measure, and the claim must be checked against the outcome.

### Answers to Q11 to Q17 (added 2026-11, deepening)

**A11.** n = 5, c = 4, k = 3. pass@3 = 1 - C(1,3) / C(5,3) = 1 - 0 = 1.00, because only 1 trial failed and 3 failures are needed to miss. pass^3 = C(4,3) / C(5,3) = 4 / 10 = 0.40. Naive p^3 with p = 0.8 is 0.512. It differs because it assumes independent trials with one fixed success probability and treats the observed rate as the true rate. The count-based estimator uses your actual counts.

**A12.** The normal formula gives SE = sqrt(0.6 x 0.4 / 5) = 0.219, so 0.6 +/- 1.96 x 0.219 runs to 1.03, above 100%, which is impossible. It is meant for larger samples and rates away from the edges. Use Wilson (or Clopper-Pearson, `method="beta"`, when you want a conservative bound) with `proportion_confint`. Wilson gives about 0.23 to 0.88 (hand arithmetic by the content team). You can say only that the true rate is somewhere between roughly a quarter and nine tenths.

**A13.** Trials of one task are related items, so 10 x 5 is not 50 independent questions. Treating them as independent makes the interval too narrow. For the headline interval, compute each task's pass rate and take the standard error across the 10 tasks (the content team's reading of the paper's clustering advice), or use the clustered formula. Shared state between trials makes the correlation worse.

**A14.** Differences new minus old: 0.0, 0.2, 0.0, 0.2. Mean 0.10. Standard deviation of the differences is 0.1155, so SE = 0.1155 / sqrt(4) = 0.058. Ratio = 0.10 / 0.058 = about 1.7. That is under the content team's rule of thumb of about 2, so there is no evidence of a real improvement on 4 tasks. It is a hint, not a result.

**A15.** Write the median (2.4 s) and "slowest of 8: 9.8 s". With 8 trials a p95 is just the maximum, and percentiles need on the order of hundreds of runs (content team's advice). The mean is 3.3 s, which hides the one slow trial and sits above all the others. TTFT (time to first token) is the time from sending the prompt to the first token of the output. It matters for interactive applications, and you can measure it from the client by streaming.

**A16.** (b) can use the Batch API. (a) cannot: a loop that uses client-side tools (your own code, such as the 2.3 calendar stubs) cannot run inside one batch request, because your code must run between calls. (The batch-processing page does say server tools run their agentic loop inside a batch request and can return `pause_turn`, but that does not apply to your own tools.) The discount is 50% on input and output tokens, and the cost is waiting: most batches finish within 1 hour, but a batch can take up to 24 hours. Results come back in one file in any order: the batch-processing page says batch results can be returned in any order and might not match the order of the requests, and to always use the `custom_id` field. So match on `custom_id`. Batches are not eligible for zero data retention.

**A17.** A 429 is an infrastructure failure, not an agent failure. Tag it as such on the sheet, retry the trial, and count the retried trial once (so the result of the retry replaces it, and it does not count as both a fail and a new trial). The two wrong-answer trials are agent failures and stay failures. This rule is the content team's advice. State that persists between trials, such as a file left by trial 1, can leak the answer to trial 2 or cause correlated failures, so every trial must start from a clean environment. The article's example is the agent reading git history from earlier trials.
