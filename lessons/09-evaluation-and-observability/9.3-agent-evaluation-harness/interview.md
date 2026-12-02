# 9.3 Interview questions — the agent evaluation harness

Five questions (plus four senior-level questions, 6 to 9, added 2026-11, deepening) an interviewer may ask for an agent engineering role. They map to JD lines R6 (build evaluation harnesses to measure accuracy, reliability, latency and cost) and P2 (experience with evaluation frameworks, observability and tracing tools).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my harness I ..." is stronger than a general statement.

---

## Question 1 — How would you measure whether an agent is good? Walk me through a harness you built.

**A strong answer contains**

- The vocabulary: tasks with inputs and success criteria, several trials per task because outputs vary between runs, graders that score each trial.
- The loop: for each task and each trial, a fresh environment, a clock, one call to the agent, a grade, one record.
- The four measures and where each comes from: accuracy from grades, reliability from all trials of a task, latency from your own clock (median and p95), cost from `total_cost_usd`.
- Failures are records, not crashes. `subtype` is checked before the result is graded.
- Limits at three levels: per trial (`max_turns`, `max_budget_usd`), per run (total budget), per record (cost stored, unknown kept as unknown).
- Honest reporting: counts next to rates, because small trial counts give wide uncertainty.
- Your own example, with something that surprised you (for example a grader failing a correct answer with a full stop).

**A common weak answer**

"I ran the agent on some questions and checked that the answers looked right." One run per task, no grader, no latency or cost, no handling of failures. The interviewer hears someone who has tried an agent, not measured one.

---

## Question 2 — Your agent passes 75% of trials. Is that good enough to ship?

**A strong answer contains**

- It depends on the product, so ask what the agent does and what a failure costs.
- pass@k is "at least one of k succeeds" and rises with k. pass^k is "all k succeed" and falls with k. 75% per trial gives about 42% for pass^3, the lesson's example.
- A customer-facing agent needs consistency, so pass^k is the number to show. A setting where one success is enough (a retry is cheap and checkable) can use pass@k.
- Per-task reliability matters: which tasks pass every trial and which are flaky.
- Small samples: say how many trials, and that the rate is uncertain.
- Check the grader and the task before blaming the agent, and read some transcripts by eye.

**A common weak answer**

"75% is pretty good." No mention of consistency, no distinction between pass@k and pass^k, no trial count, and no question about the use case.

---

## Question 3 — One trial hit the turn limit and another lost its connection. What does your harness do?

**A strong answer contains**

- Neither crashes the run. A single-shot `query()` yields the error result and then raises, so the call is wrapped in `try` / `except`. A connection or process failure yields no result at all.
- `run_agent` returns `(final, error)`. Three cases: result only, result plus error, error only.
- The harness records a failed trial with a label (`error_max_turns`, or its own `no_result`) and keeps it in the totals. Dropping it would inflate accuracy and hide the failure.
- The grader runs only when `subtype` is `success`, because only that subtype has `result`.
- The report shows a subtype breakdown, so a low score is split into wrong answers and runs that never finished.
- Cost may still be known for a run that hit a limit, and `None` means unknown, not zero.

**A common weak answer**

"I wrap it in try/except and skip the failed ones." Skipping means failed trials vanish from the report, so the number of trials shrinks and accuracy goes up. It also loses the reason for the failure.

---

## Question 4 — How do you keep trials from affecting each other, and how do you keep a run from costing too much?

**A strong answer contains**

- Isolation: each trial starts from a clean environment. Leftover files or cached data cause correlated failures, and shared state can inflate scores (the Anthropic article's example is an agent reading git history left by earlier trials).
- A fresh temporary folder per trial is a start. It is not a sandbox: it does not stop access to other files or the network. Containers or sandboxes (for example in Harbor or Inspect) are stronger.
- A symptom to name: results that change when the task order changes.
- Cost control: `max_turns` and `max_budget_usd` on every run (both default to no limit), a cap on trial count, and a total-budget check between trials.
- `max_budget_usd` is a client-side estimate that can pass its value, so leave headroom.
- An unknown cost is charged at a safe worst case in the budget check, but reported as unknown, not as zero.
- Cheap task set, few trials first, a cheaper model for any model judge.

**A common weak answer**

"I run them all in the same folder to save time, and I watch my billing page." No isolation, no caps in code, and no way to stop a run that goes wrong.

---

## Question 5 — Why would you write your own harness instead of using an evaluation framework, and when would you switch?

**A strong answer contains**

- Writing the first one yourself teaches what the measures are and how the numbers are made. A framework prints the numbers and hides this.
- What a framework adds: dataset management, tracing and logs with a viewer, sandboxed or containerized environments, built-in scorers and reducers, parallelism controls, scale across providers. Name real examples, such as Inspect (`--epochs`, `--epochs-reducer`, `--max-connections`, sandboxes, `inspect view`) and the others the Anthropic article lists (Harbor, Braintrust, LangSmith, Langfuse, Arize Phoenix).
- What it costs: new concepts, one more dependency, and a possible mismatch with your agent loop (Inspect's custom agent takes and returns an `AgentState` holding only `messages` and `output`, so you need an adapter).
- The rule of thumb: adopt a framework when you need sandboxes, large scale, team dashboards or published benchmarks. Keep your own while the task set is small and your report answers your question.
- Good design for switching later: one function, `run_agent`, is the only door to the agent.
- Honesty about limits: say you have not assessed products you have not used, and that some reducers' exact definitions should be read in the docs, not assumed.

**A common weak answer**

"Frameworks are always better, so use one." Or the reverse: "Frameworks are bloated, so write everything yourself." Neither gives a rule or names what is gained and lost. A strong answer is a trade-off with a trigger for switching.

---

## Senior-level questions (added 2026-11, deepening)

These four go beyond writing a harness. Use your lab steps 12 to 20 as examples.

## Question 6 — Your eval accuracy dropped 8 points overnight with no code change. How do you find out whether the agent got worse?

**A strong answer contains**

- Suspect infrastructure first: a busy period causes 429 and 529 errors, timeouts and connection failures. Mixed into accuracy, they make the score measure the infrastructure. The Anthropic article warns that infrastructure flakiness causes correlated failures and that shared resource limits make trials "not independent".
- Look at the labels, not the headline: `pass`, `fail`, `limit` and `infra_error`. If the drop is in `infra_error`, the agent did not change. If it is in `fail` or `limit`, look at transcripts.
- Report accuracy over non-infra trials and print the infra count beside it. Rerun only infra errors, with a small cap and jittered backoff. Never rerun plain failures until they pass.
- Check what else changed: the model alias may resolve to a different model, the dataset hash, the SDK version, the concurrency setting (stored in the run record). A run record per run makes this a diff, not a guess.
- A spend-cap 429 has no `retry-after` and does not recover: the run should abort on it.
- Compare per task with the previous baseline, with a standard error, and say "inconclusive" when the change is within the band.
- Honest limits: it was not verified whether the Agent SDK's CLI subprocess retries 429 or 529 itself, so you do not stack retries blindly.

**A common weak answer**

"I would re-run the eval and see if it comes back." No labels, no run record, no separation of infrastructure from agent, and a rerun that may quietly turn into retrying until it passes.

---

## Question 7 — How would you design the eval so that a green result really means the agent did the job?

**A strong answer contains**

- Outcome grading: grade the final state of the environment (the file, the row, the test suite), not what the agent says. The article's example is a reservation in a database, not the agent's claim.
- Several graders per task, each stored by name: cheap state and code checks first, a model judge only if they pass. Combine them with a binary rule or a weighted threshold, and keep the per-grader results so the rule can change without re-running agents.
- Model judges: one isolated judge per dimension, calibrated against human experts, and resistant to bypasses. Read the transcripts and grades from many trials, because you cannot know a grader works without reading them.
- A 0% pass rate across many trials usually means a broken task or grader; run one trial and check it by eye before scaling up.
- Regression evals should have a nearly 100% pass rate and protect against backsliding; capability evals are a different set. Keep them apart.
- Isolation: a folder per trial is not a sandbox; for code-running or untrusted agents use a container (for example Inspect's `sandbox="docker"`, where each sample gets its own sandbox instance, and a custom Compose file needs `network_mode: none` added by you).
- Offline versus online: this is the offline half (fixed tasks, before release, in CI). After release, production monitoring detects drift and unexpected failures.

**A common weak answer**

"Compare the agent's answer with the expected string." For tasks that change state this passes an agent that only says it finished. It also gives no answer on grader quality, isolation or the difference between offline and online evaluation.

---

## Question 8 — Version B of your agent scores 4 points higher than version A on your suite of 30 tasks. Do you ship B?

**A strong answer contains**

- Ask how the 4 points were measured: how many tasks, how many trials per task, which infrastructure errors were removed.
- Compare per task, paired: for each task, B's pass rate minus A's. The mean of those is the headline. The standard error is the standard deviation of the differences over the square root of the number of tasks. If the mean is within about two standard errors (a rule of thumb), the honest answer is "inconclusive", not "B is better".
- List the tasks that moved, in both directions, and read their transcripts. A gain on three tasks and a loss on one is a different story from a uniform gain.
- Mention the error-bars approach (Evan Miller, "Adding Error Bars to Evals", arXiv:2411.00640): treat eval questions as drawn from a super-population. Say honestly that you have read only the abstract, or that you would read the paper before quoting an interval, and do not invent formulas.
- Decide with the product in mind: pass^k for customer-facing consistency, cost and latency (median and p95) alongside accuracy, and the regression suite must not backslide.
- If it is close, get more trials or more tasks, or run a bigger shadow comparison online, rather than guessing.

**A common weak answer**

"Yes, 4 points is an improvement." One number with no counts, no per-task view, no band, and no look at cost, latency or consistency.

---

## Question 9 — Your team asks whether to move the eval harness to Inspect, promptfoo or DeepEval. How do you advise them?

**A strong answer contains**

- Start with what they need that the hand-written harness lacks: sandboxes, scale, a viewer, resume, parallelism control, benchmarks, team dashboards. Adopt a framework for those triggers. Keep your own while the task set is small and you are still learning what the measures mean.
- What Inspect gives, from its own docs: epochs and reducers including `pass_at_{k}` and `pass_k_{k}`, adaptive connections that shrink after 429 responses, `fail_on_error` and `retry_on_error`, `eval-retry` for resume, `.eval` logs and a viewer, per-sample Docker sandboxes. Costs: Python 3.11 or later, the Dataset, Solver and Scorer concepts, and an adapter for an agent loop because a custom agent takes and returns an `AgentState`.
- promptfoo (YAML config, CLI, CI/CD, prompts, providers, test cases, assertions) fits prompt or provider comparison. DeepEval (`LLMTestCase`, `GEval`, `assert_test`, pytest) fits teams already writing pytest. Say these are your readings of the pages, not rankings, and that you have not run them.
- What no framework gives: a correct grader, a good task set, and an answer to "is this change real?". You still read transcripts.
- Practical path: keep `run_agent` as the single door so a framework can wrap it, run the same tasks in both for a week, compare numbers, and list differences before switching.
- Honest gaps: the lesson did not open the products' own pages for Braintrust, LangSmith, Langfuse, Harbor or Phoenix, and did not verify Ragas details.

**A common weak answer**

"Use the most popular one." No triggers, no costs, no comparison step, and no mention of what the framework does not solve.
