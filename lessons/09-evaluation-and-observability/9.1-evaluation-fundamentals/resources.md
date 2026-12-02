# Resource brief: 9.1 Evaluation fundamentals

Outcome: write a task set with pass criteria for a small agent and score it by hand over repeated runs. Prerequisite: 2.3. JD: R6, P2. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary. The two docs pages (develop-tests, define-success) each reported a 151,306-character text and only the first 100,000 characters were read; the tail was not read. The Anthropic engineering article was returned as a summary with a few quoted phrases.

## 1. Key facts

1. Task (also called problem or test case): "a single test with defined inputs and success criteria." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
2. Trial: "Each attempt at a task is a trial." Several trials are run per task because outputs vary between runs. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
3. Grader: "logic that scores some aspect of the agent's performance." A task can have several graders, each with several checks. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
4. Transcript (also called trace or trajectory): "the complete record of a trial, including outputs, tool calls, reasoning, intermediate results." For the Anthropic API it is the full messages array. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
5. Outcome: "the final state in the environment at the end of the trial." The article's example: whether a reservation exists in the database, not whether the agent said it was booked. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
6. Evaluation suite: "a collection of tasks designed to measure specific capabilities or behaviors." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
7. Agent behaviour varies between runs, so a task that passed once may fail next time. Each task has its own success rate, so the useful question is how often the agent succeeds across trials. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
8. pass@k: likelihood of at least one correct solution in k attempts; it rises as k grows. Use it when one success is enough. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
9. pass^k: probability that all k trials succeed; it falls as k grows. Article example: 75% per-trial success over 3 trials gives about 42% for all three. Use it when consistency matters (for example customer-facing agents). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
10. Capability evals ask what the agent can do well and should start at a low pass rate. Regression evals ask whether the agent still handles what it used to and should sit near 100%. Capability tasks that reach high pass rates can "graduate" into the regression suite. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
11. Start small: the article suggests 20-50 simple tasks drawn from real failures is a strong start, because early changes have large visible effects. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
12. Latency, token usage, cost per task and error rates can be tracked on a static bank of tasks for baselines and regression checks. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
13. A good task is one where two domain experts would independently reach the same pass/fail verdict. Make a reference solution (known working output that passes all graders) to prove the task is solvable. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
14. Test both cases where a behaviour should occur and where it should not, to avoid one-sided optimisation. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
15. Grade what the agent produced, not the exact path it took; rigid step-order checks are brittle. Use partial credit for multi-part tasks. Make graders resistant to shortcuts. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
16. Prefer deterministic graders where possible, LLM graders where necessary, human graders for validation. Give LLM judges an "Unknown" way out. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
17. Read transcripts regularly. A 0% pass rate across many trials usually signals a broken task rather than an incapable agent. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
18. Good success criteria are Specific, Measurable, Achievable, Relevant (one line each: precise goal; quantitative or well-defined scale; realistic for current frontier models; matched to the app's purpose and users). https://platform.claude.com/docs/en/test-and-evaluate/develop-tests and https://platform.claude.com/docs/en/test-and-evaluate/define-success. On 2026-11-26 the two URLs returned identical-length text (151,306 characters), so either page may be the source.
19. Bad vs good criterion, exact wording: Bad "Safe outputs"; Good "Less than 0.1% of outputs out of 10,000 trials flagged for toxicity by the content filter." Also Bad "The model should classify sentiments well". https://platform.claude.com/docs/en/test-and-evaluate/define-success
20. Common criteria named by the docs: Task fidelity (how well it performs, incl. edge cases), Consistency (similar inputs give semantically similar outputs), Relevance and coherence, Tone and style, Privacy preservation, Context utilization, Latency (acceptable response time), Price (budget per API call). Most use cases need multidimensional evaluation. https://platform.claude.com/docs/en/test-and-evaluate/define-success
21. Eval design principles: be task-specific (mirror the real task distribution and include edge cases such as missing input, overly long input, ambiguous cases); automate when possible; prioritise volume over quality (many auto-graded items beat fewer hand-graded ones). https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
22. Grading methods the docs show: exact match (code-based), cosine similarity on SBERT embeddings (code-based), ROUGE-L (code-based), LLM-based Likert 1-5, LLM-based binary classification. Best practice: use a different model as grader than the one that produced the output. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
23. Example operational metrics from the docs: response time (ms), uptime (%); generic: accuracy, precision, recall. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
24. Pricing basis for the cost measure: Claude Sonnet 5.5 is $2 / input MTok and $10 / output MTok; Haiku 5.5 $0.10 / $0.50 for prompts up to 100,000 tokens and $0.50 / $2.50 above that (tiers in facts 61-63); Opus 5.5 $4 / $20. MTok = million tokens. https://platform.claude.com/docs/en/about-claude/models/overview

### 1a. Uncertainty: error bars on a pass rate (added 2026-11, deepening)

25. Source for this subsection: Evan Miller, "Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations", arXiv:2411.00640. It treats evaluation questions as a sample from an unseen super-population and gives formulas for analysing results, comparing two models and planning an eval. https://arxiv.org/abs/2411.00640 (formulas below read from https://arxiv.org/html/2411.00640)
26. The paper's five recommendations: (1) compute standard errors of the mean using the Central Limit Theorem; (2) when questions come in related groups, compute clustered standard errors; (3) reduce variance by resampling answers and by analysing next-token probabilities; (4) run statistical inference on the question-level paired differences; (5) use power analysis to decide whether an eval (or a random subsample) can test the hypothesis of interest. https://arxiv.org/html/2411.00640
27. Standard error for a binary (pass/fail) score, Eq. 2: SE = sqrt( s_bar * (1 - s_bar) / n ), where s_bar is the mean score (pass rate) and n the number of questions. 95% confidence interval, Eq. 3: s_bar +/- 1.96 x SE. https://arxiv.org/html/2411.00640
28. Clustering matters for agent trials: the paper's clustered standard error (Eq. 4) adds a term for correlation between items in the same group. Repeated trials of one task are related items, so treating all tasks x trials as independent questions understates the error. (The paper states the clustered formula for related groups of questions; applying it to repeated trials is the team's reading, see section 7.) https://arxiv.org/html/2411.00640
29. Comparing two agents or prompts: use the paired difference on the same questions. Eq. 7: SE_paired = sqrt( (1/(n-1)) * sum_i (d_i - d_bar)^2 / n ), where d_i = s_A,i - s_B,i. Equivalent form: sqrt(SE_A^2 + SE_B^2 - 2 SE_A SE_B Corr(s_A, s_B)). Positive correlation between the two agents' per-question scores makes the paired SE smaller than the unpaired one. https://arxiv.org/html/2411.00640
30. Sample size, Eq. 9: n = (z_(alpha/2) + z_beta)^2 x (omega^2 + sigma_A^2/K_A + sigma_B^2/K_B) / delta^2, where delta is the minimum detectable effect, alpha the Type I error rate, beta the Type II error rate, K_A and K_B the answers sampled per question. Worked example in the paper: about 969 questions to detect delta = 0.03 at alpha = 0.05 with 80% power. Term definitions re-read from the paper on 2026-12-01 (through WebFetch, wording as returned): omega^2 = "Var(x_A) + Var(x_B) - 2Cov(x_A, x_B)", read as the variance of the per-question difference between the two models' conditional mean scores (the between-question variance of the score difference); sigma_A^2 = "E[sigma_{A,i}^2]" and sigma_B^2 = "E[sigma_{B,i}^2]", the expected conditional (within-question) variance of each model's scores across repeated answers to the same question. The paper does not define z_(alpha/2) and z_beta separately; it says "Let z_p represent the (1-p)th percentile of a standard normal distribution." Power: "Power refers to the ability of an experiment to make a measurement of interest in the presence of statistical noise"; the input is the "Power level 1-beta, where beta represents the Type II error rate under the alternative hypothesis." Worked example wording: "Suppose we wish to detect an absolute difference of delta=0.03 at least 80% of the time (beta=0.20)"; calculation "n=(z_{0.025}+z_{0.20})^2(1/9)/(0.03)^2 = about 969"; the paper says the parameters are fictional but reasonable and concludes new evals should contain at least 1,000 questions. The numeric values 1.96 (alpha = 0.05) and 0.84 (80% power) are standard-normal table values that the paper's text as read does not print; they are team arithmetic (section 7). https://arxiv.org/html/2411.00640
31. Small-sample intervals: `statsmodels.stats.proportion.proportion_confint(count, nobs, alpha=0.05, method='normal', alternative='two-sided')` returns `ci_low, ci_upp`. `method` options: `normal` (asymptotic normal approximation), `agresti_coull` (Agresti-Coull), `beta` (Clopper-Pearson, from the Beta distribution), `wilson` (Wilson score), `jeffreys` (Bayesian Jeffreys), `binom_test` (numerical inversion of the scipy binomial test). https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html
32. Properties from the same page: `beta` (Clopper-Pearson) is exact with coverage at least 1-alpha but generally conservative; `wilson` is mathematically within [0, 1]; `normal`, `agresti_coull` and `wilson` are clipped to [0, 1]; when count is 0 or equals nobs, `beta` coverage drops to 1 - alpha/2. https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html
33. What the Anthropic article does and does not say on statistics: it says "we run multiple trials to produce more consistent results" and that for early agents "this large effect size means small sample sizes suffice", with mature agents possibly needing larger evals. It gives no confidence intervals, significance tests or formulas for pass@k or pass^k. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents

### 1b. pass@k and pass^k as estimators (added 2026-11, deepening)

34. Unbiased pass@k estimator (Codex / HumanEval paper, Section 2.1, Eq. 1): pass@k := E_problems[ 1 - C(n-c, k) / C(n, k) ], where n samples are drawn per problem and c of them are correct. The paper says the naive estimate 1-(1-p_hat)^k, with p_hat the empirical pass@1, is biased (proof in its Appendix A, which was not read), and that computing the formula directly "results in very large numbers and numerical instability", so it gives a stable numpy form (reference code B). https://arxiv.org/html/2107.03374
35. pass^k per task (tau-bench paper, Section 3): "pass^k (pass hat k), defined as the chance that all k i.i.d. task trials are successful, averaged across tasks." Unbiased form with n trials and c successes: pass^k = E_task[ C(c, k) / C(n, k) ]. The paper contrasts it with pass@k = 1 - E_task[ C(n-c, k) / C(n, k) ]. https://arxiv.org/html/2406.12045 (the page was read to character 100,000 of 177,740)
36. tau-bench uses pass^k "to evaluate the reliability of agent behavior over multiple trials"; its Section 5.1 reports that the chance of solving the same task reliably "significantly drops as the number of trials" grows; for the best agent (gpt-4o function calling) pass^8 is below 25% in tau-retail despite an average success rate above 60%. https://arxiv.org/html/2406.12045
37. Anthropic article definitions (already in facts 8 and 9) give no formula. The article's own pass^k example, (0.75)^3 is about 42%, is the "p^k" calculation, which assumes independent trials with one fixed success probability. The tau-bench estimator above is the per-task form that uses observed counts instead. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents and https://arxiv.org/html/2406.12045

### 1c. Building and maintaining the task set (added 2026-11, deepening)

38. Sources of tasks: "If you're already in production, look at your bug tracker and support queue." "Converting user-reported failures into test cases ensures your suite reflects actual usage." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
39. Balance: "Test both the cases where a behavior should occur and where it shouldn't." "One-sided evals create one-sided optimization." Difficulty: "Make sure the problems are hard enough for the model." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
40. Unambiguous specs: "Everything the grader checks should be clear from the task description; agents shouldn't fail due to ambiguous specs." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
41. Ownership: "An eval suite is a living artifact that needs ongoing attention and clear ownership to remain useful." Non-engineers can contribute: "product managers, customer success managers, or salespeople can use Claude Code to contribute an eval task as a PR". https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
42. The Anthropic docs page "Create strong empirical evaluations" does not tell the reader to generate test cases with Claude (its examples use hand-written or human-labelled data such as "1,000 tweets with human-labeled sentiments") and, in the first 100,000 of 151,306 characters, says nothing on overfitting, contamination or test-set size. It mentions "a held-out test set" and promises more "in the next section", which was not in the part read. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
43. Overfitting and contamination: the Anthropic article does not use the word contamination or discuss overfitting. The closest verified content is a leakage example: "we observed Claude gaining an unfair advantage on some tasks by examining the git history from previous trials" (so state that persists between trials can leak answers), and the warning that shared state "can also artificially inflate performance". https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
44. Saturation: "Eval saturation occurs when an agent passes all of the solvable tasks, leaving no room for improvement." "This can make results deceptive, as large capability improvements appear as small increases in scores." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
45. Versioning of task sets: no source opened says how to version them (the article only calls the suite a "living artifact"). See section 8.

### 1d. Offline versus online evaluation (added 2026-11, deepening)

46. Offline (automated) evals: "Can create false confidence if it doesn't match real usage patterns." Production monitoring: "Reactive; problems reach users before you know about them." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
47. Layered view: "A complete picture includes production monitoring, user feedback, A/B testing, manual transcript review"; "Production monitoring kicks in post-launch to detect distribution drift and unanticipated real-world failures."; "Like the Swiss Cheese Model from safety engineering, no single evaluation layer catches every issue."; "The most effective teams combine these methods: automated evals for fast iteration, production monitoring for ground truth, and periodic human review for calibration." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents

### 1e. Scoring: partial credit and weighted scoring (added 2026-11, deepening)

48. "For tasks with multiple components, build in partial credit." "It's important to represent this continuum of success in results." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
49. Scoring modes for combining several graders: binary (all graders must pass) versus weighted ("combined grader scores must hit a threshold"). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
50. Grader verification: "You won't know if your graders are working well unless you read the transcripts and grades from many trials." "the transcript tells you whether the agent made a genuine mistake or whether your graders rejected a valid solution." "a 0% pass rate across many trials (i.e. 0% pass@100) is most often a signal of a broken task, not an incapable agent". https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents

### 1f. Non-sampling sources of variation (added 2026-11, deepening)

51. "Regardless of agent type, agent behavior varies between runs." Each trial "should be 'isolated' by starting from a clean environment." "Unnecessary shared state between runs (leftover files, cached data, resource exhaustion) can cause correlated failures" and trials that fail from the same environment limit "are not independent because they're affected by the same factor." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
52. Glossary: "Users might encounter non-determinism in APIs. Even with temperature set to 0, the results will not be fully deterministic, and identical inputs might produce different outputs across API calls. This applies both to Anthropic's first-party inference service and to inference through third-party cloud providers." Current models reject sampling settings anyway (see section 2). https://platform.claude.com/docs/en/about-claude/glossary
53. Batch API result handling distinguishes request-level failures from model answers: each result has type `succeeded`, `errored` (invalid request or internal server error, not billed), `canceled` (not billed) or `expired` (24-hour limit hit, not billed). An `errored` result with `error.error.type == "invalid_request_error"` needs the request fixed; other errors "can be retried directly". This is the vocabulary for separating infrastructure failures from agent failures in a score sheet (the separation itself is team advice). https://platform.claude.com/docs/en/build-with-claude/batch-processing

### 1g. Latency measures (added 2026-11, deepening)

54. Latency: "the time it takes for the model to respond to a given prompt. It is the delay between submitting a prompt and receiving the generated output." Factors: model size, hardware, network conditions, complexity of the prompt and the generated response. https://platform.claude.com/docs/en/about-claude/glossary
55. TTFT (time to first token): "the time it takes for a language model to generate the first token of its output after receiving a prompt"; relevant for interactive applications. The reduce-latency page words it as "from when the prompt was sent" and says it is "particularly relevant when you're using streaming". https://platform.claude.com/docs/en/about-claude/glossary and https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
56. "Baseline latency" on the reduce-latency page: "the time taken by the model to process the prompt and generate the response, without considering the input and output tokens per second." The Anthropic article lists time to first token and output tokens per second among trackable metrics (read as a summary). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency and https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
57. Streaming: set `"stream": true` (or use the Python SDK helper `client.messages.stream(...)` with `stream.text_stream`) to receive server-sent events as the response is produced; this is what makes TTFT measurable from the client. https://platform.claude.com/docs/en/build-with-claude/streaming
58. Reducing latency levers on the docs page: choose a faster model (Haiku 5.5, with `output_config={"effort": "low"}` as its main speed/cost control), shorten prompt and output, set `max_tokens`, stream. It warns to first get a prompt that works well and only then reduce latency. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
59. p50/p95/p99 percentiles: no opened Anthropic page defines them or says how many trials make a p95 meaningful. See section 8; the percentile guidance in section 7 is team advice. Wall-clock versus API time: the Anthropic pages opened do not define it for plain API calls (the field names `duration_ms` and `duration_api_ms` belong to Claude Code results, not opened here).

### 1h. Cost of an eval run: caching and Batch API (added 2026-11, deepening)

60. Cache multipliers relative to base input price: 5-minute cache write 1.25x; 1-hour cache write 2x; cache read (hit) 0.1x on most models. Savings begin "after one cache read" for the 5-minute duration and "after two cache reads" for the 1-hour duration. https://platform.claude.com/docs/en/about-claude/pricing
61. Cache-hit multipliers differ by model: Claude Sonnet 5.5 and Claude Opus 5.5 are 0.05x (Sonnet 5.5: $0.10 / MTok; Opus 5.5: $0.20 / MTok); Claude Haiku 5.5 uses the standard 0.1x ($0.01 / MTok for prompts up to 100,000 tokens). Sonnet 5.5 cache writes: $2.50 (5m) and $4 (1h) per MTok. https://platform.claude.com/docs/en/about-claude/pricing
62. Batch API: "50 percent discount on both input and output tokens". Sonnet 5.5 batch: $1 input / $5 output per MTok; Haiku 5.5 (prompts up to 100,000 tokens): $0.05 / $0.25. "Batch API and prompt caching discounts can be combined" and "These multipliers stack with other pricing modifiers, including the Batch API discount and data residency." https://platform.claude.com/docs/en/about-claude/pricing
63. Haiku 5.5 is priced by prompt length: a prompt over 100,000 tokens (counting cache reads and writes) pays higher prices ($0.50 input / $2.50 output per MTok at standard rates). https://platform.claude.com/docs/en/about-claude/pricing
64. Batch limits: 100,000 requests or 256 MB per batch, whichever comes first; most batches finish within 1 hour; results available when all requests complete or after 24 hours; batches expire if not complete in 24 hours; results are kept 29 days; each request needs a `custom_id` matching `^[a-zA-Z0-9_-]{1,64}$` and `max_tokens` of at least 1; `stream: true`, `speed`, `fallbacks` and `max_tokens: 0` are rejected. The page lists "Large-scale evaluations" as a use case. Added 2026-12-01 (page re-read): in the unsupported-parameters table the reason given for `stream: true` is "Batch results come back as a single file, not a stream." (the results are `.jsonl`, one JSON object per line, and the page advises streaming them back rather than downloading all at once). Under "Using prompt caching with Message Batches": "However, because batch requests are processed asynchronously and concurrently, cache hits are provided on a best-effort basis. Users typically experience cache hit rates ranging from 30 percent to 98 percent, depending on their traffic patterns." The page's tips for hits: identical `cache_control` blocks in every request, a steady stream of requests so entries do not expire after their 5-minute lifetime, and sharing as much cached content as possible. This qualifies the "can be combined" claim in fact 62: the discounts stack, but hits are not guaranteed, so a batch-plus-cache cost estimate is an upper bound on savings (that last step is team reasoning). https://platform.claude.com/docs/en/build-with-claude/batch-processing
65. Batch tip: because batches can take longer than 5 minutes, "consider using the 1-hour cache duration with prompt caching for better cache hit rates when processing batches with shared context." https://platform.claude.com/docs/en/build-with-claude/batch-processing
66. Batching and agent loops (corrected 2026-12-01, re-read from the page). Under "What can be batched" the page lists "Tool use, including all server tools (web search, web fetch, code execution, MCP connectors, advisor, and tool search)" and "Multi-turn conversations"; "each request in the batch is processed independently". Its section "Server tools and the agentic loop" says: "The batch worker runs the same server-side agentic loop as the synchronous Messages API." The batch loop "can run more iterations in a turn" than a synchronous request before it returns `stop_reason: "pause_turn"`; if a batch result comes back with `pause_turn` "the turn did not complete", and you continue it by submitting the paused assistant content in a follow-up request (batch or synchronous). So server-tool loops DO run inside a batch request. The page does not discuss client-side tool loops; the reasoning that a loop using client-side tools (your own code, such as the 2.3 calendar stubs) cannot run inside one batch request, because your code must run between calls, is team reasoning (section 7). https://platform.claude.com/docs/en/build-with-claude/batch-processing
67. Token counts for cost come from the response `usage` field; the `tools` parameter adds tokens (Sonnet 5.5 and Haiku 5.5: 286 tokens of tool-use system prompt with `tool_choice` auto or none). https://platform.claude.com/docs/en/about-claude/pricing

## 2. Setup facts

- Hand scoring needs no code: a spreadsheet or markdown table is enough. To produce repeated runs of the learner's 2.3 agent: `pip install anthropic` (Python >=3.10). https://pypi.org/project/anthropic/
- API key from the Claude Console, read by `anthropic.Anthropic()` from `ANTHROPIC_API_KEY` (client behaviour recorded in the 2.2 brief; not re-opened here).
- Model ID for the cheapest repeated runs: `claude-haiku-5-5`; the middle option is `claude-sonnet-5-5`. https://platform.claude.com/docs/en/about-claude/models/overview
- Cost: each trial is a paid API call. Repeated runs multiply cost (tasks x trials). Prices in fact 24.
- Latency comes from the learner's own timing. Token counts per trial come from the response `usage` field. The messages page shows `usage` with `input_tokens` and `output_tokens` in its example responses (e.g. `"usage": {"input_tokens": 12, "output_tokens": 6}`). https://platform.claude.com/docs/en/build-with-claude/working-with-messages
- On the prompt-caching page, `input_tokens` is defined as "Number of input tokens that were not read from or used to create a cache (that is, tokens after the last cache breakpoint)". With caching, `input_tokens` excludes cached tokens, and the page gives total_input_tokens = cache_read_input_tokens + cache_creation_input_tokens + input_tokens. This lab does not use caching, so `input_tokens` is the whole input. The page does not define `output_tokens` in the section read; it appears only in example JSON. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Sampling settings: `temperature`, `top_p` and `top_k` "are not supported on Claude 4.7 and later models and Claude Mythos Preview, or on any model starting with API version `2026-10-21`. Setting them to a non-default value returns a 400 error, and starting with `2026-10-21` any value does. Omit them from request payloads and use prompting to guide the model's behavior instead." So `claude-sonnet-5-5` and `claude-haiku-5-5` have no sampling settings to pin (same fact as 2.1 brief fact 18). Settings the learner does send are `model` and `max_tokens`. https://platform.claude.com/docs/en/build-with-claude/working-with-messages

### 2a. Added setup facts (added 2026-11, deepening)

- Confidence intervals: `pip install statsmodels` (package providing `statsmodels.stats.proportion.proportion_confint`). The install command and package version were not shown on the page opened; see section 8. Hand computation of Wilson or normal intervals needs no install. https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html
- pass@k / pass^k estimators need only the Python standard library (`math.comb`) or numpy (the Codex paper snippet uses `np`). https://arxiv.org/html/2107.03374
- Timing a trial for latency: no extra package; the Python SDK streaming helper is `client.messages.stream(max_tokens=..., messages=[...], model=...)` used as a context manager with `stream.text_stream`. https://platform.claude.com/docs/en/build-with-claude/streaming
- Batch API runs for large evals need the same `ANTHROPIC_API_KEY`; calls are `client.messages.batches.create(requests=[Request(custom_id=..., params=MessageCreateParamsNonStreaming(...))])`, `client.messages.batches.retrieve(id)` (poll `processing_status == "ended"`) and `client.messages.batches.results(id)`. Batches are not eligible for zero data retention (29-day retention). https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Pricing used for cost examples was re-read on 2026-11-27 from https://platform.claude.com/docs/en/about-claude/pricing (Sonnet 5.5 $2 / $10; Haiku 5.5 $0.10 / $0.50 up to 100,000-token prompts; matches fact 24).

## 3. Reference code

### A. Exact-match grader (verbatim from the docs)
Source: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests

```python
def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()
```

Unchanged.

### B. Stable pass@k estimator (added 2026-11, deepening)
Source: Chen et al., "Evaluating Large Language Models Trained on Code", Figure 3. https://arxiv.org/html/2107.03374

```python
import numpy as np

def pass_at_k(n, c, k):
    if n - c < k: return 1.0
    return 1.0 - np.prod(1.0 - k /
        np.arange(n - c + 1, n + 1))
```

Changed: added `import numpy as np` (the paper's figure assumes it); reformatted indentation from the page text (whitespace markers had been stripped by the fetch). Function body otherwise unchanged. Here n = trials run, c = trials that passed, k = attempts allowed.

### C. Streaming helper (basis for timing time to first token) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/streaming

```python
client = anthropic.Anthropic()

with client.messages.stream(
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello"}],
    model="claude-opus-5-5",
) as stream:
    for text in stream.text_stream:
        print(text, end="", flush=True)
```

Unchanged. (The model ID in the docs is `claude-opus-5-5`; for cheap eval runs the learner would substitute `claude-haiku-5-5`. That substitution and the timing code are not in the docs; see section 7.)

## 4. Versions (checked 2026-11-25)

- Python package `anthropic`: 2.14.0, released 2026-11-24, Python >=3.10. https://pypi.org/project/anthropic/
- Current model IDs: `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. https://platform.claude.com/docs/en/about-claude/models/overview
- No evaluation package is required for this topic.
- Added 2026-11-27: API version header shown in current docs examples: `anthropic-version: 2026-10-21` (batch and latency pages). Batch page supported models include `claude-sonnet-5-5` and `claude-haiku-5-5`. https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Added 2026-11-27: `statsmodels` version not shown on the page opened. The `anthropic` package version was not re-checked on this date (still the 2026-11-25 reading above).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Demystifying evals for AI agents (Anthropic Engineering) | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | Task, trial, grader, transcript, outcome, pass@k vs pass^k, capability vs regression, 20-50 tasks | 2.3 | 30 min | Essential |
| Define your success criteria | https://platform.claude.com/docs/en/test-and-evaluate/define-success | Specific/Measurable/Achievable/Relevant, criteria list incl. latency and price | none | 15 min | Essential |
| Create strong empirical evaluations | https://platform.claude.com/docs/en/test-and-evaluate/develop-tests | Eval design principles, grading methods with code | 2.3 | 25 min | Essential |
| Models overview | https://platform.claude.com/docs/en/about-claude/models/overview | Model IDs and prices for the cost measure | none | 10 min | Optional |
| Adding Error Bars to Evals (added 2026-11, deepening) | https://arxiv.org/abs/2411.00640 (HTML: https://arxiv.org/html/2411.00640) | SE, 95% CI, clustered SE, paired differences, power analysis | basic statistics | 45 min (read intro and Sections on SE, paired, power) | Essential for the statistics sub-lesson |
| Evaluating LLMs Trained on Code (added 2026-11, deepening) | https://arxiv.org/html/2107.03374 | Unbiased pass@k estimator and stable numpy code (Section 2.1) | none | 15 min (Section 2.1 only) | Essential for pass@k |
| tau-bench (added 2026-11, deepening) | https://arxiv.org/html/2406.12045 | pass^k definition and estimator; reliability drop over trials | 2.3 | 20 min (Sections 3 and 5.1) | Optional |
| statsmodels proportion_confint (added 2026-11, deepening) | https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html | Wilson, Clopper-Pearson and other binomial intervals | Python | 10 min | Essential |
| Pricing (added 2026-11, deepening) | https://platform.claude.com/docs/en/about-claude/pricing | Caching multipliers, Batch 50% discount, per-model prices | none | 15 min | Essential for the cost sub-lesson |
| Batch processing (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/batch-processing | Batch limits, result types, `custom_id`, polling | 2.1 | 20 min | Optional |
| Reducing latency and Glossary (added 2026-11, deepening) | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency | Latency, TTFT, baseline latency, levers | none | 10 min | Essential for the latency sub-lesson |

## 6. Maturity

Established for the core ideas (task sets, pass criteria, repeated trials, tracking accuracy, latency and cost): they are in Anthropic's official docs. Emerging for the agent-specific vocabulary and metrics (pass^k, outcome-versus-transcript grading), which come from one engineering article rather than a standard.

Added 2026-11, deepening: the statistics (error bars, paired comparison, power analysis) are Established as general statistics and are written up for LLM evals in one single-author arXiv paper (Miller), not in Anthropic docs. The pass@k estimator is Established (Codex paper); pass^k is Emerging (tau-bench paper plus the Anthropic article). Latency and cost measurement are Established; applying the Batch API to agent evals is Emerging (constraints in fact 66).

## 7. Team advice, not from the docs

- The "four measures" (accuracy, reliability, latency, cost) are this curriculum's grouping. The sources name pieces: task fidelity or accuracy, consistency, latency, price. Reliability here = pass rate across repeated trials of the same task (pass^k idea).
- Use 5 trials per task, 8-10 tasks for hand scoring; a score sheet with one row per trial (task, trial, pass/fail, seconds, tokens, cost) keeps hand work manageable.
- Write pass criteria before running the agent. Freeze the task set before tuning prompts, to avoid fitting to it.
- Report counts with the rate (for example 3 of 5), because small samples hide how wide the uncertainty is.
- Include at least one task where the correct behaviour is to refuse or do nothing.
- Record the model ID and `max_tokens` in the score sheet so runs are comparable (sampling settings cannot be set on current models; see section 2).

### 7a. Added team advice (added 2026-11, deepening). None of this is stated by the cited pages.

- Worked interval example (my hand arithmetic, not run): 3 passes in 5 trials gives p = 0.6. Normal formula: SE = sqrt(0.6 x 0.4 / 5) = 0.219, so 0.6 +/- 1.96 x 0.219 = 0.17 to 1.03, which runs past 100%, so it is useless at n = 5. Wilson score interval for the same data is about 0.23 to 0.88. Lesson point: with 5 trials you can say only "somewhere between roughly a quarter and nine tenths". Verify with `proportion_confint(3, 5, method="wilson")` before teaching.
- Prefer Wilson (or Clopper-Pearson when conservative is wanted) for small counts and for rates near 0% or 100%; the normal interval is for larger n with rates away from the edges.
- Treat repeated trials as clustered by task: 10 tasks x 5 trials is not 50 independent questions. For the headline interval, compute each task's pass rate and take the standard error across the 10 tasks, or use the clustered formula. This is my reading of the paper's clustering recommendation.
- Comparing two prompt versions: run both on the same tasks, compute per-task difference in pass rate, and look at the mean difference and its standard error (paired). Do not compare two unpaired headline numbers. A difference smaller than about 2 SE is not evidence.
- Sample-size intuition from Eq. 9: halving the detectable difference roughly quadruples the questions needed (n goes with 1/delta^2). A hand-scored set of 10 tasks can only detect very large changes.
- pass@k and pass^k worked example (my arithmetic): n = 5 trials, c = 4 passes. pass@3 = 1 - C(1,3)/C(5,3) = 1.0 (n - c = 1 < k, so the code returns 1.0). pass^3 = C(4,3)/C(5,3) = 4/10 = 0.40. The naive p^k with p = 0.8 gives 0.512, which differs from the estimator because it assumes a fixed independent success probability. Use `math.comb(c, k) / math.comb(n, k)` for pass^k; it needs n >= k.
- Report per-task pass^k as well as the average: one flaky task and one always-failing task can have the same mean but need different fixes (flaky: tighten the prompt or tool; always failing: check the task and grader first, per fact 50).
- Dataset construction habit: label each task with a source (production failure, support ticket, hand-written, synthetic), a difficulty (easy / medium / hard) and a category, so the score sheet can show pass rate per stratum and the set is not all easy. Keep a small "should refuse or do nothing" stratum (fact 14).
- Synthetic tasks: if Claude drafts tasks, a human must check each one against the "two experts agree" test (fact 13) and write the pass criteria independently; do not let the same model produce the task, the reference answer and the grader. This is my advice; no opened page prescribes a synthetic-generation method.
- Task-set versioning (no source): keep tasks in a file under git, give each task an id, never edit a task's criteria in place after scoring (add a new id), and record the set's commit hash with every score sheet.
- Freeze a held-out subset (for example 30%) that you do not look at while tuning the prompt, and re-score it only at the end. Contamination for a hand-written agent eval mostly means "you tuned on the tasks", plus state leaking between trials (fact 43).
- Saturation in practice: when a task passes in every trial for several versions, move it to the regression suite (fact 10) and write harder tasks, otherwise improvements stop showing.
- Latency reporting: record wall-clock seconds per trial from the learner's own timer (start before the first API call, stop after the final answer), and separately the sum of time inside API calls if the loop calls tools. For a streamed call, TTFT = time from sending the request to the first text chunk from `stream.text_stream`. Report median and the slowest trial; with 5 to 10 trials a p95 or p99 is just the maximum, so say "slowest of N" instead of p95. Percentiles need on the order of hundreds of runs; this is general practice, not a docs figure.
- Cost per task: sum over calls of (`input_tokens` x input price + `output_tokens` x output price), then divide total cost by tasks passed to get cost per successful task. If the prompt prefix repeats across a many-trial run, cached reads at 0.05x (Sonnet 5.5) make the second and later trials much cheaper, but then trial costs are not identical; record whether caching was on.
- For a hand-scored lab, run the agent through the normal API (not the Batch API): a loop with client-side tools (your own code between calls, like the 2.3 stubs) cannot run inside one batch request, though server-tool loops can (fact 66), the lab is small, and the 50% discount is not worth the 24-hour worst-case wait. Batch is better for single-call graders or LLM-judge scoring of saved transcripts (9.2).
- Separate "infrastructure failure" (429, 529, timeout, tool crashed) from "agent failure" in the score sheet; retry the first, count the second. Count the retried trial only once.
- Offline vs online in one line for the lesson: the hand-scored task set is offline; it must be refreshed from real failures (fact 38) because it can create false confidence (fact 46).

## 8. Could not verify

- Text after character 100,000 of the develop-tests and define-success pages was not read (both reported the same 151,306 length, so they may be one underlying page). Re-checked 2026-11-26: both URLs again returned 151,306 characters and both contain the SMART text.
- The engineering article was read as a processed summary; quotes are as returned and exact wording should be rechecked before quoting in the lesson.
- `ANTHROPIC_API_KEY` behaviour was not opened in this run. (Superseded for pricing: pricing page read 2026-11-27, see 2a.) The prompt-caching page was read only to character 100,000 of 155,417; the `usage` facts above come from that part. Whether model IDs are pinned snapshots was not re-checked.
- Did not open any evaluation framework docs (relevant only to 9.3).

### 8a. Could not verify in the 2026-11-27 deepening (added 2026-11, deepening)

- Wilson or Clopper-Pearson formulas written out: the statsmodels page lists the methods and properties but the fetch returned no formula and no example. The numeric Wilson interval in section 7a is my own arithmetic and was not run.
- Miller paper: only the HTML summary of equations was read through WebFetch (equation transcriptions as returned). The McNemar test was not looked for in a source and is not used. Bootstrap CIs were not verified from any source.
- Codex paper Appendix A (proof that 1-(1-p_hat)^k is biased) was not read (page read only to character 100,000 of 174,612). tau-bench read to character 100,000 of 177,740.
- Dataset construction: stratification and difficulty-mix method, synthetic test generation, and task-set versioning have no verified source. Production-log sourcing is verified only as "bug tracker and support queue" (fact 38). Overfitting and contamination are not discussed in the Anthropic article or in the first 100,000 characters of the develop-tests page; the held-out test set section promised there was not read.
- Latency: p95/p99 definitions, how many trials make a percentile meaningful, and "wall-clock vs API time" have no opened source. The Anthropic article's TTFT and output-tokens-per-second mention came through a summary.
- (Resolved 2026-12-01, no longer unverified.) Batch result order: the page says "Batch results can be returned in any order, and might not match the ordering of requests when the batch was created... To correctly match results with their corresponding requests, always use the `custom_id` field." and "order is not guaranteed". https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Non-sampling non-determinism (tool and environment flakiness): verified only as "shared state", "clean environment" and the glossary's temperature-0 note. No source on retries of flaky tools in evals.
- Partial credit: verified as a one-line recommendation and as binary-versus-weighted scoring; no opened source gives a weighting scheme or example.
- Each audit bullet was checked against the sources above; statuses are listed in the reply that accompanied this brief.
