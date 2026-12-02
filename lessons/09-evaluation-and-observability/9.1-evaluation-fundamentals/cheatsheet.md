# 9.1 Evaluation fundamentals: cheat sheet

**What it is:** measuring an agent with fixed tasks, written pass criteria and repeated trials, so the result is a number (accuracy, reliability, latency, cost) and not an opinion.

**Maturity:** Established = task sets, pass criteria, repeated trials, tracking accuracy/latency/cost. Emerging = pass^k and grading the outcome (one engineering article). The "four measures" grouping and all "content team's advice" items are our own judgement, not from the docs. Code in the lesson is **not run by the content team**; the score-sheet numbers in the lesson are invented to show the arithmetic, not measured.

## 1. Key terms

| Term | Meaning |
|---|---|
| Task (problem, test case) | One test: input + success criteria |
| Task set (evaluation suite) | A collection of tasks measuring specific capabilities or behaviours |
| Trial | One attempt at a task; run several because outputs vary |
| Pass criteria (success criteria) | Written rules deciding if a trial passed |
| Grader | Logic that scores some aspect of performance; a task can have several, each with several checks |
| Transcript (trace, trajectory) | Complete record of a trial; for the Anthropic API, the full `messages` array |
| Outcome | Final state of the environment (is the reservation in the database), not what the agent said |
| Reference solution | Known output that passes all graders; proves the task is solvable |
| Frozen | Tasks not edited while you tune the agent |
| pass@k | At least one success in k tries; rises with k; use when one success is enough |
| pass^k | All k trials succeed; falls with k; use when consistency matters |
| Capability eval | What can the agent do well; starts at a low pass rate |
| Regression eval | Does it still handle what it used to; sits near 100% |

## 2. How it works

```text
Write tasks (input + criteria) -> reference solution per task -> reference passes? (no: fix task)
-> freeze set, pin model ID + max_tokens -> run every task k times -> record transcript,
result, seconds, tokens -> grade each trial -> score sheet (1 row per trial)
-> accuracy / reliability / latency / cost -> read failed transcripts
-> task broken? fix task : change agent, re-run same frozen set
```

1. Write tasks with input and criteria; include edge cases (missing input, overly long, ambiguous).
2. Cover both directions: should occur and should not occur (at least one refuse/do-nothing task).
3. Write criteria before running the agent.
4. Write a reference solution; freeze the set.
5. Pin model ID and `max_tokens`; write them on the sheet.
6. Run every task k times; record transcript, result, seconds, tokens.
7. Grade the result (outcome), not the path.
8. Compute the four measures; read transcripts; fix the task or the agent, re-run.

## 3. Syntax and commands

Score sheet, one row per trial (header: model ID, `max_tokens`, date, trials per task):

```text
task | trial | pass | seconds | in_tokens | out_tokens
sampling settings: not settable on current models
```

Docs' grader (verbatim, from develop-tests):

```python
def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()
```

Task and grader shape (lesson 5.2):

```python
{"id": "T2", "created": "false",
 "prompt": DAY + "Add a 30-minute review at 2pm tomorrow unless I have a clash."}
def grade(task, result):
    checks = [evaluate_exact_match(str(result.created), task["created"])]
    return all(checks)
```

`grade()` checks the result, not the steps, and does **not** do the outcome check. Do that by hand: read the transcript for `create_calendar_event` calls.

Measures from `scores.csv` (header `task,trial,passed,seconds,in_tokens,out_tokens`):

```python
total = sum(sum(p) for p in passes.values())      # accuracy
reliable = sum(all(p) for p in passes.values())   # reliability (pass^k idea)
median(secs), max(secs)                           # latency: middle, worst
cost = in/1e6*IN_PRICE + out/1e6*OUT_PRICE        # IN_PRICE, OUT_PRICE = 2.00, 10.00
```

Other names: `usage` field (`input_tokens`, `output_tokens`); `pip install anthropic`; model IDs `claude-haiku-5-5`, `claude-sonnet-5-5`; file `scores.csv`.

## 4. Decision rules

- Use pass^k when consistency matters (customer-facing agents), not when one success is enough.
- Use pass@k when a person picks the best of several attempts, not for an agent that must be right every time (it flatters).
- Use a capability suite to see progress; a near-100% regression suite has no room to move.
- Use deterministic graders where possible, model graders where necessary, humans to validate; give an LLM judge an "Unknown" way out and use a different model from the one that produced the output.
- Hand-score only a few dozen trials (8 to 10 tasks x 5 trials); past that, automate.
- Grade the result, not the step order (rigid order checks are brittle); use partial credit for multi-part tasks.
- Use `claude-haiku-5-5` for the cheapest repeated runs.

## 5. Common mistakes

- Judging from one run -> several trials per task, report counts (3 of 5).
- Vague criteria ("good", "safe") -> specific and measurable; two-experts test.
- Writing criteria after seeing output -> criteria first, freeze the set.
- Believing the agent's claim (`created`) -> check the outcome (the `create_calendar_event` call in the stub setup).
- Only "should do it" tasks -> add should-not and do-nothing tasks.
- Grading the path -> grade what was produced.
- Blaming the agent for 0 of 5 -> read transcripts, run the reference through the criteria.
- Reporting one number -> report all four measures.
- Rates without counts -> write "4 of 5".
- Unrecorded settings -> pin model ID and `max_tokens` in the header.
- Using the wrong combined metric ("gets there within 5 tries" for a customer-facing agent) -> pass^k when consistency matters; pass@k only when one success is enough.
- Forgetting the eval bills you -> tasks x trials x cost per trial before running.

## 6. Numbers and limits

- Good criteria are Specific, Measurable, Achievable, Relevant (develop-tests).
- 20 to 50 simple tasks from real failures is a strong start (demystifying-evals); hand scoring: 8 to 10 tasks, 5 trials (content team's advice).
- pass^k: 75% per trial, 3 trials = about 42% (article).
- Prices per million tokens (models-overview): Sonnet 5.5 $2 in / $10 out; Opus 5.5 $4 / $20; Haiku 5.5 $0.10 / $0.50 for prompts up to 100,000 tokens, $0.50 / $2.50 above that (pricing).
- Cost = tasks x trials x cost per trial. Example: 3,000 in + 400 out on Sonnet = $0.010/trial, 20 trials = $0.20.
- Sampling settings (`temperature`, `top_p`, `top_k`) are not supported on Claude 4.7+; a non-default value returns 400 (working-with-messages). Omit them.
- 0% across many trials usually means a broken task.
- Lesson score sheet numbers are invented, not measured.

## 6a. Deepening facts (added 2026-11, deepening)

**Error bars** (Miller, arXiv:2411.00640)

- SE = sqrt(s_bar x (1 - s_bar) / n); 95% CI = s_bar +/- 1.96 x SE.
- 3 of 5: normal gives 0.17 to 1.03 (past 100%, useless). Wilson about 0.23 to 0.88 (team's hand arithmetic, verify).
- `statsmodels.stats.proportion.proportion_confint(count, nobs, alpha=0.05, method='normal')` returns `ci_low, ci_upp`. Methods: `normal`, `agresti_coull`, `beta` (Clopper-Pearson, exact, conservative), `wilson` (within [0, 1]), `jeffreys`, `binom_test`.
- Trials of one task are clustered, not independent: take the SE across per-task pass rates (team's reading of the paper's clustered SE).
- Paired comparison: d_i = score A minus score B per question; SE = sd(d)/sqrt(n) (Eq. 7). Under about 2 SE = no evidence (team's rule).
- Sample size (Eq. 9): n goes with 1/delta^2, so half the detectable difference needs about 4x the questions. Paper's example: about 969 questions for delta = 0.03, alpha = 0.05, 80% power.
- Not verified: bootstrap, McNemar, Wilson formula.

**pass@k and pass^k from n trials, c passes**

- pass@k = 1 - C(n-c, k)/C(n, k) (Codex paper). Stable code: `if n - c < k: return 1.0; return 1.0 - np.prod(1.0 - k / np.arange(n - c + 1, n + 1))`.
- pass^k = C(c, k)/C(n, k), averaged over tasks (tau-bench); needs n >= k. Python: `math.comb(c, k) / math.comb(n, k)`.
- n = 5, c = 4: pass@3 = 1.0, pass^3 = 0.40, naive p^3 = 0.512 (team's arithmetic).
- tau-bench: best agent pass^8 below 25% in tau-retail despite average success above 60%.
- Report pass^k per task as well as the mean.

**Task set**

- Sources: bug tracker and support queue; turn user-reported failures into tasks. Test should-occur and should-not-occur. Everything the grader checks must be in the task text.
- Team advice (no source): label source / difficulty / category; tasks in git with ids, never edit criteria in place; commit hash on every sheet; held-out subset (about 30%); human checks any synthetic task.
- Leakage: state that persists between trials can leak answers (git history example). Start each trial clean.
- Saturation: all solvable tasks pass, so big gains look small. Move passing tasks to the regression suite and add harder ones.
- Offline can create false confidence; production monitoring is reactive; combine with human review (Swiss Cheese Model).
- Scoring modes: binary (all graders pass) or weighted (threshold). No source gives a weighting scheme.
- Tag infrastructure failures (429, 529, timeout, tool crash) separately, retry, count once (team advice).

**Latency**

- TTFT: time to first token after the prompt is sent; measurable by streaming (`client.messages.stream(...)`, first chunk of `stream.text_stream`).
- Levers: faster model, `output_config={"effort": "low"}` on Haiku 5.5, shorter prompt/output, `max_tokens`, streaming.
- At 5 to 10 trials report median and "slowest of N", not p95/p99 (team advice; no source defines percentiles or trial counts).

**Cost**

- Cache write 5m 1.25x, 1h 2x, read 0.1x on most models. Sonnet 5.5 and Opus 5.5 read at 0.05x (Sonnet $0.10 / MTok). Haiku 5.5 read 0.1x ($0.01 / MTok, prompts up to 100,000 tokens).
- Batch: 50% off input and output (Sonnet 5.5 $1 / $5; Haiku 5.5 $0.05 / $0.25). Combinable with caching.
- Batch limits: 100,000 requests or 256 MB; most finish within 1 hour; expire at 24 hours; results kept 29 days; `custom_id` matches `^[a-zA-Z0-9_-]{1,64}$`; `stream: true` rejected; match results on `custom_id`.
- A loop that uses client-side tools (your own code, such as the 2.3 stubs) cannot run inside one batch request, because your code must run between calls (team's reasoning). Server tools do run their agentic loop in batch and can return `pause_turn` (batch page). Use the normal API for the 2.3 agent run, batch for single-call grading. Batch results come back in any order: match on `custom_id`.
- Cost per successful task = total cost / tasks passed. Worked example (invented tokens): 50 trials, 3,000 in + 400 out on Sonnet 5.5 = $0.50 plain, about $0.31 with a 2,000-token cached prefix, $0.25 batch (team's hand arithmetic).

## 7. Interview one-liners

- **How would you evaluate an agent?** Task set of input + written criteria (edge cases, should-not cases), frozen; several trials per task; report accuracy, reliability, latency, cost with counts; read transcripts.
- **Why isn't one successful run enough?** Behaviour varies between runs and each task has its own success rate; a 3-in-5 task looks fine on a single run 3 times in 5. 75% per trial is about 42% for three in a row.
- **Transcript vs outcome?** Transcript is the full record of the trial; outcome is the final environment state. Grade the outcome and result, not the path or the agent's claim.
- **Which measures, and how combine trials?** Accuracy (trials passed/all), reliability (tasks passing every trial), latency (middle and worst), cost (tokens x price). pass@k for "one success enough", pass^k for consistency; both Emerging.
- **How sure are you of 3 of 5? (added 2026-11, deepening)** Not very: Wilson gives roughly 0.23 to 0.88. Normal runs past 100%. Trials of a task are clustered, so use SE across tasks. Compare versions with paired per-task differences; under about 2 SE is no evidence.
- **pass^k estimator? (added 2026-11, deepening)** C(c, k)/C(n, k) per task, averaged. Naive p^k assumes a fixed independent success probability.
- **Offline vs online? (added 2026-11, deepening)** Offline task sets iterate fast but can give false confidence; production monitoring catches drift but is reactive; use both plus human review.
- **0 of 5 on a task?** Probably a broken task: read transcripts, run the reference through the criteria. Fix and re-score the task before touching the agent.

## 8. Links

- Demystifying evals for AI agents: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- Define your success criteria: https://platform.claude.com/docs/en/test-and-evaluate/define-success
- Create strong empirical evaluations: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
- Adding Error Bars to Evals: https://arxiv.org/abs/2411.00640
- Evaluating LLMs Trained on Code (pass@k): https://arxiv.org/html/2107.03374
- tau-bench (pass^k): https://arxiv.org/html/2406.12045
- statsmodels proportion_confint: https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html
- Pricing: https://platform.claude.com/docs/en/about-claude/pricing
- Batch processing: https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Reducing latency: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency

## 9. Explain it back (self-check)

- Why does one correct run prove little, and what do you run, record and report instead?
- For a task: state its input, pass criteria and outcome check; transcript vs outcome; a trial that passes the result check and is still wrong.
- Name the four measures and how each comes from a score sheet; how "85% accurate" can still be unreliable; when to report pass^k vs pass@k.
- (added 2026-11, deepening) What range does 3 of 5 allow, and why is 10 tasks x 5 trials not 50 questions? How do you decide a prompt change is real? What are pass@3 and pass^3 for 4 of 5?
