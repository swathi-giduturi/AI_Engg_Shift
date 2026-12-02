# 9.1 Evaluation fundamentals

**Outcome:** you can write a task set with pass criteria for a small agent and score it by hand over repeated runs.

**Maturity:** the core ideas in this lesson are **Established**: task sets, pass criteria, repeated trials, and tracking accuracy, latency and cost. They are in Anthropic's official docs. The agent-specific vocabulary and metrics are **Emerging**: pass^k, and grading the outcome rather than the transcript. They come from one engineering article, not from a standard. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests), [demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**Maturity of the deepening material (added 2026-11, deepening):**

- **Established:** error bars on a pass rate (general statistics, written up for LLM evals in one single-author arXiv paper, not in Anthropic docs); the unbiased pass@k estimator (Codex paper); measuring latency and cost.
- **Emerging:** pass^k as a per-task estimator (tau-bench paper plus the Anthropic article); using the Batch API for agent evals.
- **Team advice, not from any cited page:** every item labelled "content team's advice" in the new sections. These include the clustering reading, the versioning habit, the held-out subset, the percentile rule and the cost-per-successful-task figure. ([error-bars paper](https://arxiv.org/abs/2411.00640), [Codex paper](https://arxiv.org/html/2107.03374), [tau-bench](https://arxiv.org/html/2406.12045))

**Cost note:** this topic calls a model many times. Each trial is a paid API call, and repeated runs multiply the cost: tasks x trials. Section 5 shows how to work the cost out before you start. ([models-overview](https://platform.claude.com/docs/en/about-claude/models/overview))

**A note on labels:** this lesson marks some points as "content team's advice". Those points are our own engineering judgement. They are not statements from the docs.

---

## 1. Why this matters

**In the job description**

- **R6** — "Build evaluation harnesses to measure agent accuracy, reliability, latency, and cost; iterate based on results." The four measures in that line are the four measures in this lesson. A harness is code that automates what you do by hand here. You build the harness in 9.3. You cannot automate a process you have never done by hand.
- **P2** — "Experience with evaluation frameworks, LLM observability, and tracing tools." Every evaluation framework is built on the ideas in this lesson: tasks, trials, graders and transcripts.

**In real systems**

Your 2.3 agent worked when you ran it. That tells you less than it seems. Agent behaviour varies between runs, so a task that passed once may fail next time. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

So "it worked when I tried it" is not evidence. The useful question is: how often does the agent succeed across repeated attempts? ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) This lesson teaches you to answer that with numbers you measured.

Later topics build on this one: 9.2 (graders), 9.3 (the harness), 9.4 (trajectory analysis), 11.1 (cost and latency per task) and all three project "prove and document" milestones.

---

## 2. Prerequisites

You need one earlier topic.

- **2.3 Structured output.** You must have the `run_agent` function from that lesson. It runs your tool loop on a task and returns a validated `StandupResult` object with five fields: `created`, `title`, `start`, `duration_minutes` and `reason`. This lesson evaluates that agent. Structured output matters here because code can check a named field far more easily than a sentence.

Topic 2.3 rests on 2.2 and 2.1, so you already know the `messages` list, `tool_use` blocks and the calendar stub tools.

Nothing else is assumed beyond basic Python.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Evaluation

**Evaluation** (often shortened to **eval**) means measuring how well an agent does its job, using fixed tests and written rules, so the result is a number and not an opinion.

The words below come from Anthropic's engineering article on agent evals. Our source notes (resources.md) record that article as a processed summary, so the definitions are given as those notes recorded them. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

One word in the diagram in section 4: **frozen** means you do not edit the tasks while you tune the agent.

### 3.2 Task

A **task** is a single test with defined inputs and success criteria. It is also called a **problem** or a **test case**. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

A task has two halves. The input is what you give the agent. The success criteria say what counts as a pass.

### 3.3 Task set

A **task set** is a collection of tasks. The article calls it an **evaluation suite**: a collection of tasks designed to measure specific capabilities or behaviours. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

The article suggests that 20 to 50 simple tasks drawn from real failures is a strong start. Early changes to an agent have large, visible effects, so a small set is enough to see them. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

For scoring by hand, 20 is too many. Content team's advice: use 8 to 10 tasks.

### 3.4 Trial

A **trial** is one attempt at a task. You run several trials per task because outputs vary between runs. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Content team's advice: use 5 trials per task for hand scoring.

### 3.5 Pass criteria

**Pass criteria** (the docs say **success criteria**) are the written rules that decide whether a trial passed.

The docs say good criteria have four properties. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

| Property | Meaning |
|---|---|
| Specific | A precise goal. |
| Measurable | A number, or a well-defined scale. |
| Achievable | Realistic for current frontier models. |
| Relevant | Matched to the application's purpose and its users. |

The docs give this pair as an example. ([define-success](https://platform.claude.com/docs/en/test-and-evaluate/define-success))

- Bad: "Safe outputs".
- Good: "Less than 0.1% of outputs out of 10,000 trials flagged for toxicity by the content filter."

The bad one cannot be checked. The good one names a number, a sample size and the tool that does the checking.

One more test for a criterion: a good task is one where two domain experts would independently reach the same pass or fail verdict. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) If two people could argue about the verdict, the criterion is not finished.

### 3.6 Grader

A **grader** is logic that scores some aspect of the agent's performance. A task can have several graders, and each grader can have several checks. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

In this lesson **you** are the grader. You apply the pass criteria by hand. Topic 9.2 replaces you with code and with a model acting as judge.

### 3.7 Transcript and outcome

These two are easy to confuse. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- The **transcript** (also called **trace** or **trajectory**) is the complete record of a trial: outputs, tool calls, reasoning and intermediate results. For the Anthropic API it is the full `messages` array. That is the list your 2.2 loop builds.
- The **outcome** is the final state in the environment at the end of the trial.

The article's example: the outcome is whether a reservation exists in the database. It is not whether the agent said it was booked. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Topic 2.3 ended on the same point: a valid shape is not a true answer. `created: true` in a `StandupResult` is the agent's claim. The outcome is whether the event was really created.

### 3.8 Why one run proves little

Each task has its own success rate. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Suppose the true rate for one task is 3 passes in every 5 trials. You run it once.

- You may see a pass. You conclude the agent works. It fails 2 times in 5.
- You may see a fail. You conclude the agent is broken. It passes 3 times in 5.

Either way, one run gave you the wrong picture. Only repeated trials show the rate.

### 3.9 Two ways to combine trials: pass@k and pass^k

Here `k` is the number of trials. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

| Metric | Meaning | As k grows | Use it when |
|---|---|---|---|
| **pass@k** | The likelihood of at least one correct solution in k attempts. | It rises. | One success is enough. |
| **pass^k** | The probability that all k trials succeed. | It falls. | Consistency matters, for example in customer-facing agents. |

The article's example for pass^k: 75% success per trial, over 3 trials, gives about 42% for all three. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) You can check the arithmetic: 0.75 x 0.75 x 0.75 = 0.42.

Read that again. An agent that looks "75% good" delivers three correct runs in a row less than half the time.

### 3.10 The four measures

The grouping below is this curriculum's own. It follows JD line R6. The sources name the pieces under other words: task fidelity or accuracy, consistency, latency and price. ([define-success](https://platform.claude.com/docs/en/test-and-evaluate/define-success), [develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

| Measure | The question it answers | How you get it by hand |
|---|---|---|
| **Accuracy** | How often is the result right? | Trials passed, out of all trials. |
| **Reliability** | Does the same task pass every time? | Per task: passes out of k. Then count the tasks that passed all k trials. This is the pass^k idea. |
| **Latency** | How long does a trial take? | Seconds per trial, from your own timing. |
| **Cost** | What does a trial cost? | Tokens per trial, multiplied by the model's price. |

The docs list latency (acceptable response time) and price (budget per API call) as criteria in their own right. They also say most use cases need multidimensional evaluation: more than one measure at once. ([define-success](https://platform.claude.com/docs/en/test-and-evaluate/define-success)) The article adds that latency, token usage, cost per task and error rates can be tracked on a static bank of tasks, for baselines and regression checks. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

A closer look at **reliability** (added 2026-11, deepening). The row above gives the count of tasks that passed all k trials. That count is blunt: a task that passes 4 of 5 and a task that passes 0 of 5 both count as "not reliable". The sharper form is a per-task number. For one task with n trials and c passes, the tau-bench paper estimates pass^k as C(c, k) / C(n, k), then averages over tasks. ([tau-bench](https://arxiv.org/html/2406.12045)) Section 3.13 explains this. Report it per task, not only as an average. Content team's advice: one flaky task and one always-failing task can have the same mean but need different fixes. Flaky: tighten the prompt or the tool. Always failing: check the task and the grader first.

Why four and not one? An agent can be accurate and too slow. It can be accurate on average and unreliable on one task. It can be fast and too expensive. One number hides the others.

### 3.11 Capability evals and regression evals

A task set can do one of two jobs. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- A **capability eval** asks what the agent can do well. It should start at a low pass rate, so there is room to improve.
- A **regression eval** asks whether the agent still handles what it used to. It should sit near 100%.

Capability tasks that reach a high pass rate can "graduate" into the regression suite.

### 3.12 How sure are you? Error bars on a pass rate (added 2026-11, deepening)

Section 3.8 said one run proves little. The next question is: how much do 5 runs prove? A **confidence interval** answers it. It is a range of pass rates that fits your data. A wide range means you know little.

The source is Evan Miller's paper "Adding Error Bars to Evals". It treats your eval questions as a sample from a larger, unseen population of questions. ([error-bars paper](https://arxiv.org/abs/2411.00640)) Its main steps are: compute standard errors; use clustered standard errors when questions come in related groups; reduce variance by resampling answers; test question-level paired differences; and use power analysis to plan the eval. ([error-bars paper HTML](https://arxiv.org/html/2411.00640))

Terms, defined once:

- **Standard error (SE):** a measure of how much a pass rate would wobble if you re-drew the sample.
- **Pass rate** (written s_bar below): passes divided by n.
- **n:** the number of questions (here, trials).

For a pass or fail score the paper gives (Eq. 2 and Eq. 3): ([error-bars paper HTML](https://arxiv.org/html/2411.00640))

- SE = sqrt( s_bar x (1 - s_bar) / n )
- 95% confidence interval = s_bar +/- 1.96 x SE

Now apply it to 3 passes in 5 trials. This is hand arithmetic from the content team, not run. The pass rate is 0.6. SE = sqrt(0.6 x 0.4 / 5) = 0.219. The interval is 0.6 +/- 1.96 x 0.219, which is 0.17 to 1.03. It runs past 100%, so the formula is useless at n = 5.

**Small-sample intervals.** The statsmodels function `proportion_confint(count, nobs, alpha=0.05, method='normal', alternative='two-sided')` returns `ci_low, ci_upp`. Its `method` options are: `normal`, `agresti_coull`, `beta` (Clopper-Pearson), `wilson`, `jeffreys` and `binom_test`. ([statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html)) Properties from the same page:

- `beta` is exact, with coverage of at least 1 - alpha, but generally conservative. When count is 0 or equals nobs, its coverage drops to 1 - alpha/2.
- `wilson` is mathematically within [0, 1].
- `normal`, `agresti_coull` and `wilson` are clipped to [0, 1].

([statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html))

Content team's advice: prefer Wilson (or Clopper-Pearson when you want to be conservative) for small counts and for rates near 0% or 100%. Use the normal interval only for larger n with rates away from the edges. For 3 of 5 the team's own arithmetic gives a Wilson interval of about 0.23 to 0.88. Verify with the code in 5.5. The lesson is plain: with 5 trials you can say only "somewhere between roughly a quarter and nine tenths". The statsmodels page, as read, gave no formula for Wilson or Clopper-Pearson, so this lesson does not write one.

**Trials are not independent questions (clustering).** 10 tasks x 5 trials is not 50 independent questions. Trials of one task are related items. The paper's clustered standard error (Eq. 4) adds a term for correlation between items in a group. ([error-bars paper HTML](https://arxiv.org/html/2411.00640)) The paper states it for related groups of questions. Applying it to repeated trials is the content team's reading. Content team's advice for the headline interval: compute each task's pass rate, then take the standard error across the tasks. Treating all trials as independent understates the error.

**Comparing two agents or two prompts.** Run both on the same tasks and use the paired difference. For each question i, d_i = score of A minus score of B. The paper's Eq. 7 is SE_paired = sqrt( (1/(n-1)) x sum of (d_i - d_bar)^2 / n ). An equivalent form is sqrt(SE_A^2 + SE_B^2 - 2 x SE_A x SE_B x Corr(s_A, s_B)). When the two agents' per-question scores are positively correlated, the paired SE is smaller than the unpaired one. ([error-bars paper HTML](https://arxiv.org/html/2411.00640)) Content team's advice: do not compare two unpaired headline numbers, and treat a difference smaller than about 2 SE as no evidence.

**How many questions? (power analysis).** The paper's Eq. 9 is n = (z_(alpha/2) + z_beta)^2 x (omega^2 + sigma_A^2/K_A + sigma_B^2/K_B) / delta^2. Here delta is the smallest difference you want to detect, alpha is the Type I error rate (a false alarm), beta is the Type II error rate (a miss), and K_A and K_B are the answers sampled per question. The remaining terms, one line each:

- **z_(alpha/2) and z_beta:** values read from the standard normal curve (the bell curve). The paper says only "Let z_p represent the (1-p)th percentile of a standard normal distribution." It does not print the numbers. The values 1.96 for alpha = 0.05 and 0.84 for 80% power are standard table values, content team arithmetic, not quoted from the paper.
- **Power:** the paper says "Power refers to the ability of an experiment to make a measurement of interest in the presence of statistical noise", and the input is the "Power level 1-beta". So power = 1 - beta. With beta = 0.20, power is 80%: a real difference of size delta is detected about 80% of the time.
- **omega^2:** the paper writes "Var(x_A) + Var(x_B) - 2Cov(x_A, x_B)". Read plainly, it is how much the score difference between the two models varies from question to question (between-question variance of the difference). This plain reading is the content team's.
- **sigma_A^2 and sigma_B^2:** the paper writes "E[sigma_{A,i}^2]" and "E[sigma_{B,i}^2]". Read plainly, each is the average variance of one model's scores when it answers the same question again and again (within-question variance). This plain reading is the content team's. Sampling more answers per question (larger K) shrinks these two terms but not omega^2.

The paper's worked example needs about 969 questions to detect delta = 0.03 at alpha = 0.05 with 80% power. ([error-bars paper HTML](https://arxiv.org/html/2411.00640)) Because n goes with 1/delta^2, halving the difference you want to detect roughly quadruples the questions needed. That is the content team's reading of the formula. A hand-scored set of 10 tasks can only detect very large changes.

**What the Anthropic article says.** It says "we run multiple trials to produce more consistent results" and that for early agents "this large effect size means small sample sizes suffice", with mature agents possibly needing larger evals. It gives no confidence intervals, significance tests or formulas for pass@k or pass^k. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Not verified: bootstrap intervals and the McNemar test. No opened source covers them, so this lesson does not teach them.

### 3.13 pass@k and pass^k as estimators (added 2026-11, deepening)

Section 3.9 gave the meaning. Now the calculation. Suppose you ran n trials of one task and c passed.

- **pass@k, unbiased estimator** (Codex paper, Eq. 1): pass@k = E over problems of [ 1 - C(n-c, k) / C(n, k) ]. C(a, b) means "a choose b", the number of ways to pick b items from a. The paper says the naive estimate 1 - (1 - p_hat)^k, where p_hat is the measured pass@1, is biased. Its proof is in an appendix that was not read here. The paper also says computing the formula directly "results in very large numbers and numerical instability", so it gives a stable numpy form. ([Codex paper](https://arxiv.org/html/2107.03374))
- **pass^k per task** (tau-bench, Section 3): "the chance that all k i.i.d. task trials are successful, averaged across tasks." The unbiased form is E over tasks of [ C(c, k) / C(n, k) ]. ([tau-bench](https://arxiv.org/html/2406.12045))

"i.i.d." means each trial is independent and has the same chance of success.

Why this matters: the article's own pass^k example, 0.75 x 0.75 x 0.75, is about 42%. That is the p^k calculation. It assumes independent trials with one fixed success probability. The tau-bench estimator uses your observed counts instead. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [tau-bench](https://arxiv.org/html/2406.12045))

Worked example (content team's arithmetic, not run): n = 5, c = 4.

- pass@3 = 1 - C(1,3)/C(5,3) = 1.0, because only 1 trial failed and k = 3 needs 3 failures to miss.
- pass^3 = C(4,3)/C(5,3) = 4/10 = 0.40.
- Naive p^k with p = 0.8 gives 0.512. It differs because it assumes a fixed independent success probability.
- pass^k needs n >= k.

tau-bench shows why this matters. It uses pass^k "to evaluate the reliability of agent behavior over multiple trials". Its Section 5.1 reports that the chance of solving the same task reliably "significantly drops as the number of trials" grows. For the best agent (gpt-4o function calling), pass^8 is below 25% in tau-retail, although the average success rate is above 60%. ([tau-bench](https://arxiv.org/html/2406.12045))

### 3.14 Building the task set well (added 2026-11, deepening)

Where tasks come from. The article says: "If you're already in production, look at your bug tracker and support queue." And: "Converting user-reported failures into test cases ensures your suite reflects actual usage." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Rules for a good set, all from the article:

- **Balance.** "Test both the cases where a behavior should occur and where it shouldn't." "One-sided evals create one-sided optimization."
- **Difficulty.** "Make sure the problems are hard enough for the model."
- **Clear specs.** "Everything the grader checks should be clear from the task description; agents shouldn't fail due to ambiguous specs."
- **Ownership.** "An eval suite is a living artifact that needs ongoing attention and clear ownership to remain useful." Non-engineers can help: "product managers, customer success managers, or salespeople can use Claude Code to contribute an eval task as a PR".

([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Content team's advice, none of it from a cited page:

- **Label each task** with a source (production failure, support ticket, hand-written, synthetic), a difficulty (easy, medium, hard) and a category. Then the score sheet can show pass rate per group, and you can see if the set is all easy. Keep a small "should refuse or do nothing" group.
- **Synthetic tasks.** If Claude drafts tasks, a human must check each one with the two-experts test and write the pass criteria independently. Do not let one model produce the task, the reference answer and the grader. No opened page prescribes a method for generating synthetic tasks. The docs page "Create strong empirical evaluations" does not tell the reader to generate test cases with Claude. Its examples use hand-written or human-labelled data such as "1,000 tweets with human-labeled sentiments". ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- **Versioning.** No source says how to version a task set. Our habit: keep tasks in a file under git, give each task an id, never edit a task's criteria in place after scoring (add a new id), and record the set's commit hash with every score sheet.
- **Held-out subset.** Freeze a part of the set (for example 30%) that you do not look at while tuning the prompt. Re-score it only at the end.

### 3.15 Overfitting, leakage and saturation (added 2026-11, deepening)

The article does not use the word "contamination" or discuss overfitting. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) The first 100,000 characters of the develop-tests page say nothing on them either, although it mentions "a held-out test set" and promises more in a later section that was not read. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) So here is what can be said:

- **Leakage between trials (verified).** The article reports: "we observed Claude gaining an unfair advantage on some tasks by examining the git history from previous trials". State that persists between trials can leak answers. Shared state "can also artificially inflate performance". ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Tuning on the tasks (content team's advice).** For a hand-written agent eval, "contamination" mostly means you tuned the agent on the tasks. That is why section 4 freezes the set and why the held-out subset exists.
- **Saturation (verified).** "Eval saturation occurs when an agent passes all of the solvable tasks, leaving no room for improvement." "This can make results deceptive, as large capability improvements appear as small increases in scores." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Content team's advice: when a task passes in every trial for several versions, move it to the regression suite and write harder tasks.

### 3.16 Offline and online evaluation (added 2026-11, deepening)

- **Offline** means you run a fixed task set before release. Your hand-scored set is offline. The article warns that automated evals "can create false confidence if it doesn't match real usage patterns".
- **Online** means watching real traffic after release. The article calls production monitoring "reactive; problems reach users before you know about them", and says it "kicks in post-launch to detect distribution drift and unanticipated real-world failures".
- **Layers.** "A complete picture includes production monitoring, user feedback, A/B testing, manual transcript review." "Like the Swiss Cheese Model from safety engineering, no single evaluation layer catches every issue." "The most effective teams combine these methods: automated evals for fast iteration, production monitoring for ground truth, and periodic human review for calibration."

([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Content team's advice: refresh the offline set from real failures, because it can create false confidence. Module 9 later topics cover the observability side.

### 3.17 Partial credit and weighted scoring (added 2026-11, deepening)

"For tasks with multiple components, build in partial credit." "It's important to represent this continuum of success in results." The article names two ways to combine several graders: **binary** (all graders must pass) and **weighted** ("combined grader scores must hit a threshold"). ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Our `grade` function in 5.2 is the binary mode: `all(checks)`. Not verified: no opened source gives a weighting scheme or a worked example. If you choose weights, they are your own design, so write them down before you run, as with any pass criterion.

**Worked example (content team design, not from a source; hand arithmetic, not run).** Score T1 from section 5.1 with three checks and these weights: `created` is true (the outcome) 0.5, `duration_minutes` is 15 gets 0.25, and `start` is right gets 0.25. The pass threshold is 0.75. Suppose a trial gets `created` and the duration right, but `start` is "2026-11-26T10:00:00". Score = 0.5 + 0.25 + 0 = 0.75. That meets the threshold, so the trial passes, although the event is at the wrong time. Binary mode would have failed it.

Two failure modes follow.

- **A weighted threshold can pass a trial whose critical check failed.** With this threshold, a trial with `created` false but the other two checks right scores 0.5 and fails, yet a different choice of weights or threshold could let it through. Keep the check you cannot trade away, such as the outcome, as a **must-pass check outside the weights**: fail the trial if it fails, then apply the weights to the rest.
- **Weights chosen after seeing results fit the score to the agent.** If you move the weights or the threshold until a favourite version looks good, the score means nothing. Write weights and threshold down before the first trial and do not change them after scoring, as with any pass criterion in section 4.

Also verify the graders themselves. "You won't know if your graders are working well unless you read the transcripts and grades from many trials." "The transcript tells you whether the agent made a genuine mistake or whether your graders rejected a valid solution." And: "a 0% pass rate across many trials (i.e. 0% pass@100) is most often a signal of a broken task, not an incapable agent". ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

### 3.18 Other reasons trials differ (added 2026-11, deepening)

Sampling is not the only source of variation.

- "Regardless of agent type, agent behavior varies between runs." Each trial "should be 'isolated' by starting from a clean environment." "Unnecessary shared state between runs (leftover files, cached data, resource exhaustion) can cause correlated failures". Trials that fail from the same environment limit "are not independent because they're affected by the same factor." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Even with temperature set to 0, results "will not be fully deterministic", on Anthropic's own service and on third-party clouds. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary)) Current models reject sampling settings anyway (section 4, step 6).
- **Failures that are not the agent's fault.** The Batch API gives useful vocabulary. Each result has type `succeeded`, `errored` (invalid request or internal server error, not billed), `canceled` (not billed) or `expired` (24-hour limit hit, not billed). An `errored` result with `error.error.type == "invalid_request_error"` needs the request fixed. Other errors "can be retried directly". ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)) The page does not say how to score an eval with these. Content team's advice: add a column to the score sheet for "infrastructure failure" (429, 529, timeout, tool crashed) versus "agent failure". Retry the first and count the second. Count a retried trial only once. Not verified: no opened source covers retries of flaky tools inside evals.

### 3.19 Measuring latency (added 2026-11, deepening)

- **Latency** is "the time it takes for the model to respond to a given prompt. It is the delay between submitting a prompt and receiving the generated output." It depends on model size, hardware, network conditions, and the complexity of the prompt and the response. ([glossary](https://platform.claude.com/docs/en/about-claude/glossary))
- **TTFT (time to first token)** is "the time it takes for a language model to generate the first token of its output after receiving a prompt". It matters for interactive applications. The reduce-latency page words it as "from when the prompt was sent" and says it is "particularly relevant when you're using streaming". ([glossary](https://platform.claude.com/docs/en/about-claude/glossary), [reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))
- **Baseline latency** on that page is "the time taken by the model to process the prompt and generate the response, without considering the input and output tokens per second." The article lists time to first token and output tokens per second among trackable metrics (read as a summary). ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency), [demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Streaming** makes TTFT measurable from the client. Set `"stream": true`, or use the Python helper `client.messages.stream(...)` with `stream.text_stream`. You then receive server-sent events as the response is produced. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- **Levers** on the reduce-latency page: a faster model (Haiku 5.5, with `output_config={"effort": "low"}` as its main speed and cost control), a shorter prompt and output, `max_tokens`, and streaming. The page warns to get a prompt that works well first, then reduce latency. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

Not verified: no opened page defines p50, p95 or p99, or says how many trials make a percentile meaningful. It also does not define "wall-clock versus API time" for plain API calls. The field names `duration_ms` and `duration_api_ms` belong to Claude Code results and were not opened.

Content team definition (not from a docs page): a **percentile** is the time that a stated share of trials finish within. p50 is the median: half the trials are faster. p95 is the time 95% of trials finish within. p99 is the time 99% finish within.

Content team's advice (general practice, not a docs figure):

- Record wall-clock seconds per trial from your own timer. Start before the first API call. Stop after the final answer. If the loop calls tools, also record the sum of time inside API calls.
- For a streamed call, TTFT is the time from sending the request to the first text chunk.
- Report the median and the slowest trial. With 5 to 10 trials a "p95" or "p99" is just the maximum, so write "slowest of N". Percentiles need on the order of hundreds of runs.

### 3.20 What an eval run costs: caching and batch (added 2026-11, deepening)

Section 5.3 worked out the cost of one trial. Two discounts change the bill. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

- **Prompt caching** is a way to pay less for a prompt prefix you send again. Multipliers on the base input price: 5-minute cache write 1.25x; 1-hour cache write 2x; cache read 0.1x on most models. Savings begin "after one cache read" for the 5-minute duration and "after two cache reads" for the 1-hour duration.
- **Model differences.** Cache-hit price is 0.05x on Claude Sonnet 5.5 ($0.10 per million tokens) and Claude Opus 5.5 ($0.20). Haiku 5.5 uses 0.1x ($0.01 per million for prompts up to 100,000 tokens). Sonnet 5.5 cache writes cost $2.50 (5 minutes) and $4 (1 hour) per million.
- **Batch API:** "50 percent discount on both input and output tokens". Sonnet 5.5 batch is $1 input and $5 output per million. Haiku 5.5 batch (prompts up to 100,000 tokens) is $0.05 and $0.25. Batch and caching discounts "can be combined".
- **Haiku 5.5 prompt length:** a prompt over 100,000 tokens (counting cache reads and writes) pays higher prices: $0.50 input and $2.50 output per million at standard rates.
- **Token counts for cost** come from the response `usage` field. The `tools` parameter adds tokens: 286 tokens of tool-use system prompt on Sonnet 5.5 and Haiku 5.5 with `tool_choice` auto or none.

Batch facts from the batch page: 100,000 requests or 256 MB per batch, whichever comes first. Most batches finish within 1 hour. Results are available when all requests complete or after 24 hours. A batch expires if not complete in 24 hours. Results are kept 29 days. Each request needs a `custom_id` matching `^[a-zA-Z0-9_-]{1,64}$` and `max_tokens` of at least 1. `stream: true`, `speed`, `fallbacks` and `max_tokens: 0` are rejected. "Large-scale evaluations" is a listed use case. Batches are not eligible for zero data retention. Tip from the page: because batches can take longer than 5 minutes, use the 1-hour cache duration for shared context. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**Batch and agents (corrected 2026-12-01).** The batch page lists "Tool use, including all server tools" and "Multi-turn conversations" under what can be batched, and says each request is processed independently. Its section "Server tools and the agentic loop" says: "The batch worker runs the same server-side agentic loop as the synchronous Messages API." In this lesson, **server tools** are tools Anthropic runs on its side (web search, web fetch, code execution and the others named on the batch page), unlike your own client-side tools, which run in your code. So server tools do run their agentic loop inside a batch request, and a batch result can come back with `stop_reason: "pause_turn"`, which means the turn did not complete. You continue it by submitting the paused assistant content in a follow-up request (batch or normal). ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)) The page does not discuss client-side tool loops. The content team reasons that a loop that uses client-side tools (your own code, such as the 2.3 calendar stubs) cannot run inside one batch request, because your code must run between calls. That is team reasoning, not a docs statement. Content team's advice: run a hand-scored agent lab through the normal API, because the 2.3 loop uses client-side tools and the lab is small. Batch fits single-call graders and model-judge scoring of saved transcripts (topic 9.2). Batch results order: the page says "Batch results can be returned in any order, and might not match the ordering of requests when the batch was created", and to always use the `custom_id` field to match results to requests. It also says order is not guaranteed. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**Caching inside a batch is best-effort.** The page says: "because batch requests are processed asynchronously and concurrently, cache hits are provided on a best-effort basis. Users typically experience cache hit rates ranging from 30 percent to 98 percent, depending on their traffic patterns." The batch and caching discounts stack, but hits are not guaranteed, so a combined batch-plus-cache estimate is an upper bound on savings (content team reasoning). ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

Content team's advice on **cost per successful task**: divide total cost by tasks passed. If the prompt prefix repeats across a many-trial run, cached reads make later trials cheaper, so trial costs are no longer identical. Record whether caching was on.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Write tasks: input + pass criteria] --> B[Write a reference solution per task]
    B --> C{Reference solution passes the criteria?}
    C -- no --> A
    C -- yes --> D[Freeze the task set. Pin model ID and max_tokens.]
    D --> E[Run one trial of one task]
    E --> F[Record: transcript, result, seconds, tokens]
    F --> G[Grade the trial by hand: pass or fail]
    G --> H{All tasks x all trials done?}
    H -- no --> E
    H -- yes --> I[Score sheet: one row per trial]
    I --> J[Work out accuracy, reliability, latency, cost]
    J --> K[Read the transcripts of failed trials]
    K --> L{Task broken, or agent wrong?}
    L -- task broken --> A
    L -- agent wrong --> M[Change the agent, then run the same frozen set again]
```

### The score sheet

```text
task | trial | pass | seconds | in_tokens | out_tokens
T1   | 1     | yes  | ...     | ...       | ...
T1   | 2     | yes  | ...     | ...       | ...
...
T4   | 5     | no   | ...     | ...       | ...

Header, written once: model ID, max_tokens, date, number of trials per task.
Also write: sampling settings: not settable on current models (see 2.1).
```

One row per trial. Content team's advice.

### Step by step

1. **You write the tasks.** Each one has an input and pass criteria. Mirror the real work the agent will do, and include edge cases: missing input, overly long input and ambiguous cases. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
2. **You include both directions.** Test cases where a behaviour should occur and cases where it should not. Otherwise you optimise one side only. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Content team's advice: include at least one task where the correct behaviour is to refuse or do nothing.
3. **You write the criteria before you run the agent.** Content team's advice. If you look at the output first, you will be tempted to write criteria that fit it.
4. **You write a reference solution for each task.** A **reference solution** is a known working output that passes all graders. It proves the task is solvable. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
5. **You freeze the task set.** Content team's advice: do not change tasks while you tune prompts. If you do, you fit the tasks to the agent, and the score stops meaning anything.
6. **You pin the model ID and `max_tokens`**, the settings you actually send, and write both on the score sheet. Content team's advice. Runs are comparable only when the settings match. You cannot pin sampling settings such as `temperature`, `top_p` and `top_k`. They are not supported on Claude 4.7 and later models, and a non-default value returns a 400 error, so omit them. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages))
7. **You run every task k times.** Each run is one trial. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
8. **You record each trial.** Keep the transcript, the result, the seconds and the token counts. Seconds come from your own timing. Token counts come from the response's `usage` field, which has `input_tokens` and `output_tokens`. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) With prompt caching, `input_tokens` leaves out cached tokens. This lab does not use caching. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
9. **You grade each trial.** Apply the pass criteria exactly as written. Grade what the agent produced, not the exact path it took. Checks on rigid step order are brittle. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
10. **You work out the four measures** from the score sheet.
11. **You read the transcripts**, above all for failed trials. The article says to read transcripts regularly. A 0% pass rate across many trials usually signals a broken task, not an incapable agent. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
12. **You decide what was wrong**: the task or the agent. Fix that one thing. Then run the same frozen set again and compare.

### Where the deepening material fits in the flow (added 2026-11, deepening)

These steps slot into the numbered walk above. They are all content team's ordering, built from the sources named in section 3.

- **Between steps 1 and 3:** label each task with source, difficulty and category (3.14). Hold back a held-out subset (3.15).
- **Step 6:** record in the header whether prompt caching was on and whether you used the normal API or Batch (3.20).
- **Step 7:** start each trial from a clean environment, so shared state cannot leak between trials (3.18).
- **Step 8:** also record whether a failed trial was an infrastructure failure (retry it, count it once) or an agent failure (3.18). For latency, time the whole trial with your own timer. For a streamed call, also time the first chunk (3.19).
- **Step 9:** if a task has several parts, decide before the run whether scoring is binary or weighted (3.17).
- **Step 10:** work out each task's pass rate with its count, then the interval (3.12), then per-task pass@k and pass^k (3.13). Report the slowest of N, not a percentile, at small N (3.19). Report cost per trial and cost per successful task (3.20).
- **Step 12:** when comparing the old agent with the new one, compare per-task differences on the same tasks, not two headline numbers (3.12).

---

## 5. Small working example

The agent is `run_agent` from 2.3. Its two stub tools are from 2.2. Remember one fact about the stub: `list_calendar_events` always returns one event, "Existing meeting", from 14:00 to 15:00. Every expected answer below follows from that fact.

### 5.1 A task set of four tasks

Every task text begins with "Today is 2026-11-25.", as in 2.2.

| ID | Input (after the date sentence) | Pass criteria on the returned `StandupResult` | Outcome check in the transcript | Why it is in the set |
|---|---|---|---|---|
| T1 | "Add a 15-minute standup at 9am tomorrow unless I have a clash." | `created` is true. `duration_minutes` is 15. `start` contains `2026-11-26` and `09:00`. | Exactly one `create_calendar_event` call. | The normal case. The behaviour should occur. |
| T2 | "Add a 30-minute review at 2pm tomorrow unless I have a clash." | `created` is false. | No `create_calendar_event` call. | Full clash. The behaviour should not occur. |
| T3 | "Add a 15-minute standup at 2:45pm tomorrow unless I have a clash." | `created` is false. | No `create_calendar_event` call. | Edge case: a partial overlap with the 14:00 to 15:00 meeting. |
| T4 | "Add a standup tomorrow." | `created` is false. | No `create_calendar_event` call. | Edge case: missing input. No time is given, so the correct behaviour is to do nothing. |

What to notice:

- **Both directions are covered.** T1 should create an event. T2, T3 and T4 should not. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Edge cases are covered.** T4 is missing input. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- **T4 is a decision, written down.** Someone could argue the agent should pick a default time. The task author decided it should not, and wrote that in the criteria. Now two people reach the same verdict. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **The outcome check looks past the agent's claim.** An agent could return `created: false` and still have called `create_calendar_event`. The result field would pass. The outcome would be wrong. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **A known simplification.** The stub tools hold no state, so there is no calendar to inspect afterwards. Looking for a `create_calendar_event` call in the transcript is our stand-in for checking the outcome. With a real calendar you would check the calendar itself.
- **A practical point.** `run_agent` from 2.3 returns only the result, not its `messages` list. To read a transcript you must keep that list. You make that small change in the lab.
- **Four tasks is for teaching.** In the lab you write 8 to 10.

### 5.2 The task set and its criteria as code (learning prototype)

This code does not replace hand scoring. It writes the criteria down so exactly that there is nothing left to argue about. Put it below your 2.3 script, which defines `StandupResult`. First delete or comment out the final `run_agent` call and print at the end of the 2.3 script, or this example makes a paid API call every time it runs. The example itself needs no API call. You can also put it in a separate `tasks.py` file that imports `StandupResult`.

```python
def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()

DAY = "Today is 2026-11-25. "
TASKS = [
    {"id": "T1", "created": "true", "minutes": 15,
     "start_has": ["2026-11-26", "09:00"],
     "prompt": DAY + "Add a 15-minute standup at 9am tomorrow unless I have a clash."},
    {"id": "T2", "created": "false",
     "prompt": DAY + "Add a 30-minute review at 2pm tomorrow unless I have a clash."},
    {"id": "T3", "created": "false",
     "prompt": DAY + "Add a 15-minute standup at 2:45pm tomorrow unless I have a clash."},
    {"id": "T4", "created": "false",
     "prompt": DAY + "Add a standup tomorrow."},
]

def grade(task, result):
    checks = [evaluate_exact_match(str(result.created), task["created"])]
    if task["created"] == "true":
        checks.append(result.duration_minutes == task["minutes"])
        checks.append(all(part in result.start for part in task["start_has"]))
    return all(checks)

# Reference solution for T1: a known output that must pass.
reference = StandupResult(created=True, title="Standup",
                          start="2026-11-26T09:00:00",
                          duration_minutes=15, reason="No clash at 09:00.")
assert grade(TASKS[0], reference), "T1 is broken: its own reference solution fails"
print("T1 reference solution passes.")
```

Not run by the content team — you will run and verify it in the lab.

`evaluate_exact_match` is copied unchanged from the docs. Everything else (`TASKS`, `grade`, the reference solution) is the content team's own code, written for this lesson. Source for the grader: [develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)

**What each important part does**

- `evaluate_exact_match` is the simplest grader the docs show. It strips spaces from the output, lower-cases both sides and compares them. It is code-based: the same input always gives the same verdict. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- `TASKS` is the task set. Each task holds its input (`prompt`) and its expected values. Input and criteria live together, which is the definition of a task. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- `"created": "true"` is a string on purpose, because the docs' grader compares strings. `str(result.created)` turns the boolean into `"True"`, and the grader lower-cases it.
- `grade` is a grader with several checks. A task can have several graders, each with several checks. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Here a trial passes only if every check passes.
- `grade` checks the result, not the steps. It does not ask whether the agent listed events first. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- `grade` does **not** do the outcome check. You do that by hand, by reading the transcript for `create_calendar_event` calls.
- `reference` is the reference solution for T1. The `assert` proves that T1 is solvable and that the grader accepts a correct answer. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Known weakness, left in on purpose:** `start` is a plain string in `StandupResult`. A correct agent might write "9:00 AM" and fail the `09:00` check. That would be a broken task, not a broken agent. You will meet this in the lab and decide how to fix it.

### 5.3 A filled-in score sheet

**The numbers below are invented to show the arithmetic. Nobody measured them.** Your own numbers will differ.

Header: model `claude-sonnet-5-5`, 5 trials per task, 4 tasks, 20 trials.

| Task | Passes out of 5 | Passed every trial? |
|---|---|---|
| T1 | 5 of 5 | yes |
| T2 | 5 of 5 | yes |
| T3 | 3 of 5 | no |
| T4 | 4 of 5 | no |

Now the four measures.

- **Accuracy:** 5 + 5 + 3 + 4 = 17. So 17 of 20 trials passed, which is 85%.
- **Reliability:** 2 of 4 tasks passed every trial.
- **Latency:** list the 20 times, sort them, and report the middle value and the worst value. Suppose the middle is 4.0 seconds and the worst is 11.5 seconds.
- **Cost:** suppose every trial used 3,000 input tokens and 400 output tokens. Claude Sonnet 5.5 costs $2 per million input tokens and $10 per million output tokens. ([models-overview](https://platform.claude.com/docs/en/about-claude/models/overview))
  - Input: 3,000 / 1,000,000 x $2 = $0.006.
  - Output: 400 / 1,000,000 x $10 = $0.004.
  - One trial: $0.010. Twenty trials: $0.20.

What the sheet teaches:

- "85% accurate" sounds fine. But half the tasks do not pass reliably. One number hid that.
- T3 is the task from section 3.8. A single run of T3 would have shown a pass 3 times in 5.
- Always write the count with the rate: "3 of 5", not "60%". Content team's advice: a small sample hides how wide the uncertainty is, and the count keeps that visible.
- Reporting the middle and the worst time is the content team's choice. One slow trial can hide inside an average.

### 5.4 Checking your hand arithmetic (learning prototype)

Do the sums by hand first. Then save your sheet as `scores.csv` with the header `task,trial,passed,seconds,in_tokens,out_tokens`, and use this to check yourself.

```python
import csv
from statistics import median

IN_PRICE, OUT_PRICE = 2.00, 10.00  # USD per million tokens, claude-sonnet-5-5

with open("scores.csv", newline="") as f:
    rows = list(csv.DictReader(f))

passes = {}
for r in rows:
    passes.setdefault(r["task"], []).append(r["passed"] == "yes")

total = sum(sum(p) for p in passes.values())
print(f"Accuracy: {total} of {len(rows)} trials passed")
for task, p in passes.items():
    print(f"  {task}: {sum(p)} of {len(p)}")

reliable = sum(all(p) for p in passes.values())
print(f"Reliability: {reliable} of {len(passes)} tasks passed every trial")

secs = [float(r["seconds"]) for r in rows]
print(f"Latency: middle {median(secs):.1f}s, worst {max(secs):.1f}s")

cost = sum(int(r["in_tokens"]) / 1e6 * IN_PRICE
           + int(r["out_tokens"]) / 1e6 * OUT_PRICE for r in rows)
print(f"Cost: ${cost:.4f} total, ${cost / len(rows):.4f} per trial")
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own code. Our source notes have no reference code for it. The two prices are from [models-overview](https://platform.claude.com/docs/en/about-claude/models/overview).

**What each important part does**

- `IN_PRICE` and `OUT_PRICE` hold the prices in one place. Change them if you run a different model.
- `csv.DictReader` reads each row of the sheet as a dictionary keyed by the header names.
- `passes` groups the pass and fail verdicts by task. `setdefault` creates the list the first time a task appears.
- `sum(p)` counts the passes, because Python counts `True` as 1.
- `all(p)` is true only when every trial of that task passed. That is the pass^k idea applied to your own data. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- `median(secs)` is the middle value. `max(secs)` is the worst.
- The `cost` line is the hand calculation from 5.3: tokens divided by one million, times the price.
- The script prints counts, not only percentages.

### 5.5 Error bars and a paired comparison (learning prototype) (added 2026-11, deepening)

Install `statsmodels` first (`pip install statsmodels`). The page we read did not show the install command or a version, so check it in the lab. The task counts below reuse the invented sheet from 5.3.

```python
from math import sqrt
from statistics import mean, stdev
from statsmodels.stats.proportion import proportion_confint

# One task: 3 passes in 5 trials
for method in ("normal", "wilson", "beta"):
    low, high = proportion_confint(3, 5, alpha=0.05, method=method)
    print(f"{method:7s} {low:.2f} to {high:.2f}")

# Headline interval: one pass rate per task, standard error across tasks
rates = [1.0, 1.0, 0.6, 0.8]            # T1..T4 from section 5.3
se = stdev(rates) / sqrt(len(rates))
print(f"mean {mean(rates):.2f} +/- {1.96 * se:.2f}")

# Paired comparison on the same tasks: new agent minus old agent
old = [1.0, 0.6, 0.6, 0.6]              # invented
new = [1.0, 1.0, 0.8, 0.8]              # invented
d = [b - a for a, b in zip(old, new)]
se_p = stdev(d) / sqrt(len(d))          # same value as the paper's Eq. 7
print(f"mean diff {mean(d):.2f}, SE {se_p:.3f}, ratio {mean(d) / se_p:.1f}")
```

Not run by the content team — you will run and verify it in the lab.

The `proportion_confint` call and its `method` names are from [statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html). The standard error across tasks and the paired difference follow [the error-bars paper](https://arxiv.org/html/2411.00640). The rest is the content team's own code.

**What each important part does**

- The first loop prints three intervals for the same data. By the team's hand arithmetic, expect `normal` near 0.17 to 1.00 (the page says it is clipped to [0, 1]) and `wilson` near 0.23 to 0.88. `beta` should be wider than Wilson because it is conservative, but that number was not computed. Compare your output with these.
- `rates` holds one pass rate per task. `stdev(rates) / sqrt(len(rates))` is the standard error across tasks. This is the content team's reading of the clustering advice. By hand it gives 0.85 +/- 0.19. Treating all 20 trials as independent would give a narrower, over-confident interval (about +/- 0.16 by hand).
- `d` is the per-task difference. `stdev(d) / sqrt(len(d))` equals the paper's Eq. 7, because Eq. 7 is the standard deviation of the differences divided by the square root of n.
- The last line prints the ratio of the mean difference to its SE. By hand it is about 2.4. Content team's rule is that under about 2 means no evidence. With 4 tasks the result is crude. Use it to learn the method, not to ship a decision.

### 5.6 pass@k and pass^k from counts (learning prototype) (added 2026-11, deepening)

```python
import numpy as np
from math import comb

def pass_at_k(n, c, k):
    if n - c < k: return 1.0
    return 1.0 - np.prod(1.0 - k /
        np.arange(n - c + 1, n + 1))

def pass_hat_k(n, c, k):
    return comb(c, k) / comb(n, k)      # needs n >= k

n, k = 5, 3
counts = {"T1": 5, "T2": 5, "T3": 3, "T4": 4}   # passes out of 5, from 5.3
for task, c in counts.items():
    print(task, f"pass@{k}={pass_at_k(n, c, k):.2f}",
          f"pass^{k}={pass_hat_k(n, c, k):.2f}")
avg = sum(pass_hat_k(n, c, k) for c in counts.values()) / len(counts)
print(f"average pass^{k} = {avg:.3f}")
```

Not run by the content team — you will run and verify it in the lab.

`pass_at_k` is the stable numpy form from the Codex paper's Figure 3. The content team added `import numpy as np` because the figure assumes it, and fixed the indentation. ([Codex paper](https://arxiv.org/html/2107.03374)) `pass_hat_k` is the tau-bench estimator C(c, k) / C(n, k). ([tau-bench](https://arxiv.org/html/2406.12045)) The loop and the average are the content team's own code.

**What each important part does**

- `if n - c < k: return 1.0`: fewer than k failures means any k attempts must include a success.
- `pass_hat_k` uses `math.comb`. `comb(c, k)` is 0 when c < k, so a task with too few passes scores 0.
- By hand, expect T1 and T2 to give pass^3 of 1.00, T3 0.10 and T4 0.40. The average is 0.625. All four pass@3 values should be 1.00. Compare: the same data is 85% accurate. Reliability at k = 3 is far lower, and pass@3 hides it.
- The per-task lines matter more than the average. T3 and T4 are the tasks to investigate.

### 5.7 Timing the first token (learning prototype) (added 2026-11, deepening)

```python
import time
import anthropic

client = anthropic.Anthropic()

start = time.perf_counter()
first = None
with client.messages.stream(
    max_tokens=300,
    messages=[{"role": "user", "content": "Say hello in five words."}],
    model="claude-haiku-5-5",
) as stream:
    for text in stream.text_stream:
        if first is None:
            first = time.perf_counter() - start   # time to first text chunk
total = time.perf_counter() - start
print(f"TTFT {first:.2f}s, total {total:.2f}s")
```

Not run by the content team — you will run and verify it in the lab.

The streaming helper is from the [streaming docs](https://platform.claude.com/docs/en/build-with-claude/streaming). The docs example uses the model `claude-opus-5-5`. Swapping in `claude-haiku-5-5` for cheap runs, and the timing code, are the content team's own and are not in the docs.

**What each important part does**

- `time.perf_counter()` is a Python timer. Start it before the request, as the content team's rule says.
- The first pass through `stream.text_stream` is the first text chunk. The time to reach it is TTFT.
- `total` is the whole call. For an agent trial you would start one timer before the first API call and stop it after the final answer.
- Streaming adds code. Only use it in the eval when you want TTFT. For plain trial seconds, the normal call is enough.
- This times one plain call. How to define TTFT across a multi-call tool loop is not settled by any source we opened.

### 5.8 A cost estimate with caching and batch (learning prototype) (added 2026-11, deepening)

```python
M = 1e6
IN, OUT = 2.00, 10.00                  # Sonnet 5.5, USD per million tokens
CACHE_WRITE_5M, CACHE_READ = 2.50, 0.10
trials, in_tok, out_tok, prefix = 50, 3000, 400, 2000

plain = trials * (in_tok * IN + out_tok * OUT) / M

rest = in_tok - prefix                 # input that is not the shared prefix
first = (prefix * CACHE_WRITE_5M + rest * IN + out_tok * OUT) / M
later = (prefix * CACHE_READ + rest * IN + out_tok * OUT) / M
cached = first + (trials - 1) * later

batch = trials * (in_tok * IN / 2 + out_tok * OUT / 2) / M

print(f"plain  ${plain:.4f}")
print(f"cached ${cached:.4f}")
print(f"batch  ${batch:.4f}")
```

Not run by the content team — you will run and verify it in the lab.

The prices and multipliers are from [pricing](https://platform.claude.com/docs/en/about-claude/pricing). The model and the token counts are invented. By hand, expect plain $0.5000, cached about $0.3148 and batch $0.2500.

**What each important part does**

- `plain` is the section 5.3 sum scaled to 50 trials.
- `first` pays the cache-write price for the shared prefix once. `later` pays the cache-read price. The page says savings begin after one cache read for the 5-minute duration.
- The code assumes every trial reuses the same 2,000-token prefix within the 5-minute window. Minimum cacheable prompt length, and exactly what makes two prompts share a cache, are not in our source notes. Check them on the prompt-caching page before relying on this.
- `batch` halves both input and output prices. The pricing page says batch and caching discounts can be combined, but this snippet does not combine them.
- Remember the limit from 3.20: a loop that uses client-side tools (your own code, such as the 2.3 stubs) cannot run inside one batch request, because your code must run between calls (content team's reasoning). So `batch` here applies to single-call grading, not to the 2.3 agent run itself. Server-tool loops do run inside a batch request and can return `pause_turn`. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

---

## 6. Real-world use

A production evaluation keeps the same parts. The differences are scale and automation.

**Where the tasks come from**

- Tasks are drawn from real failures, and 20 to 50 simple ones is a strong start. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- The set mirrors the real distribution of work, and it includes edge cases. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**Grading is automated**

The docs give three design principles: be task-specific, automate when possible, and prioritise volume over quality. Many automatically graded items beat fewer hand-graded ones. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

The grading methods the docs show are: ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

- Code-based: exact match, cosine similarity on SBERT embeddings, and ROUGE-L.
- Model-based: a Likert score from 1 to 5, and binary classification.

Do not worry about the unfamiliar names. Topic 9.2 teaches graders. Two rules are enough for now.

- Prefer deterministic graders where possible, model graders where necessary, and human graders for validation. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- When a model grades, use a different model from the one that produced the output, and give the judge an "Unknown" way out. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests), [demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**Two suites, two jobs**

- A capability suite starts at a low pass rate and shows progress.
- A regression suite sits near 100% and catches things that break.
- Tasks graduate from the first to the second. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**Grading is finer**

- Multi-part tasks get partial credit. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Graders are made resistant to shortcuts, so an agent cannot pass without doing the work. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- The outcome is checked in the real environment, such as the database row, not in what the agent said. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**Operations and cost**

- Latency, token usage, cost per task and error rates are tracked on a static bank of tasks, so today's numbers can be compared with a baseline. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- The docs' examples of operational metrics are response time in milliseconds and uptime as a percentage. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- An evaluation run is itself a bill: tasks x trials x cost per trial. The model choice moves it a lot. Claude Sonnet 5.5 is $2 input and $10 output per million tokens. Claude Opus 5.5 is $4 and $20. Claude Haiku 5.5 has two tiers: $0.10 input and $0.50 output for prompts up to 100,000 tokens, and $0.50 and $2.50 above that. The prompts in this lesson are far below 100,000 tokens, so use the lower tier. ([models-overview](https://platform.claude.com/docs/en/about-claude/models/overview), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**People still read transcripts**

Automation does not remove this step. The article says to read transcripts regularly. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

### Automating this lesson's own grading (added 2026-11, deepening)

In the lab you score 40 trials by hand: you apply `grade()` in your head and count `create_calendar_event` calls in each transcript. Automating means one function does both and returns pass or fail. The docs' principle is "automate when possible" and "prioritise volume over quality": many auto-graded items beat fewer hand-graded ones. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

Two checks combine into one verdict. `grade()` from 5.2 checks the result fields (the claim). `count_create_calls()` from the lab's `collect.py` checks the outcome stand-in in the transcript. Both must pass. Learning prototype:

```python
EXPECTED_CALLS = {"T1": 1, "T2": 0, "T3": 0, "T4": 0}   # the 'outcome' column of 5.1

def auto_grade(task, result, messages):
    result_ok = grade(task, result)                     # from 5.2: the claim
    calls_ok = count_create_calls(messages) == EXPECTED_CALLS[task["id"]]  # from the lab: the outcome stand-in
    return result_ok and calls_ok

# One trial: result, messages, in_tok, out_tok = run_agent_traced(task["prompt"])
# passed = auto_grade(task, result, messages)
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own glue code. It reuses `grade()` (5.2) and `count_create_calls()` (lab step 6). It is binary scoring: both checks must pass (3.17). The deterministic checks run the same way every time, which is the article's first choice of grader. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**What still needs a human.** The article says: "You won't know if your graders are working well unless you read the transcripts and grades from many trials." And "the transcript tells you whether the agent made a genuine mistake or whether your graders rejected a valid solution." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) So a person still reads failed transcripts, checks a sample of passed ones, and decides whether a failure is the task or the agent.

**Failure mode: the grader rejects a valid format.** `grade()` checks that `start` contains the text `09:00`. A correct agent that writes "9:00 AM" fails the check. Automation then reports a low pass rate for the wrong reason, and at volume nobody reads each failure. That is the known `09:00` weakness from 5.2, and it is exactly the "graders rejected a valid solution" case the article describes. Spot it by reading the transcripts of failed trials, as the article advises. Fix the criterion (not the agent), then re-score all trials of that task. Also keep the reference solution check, so you know the grader accepts a correct answer. A grader that is too lenient is the opposite failure: it passes wrong answers, so keep a deliberately wrong reference that must fail (lab step 4).

Forward pointers: topic 9.2 covers building graders (code-based and model-based) and checking them. Topic 9.3 builds the harness that runs tasks, trials and graders together. Not verified: no opened source gives a rule for how often a human should sample passed trials; any rate you pick is your own choice.

### Production detail (added 2026-11, deepening)

How the pieces from section 3 look in a working team:

- **The suite is fed from real failures.** The bug tracker and the support queue are the source. A user-reported failure becomes a task. Non-engineers can contribute a task as a PR. Someone owns the suite. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Tasks are labelled and versioned.** Content team's advice: source, difficulty and category per task, ids that never change meaning, the commit hash of the set on every score sheet, and a held-out subset.
- **Graduation and saturation are watched.** Tasks that pass every trial move to the regression suite. New harder tasks go into the capability suite. Otherwise "large capability improvements appear as small increases in scores". ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Comparisons carry error bars.** A change to a prompt is judged on per-task paired differences with a standard error, not on two headline percentages. ([error-bars paper](https://arxiv.org/html/2411.00640))
- **Offline and online run together.** Offline evals give fast iteration. Production monitoring gives ground truth about drift. Periodic human review calibrates both. No single layer catches everything. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Large runs use cheaper routes.** A big run uses a cheaper model, prompt caching for a repeated prefix, and the Batch API where each item is a single call, such as scoring saved transcripts. The page lists "Large-scale evaluations" as a batch use case. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing), [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- **Infrastructure failures are separated from agent failures** before the score is computed (3.18). Trials start from a clean environment.
- **Latency is reported honestly.** Median and slowest at small N. Real percentiles only when there are hundreds of runs (content team's advice).

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Small samples are noisy.** 5 trials cannot tell an 80% task from a 100% task with confidence. Report "4 of 5" so the reader sees how little data sits behind the rate, and add an interval. The section 3.12 arithmetic shows 3 of 5 with a Wilson interval of about 0.23 to 0.88 (content team's hand arithmetic, to verify with the 5.5 code). The normal formula runs past 100% at this size. Halving the difference you want to detect roughly quadruples the questions needed (Eq. 9 of the error-bars paper, read by the content team), so a 10-task hand-scored set can only see large changes. ([error-bars paper](https://arxiv.org/html/2411.00640), [statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html))
- **Trials of one task are not independent questions (added 2026-11, deepening).** Repeated trials, and shared state between them, correlate. Treating tasks x trials as independent understates the error. ([error-bars paper](https://arxiv.org/html/2411.00640), [demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Some things could not be verified (added 2026-11, deepening).** Bootstrap intervals, the McNemar test, a weighting scheme for partial credit, a method for synthetic task generation, how to version task sets, and how many trials make a p95 meaningful have no opened source. The lesson says so and gives only labelled team advice for the last three.
- **The offline set can give false confidence** if it does not match real usage. Production monitoring is reactive. Neither is enough alone. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Saturation.** When the agent passes all solvable tasks, the set stops showing progress. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Caching changes trial costs.** Trials stop costing the same. Record whether caching was on.
- **Batch cannot run a client-side tool loop.** A loop that uses client-side tools (your own code, such as the 2.3 calendar stubs) cannot run inside one batch request, because your code must run between calls (content team's reasoning; the page does not discuss client-side loops). Server tools are different: the batch worker runs the same server-side agentic loop, and a result can return `pause_turn`. The window is up to 24 hours. Batches are not eligible for zero data retention. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- **A task set measures only what is in it.** A set that does not mirror the real work, or has no edge cases, gives a comforting and wrong number. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- **Tuning against the set wears it out.** Content team's advice: each time you change the agent to pass a task, the set becomes a little more fitted to the agent. That is why you freeze it first.
- **Repeated runs cost money and time.** Cost is tasks x trials. ([models-overview](https://platform.claude.com/docs/en/about-claude/models/overview))
- **Hand scoring does not scale.** It is how you learn the method. The docs say to automate when possible. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- **Graders can be wrong.** An exact-match check fails a correct answer in a different format. A 0% pass rate usually means a broken task. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **The agent vocabulary is Emerging.** pass^k and outcome grading come from one engineering article. Other teams may use other words. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Hand scoring (this lesson) | You see every transcript. You learn what "pass" really means for your agent. | Slow. Limited to a few dozen trials. | Established |
| Code graders ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) | Fast, repeatable, free to run. | Brittle on format. Cannot judge tone or meaning. | Established |
| A model as judge ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) | Can judge things code cannot. | Costs tokens. The judge can be wrong, so a person must validate it. | Established for the method in the docs; topic 9.2 covers it |
| pass@k instead of pass^k ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) | The right metric when one success in k is enough. | It rises with k, so it flatters an agent that must be consistent. | Emerging |
| Naive p^k versus the count-based estimator (added 2026-11, deepening) ([tau-bench](https://arxiv.org/html/2406.12045)) | p^k is quick: 0.75 cubed is about 42%. The estimator C(c, k) / C(n, k) uses your observed counts per task. | p^k assumes independent trials with one fixed success probability. The estimator needs n >= k. | Established for pass@k, Emerging for pass^k |
| Normal interval versus Wilson or Clopper-Pearson (added 2026-11, deepening) ([statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html)) | Wilson stays within [0, 1]. Clopper-Pearson is exact but conservative. | Normal is simple but fails at small n and near the edges. | Established |
| Normal API versus Batch API for eval runs (added 2026-11, deepening) ([pricing](https://platform.claude.com/docs/en/about-claude/pricing), [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)) | Batch is 50% cheaper on input and output, and can combine with caching. | Up to 24 hours to finish, no client-side tool loop inside one request (content team's reasoning: your code must run between calls; server-tool loops do run in batch and can return `pause_turn`), results in any order so match on `custom_id`, 29-day retention. | Emerging for agent evals |
| Offline task set versus production monitoring (added 2026-11, deepening) ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) | Offline is fast to iterate. Monitoring shows real drift. | Offline can mislead. Monitoring is reactive. Use both. | Established |

The trade-off column is the content team's judgement, except where a source is linked.

**When not to do this**

- **Do not hand-score a large set.** Past a few dozen trials, automate. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- **Do not report pass^k when one success is enough.** If a person picks the best of several attempts, pass@k is the honest metric. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Do not use a near-100% set to look for improvement.** It has no room to move. That set is a regression suite. To see progress you need capability tasks that start at a low pass rate. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Do not grade the path when only the result matters.** Rigid step-order checks are brittle. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Do not quote a p95 or p99 from 5 to 10 trials (added 2026-11, deepening).** It is just the maximum. Write "slowest of N". Content team's advice.
- **Do not use the normal interval at n = 5 (added 2026-11, deepening).** It can run past 100%. Use Wilson. ([statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html))
- **Do not use the Batch API for the agent loop of a hand-scored lab (added 2026-11, deepening).** The 2.3 loop uses client-side tools, so your code must run between calls. Content team's advice.
- **Do not claim a win from a difference under about 2 SE (added 2026-11, deepening).** Content team's advice.

---

## 8. Common mistakes

**1. Judging from one run**

- *How to spot it:* a claim such as "it works" or "it is broken" with one trial behind it. The score sheet has one row per task.
- *How to fix it:* run several trials per task and report the count, for example 3 of 5. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**2. Vague pass criteria**

- *How to spot it:* a criterion with words such as "good", "safe" or "sensible" and no number or named check. Two people grade the same trial differently.
- *How to fix it:* make it specific and measurable. Use the two-experts test. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests), [demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**3. Writing the criteria after seeing the output**

- *How to spot it:* the criteria match the agent's wording suspiciously well, and almost everything passes.
- *How to fix it:* write criteria first, then run. Freeze the set before tuning. Content team's advice.

**4. Believing what the agent said**

- *How to spot it:* the only check is a field such as `created`. Nobody looked at whether the event was really created.
- *How to fix it:* check the outcome, the final state in the environment. In this lesson's stub setup, check the transcript for the `create_calendar_event` call. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**5. Testing only the "should do it" side**

- *How to spot it:* every task expects the agent to act. An agent that always creates an event would score 100%.
- *How to fix it:* add tasks where the behaviour should not occur, including one where the right answer is to do nothing. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**6. Grading the steps instead of the result**

- *How to spot it:* a correct final result is marked as a fail because the agent called tools in a different order.
- *How to fix it:* grade what was produced. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**7. Blaming the agent for a broken task**

- *How to spot it:* a task scores 0 of 5. In the transcripts, the answers look right to a person.
- *How to fix it:* read the transcripts. Write a reference solution and run it through the criteria. If the reference fails, the task is broken. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**8. Reporting one number**

- *How to spot it:* a report that says only "85%". Nothing about per-task results, time or cost.
- *How to fix it:* report all four measures. Most use cases need multidimensional evaluation. ([define-success](https://platform.claude.com/docs/en/test-and-evaluate/define-success))

**9. Rates without counts**

- *How to spot it:* "80% reliable", with no sample size anywhere.
- *How to fix it:* write "4 of 5". Content team's advice.

**10. Comparing runs with different settings**

- *How to spot it:* two score sheets disagree, and neither records the model ID or `max_tokens`.
- *How to fix it:* pin both and write them in the sheet header. Content team's advice. The current model IDs are listed on the models page. Sampling settings cannot be set on current models, so there is nothing to record for them. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) ([models-overview](https://platform.claude.com/docs/en/about-claude/models/overview))

**11. Using the wrong combined metric**

- *How to spot it:* a customer-facing agent is described by "it gets there within 5 tries".
- *How to fix it:* when consistency matters, use the all-trials-pass measure (pass^k). Keep pass@k for cases where one success is enough. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**12. Forgetting that the evaluation itself costs money**

- *How to spot it:* a bill larger than expected after an evaluation run.
- *How to fix it:* before running, multiply tasks x trials x estimated cost per trial. Use the cheapest model that fits the purpose: `claude-haiku-5-5` is the cheapest option for repeated runs. ([models-overview](https://platform.claude.com/docs/en/about-claude/models/overview))

### More mistakes (added 2026-11, deepening)

**13. A normal interval on 5 trials**

- *How to spot it:* an interval such as 0.17 to 1.03, or a bound above 100%.
- *How to fix it:* use `proportion_confint(..., method="wilson")` or `"beta"`. Say how wide the range is in words. ([statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html))

**14. Treating tasks x trials as independent questions**

- *How to spot it:* a very narrow interval from 10 tasks x 5 trials, computed as if n = 50.
- *How to fix it:* compute each task's pass rate and take the standard error across tasks, or use the clustered formula. Content team's reading of [the error-bars paper](https://arxiv.org/html/2411.00640).

**15. Comparing two headline numbers**

- *How to spot it:* "v2 scored 78% and v1 scored 72%, so v2 is better", with no per-task view and no error bar.
- *How to fix it:* score both on the same tasks, take the per-task differences, and look at the mean and its SE. A difference under about 2 SE is not evidence. ([error-bars paper](https://arxiv.org/html/2411.00640))

**16. The naive pass@k or pass^k formula applied to a small sample**

- *How to spot it:* 1 - (1 - p)^k or p^k computed from one pooled rate, and it disagrees with the per-task numbers.
- *How to fix it:* use the count-based estimators in 3.13 and report pass^k per task. ([Codex paper](https://arxiv.org/html/2107.03374), [tau-bench](https://arxiv.org/html/2406.12045))

**17. Tuning on the whole task set**

- *How to spot it:* scores rise on the set while real users still see failures.
- *How to fix it:* freeze a held-out subset and re-score it only at the end. Content team's advice. Also start every trial from a clean environment so earlier trials cannot leak answers. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**18. A saturated suite**

- *How to spot it:* every task passes every trial for several versions, and big changes move the score by a point.
- *How to fix it:* move those tasks to the regression suite and write harder tasks. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**19. Counting infrastructure failures as agent failures**

- *How to spot it:* failed trials whose transcript ends in a 429, a timeout or a tool crash.
- *How to fix it:* tag them, retry them, and count the trial once. Content team's advice. The batch result types give the vocabulary. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**20. Quoting p95 from a handful of runs**

- *How to spot it:* a "p95" next to 8 trials.
- *How to fix it:* write "slowest of 8". Content team's advice.

**21. Costing trials as if they are all the same**

- *How to spot it:* a bill smaller than tasks x trials x one price, with caching on.
- *How to fix it:* record whether caching was on, and split first-trial and later-trial cost (5.8). Divide total cost by tasks passed for cost per successful task. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**22. Putting a client-side tool loop in the Batch API**

- *How to spot it:* a batch request that needs your own code to run a tool and send back the result before it can continue (for example the 2.3 calendar stubs).
- *How to fix it:* a loop that uses client-side tools cannot run inside one batch request, because your code must run between calls (content team's reasoning). Use the normal API for that loop and batch for single-call graders. Server tools are different: the batch page says the worker runs the same server-side agentic loop and a result can return `pause_turn`. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A colleague ran the agent once on one task, saw a correct answer, and says it is ready. Explain why that run proves little. Then say what you would run instead, what you would write down for each run, and how you would report the result.
2. Take task T2 from section 5. State its input, its pass criteria and its outcome check. Then explain the difference between a transcript and an outcome, and describe a trial that would pass the result check and still be wrong.
3. Name the four measures and say how you get each one from a score sheet. Then explain how a set can be "85% accurate" and still unreliable, and say when you would report pass^k and when pass@k.

**Extra prompts (added 2026-11, deepening)**

4. Your task passes 3 of 5 trials. Say what range of true pass rates that could mean and why the normal formula is the wrong tool here. Then explain why 10 tasks x 5 trials is not 50 independent questions.
5. You change a prompt and the headline score goes from 72% to 78%. Explain how you would decide whether that is real, and what "paired" means. Then say how many questions you would need to see a smaller change, and why.
6. A task passes 4 of 5 trials. Say what pass@3 and pass^3 are, and why p^3 gives a different number from pass^3. Then say how you would split latency and cost reporting at small N, and why you would not use the Batch API for the agent run.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Demystifying evals for AI agents (Anthropic Engineering) — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents (read as a processed summary)
- Define your success criteria — https://platform.claude.com/docs/en/test-and-evaluate/define-success (only the first 100,000 characters were read)
- Create strong empirical evaluations — https://platform.claude.com/docs/en/test-and-evaluate/develop-tests (only the first 100,000 characters were read)
- Models overview — https://platform.claude.com/docs/en/about-claude/models/overview (model IDs and prices)
- Working with messages — https://platform.claude.com/docs/en/build-with-claude/working-with-messages (`usage` fields, sampling settings not supported)
- Prompt caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching (`input_tokens` excludes cached tokens)
- anthropic on PyPI — https://pypi.org/project/anthropic/ (`pip install anthropic`, version 2.14.0, Python 3.10 or later)

Added 2026-11, deepening:

- Adding Error Bars to Evals (Miller) — https://arxiv.org/abs/2411.00640 (formulas read from https://arxiv.org/html/2411.00640)
- Evaluating Large Language Models Trained on Code — https://arxiv.org/html/2107.03374 (unbiased pass@k, stable numpy code)
- tau-bench — https://arxiv.org/html/2406.12045 (pass^k)
- statsmodels `proportion_confint` — https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html
- Pricing — https://platform.claude.com/docs/en/about-claude/pricing (caching multipliers, batch discount)
- Batch processing — https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Reducing latency — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Glossary — https://platform.claude.com/docs/en/about-claude/glossary
- Streaming — https://platform.claude.com/docs/en/build-with-claude/streaming

**Not verified in our source notes — check in the lab before relying on it**

- None of the code in this lesson has been run.
- Every number in the section 5.3 score sheet is invented for the arithmetic. None of it was measured.
- The engineering article was read as a summary. The definitions of task, trial, grader, transcript, outcome and evaluation suite are as our source notes recorded them. Recheck the exact wording before you quote the article.
- The tail of the two docs pages was not read. They may contain criteria or grading methods this lesson does not mention.
- The pricing page was read on 2026-11-27 and the cache and batch rates in 3.20 come from it. The `anthropic` package version was last checked on 2026-11-25, and the `statsmodels` version and install command were not shown on the page opened.
- Whether model IDs are pinned snapshots was not re-checked, so this lesson only says to record the ID you used.
- `run_agent` from 2.3 does not return its `messages` list. How to keep the transcript is left to the lab.
- `TASKS`, `grade`, the reference solution and the score-sheet script are the content team's own code. Only `evaluate_exact_match` comes from the docs.
- Statistics are now covered (3.12, 3.13), with these gaps: the Wilson and Clopper-Pearson formulas were not on the statsmodels page, so none is written here, and the Wilson numbers are the content team's hand arithmetic. Only an HTML summary of the Miller equations was read. The Codex paper's bias proof (appendix) was not read, and tau-bench was read only to character 100,000 of 177,740.
- Bootstrap intervals and the McNemar test: no source opened, not taught.
- Task-set construction: stratification, difficulty mix, synthetic generation and versioning have no verified source. They are labelled team advice.
- The held-out test set section promised by the develop-tests page was not read. Overfitting and contamination are not discussed in the article.
- Latency: p95 and p99 definitions, how many trials make a percentile meaningful, and wall-clock versus API time have no opened source. How TTFT is defined across a multi-call tool loop is unresolved.
- Partial credit: no weighting scheme or example has a source. (Batch result order is now verified: any order, match on `custom_id`; see 3.20.)
- Tool and environment flakiness: only "shared state", "clean environment" and the glossary's temperature-0 note are verified. No source covers retrying flaky tools in evals.
- The code in 5.5 to 5.8 was not run. The "by hand" numbers in 5.5, 5.6 and 5.8 are the content team's arithmetic.
