# 11.2 Model selection: matching each step to the cheapest model that still passes

**Outcome:** you can move one step of an agent to a cheaper model without losing quality, and prove it with your evaluation set.

**Maturity:** the core practice in this lesson is **Established**: pick the cheapest model that passes your own evaluation set, then re-check. The docs state it directly and it needs no special features. Combining two models in one system (the "advisor" and "orchestrator" pairings in section 7) is **Emerging**. The model lineup, prices and effort defaults change often. Treat every model ID and price in this lesson as dated 2026-11-25. ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model), [optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

**Maturity of the added sections (added 2026-11, deepening):** statistics for comparing runs: **Established**. Effort and thinking settings: **Established** as API parameters, but recalibrated at each model release, so re-sweep. Escalate-on-failure by effort: **Emerging** (one measured benchmark in the docs). Model-to-model cascades and routers: **Emerging** (no measured model-to-model cascade was found in the docs read). Advisor tool: **Experimental** (beta header; the docs say "Recheck at every model release"). Gateway and multi-provider routing: **Emerging**. Distillation of current Claude models: not verified (section 7).

**Cost note:** this topic calls a model, so running the lab has a small cost. Running one evaluation set on two models multiplies the number of calls, so keep the set small. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

---

## 1. Why this matters

**In the job description**

- **R7** — "Optimize token usage, context management, caching, and model selection for cost and performance." This lesson covers the "model selection" part of that line.

**In real systems**

An agent is made of steps. One step may classify a request. Another may plan a long piece of work. These steps are not equally hard, but many agents send every step to the same model.

The price gap between models is large. On 2026-11-25, Claude Sonnet 5.5 costs $2 per million input tokens and $10 per million output tokens. Claude Haiku 5.5 costs $0.10 and $0.50 for prompts up to 100,000 tokens. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) So an easy step that runs on a larger model may be paying many times more than it needs to.

The risk is the other direction: a cheaper model may get the step wrong. The docs give the way to find out: build benchmark tests for your own use case, test with your actual prompts and data, and compare. They say: "Having a good evaluation set is the most important step in the process." ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))

So model selection is not a guess. It is an experiment with a pass rule (a numeric success rule written in advance, see 3.6).

---

## 2. Prerequisites

You need one earlier topic.

- **11.1 Measuring cost and latency per task.** You must be able to produce a cost and latency report for an agent, broken down by step. That report tells you which step is worth moving. It is also your "before" number. 11.1 saves it as `baseline_report.json`.

11.1 itself rests on two topics you have already finished, and this lesson uses both:

- **9.3 The agent evaluation harness** — a task set with pass criteria, run many times, reporting accuracy, reliability, latency and cost.
- **2.6 Prompt caching and token counting** — reading token counts from a response and turning them into a cost.

Nothing else is assumed.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 A model is chosen per step, not per agent

A **step** is one unit of work inside your agent that you can measure on its own, such as "classify the ticket" or "write the reply". Your 11.1 report already breaks cost down by step. (In 11.1, that report is made by `cost_report.py` and saved as `baseline_report.json`. Its cost function is `cost_of(usage, prices)`, and its price table is a dict named `PRICES` keyed by model ID, with keys `input`, `write_5m`, `read` and `output`. The example in section 5 uses its own `request_cost(model, usage)` and its own tuple-based `PRICES`, so the two are separate. `request_cost` does the same job as `cost_of`, and also handles 1-hour cache writes. In the lab you can instead add a Haiku 5.5 row to your 11.1 `PRICES`.)

The model is one setting on each API request. So each step can use a different model. **Model selection** means deciding, for each step, which model that step's requests go to.

### 3.2 What you trade when you choose

The docs say choosing a model means balancing capabilities, speed and cost. They list four criteria: Capabilities, Speed, Cost and Effort. ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))

- **Capabilities** — can the model do the step correctly?
- **Speed** — how long does the step take? This is the latency you measured in 11.1.
- **Cost** — what do the step's tokens cost?
- **Effort** — a setting explained in 3.5.

### 3.3 The current models

There are four current models. Each API ID is a **pinned snapshot**, meaning the ID always points to the same fixed version of the model. ([models overview](https://platform.claude.com/docs/en/models/overview))

| Model | API ID | Input / output price per million tokens | What the docs say it is for |
|---|---|---|---|
| Fable 5.2 | `claude-fable-5-2` | $8 / $40 | Highest capability: agent sessions that run for hours, deep research |
| Opus 5.5 | `claude-opus-5-5` | $4 / $20 | Complex agentic coding and enterprise work |
| Sonnet 5.5 | `claude-sonnet-5-5` | $2 / $10 | Speed and capability for everyday coding, agent and enterprise work, including agentic tool use |
| Haiku 5.5 | `claude-haiku-5-5` | $0.10 / $0.50 up to a 100,000-token prompt; $0.50 / $2.50 above it | Lowest latency and price: real-time, high-volume processing and "subagent tasks" |

Sources: IDs from [models overview](https://platform.claude.com/docs/en/models/overview), prices from [pricing](https://platform.claude.com/docs/en/about-claude/pricing), uses from [choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model).

A **subagent** is a second model call, started by a main (orchestrating) model, that does one part of the work and hands the result back. The docs list "subagent tasks" as a fit for Haiku 5.5. ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))

All four have a 1M-token context window and a 128K maximum output. ([models overview](https://platform.claude.com/docs/en/models/overview)) So for these four, context size is not what separates them.

### 3.4 Two starting points

The docs describe two ways to start. ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))

- **Efficiency-first.** Start with Claude Haiku 5.5. Test thoroughly. Check whether performance meets your requirements. "Upgrade only if necessary for specific capability gaps."
- **Capability-first.** Start with Claude Opus 5.5. Optimise your prompts. Evaluate. Then lower effort or downgrade models over time.

This lesson's outcome is the second half of capability-first: you already have a working agent, and you move one step down.

### 3.5 Effort: a second lever inside one model

**Effort** is a request setting, `output_config.effort`. It trades intelligence for latency and cost within one model. ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model), [effort](https://platform.claude.com/docs/en/build-with-claude/effort))

The levels are: ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))

| Level | Meaning in the docs |
|---|---|
| `max` | No limit on token spending, deepest reasoning |
| `xhigh` | Extended capability for long-horizon work |
| `high` | As many tokens as the task needs |
| `medium` | Balanced, moderate savings |
| `low` | Most efficient, "some capability reduction"; suits subagents and simple tasks |

Three facts about effort matter here. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))

1. If you send no value, the model's default applies. The defaults differ: `medium` on Opus 5.5 and Haiku 5.5, `high` on Sonnet 5.5 and Fable 5.2.
2. Effort affects all output tokens: text, tool calls and their arguments, and thinking. (**Thinking** is when the model reasons before it answers. Those reasoning tokens are output tokens, and they count toward `max_tokens`. You will meet a `thinking` request setting in section 6.) Lower effort means fewer and terser tool calls.
3. Effort is "a behavioral signal, not a strict token budget." It nudges the model. It does not cap spending.

The docs say: "Tuning effort is often a better lever than switching models." ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model)) So a cheaper model is not the only candidate. The same model at lower effort is a rival candidate, and you test both.

### 3.6 "Still passes" needs a rule written in advance

The docs say good success criteria are specific, measurable, achievable and relevant. The criteria they list include task fidelity, consistency, latency and price. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

A **pass rule** is your success criterion for the swap, written as numbers. **Content team's advice, not from the docs:** write the pass rule before you run anything. For example: "accuracy no more than 2 points below the baseline, measured over N repeated runs". If you choose the rule after you see the numbers, you will choose a rule that the numbers pass. This point-estimate example is refined in 3.9; at small sample sizes use an interval rule instead.

### 3.7 One run proves little, and you cannot pin the output down

Model output varies from run to run. On API version `2026-10-21`, a request that sends `temperature`, `top_p` or `top_k` returns a 400 error on every model. So you cannot reduce the variation with a temperature setting. You repeat runs instead. ([versioning](https://platform.claude.com/docs/en/api/versioning))

**Content team's advice, not from the docs:** run each case several times and compare the spread of results, not one number.

### 3.8 Cost per task, not price per token

A lower price per token does not guarantee a lower bill. **Content team's advice, not from the docs:** report cost for the whole step using your 11.1 numbers. A cheaper model that makes more tool calls or retries can lose its saving.

Three pricing facts make this concrete.

- **Haiku 5.5 is priced by prompt length.** A request whose prompt is over 100,000 tokens pays the higher prices ($0.50 / $2.50). Prompt length counts all input tokens, including cache reads and writes. Each request is priced on its own. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **Tool use has a cost floor.** The `tools` parameter, `tool_use` blocks and `tool_result` blocks all count as tokens. A hidden tool-use system prompt adds 286 tokens on Opus 5.5, Sonnet 5.5 and Haiku 5.5 when `tool_choice` is `auto` or `none` and at least one tool is sent. (`tool_choice` is a request setting that tells the model whether it may, may not, or must call a tool. `any` or `tool` forces a tool call.) For `any` or `tool` the figure differs by model: the pricing table shows 406 tokens on Haiku 5.5 and a blank cell for Opus 5.5 and Sonnet 5.5. Check the pricing table before you cost a step that forces a tool. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) (Section 3.14 explains why that cell is blank: Opus 5.5 and Sonnet 5.5 do not accept forced tool use at all. That reason is our reading of the two pages, not a statement on the pricing page.)
- **Cache read prices differ by model.** A cache read costs 0.05x the base input price on Opus 5.5 and Sonnet 5.5, 0.025x on Fable 5.2, and 0.1x on other models, which includes Haiku 5.5 ($0.01 per million tokens). ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

### 3.9 A pass rule that holds up statistically (added 2026-11, deepening) — Established

Section 3.6 said to write the pass rule first. Here is how to make it work with real numbers. A **trial** is one run of one case. A **margin** is the drop in quality you accept. A **confidence interval** (CI) is a range that the true value probably sits in. The **Wilson interval** is one way to compute a CI for a pass rate. Its **lower bound** is the low end of that range.

**Why "2 points below the baseline" fails at 3 cases x 3 runs.** That is 9 trials. One flipped trial moves the score by 11 points, which is more than the 2-point margin. Even a perfect 9 out of 9 only has a Wilson 95% lower bound of about 0.70 (content team's arithmetic: n / (n + 1.96^2) = 9 / 12.84). So 9 perfect trials cannot rule out a real pass rate of 70%. The tiny set in section 5 is only a way to learn the mechanics. It cannot prove a swap.

**What Anthropic recommends for comparing models** ([error bars post](https://www.anthropic.com/research/statistical-approach-to-model-evals)):

- Report the **standard error of the mean** (SEM) with each score. A 95% CI is the mean plus or minus 1.96 x SEM.
- Use a **paired comparison**. Both models answer the same cases, so take the difference per case. This removes the variance that comes from some cases being harder than others. The post reports that frontier-model scores on the same questions often correlate between 0.3 and 0.7, and a higher correlation gives a smaller error on the difference. Report the mean difference, its SE, its CI and the correlation.
- For repeated runs, resample the same model several times and average per case first. Then treat the case as one unit.
- If cases come in groups, **cluster** the standard errors on the group. Clustered errors can be "over three times as large as naive standard errors".
- Do a **power analysis**: state "A beats B by this margin" and compute how many cases you need.

**Formulas as the paper writes them** ([paper, HTML version](https://arxiv.org/html/2411.00640v1)):

```text
SE            = sqrt( Var(s) / n ),  Var(s) = 1/(n-1) * sum (s_i - mean)^2   (Eq. 1)
SE_Bernoulli  = sqrt( mean * (1 - mean) / n )     for 0/1 scores              (Eq. 2)
CI95          = mean +/- 1.96 * SE                                            (Eq. 3)
paired SE     = same as Eq. 1, applied to the per-case differences s_A-B     (Eq. 7)
unpaired SE   = sqrt( SE_A^2 + SE_B^2 )
n (Eq. 9)     = (z_alpha/2 + z_beta)^2 * (omega^2 + sigma_A^2/K_A + sigma_B^2/K_B) / delta^2
```

**The symbols in Eq. 9.** ([paper](https://arxiv.org/html/2411.00640v1))

- `n`: the number of questions (cases) you need.
- `delta`: the smallest difference between the two models that you want to be able to detect. The worked example uses 0.03. The paper also calls this the minimum detectable effect.
- `alpha` and `beta`: the example uses alpha = 0.05 and beta = 0.20. Reading them as the false-positive rate (you see a difference that is not real) and the false-negative rate (you miss a real one) is standard statistics, not a line we could confirm in our processed copy of the paper.
- `z_alpha/2` and `z_beta`: the matching points on the normal curve. For alpha = 0.05 and beta = 0.20 they are 1.96 and 0.8416 (our arithmetic below uses these).
- `omega^2` (omega squared): `Var(x_A) + Var(x_B) - 2 Cov(x_A, x_B)`. This is the variance of the per-case difference between model A and model B. If the two models tend to pass and fail on the same cases, the covariance is large and omega^2 is small, so you need fewer cases.
- `K_A` and `K_B`: the number of samples (runs) per question for each model.
- `sigma_A^2` and `sigma_B^2`: the variance of each model's score when one question is resampled. resources.md gives no definition for these two, so read them in the paper. The sample code below drops them (our simplification).

**Estimating omega^2 from a pilot.** Run a small pilot on both models, average the runs per case, take the per-case difference, and compute the variance of those differences (Eq. 1 applied to the differences). That variance is your omega^2 estimate. Write down where it came from. A pilot is small, so treat the estimate as rough.

The paper's worked example for Eq. 9: omega^2 = 1/9, delta = 0.03, alpha = 0.05, beta = 0.20 gives about 969 questions. (Content team's arithmetic: with z = 1.96 and 0.8416, the formula gives 969.01. Code that rounds up with `math.ceil` returns 970. Both are the same answer. Use 970 if you must have a whole number of cases.) Raising the samples per question from 1 to 10 lowers the minimum detectable effect from 13.2% to 7.5% (at n = 198). The sources say to check the symbols against the original paper before you rely on them. Two warnings from the sources: applying the Bernoulli formula to fractional scores such as F1 gives intervals that are too wide, and the statsmodels page names several binomial interval methods (`normal`, `agresti_coull`, `beta`, `wilson`, `jeffreys`) but recommends none for small samples. ([paper](https://arxiv.org/html/2411.00640v1), [statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html))

**Content team's advice, not from the docs:**

- Write the rule about the interval, not the point estimate. Example: "the cheap model passes if the lower bound of the 95% CI on the paired difference (cheap minus baseline, per case) is above minus 5 points." Choose the margin from what a failure costs.
- Only cases where the two models disagree carry information about the difference.
- A false pass (shipping a worse model) is the costly error. A false fail only wastes money. Pick your confidence level with that in mind.
- Repeated runs of one case are one cluster, not independent samples. Treating them as independent makes the CI too narrow.
- With zero failures in n runs, a rough upper bound on the failure rate is about 3 / n (the "rule of three", general statistics, not from the pages opened).
- Fix the margin and the sample size together, before you run.

Anthropic's latency cookbook shows the same discipline in practice: 154 tasks, 33 configurations of Opus 5.5, Sonnet 5.5 and Haiku 5.5, each repeated three times, significance checked with a bootstrap test at p < 0.05, and a quality bar ("accuracy at least 95% of tasks correct") fixed before optimising. Its baseline, Opus 5.5 at `medium`, scored 99.0% at $0.2512 per task. ([cookbook](https://platform.claude.com/cookbook/latency-optimization-latency-optimization))

### 3.10 Latency as a selection criterion (added 2026-11, deepening) — Established

The models table gives only relative labels: Fable 5.2 Moderate, Opus 5.5 Moderate, Sonnet 5.5 Fast, Haiku 5.5 Fastest. They are "relative to the current lineup. Actual latency depends on prompt length, output length, and thinking effort." ([models overview](https://platform.claude.com/docs/en/models/overview)) The docs give no seconds or tokens per second per model. You must measure your own.

Terms ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency), [cookbook](https://platform.claude.com/cookbook/latency-optimization-latency-optimization)):

- **TTFT** (time to first token): "the time it takes for the model to generate the first token of the response, from when the prompt was sent".
- **TTLT** (time to last token): the whole response time.
- **OTPS** (output tokens per second): the rate between first and last token.
- The cookbook's model: TTLT is about calls x TTFT + output tokens / OTPS + extra client or server latency. So a step with many calls pays TTFT many times.
- Report **p50** (the median) and **p90** (9 in 10 requests are faster than this). The cookbook says p90 matters for voice and p50 for chat.

Levers the docs name: choose the model (Haiku 5.5 is called fastest, and effort is "its main control for speed and cost"), shorten the prompt and output, set `max_tokens` (blunt, it cuts off mid-sentence), and stream. The docs say to make the prompt work well first, then reduce latency. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

Thinking affects latency and cost. Thinking tokens "are billed as output tokens, even when the thinking text isn't returned to you, and they count toward `max_tokens`". ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Fast mode** is a request setting, `speed: "fast"`. It gives "up to 2.5x higher output tokens per second at premium pricing". The gain is in OTPS, "not time to first token". It is the same model with no change in intelligence. It is listed for Fable 5.2, Mythos 5.2 and Opus 5.5. (Mythos models appear on the fast-mode and advisor pages but are outside this lesson's four-model table in 3.3.) Haiku 5.5 and Sonnet 5.5 are not in the list, so you cannot use it to speed up a cheap candidate. Opus 5.5 fast mode costs $8 / $40 per million tokens. It is not available with the Batch API or Priority Tier. `usage.speed` reports `"fast"` or `"standard"`. Fast mode has its own rate limit. Going over it returns a 429 (or 529), not a silent downgrade, and a fallback to standard speed misses the prompt cache. ([fast mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))

Latency from the designs in 3.12 and section 7: a failed first pass doubles the wall-clock time of that task, and the advisor sub-inference does not stream, so the stream pauses during the call. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence), [advisor tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool))

Add a latency line to the pass rule, for example "p90 TTLT no worse than baseline". Measure it as the cookbook does (section 5, Part 6).

### 3.11 Thinking mode: a third lever (added 2026-11, deepening) — Established

You now have three levers on a step: the **model**, the **effort**, and the **thinking mode**. The thinking mode is the `thinking` request field. What each value does depends on the model. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

| Model | Accepted `thinking` values |
|---|---|
| Opus 5.5 | No field or `"adaptive"`: adaptive thinking. `"enabled"` with `budget_tokens`, `"between_tools"` and `"disabled"` all return 400. |
| Sonnet 5.5 | Adaptive by default. `"between_tools"` turns up-front thinking off at `high` effort or below. `"enabled"` and `"disabled"` return 400. |
| Haiku 5.5 | Adaptive by default. `"disabled"` turns thinking off at `high` effort or below. `"enabled"` and `"between_tools"` return 400. |
| Fable 5.2 | Adaptive only. The rest return 400. |

"At `high` effort or below" means `low`, `medium` and `high` work, and `xhigh` and `max` return 400. **Adaptive thinking** means the model decides how much to think. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

More facts that matter for a swap:

- On Sonnet 5.5, `between_tools` takes no other field. `display`, `budget_tokens` and `block_binding` return 400. A per-message `output_config.effort` that differs from the level in effect also returns 400. Short progress updates between tool calls still come back as `thinking` blocks. ([Sonnet 5.5 what's new](https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5))
- Opus 5.5 error text: `"thinking.type.disabled" is not supported for this model. Use "thinking.type.adaptive" and "output_config.effort" to control thinking behavior.` ([Opus 5.5 what's new](https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5))
- `thinking.display` can be `"summarized"` (a summary of the reasoning) or `"omitted"` (the default on Claude 5 and later, an empty `thinking` field). Either way the block is billed the same. Select content blocks by `type`, not by position, because a response can start with `thinking` blocks even if the request never mentions thinking. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking), [Haiku 5.5 what's new](https://platform.claude.com/docs/en/models/haiku-5-5/whats-new-haiku-5-5))
- Switching models in the middle of a conversation: each thinking block records the model that made it. A block the target cannot read is dropped before the model sees it. The request still succeeds and dropped blocks are not billed. Carrying reasoning over, for example Sonnet 5.5 to Opus 5.5, works "on the Claude API and Claude Models on Google Cloud (Google managed) only". Keep conversations append-only, because a changed `system`, `tools` or earlier message can fail the prefix check (it might or might not be a 400). ([Opus 5.5 what's new](https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5), [Sonnet 5.5 what's new](https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5))
- Haiku 5.5 keeps the thinking blocks of all earlier assistant turns in context, and they count as input tokens. Haiku 4.5 kept only the latest turn's. So multi-turn cost rises. Thinking block clearing is the documented way to remove them. ([Haiku 5.5 what's new](https://platform.claude.com/docs/en/models/haiku-5-5/whats-new-haiku-5-5))

Anthropic's measured Haiku 5.5 tuning ([prompting Haiku 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5)): moving `low` to `medium` roughly halved early stopping in a long coding-agent prompt and "more than doubled the output tokens for each attempt". So a higher effort buys quality with tokens. Haiku 5.5 sometimes skips a search at `low` with long system prompts. Reasoning-like text in user-facing replies shows up more with thinking off or at `low`, and the guide suggests adaptive thinking and `medium`. At `xhigh` in multi-turn chats it can end a turn with no visible text, so check for empty replies.

In your results table, the candidates are rows of (model, effort, thinking mode). Change one column at a time.

### 3.12 Routing, escalation and cascades (added 2026-11, deepening) — Emerging

So far you chose one model per step, for all requests. Two designs choose a model per request.

**A router** classifies each input and sends it down a path. The docs say: "Routing classifies an input and directs it to a specialized followup task." Classification can be done by an LLM or by a more traditional classification model or algorithm. One named use is to send easy or common questions to smaller, cost-efficient models and hard or unusual ones to more capable models. The post's example names Claude Haiku 4.5 and Claude Sonnet 4.5, which are older than the current lineup. The same post advises "finding the simplest solution possible, and only increasing complexity when needed". ([Building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

**An escalation policy** (what people call a **cascade**) runs everything cheap first and re-runs only the failures on something stronger. The word "cascade" is not in the docs text we read. The docs describe the idea like this: "When a task's outcome is checkable, the cheapest policy on the effort curve is not a fixed setting: run every task at a low setting and re-run only the failures at a higher one." ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

The docs' measured result, on effort levels of one model:

| Policy | Solved | Cost per task |
|---|---|---|
| `low`, failures re-run at `high` | about 97% | about $0.17 |
| `medium`, failures re-run at `high` | about 97% | about $0.24 |
| everything at `high` | 95.3% | $0.29 |

Two conditions, as the docs state them. First, you need a failure signal: "a checker that passes bad work lets those failures through". Second, "every first-pass failure takes two runs' worth of wall-clock time", so you pay for the saving in latency on the failures. The docs say to use the policy "for the saving, not the lift", because most of the small lift is the second attempt. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

**What is not verified.** The docs measured this across effort levels of one model, not across models. No source we opened gives a measured model-to-model cascade, for example Haiku 5.5 first and Sonnet 5.5 on failure. If you build one, your own evaluation is the only evidence. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

**Content team's advice, not from the docs:**

- Cost per task is roughly cheap cost + escalation rate x expensive cost (our formula). Log the first-pass pass rate and the escalation rate. If the checker passes bad work, the formula hides the quality loss.
- Start a router as a rule or a small classifier on features you already have (task type, input length, tool set) before you build a model-based router.
- Measure router errors as their own evaluation: what share of hard cases went to the cheap model.
- Rank rivals by cost per successful task: the total cost of all attempts, retries, escalations and judge calls, divided by the tasks that passed.

### 3.13 Grading open-ended steps with an LLM judge (added 2026-11, deepening) — Established for the patterns, bias handling not verified

Exact match only works for clear-cut answers. For a step such as "write the reply", you need another grader. The docs say code-based graders suit clear-cut answers and LLM grading suits nuance such as empathy or tone. They also say "Automate when possible" and "Prioritize volume over quality": more questions graded automatically with slightly lower signal beat fewer questions graded by hand. ([define-success](https://platform.claude.com/docs/en/test-and-evaluate/define-success))

Two LLM-grading patterns are shown. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

- **Likert scale**: "a psychometric scale that uses an LLM to judge subjective attitudes or perceptions". Example: rate tone from 1 to 5.
- **Binary classification**: example: does a response contain PHI? Answer `yes` or `no`.

The prompts constrain the output ("Output only the number." or "Output only 'yes' or 'no'.") and the code parses it with `int(...)` or `.strip().lower()`. The docs' code comment in both graders says: "Generally best practice to evaluate with a different model from the one used to generate the evaluated output." The sample grader calls `claude-opus-5-5`. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**What the docs do not show.** Their samples return a bare token. They show no reasoning field, no bias test and no check of agreement with human labels. We found no source on judge bias or calibration (position, verbosity, self-preference). ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**Content team's advice, common practice, not taken from the pages opened:** hand-label a sample (say 30 to 50 cases), compute how often the judge agrees with your labels, and swap the answer order to test position bias. Count answers the judge returns in the wrong format as their own category, not as a "no".

### 3.14 Forced tool use differs per model (added 2026-11, deepening) — Established

**Forced tool use** means setting `tool_choice` to `{"type": "any"}` (must call some tool) or `{"type": "tool", "name": "..."}` (must call that tool). What the docs say ([Opus 5.5 what's new](https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5), [Sonnet 5.5 what's new](https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5)):

- Claude Opus 5.5 and Claude Sonnet 5.5 do not support it. A request returns a 400 `invalid_request_error` with the message `tool_choice: type "tool" and "any" are not supported for this model.`
- `{"type": "auto"}` (the default) and `{"type": "none"}` are supported. The same check applies to the token counting endpoint.
- The docs' replacement: keep `tool_choice: {"type": "auto"}` and set `strict: true` (strict tool use), or move the schema to structured outputs. To make the model call a tool instead of answering in text, say in the prompt when the tool applies. ([Opus 5.5 what's new](https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5))
- The advisor page lists Fable 5.2, Mythos 5.2, Opus 5.5, Sonnet 5.5, Fable 5.1 and Mythos 5.1 executors as rejecting `tool` and `any`. (Mythos models are outside this lesson's four-model table. Content team's note: the Fable 5.2 entry comes from this advisor-page list. The Opus 5.5 page says its breaking changes also apply on Fable 5.1, not 5.2. So for Fable 5.2 in a plain, non-advisor request, treat the rejection as inferred and confirm it with a real call.) ([advisor tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool))
- Haiku 5.5: its "What's new" breaking-change list does not include forced tool use, and its prompting guide lists forcing the call with `tool_choice` as one of three options for a skipped tool call when thinking is off with JSON output ("this restored the tool call, though the model then writes no text before the call"). So the docs show Haiku 5.5 accepting forced `tool_choice`. ([Haiku 5.5 what's new](https://platform.claude.com/docs/en/models/haiku-5-5/whats-new-haiku-5-5), [prompting Haiku 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5))
- Forced tool use and thinking. The advisor page says: "Forcing tool use cannot be combined with manual extended thinking (`thinking: {type: "enabled"}`): the API returns a `400 invalid_request_error` if you enable both. Adaptive thinking supports forced tool use." So forced `tool_choice` is documented as compatible with adaptive thinking. Haiku 5.5 thinking is adaptive by default (3.11 table), and `"enabled"` returns 400 on Haiku 5.5 anyway. The define-tools page adds that with `any` or `tool` the response starts with a tool call, with no text before it and no `thinking` block. ([advisor tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool), [define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)) Remaining caveat: no page we read names Haiku 5.5 with forced `tool_choice` and thinking together, so confirm it with a real call on Haiku 5.5. The advisor page was read to character 100,000 of 109,575.

**Direction matters** (content team's reading of the facts above). Going from Opus 5.5 or Sonnet 5.5 down to Haiku 5.5 does not break forced `tool_choice`. Going the other way does. Check the direction of your swap.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[11.1 report: cost and latency per step] --> B[Pick ONE step to move]
    B --> C[Write the pass rule before running]
    C --> D[Baseline: current model, effort set explicitly, N runs per case]
    D --> E[Candidate 1: cheaper model, same effort, same prompt, tools and cases]
    D --> F[Candidate 2: current model, lower effort]
    E --> G{Meets the pass rule?}
    F --> G
    G -- no --> H[Keep the current model for this step. Record why.]
    G -- yes --> I[Compare cost per task and latency for the whole step]
    I --> J[Final check on held-out cases]
    J --> K[Change the step's model in config. Keep the old ID for rollback.]
```

### What stays fixed and what changes

```text
                 Baseline            Candidate 1         Candidate 2
model            claude-sonnet-5-5   claude-haiku-5-5    claude-sonnet-5-5
effort           medium (explicit)   medium (explicit)   low
prompt           same                same                same
tools            same                same                same
eval cases       same                same                same
runs per case    N                   N                   N
```

Held-out cases (used in the last check of the diagram) are cases kept aside and never looked at while tuning. Each candidate differs from the baseline in exactly one row. The models and effort values in this table are an example. Yours come from your own agent.

### Step by step

1. **Read your 11.1 report.** Find the steps that cost the most in total. A step that is cheap already is not worth an experiment.
2. **Pick one step.** Content team's advice: swap one step at a time and keep everything else fixed (prompt, tools, evaluation set, effort). Otherwise you cannot say what caused a change.
3. **Check that your evaluation set exercises that step.** Content team's advice: the set must cover the step you move, including its hard cases. A set that never exercises the step proves nothing. The docs agree on the general point: evaluations should be task-specific and include edge cases. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
4. **Write the pass rule.** Numbers for accuracy, and limits for cost and latency, decided before you see results (section 3.6).
5. **Measure the baseline.** Run the step's cases on the current model, several times each. Set effort explicitly. Record accuracy and cost per call from the response `usage` object. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))
6. **Run candidate 1: the cheaper model at the same effort.** Change only the model ID. Set effort to the same explicit value. If you leave effort out, it silently changes too, because the defaults differ between models (section 3.5). ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))
7. **Run candidate 2: the current model at lower effort.** The docs say: "Tune one model before you add a second: sweep effort on your current model first." ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))
8. **Compare.** The docs list what to compare: accuracy, response quality and handling of edge cases. Then weigh performance against cost. ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))
9. **Apply the pass rule.** If no candidate passes, keep the current model. That is a valid result. Record it.
10. **Do a final check on held-out cases.** A **held-out** case is one you kept aside and never looked at while tuning. Content team's advice: use held-out cases for the final check, so you know you did not tune the prompt to the cases.
11. **Make the change in one place.** Content team's advice: keep the model ID in one config value per step. Rollback is then a one-line change.

### Extra checks around the flow (added 2026-11, deepening)

**Pre-flight: ask the Models API what the candidate supports — Established.** Before step 6, read the candidate's `capabilities` instead of finding a 400 in production. ([List Models](https://platform.claude.com/docs/en/api/models/list), [models overview](https://platform.claude.com/docs/en/models/overview))

```bash
curl https://api.anthropic.com/v1/models \
    -H 'anthropic-version: 2026-10-21' \
    -H "Authorization: Bearer $ANTHROPIC_API_KEY"
```

What the endpoint gives you ([List Models](https://platform.claude.com/docs/en/api/models/list)):

- Query parameters: `after_id`, `before_id`, `lifecycle` (an array of `active`, `deprecated`, `retired`, up to 3; the default returns active and deprecated) and `limit` (default 20, range 1 to 1000). The response has `data`, `first_id`, `last_id` and `has_more`. With the default limit of 20 you may need to page.
- Each model (`ModelInfo`) has `id`, `display_name`, `type`, `created_at`, `lifecycle`, `deprecated_at`, `retires_at`, `line`, `max_input_tokens`, `max_tokens` and `capabilities`. `line` is `haiku`, `sonnet`, `opus`, `fable`, `mythos` or null, and the docs say "do not infer a line from the `id`".
- `capabilities` is typed "`ModelCapabilities` or null", so it can be null. When it is not null, it always has these keys: `batch`, `citations`, `code_execution`, `context_management`, `effort` (`low`, `medium`, `high`, `max`, and `xhigh` which can be null), `image_input`, `pdf_input`, `server_tools` (`web_search`, `code_execution`), `structured_outputs` and `thinking` (`types.adaptive`, `types.enabled`, `types.disabled`, `types.between_tools`). Each leaf is `{"supported": bool}`.
- `thinking.types.disabled.supported` is false "exactly when a request that sends it gets a 400 from this model". Even when it is true, the request can still fail for another reason, such as an effort level not allowed with thinking off. The docs' example: for Sonnet 5.5 the API reports `between_tools.supported` true and `disabled.supported` false.
- Limits of the check: the `server_tools` key does not cover other server tools such as web fetch, and a supported tool can still be rejected for your organization (for example an admin turned web search off). The `capabilities` object has no key for forced `tool_choice`, so keep a separate test for that (section 3.14).

A small check you can run on the saved response (learning prototype; save the curl output to `models.json` first):

```python
import json

def capability_problems(models_json, model_id, efforts=("low", "medium"),
                        thinking_type="adaptive"):
    models = {m["id"]: m for m in models_json["data"]}
    caps = models[model_id]["capabilities"]
    if caps is None:  # the field is "ModelCapabilities or null"
        return ["capabilities not reported"]
    problems = []
    for level in efforts:
        leaf = caps["effort"].get(level)  # xhigh can be null
        if not (leaf and leaf["supported"]):
            problems.append(f"effort {level} not supported")
    if not caps["thinking"]["types"][thinking_type]["supported"]:
        problems.append(f"thinking type {thinking_type} not supported")
    return problems

with open("models.json") as f:
    print(capability_problems(json.load(f), "claude-haiku-5-5"))
```

Not run by the content team — you will run and verify it in the lab.

The shape of the response comes from the docs' schema. The function is ours. It reads only the keys named above. If `capabilities` is null, the function returns `["capabilities not reported"]` instead of failing with a `TypeError`; treat that as "unknown, test with a real call". If the model is not on the first page of results, `models[model_id]` raises a `KeyError`: fetch more pages or raise `limit`.

**Extra steps for the added designs (Emerging).** After step 10, if you use a router or an escalation policy (3.12), also measure the first-pass pass rate, the escalation rate and cost per successful task. Docs' own four-step method for any multi-model design ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)):

1. Pull tasks from production logs, weighted like real traffic. Write outcome checks. Record cost per task beside the score.
2. Baseline the model tiers across effort levels and plot score against spend.
3. If a gap remains, add the strategy that fits and re-run.
4. "Run the winner in shadow on a traffic slice before cutover, then keep the suite running." Our plain-English reading of "shadow": the candidate also handles a slice of real traffic, while the old model's answers are the ones that are used.

---

## 5. Small working example

The example is one script, shown in two parts. Put Part 2 directly below Part 1 in the same file.

The step being moved is "classify a support ticket". It is a single model call with no tools, so the example stays short. The three tickets are made up for illustration. Your lab uses your own step and your own evaluation set.

### Part 1 — cost of one request, for any model (learning prototype)

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment

# Dollars per million tokens: (input, cache read, output). Dated 2026-11-25.
PRICES = {
    "claude-sonnet-5-5": (2.00, 0.10, 10.00),
    "claude-haiku-5-5": (0.10, 0.01, 0.50),  # only for prompts up to 100,000 tokens
}

def request_cost(model, usage):
    input_price, cache_read_price, output_price = PRICES[model]
    writes = usage.cache_creation
    writes_1h = writes.ephemeral_1h_input_tokens if writes else 0
    writes_5m = writes.ephemeral_5m_input_tokens if writes else 0
    return (
        usage.input_tokens * input_price
        + writes_1h * input_price * 2.0    # 1-hour cache write: 2x input price
        + writes_5m * input_price * 1.25   # 5-minute cache write: 1.25x input price
        + (usage.cache_read_input_tokens or 0) * cache_read_price
        + usage.output_tokens * output_price
    ) / 1_000_000
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' cost-per-request sample. What we changed: the docs sample hard-codes three price constants for Claude Opus 5.5 and computes the cost inline. We moved the prices into a `PRICES` dictionary keyed by model ID and wrapped the formula in a function. The formula itself is unchanged. Source: [optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence). Prices from [pricing](https://platform.claude.com/docs/en/about-claude/pricing).

**What each important part does**

- `PRICES` holds one row per model. You cannot compare two models with one set of price constants. Even the cache read multiplier differs by model. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- `usage` is the `usage` object from a response. It carries `input_tokens`, `output_tokens`, `cache_read_input_tokens` and `cache_creation`. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))
- `usage.cache_creation` may be empty, so the code falls back to 0 for both cache-write counts.
- The two cache-write lines apply the multipliers: 2x the input price for a 1-hour write, 1.25x for a 5-minute write. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- Dividing by `1_000_000` converts "dollars per million tokens" into dollars.
- **Known weakness, left in on purpose:** the Haiku 5.5 row is right only for prompts up to 100,000 tokens. Above that, the prices are $0.50 / $2.50. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) This function does not check prompt length. You will handle that in the lab.

### Part 2 — the same cases on two models (learning prototype)

```python
STEP_PROMPT = ("Classify this support ticket as billing, bug or other. "
               "Reply with one word.\n\n")
CASES = [
    ("I was charged twice this month.", "billing"),
    ("The export button crashes the app.", "bug"),
    ("Do you have an office in Pune?", "other"),
]
RUNS = 3  # repeats per case: temperature cannot be set, so we repeat instead

def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()

def run_step_eval(model, effort):
    passed, cost = 0, 0.0
    for ticket, correct in CASES:
        for _ in range(RUNS):
            message = client.messages.create(
                model=model, max_tokens=1024,
                messages=[{"role": "user", "content": STEP_PROMPT + ticket}],
                output_config={"effort": effort},
            )
            text = next((b.text for b in message.content if b.type == "text"), "")
            passed += evaluate_exact_match(text, correct)
            cost += request_cost(model, message.usage)
    total = len(CASES) * RUNS
    return passed / total, cost / total

for model in PRICES:
    accuracy, cost_per_call = run_step_eval(model, "medium")
    print(f"{model}: accuracy {accuracy:.0%}, cost per call ${cost_per_call:.6f}")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from two docs samples. `evaluate_exact_match` is copied unchanged from the docs' exact-match grader. The `client.messages.create` call follows the docs' `get_completion` function, with three changes: the model ID is a parameter instead of the hard-coded `claude-opus-5-5`; `output_config={"effort": effort}` is added, in the form the effort page shows; and `next(...)` has a default of `""`. The cases, the repeat loop and the totals are ours. Sources: [develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests), [effort](https://platform.claude.com/docs/en/build-with-claude/effort).

**What each important part does**

- `STEP_PROMPT` and `CASES` are shared by both models. Nothing about the prompt or the cases changes between runs. Only the model changes.
- `RUNS = 3` repeats every case. Sampling settings such as `temperature` return a 400 on the current API version, so repeating is the only way to see the variation. ([versioning](https://platform.claude.com/docs/en/api/versioning)) Three is a small number chosen to keep the example cheap.
- `evaluate_exact_match` is a **grader**: code that decides whether one output is correct. Exact match is one of the grading methods the docs name. The others are cosine similarity, ROUGE-L, an LLM-based Likert scale and LLM-based binary classification. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- `model=model` is the swap. It is the only thing that differs between the two runs.
- `output_config={"effort": effort}` sets effort explicitly, and the last loop passes `"medium"` to both models. This matters. Sonnet 5.5 defaults to `high` and Haiku 5.5 defaults to `medium`. If you left effort out, the two runs would differ in model and in effort. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))
- `passed += evaluate_exact_match(...)` adds 1 for a pass and 0 for a fail, because Python counts `True` as 1.
- `max_tokens=1024` is a cap that thinking tokens also count toward (section 3.5). This applies to every current model, not only Haiku 5.5. Thinking tokens "count toward `max_tokens`" ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking)). Opus 5.5 uses adaptive thinking whether or not you send the field, and Sonnet 5.5 and Haiku 5.5 are adaptive by default (3.11 table). The docs say a small `max_tokens` on Haiku 5.5 "can stop after a `thinking` block and before any text" ([Haiku 5.5 what's new](https://platform.claude.com/docs/en/models/haiku-5-5/whats-new-haiku-5-5)). So on any configuration, including your baseline, a small cap can be used up before any text comes back. Then `text` is `""` and the case grades as a fail. Check every configuration: if a failing `text` is empty, print `message.stop_reason`. If it is `max_tokens`, raise `max_tokens` for all configurations and rerun.
- `request_cost(model, message.usage)` prices each call with that model's own prices.
- The function returns accuracy and average cost per call. Both numbers come from the same runs, so they describe the same behaviour.

**What this prototype does not do**

- It has no pass rule in code. You compare the two printed lines by eye. In the lab you write the rule down first and check against it.
- It reports an average only. It does not show the spread across runs.
- It measures a one-call step. A step with tools makes several calls, and you must add up the cost of all of them (section 3.8).
- It does not measure latency. Use your 11.1 measurements for that.
- Exact match is strict. An answer of "Billing." with a full stop fails, because `strip()` removes only surrounding whitespace. This follows from the code above. A fail like that is a grader problem, not a model problem, so read the failing outputs before you blame the model.
- It does not handle API errors or retries (topic 2.4).
- Parts 3 to 7 below (added 2026-11, deepening) close some of these gaps: statistics, an escalation policy, an LLM judge, timing, and a multi-call step cost.

### A worked cost comparison, by hand

Suppose one call of the step uses 2,000 input tokens and 300 output tokens, with no caching. These token counts are made up to show the arithmetic. The prices are from the [pricing](https://platform.claude.com/docs/en/about-claude/pricing) page.

```text
Sonnet 5.5:  (2,000 x $2.00  +  300 x $10.00) / 1,000,000  =  $0.007000
Haiku 5.5:   (2,000 x $0.10  +  300 x $0.50)  / 1,000,000  =  $0.000350
```

That is a 20-times difference for the same token counts. But the cheaper model will not necessarily use the same number of tokens or calls. Measure it.

### Part 3 — a pass rule with an interval (added 2026-11, deepening) (learning prototype)

This follows section 3.9. It needs `pip install statsmodels`. Feed it per-case pass rates, each already averaged over that case's runs.

```python
import math
from statsmodels.stats.proportion import proportion_confint

def wilson_interval(passed, trials):
    return proportion_confint(passed, trials, alpha=0.05, method="wilson")

def cases_needed(omega2, delta, z_alpha=1.96, z_beta=0.8416):
    # Eq. 9 with the sigma terms dropped (our simplification)
    return math.ceil((z_alpha + z_beta) ** 2 * omega2 / delta ** 2)

def paired_difference(base_rates, cand_rates):
    """Per-case pass rates (0 to 1), same case order in both lists."""
    diffs = [c - b for b, c in zip(base_rates, cand_rates)]
    n = len(diffs)
    if n < 2:
        raise ValueError("need at least 2 cases")
    mean = sum(diffs) / n
    var = sum((d - mean) ** 2 for d in diffs) / (n - 1)
    se = (var / n) ** 0.5
    return mean, se, mean - 1.96 * se, mean + 1.96 * se

def candidate_passes(base_rates, cand_rates, margin, min_cases):
    """margin and min_cases are fixed BEFORE running (min_cases from Eq. 9).
    Returns True (pass), False (fail) or None (no verdict)."""
    n = len(base_rates)
    if n < min_cases:
        return None  # too few cases to decide: no verdict, and not a pass
    mean, se, lower, _ = paired_difference(base_rates, cand_rates)
    if se == 0:  # every difference is equal: the interval is [mean, mean]
        return None  # no disagreement to learn from: no verdict
    return lower > -margin
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the formulas in the paper (Eq. 1, 3 and 7 in 3.9) and the `proportion_confint` signature on the statsmodels page. The code itself is ours. Sources: [paper](https://arxiv.org/html/2411.00640v1), [statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html).

- `wilson_interval(9, 9)` is the 9-out-of-9 case from 3.9. Its lower bound should come out near 0.70 (our arithmetic).
- `paired_difference` takes the per-case difference, then applies Eq. 1 to the differences. That is Eq. 7. The interval is mean plus or minus 1.96 x SE (Eq. 3).
- `cases_needed` is Eq. 9 with the sigma terms left out (our simplification, not the paper's full formula). `cases_needed(1 / 9, 0.03)` gives 970 because `math.ceil` rounds 969.008 up. Use it to set `min_cases` before you run. The `omega2` input is the pilot estimate from 3.9.
- `paired_difference` raises `ValueError` when there are fewer than 2 cases, because Eq. 1 divides by `n - 1`. Without that check, one case gives a `ZeroDivisionError`.
- `candidate_passes` is the rule "the lower bound is above minus the margin". The margin has no default on purpose: write it down before you run. A 5-point margin is an example, not a recommendation from a source.
- **A tiny set does not always give a wide interval.** If every per-case difference is equal, for example both models score 100% on all 3 cases, the variance is 0, the SE is 0 and the interval is `[0, 0]`. A rule that only reads the lower bound then returns a pass. That is a false pass. The data held no disagreement, so it said nothing about the difference. Two guards in the code stop this. First, `min_cases` returns `None` (no verdict) for a set that is smaller than the size you fixed in advance. Second, when `se == 0` the function also returns `None`. The lab's `interval_verdict` (Step 9b) does the same and prints `NO VERDICT`. We chose `None` over a Wilson fallback on the candidate's own pass rate, because that fallback pools runs as if they were independent, which makes it optimistic (mistake 16). A `None` is not a pass: add cases, with hard ones, and rerun. The rule of three (3.9) is a separate way to bound the failure rate when there are zero failures.
- With few cases and some disagreements, the interval is wide, and that is the point: the data cannot decide. This function relies on the normal approximation, and the statsmodels page gives no small-sample guidance. Use many cases.
- Lab coverage: lab Step 9b feeds your real per-case pass rates (`case_rates`, each case's passes divided by `RUNS`) into the interval rule and records the verdict next to the point-rule verdict. Step 9b uses its own `interval_verdict`, which has the same `se == 0` behaviour as `candidate_passes` here. Steps 13 and 14 run the arithmetic on synthetic numbers.

### Part 4 — escalate on failure (added 2026-11, deepening) (learning prototype)

Put this below Parts 1 and 2: it reuses `client`, `request_cost`, `STEP_PROMPT` and `CASES`. It is a design sketch for section 3.12. The docs measured escalation across effort levels of one model, not across two models.

```python
VALID = {"billing", "bug", "other"}

def call_step(model, effort, ticket):
    message = client.messages.create(
        model=model, max_tokens=1024,
        messages=[{"role": "user", "content": STEP_PROMPT + ticket}],
        output_config={"effort": effort},
    )
    text = next((b.text for b in message.content if b.type == "text"), "")
    return text.strip().lower(), request_cost(model, message.usage)

def cascade(ticket, first=("claude-haiku-5-5", "medium"),
            second=("claude-sonnet-5-5", "medium")):
    text, cost = call_step(*first, ticket)
    if text in VALID:               # the failure signal: a weak, format-only check
        return text, cost, False
    text2, cost2 = call_step(*second, ticket)
    return text2, cost + cost2, True  # both attempts are paid for

escalated, total_cost = 0, 0.0
for ticket, correct in CASES:
    answer, cost, did_escalate = cascade(ticket)
    escalated += did_escalate
    total_cost += cost
print(f"escalation rate {escalated / len(CASES):.0%}, cost ${total_cost:.6f}")
```

Not run by the content team — you will run and verify it in the lab.

All of it is ours, built from `run_step_eval` in Part 2. What to notice:

- The failure signal is only "the answer is one of three words". A wrong but well-formed answer passes it. The docs warn that "a checker that passes bad work lets those failures through". A real checker for this step would compare with a known answer, which you only have on your evaluation set, not in production.
- A failure on the first call costs two calls and two calls' worth of time (section 3.12).
- It returns the escalation flag so you can log the escalation rate. Cost per task is the sum of both attempts.

### Part 5 — an LLM judge for a step with no single right answer (added 2026-11, deepening) (learning prototype)

```python
JUDGE_MODEL = "claude-opus-5-5"  # keep it different from the model being tested

def judge_binary(answer_text, criterion):
    prompt = (f"Criterion: {criterion}\n\nAnswer to judge:\n{answer_text}\n\n"
              "Does the answer meet the criterion? Output only 'yes' or 'no'.")
    message = client.messages.create(
        model=JUDGE_MODEL, max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )
    text = next((b.text for b in message.content if b.type == "text"), "")
    return text.strip().lower()  # 'yes', 'no', or something unexpected: count it
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' binary-classification grader pattern (a prompt that ends "Output only 'yes' or 'no'." and a `.strip().lower()` parse) and from the `get_completion` sample. The criterion prompt text is ours. Sources: [develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests), [define-success](https://platform.claude.com/docs/en/test-and-evaluate/define-success).

- The judge model is not the model under test, following the docs' code comment. The docs' sample calls `claude-opus-5-5`; that choice is also theirs.
- It returns the raw word, not a boolean, so you can count answers that are neither `yes` nor `no`.
- No bias or agreement check is in the code. See 3.13 for what you must add yourself.

### Part 6 — timing one call: TTFT and TTLT (added 2026-11, deepening) (learning prototype)

The loop body is the cookbook's timing core, unchanged (resources.md reference code F). We wrapped it in a complete function. The cookbook notebook was only read in abridged form, so the wrapper is ours. Two details are now sourced from the Python SDK page. First, `client.messages.stream(...)` is a context manager with `get_final_message()`. The page shows it in the async form only, and the sync form is the same without `async` and `await`, as the cookbook's sync `with api.stream(...)` shows. Second, `max_retries` is set on the client: `Anthropic(max_retries=0)`, where the default is 2. By default the SDK retries on connection errors, timeouts, 408, 409, 429 and 5xx, so with the default a failed call can be silently repeated and inflate the time you measure. ([cookbook](https://platform.claude.com/cookbook/latency-optimization-latency-optimization), [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

```python
import time
import anthropic

# max_retries=0 keeps retries outside the timed section (cookbook); constructor form from the Python SDK page.
client = anthropic.Anthropic(max_retries=0)

def timed_stream(client, **request):
    marks = {}
    start = time.perf_counter()
    with client.messages.stream(**request) as stream:
        for event in stream:
            if event.type == "content_block_delta":
                kind = event.delta.type.removesuffix("_delta")
                if kind == "text" or (kind == "thinking" and event.delta.thinking):
                    marks.setdefault(kind, time.perf_counter() - start)
        message = stream.get_final_message()
    return message, {**marks, "done": time.perf_counter() - start}
```

Not run by the content team — you will run and verify it in the lab.

Now time both configurations in alternating order and report p50 and p90 TTLT (the cookbook's practice: several runs, alternating order, medians; the helper is ours):

```python
import statistics

def p50_p90(values):
    return statistics.median(values), statistics.quantiles(values, n=10)[8]

def compare_ttlt(configs, rounds=10):
    """configs: {"name": request_kwargs}. Needs at least 2 rounds."""
    done = {name: [] for name in configs}
    names = list(configs)
    for i in range(rounds):
        order = names if i % 2 == 0 else names[::-1]  # alternate the order
        for name in order:
            _, marks = timed_stream(client, **configs[name])
            done[name].append(marks["done"])
    return {name: p50_p90(v) for name, v in done.items()}
```

Not run by the content team — you will run and verify it in the lab.

Lab coverage: lab Step 19b runs `timed_stream` live against the baseline and the candidate (20 short paid calls) and reports TTFT and TTLT percentiles. `compare_ttlt` above is the same idea as a helper, so use either one, with the same prompt, tools and effort on both models, and record p50 and p90 TTLT next to cost. Parts 4, 5 and 7 and the advisor sample are not run live in the lab, so test them on a few cases before you trust them.

- The clock starts before the request. The first `thinking` and first `text` delta are recorded with `setdefault`, so only the first one counts. The stream finishing is "done", which is TTLT.
- The cookbook sets `max_retries=0` so retries stay outside the timed section, and runs each variant several times in alternating order, reporting medians. Do the same, and report p50 and p90 (3.10).
- Fast mode cannot be used to speed up Haiku 5.5 or Sonnet 5.5, so a latency comparison of a cheap candidate uses standard speed.

### Part 7 — cost of a multi-call step (added 2026-11, deepening) (learning prototype)

Part 2 measured a one-call step. A step with tools makes several calls. Price each call with `request_cost` and add them up. The docs' rule: price each of five token counts at its own rate (uncached input, 5-minute and 1-hour cache writes, cache reads, output) and sum across the task's requests. With the advisor tool or compaction, some tokens appear only in `usage.iterations`, so sum over that too. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

```python
def step_cost(model, usages):
    """usages: the .usage object of every request the step made."""
    return sum(request_cost(model, u) for u in usages)

# per task, over all tasks:  cost per successful task = total cost / tasks that passed
```

Not run by the content team — you will run and verify it in the lab.

`step_cost` is ours and covers only requests billed at one model's rates. With an advisor, entries in `usage.iterations` bill at different rates (section 7), and this function does not handle that. The "cost per successful task" line is the content team's advice: count retries and escalations in the numerator, and only passing tasks in the denominator.

**A tool-using step (learning prototype).** The sketch below runs a loop: call the model, and while it asks for a tool, run the tool, send back the result and call again. It saves each response's `usage`, then prices the list with `step_cost`. Facts from resources.md: the `tools` parameter, `tool_use` blocks and `tool_result` blocks all count as tokens, and a hidden tool-use system prompt adds 286 tokens per request on Opus 5.5, Sonnet 5.5 and Haiku 5.5 when `tool_choice` is `auto` or `none`. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

The loop follows the tool-use docs. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls), [build-a-tool-using-agent](https://platform.claude.com/docs/en/agents-and-tools/tool-use/build-a-tool-using-agent), [define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

- A client tool has `name`, `description` and `input_schema` (a JSON Schema object). The tools go in the top-level `tools` parameter.
- When the model calls a tool, the response has `stop_reason` of `tool_use` and one or more `tool_use` blocks, each with `id`, `name` and `input`.
- You run each tool. Then you send a new request with the earlier messages, the response's `content` added unchanged as an `assistant` message, and a `user` message with one `tool_result` block per `tool_use` block, "even if the tool failed". Send the same `tools` again. If `stop_reason` is `tool_use` again, repeat.
- A `tool_result` has `type`, `tool_use_id` (the `id` of the `tool_use` block), `content` (a string or a list of content blocks) and an optional `is_error` set to `true` if the tool failed.
- In the user message the `tool_result` blocks come first and any text comes after them. Text before a `tool_result` causes a 400.
- The docs warn that after an error the model "might then call the tool again ... so limit how many retries your loop allows". The docs' tutorial loop has no iteration cap in the part we read, so the `max_calls` cap below is our addition.
- We leave `tool_choice` at its default (`auto`), because `any` and `tool` return a 400 on Opus 5.5 and Sonnet 5.5 (3.14). The define-tools page agrees and names Haiku 5.5 as accepting forced tool use.

Where we differ from the docs' tutorial loop (resources.md reference code G): the tutorial sets `disable_parallel_tool_use: True` and handles one `tool_use` block per turn. Our loop handles every `tool_use` block in a response and sends one `tool_result` for each, as the handle-tool-calls page says. Our stand-in `run_tool` never fails, so the sample does not show `is_error`.

```python
TOOLS = [{"name": "lookup_order",
          "description": "Look up an order by id when the ticket mentions an order number.",
          "input_schema": {"type": "object",
                           "properties": {"order_id": {"type": "string"}},
                           "required": ["order_id"]}}]

def run_tool(name, args):  # stand-in: replace with your real tool
    return "order 1234: charged twice, refund pending"

def tool_step(model, effort, ticket, max_calls=8):
    messages, usages = [{"role": "user", "content": ticket}], []
    for _ in range(max_calls):
        message = client.messages.create(
            model=model, max_tokens=1024, tools=TOOLS, messages=messages,
            output_config={"effort": effort})
        usages.append(message.usage)          # one usage per call
        if message.stop_reason != "tool_use":
            text = next((b.text for b in message.content if b.type == "text"), "")
            return text, usages, True         # finished
        messages.append({"role": "assistant", "content": message.content})
        messages.append({"role": "user", "content": [
            {"type": "tool_result", "tool_use_id": b.id, "content": run_tool(b.name, b.input)}
            for b in message.content if b.type == "tool_use"]})
    return "", usages, False                  # hit max_calls: count as a failure

def cost_per_successful_task(results):        # results: list of (passed, usages)
    total = sum(step_cost(MODEL, u) for _, u in results)
    wins = sum(1 for p, _ in results if p)
    return total / wins if wins else float("inf")
```

Not run by the content team — you will run and verify it in the lab.

- `usages` holds one entry per call. `len(usages)` is calls per task. Log it for each task: a cheaper model that makes more calls can lose its saving (3.8).
- The context grows on every pass, because the loop appends the assistant turn and the tool result. Later calls send more input tokens than the first. This follows from the code. Price each call from its own `usage`, as `step_cost` does.
- Each call carries the `tools` definitions and the 286-token hidden prompt, so a three-call task pays that floor three times. Check that your measured `input_tokens` reflect it; resources.md does not say where the figure shows up in `usage`.
- `MODEL` in `cost_per_successful_task` is the model you ran (a name you define). Haiku 5.5 is priced per request, so any call over 100,000 prompt tokens needs the higher row (3.8).
- `max_calls` stops a runaway loop. A task that hits it is recorded as not finished and counts as a failure.
- To compare models, run `tool_step` over your cases several times on the baseline and on the candidate with the same `TOOLS`, prompt and effort. For each model record calls per task (mean and spread), `step_cost` per task and `cost_per_successful_task`. Lab coverage: no lab step runs this loop live. Run it yourself. Lab Step 20 multiplies one synthetic usage and does not exercise the loop. The lab's "Adapting to your own step" block shows how to sum cost over all calls of your own step.

---

## 6. Real-world use

A production team does the same experiment, with more around it.

**The model ID is configuration, per step.** Content team's advice: keep one config value per step that holds its model ID. A swap, and a rollback, is then a config change and not a code change.

**The pass rule covers more than accuracy.** The docs' criteria include task fidelity, consistency, latency and price. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) A real rule has a line for each one that matters to the step.

**Grading is automated and high-volume.** The docs' evaluation principles are: be task-specific, automate grading where possible, and prefer volume over hand-graded quality. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) Where a model grades the output, the docs' code comment says: "Generally best practice to evaluate with a different model from the one used to generate the evaluated output." ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**Effort is swept, not guessed.** For Sonnet 5.5 the docs say to run a fresh effort sweep on your own evaluations rather than carry settings over from an earlier model. For agentic coding and multistep tool use they suggest starting at `medium` for well-specified tasks and `high` for harder ones. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))

**Haiku 5.5 has its own guidance.** Start with `medium`. `low` is for short tool tasks and simple high-volume requests. But "In long agent prompts, the model is more likely to skip a search, stop early, or skip a check at `low`." Use `xhigh` or `max` only where your evaluations show a gain, and compare with Sonnet 5.5 on performance, cost and speed. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))

**Request settings are checked per model before the swap.** A request that works on one model can fail on another. The thinking setting is one example. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))

| Model | What happens with `thinking: {"type": "disabled"}` |
|---|---|
| Opus 5.5 | Rejected with a 400 at every effort level |
| Sonnet 5.5 | Uses `between_tools` instead of `"disabled"`; 400 at `xhigh` / `max` |
| Haiku 5.5 | Accepts `"disabled"` at `high` or below only |

Forced tool use (`tool_choice` set to `any` or `tool`) also needs checking per model. The per-model facts come from the [Opus 5.5 what's new](https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5) and [Sonnet 5.5 what's new](https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5) pages. (The choosing-a-model page only links the Opus 5.5 breaking changes.) Opus 5.5 and Sonnet 5.5 reject it with a 400; the docs show Haiku 5.5 accepting it. Section 3.14 has the details, the error text and the docs' replacement (`strict: true`, or structured outputs). A swap from Sonnet 5.5 down to Haiku 5.5 is safe on this point. A swap up to Sonnet 5.5 or Opus 5.5 is not. (added 2026-11, deepening)

**Capabilities can be queried.** The Models API returns `max_input_tokens`, `max_tokens` and a `capabilities` object for each model. A step can check a candidate model's capabilities before the swap. ([models overview](https://platform.claude.com/docs/en/models/overview)) The pre-flight check in section 4 shows the fields and a small function. (added 2026-11, deepening)

**Caching is kept stable.** A **cached prefix** is the start of a prompt that the API has stored, so a later request that begins the same way can read it at the cheaper cache-read price (topic 2.6). Changing top-level `output_config.effort` between requests can invalidate cached prefixes. The docs advise holding it constant within cached conversations. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort)) So choose a step's effort once and keep it. Per-message effort is the exception: it uses the beta header `mid-conversation-output-config-2026-07-01`, needs adaptive thinking, and keeps the cache. ([prompting Haiku 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5)) The per-message effort page itself was not opened, so test it before you rely on it. (added 2026-11, deepening)

**The decision is re-checked.** Each model ID has a published "not sooner than" retirement date; for the four current models these fall between September and November 2027. ([models overview](https://platform.claude.com/docs/en/models/overview)) Prices and defaults also change. A swap that passed today is dated today. Keep the evaluation so you can re-run it.

**Roll out in shadow, then keep the suite running (added 2026-11, deepening).** The docs' last step for a multi-model design is to run the winner in shadow on a traffic slice before cutover, then keep the suite running. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

**The same model has different IDs on different platforms (added 2026-11, deepening).** Bedrock IDs: `global.anthropic.claude-fable-5-2`, `anthropic.claude-opus-5-5`, `anthropic.claude-sonnet-5-5`, `anthropic.claude-haiku-5-5`. Claude Models on Google Cloud (Google managed), Microsoft Foundry, Claude Platform on AWS and Google (Anthropic managed) use the same IDs as the Claude API. Bedrock and Google Cloud (Google managed) set their own lifecycle dates. ([models overview](https://platform.claude.com/docs/en/models/overview)) Some features are not on every platform: fast mode and the advisor tool are examples, and thinking-block carry-over after a model switch is limited to the Claude API and Google Cloud (Google managed) for several pairs. ([Opus 5.5 what's new](https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5), [advisor tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool))

**Gateway routing (Emerging).** A gateway sits between your code and several model deployments. We read one maintainer source, the LiteLLM docs. ([LiteLLM routing](https://docs.litellm.ai/docs/routing))

```python
from litellm import Router

model_list = [
    {"model_name": "ticket-classifier",   # alias; deployments sharing it are load-balanced
     "litellm_params": {"model": "<provider model string from the LiteLLM docs>",
                        "api_key": "<your key>"}},
]
router = Router(model_list=model_list, num_retries=3)
```

Not run by the content team — you will run and verify it in the lab.

This is a sketch of the shape on the LiteLLM page. We did not verify the model-string format for Claude, and `litellm` was not installed or imported by us. What the page says: each `model_list` entry has `model_name` and `litellm_params` (`model`, `api_key`, `api_base`, `api_version`), and optionally `rpm`, `tpm`, `weight`, `order` and `model_info`. After all `order` levels are used up, "the router falls through to any configured fallbacks"; the fallback settings are on a reliability page we did not open. `RateLimitError` uses exponential backoff and other errors retry at once, and `retry_after` sets a minimum wait. `routing_strategy` can be `simple-shuffle` (default, recommended for production), `usage-based-routing` (v1, not recommended for production), `usage-based-routing-v2`, `latency-based-routing`, `least-busy`, `cost-based-routing` or a custom strategy. The default `cooldown_time` is 5 seconds. With no `allowed_fails`, a deployment cools down on a 429, when more than 50% of calls fail in the current minute, or on a 401, 404 or 408. `context_window_fallbacks` and `enable_pre_call_checks=True` handle deployments whose context window is too small. ([LiteLLM routing](https://docs.litellm.ai/docs/routing))

No source we opened states what a gateway adds in cost or latency, or how gateway routing interacts with Anthropic prompt caching. Content team's advice: log the resolved model ID on every call, or your 11.1 cost report cannot tell which model served a request. Check that fallbacks do not silently route to a model your evaluation never tested.

---

## 7. Limits, alternatives and trade-offs

**Limits of this method**

- **It is only as good as the evaluation set.** If the set misses the step's hard cases, a pass means little. The docs call the evaluation set the most important step in the process. ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))
- **Results vary between runs.** You cannot fix the output with temperature on the current API version. ([versioning](https://platform.claude.com/docs/en/api/versioning)) A small difference between two models over a few runs may be noise.
- **The experiment costs money.** Every candidate re-runs the whole set, several times.
- **No general accuracy figure exists to lean on.** resources.md records no published accuracy of Haiku 5.5 against Sonnet 5.5 on general agent steps. You have to measure your own step.
- **Token counts may not match across model generations.** Claude 4.7 and later models use a newer tokenizer that produces about 30% more tokens for the same text than earlier models. Count tokens with that model's own ID before you compare cost across generations. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Lower effort on the same model | Less latency and cost with no model change. The docs call it "often a better lever than switching models". ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model)) | `low` brings "some capability reduction". ([effort](https://platform.claude.com/docs/en/build-with-claude/effort)) | Established |
| Batch API | 50% off input and output tokens, for example Sonnet 5.5 at $1 / $5. Can be combined with caching discounts. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) | Topic 11.3 covers when batch work fits. | Covered in 11.3 |
| Prompt caching | Cache reads cost a small share of the base input price. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) | Cache writes cost more than base input (1.25x or 2x). ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) | Covered in 2.6 and 11.3 |
| Orchestrator pairing | A frontier model delegates bulk work to lower-cost workers. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)) | Does not always win; see the measurements below. | Emerging |
| Advisor pairing | A smaller model runs the task and escalates hard decisions to a frontier model. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)) | The advisor tool is a beta feature. The docs note "Recheck at every model release." | Emerging |

**What Anthropic measured for pairings** ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

- On work larger than one context window, Opus 5.5 with Sonnet 5.5 subagents, each part at its default effort, cost about a third less than one Opus 5.5 session per part and scored about the same on a defect-search benchmark.
- Haiku 5.5 subagents, on an internal coding benchmark on Claude Managed Agents, "were an alternative to lowering effort, not better." Added to Opus 5.5 at `medium` (the baseline), they cut cost per attempt by 32% and cut the pass rate by about 4 percentage points (95% interval 1.3 to 7.1). That is "about what a mix of `low` and `medium` without subagents would give at that cost." So this result does not beat simply lowering effort.
- Delegation does not always win. For one dependent chain, the orchestrator's model alone at lower effort came out ahead in every case measured on earlier models.

These are Anthropic's results on Anthropic's tasks. They are not a prediction for your agent.

The docs give the rule for pairings: "Build a pairing only if it beats the single model's whole curve of score against spend." Judge a pairing against two rivals: the same model at lower effort, and the next model down running alone. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

**The advisor tool in detail (added 2026-11, deepening) — Experimental**

The advisor pairing is available as a beta tool. A Python request, as the docs show it ([advisor tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool)):

```python
response = client.beta.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=16000,
    betas=["advisor-tool-2026-03-01"],
    tools=[{
        "type": "advisor_20260301",
        "name": "advisor",
        "model": "claude-opus-5-5",
    }],
    messages=[{"role": "user", "content": "Build a concurrent worker pool in Go with graceful shutdown. Keep it brief."}],
)
```

Not run by the content team — you will run and verify it in the lab. (Learning prototype.)

The docs' sample uses executor `claude-sonnet-5`. We changed it to `claude-sonnet-5-5`. A Sonnet 5.5 executor with an Opus 5.5 advisor is a valid pair per the Sonnet 5.5 page, but that exact request was not shown. It also needs `client = anthropic.Anthropic()` as before.

- **Parameters.** `type` is `advisor_20260301`. `name` must be `"advisor"`. The beta header is `advisor-tool-2026-03-01` (sent as `anthropic-beta`, or the SDK `betas` parameter). `model` is required and is billed at its own rates. `max_uses` defaults to unlimited. Calls past the cap return `advisor_tool_result_error` with `error_code: "max_uses_exceeded"`. `max_tokens` has a minimum of 1024. `caching` is `{"type": "ephemeral", "ttl": "5m" | "1h"}` and is off by default. ([advisor tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool))
- **Pairing rule.** The advisor must be Claude Sonnet 4.6 or more capable, and at least as capable as the executor. A Sonnet 5.5 executor accepts only Mythos/Fable 5.x, Opus 5.5, Opus 5 and Sonnet 5.5 as advisors. (Mythos models are named on the advisor page but are outside this lesson's four-model table; "5.x" is the page's own wording.) Haiku 5.5, Sonnet 5, Opus 4.8 and Opus 4.7 advisors return a 400 `invalid_request_error` with a Sonnet 5.5 executor. A Haiku 5.5 executor accepts a wider set that includes Opus 5.5 and Sonnet 5.5. ([Sonnet 5.5 what's new](https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5), [advisor tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool))
- **Billing.** Top-level `usage` is executor tokens only. Entries in `usage.iterations` with `type: "advisor_message"` bill at the advisor's rates, and `type: "message"` at the executor's. Advisor output is typically 400 to 700 text tokens (1,400 to 1,800 including thinking). The tool definition is about 1,000 prompt tokens per request even if the advisor is never consulted. Advisor caching breaks even at roughly three advisor calls per conversation. ([advisor tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool), [optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))
- **Behaviour.** The advisor sub-inference does not stream. Advisor results from Opus 5.5, Sonnet 5.5 and Haiku 5.5 come back encrypted (`advisor_redacted_result`). Errors do not fail the request: the executor continues without advice. Executors on the list in 3.14 reject forced `tool_choice`. Availability: the Claude API, Claude Platform on AWS and Claude Models on Google Cloud (Anthropic managed). ([advisor tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool))
- **Measured.** An executor that consulted often scored 1.7 points higher (at the edge of run-to-run noise) for about 2.1 times the cost. Executors that rarely consulted scored within noise or lower. On the Chartography benchmark the pairing scored 7 points below the executor alone. Lowering effort can collapse the consult rate. The docs say to measure the consult rate on your own tasks and "Recheck at every model release". ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

**Orchestrator design guidance.** No code sample for an orchestrator with cheaper workers was in our sources, so none is given here. What the docs give is the rule and the measurements above. Judge the design against its two rivals (the orchestrator's model alone at lower effort, and the worker model alone), on your own evaluation, and expect it to lose on a single dependent chain. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

**More alternatives (added 2026-11, deepening)**

- **Prompt changes for a cheaper model — Established as a practice; the specific text is Anthropic's own testing.** The Haiku 5.5 prompting guide gives fixes, each for a named failure. Early stopping in long agent prompts: add text such as "Keep working until everything the user asked for is done...". Code reported done without checking: add a "run a real check" paragraph. A search tool that gets the date wrong: add today's date, and a nudge, to the system prompt. JSON from `output_config.format` with thinking off: use adaptive thinking, drop the format on tool-calling requests, or force the call. Anthropic reports these from its own testing, so test them on your evaluation. ([prompting Haiku 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5))
- **Reasoning requests are refused.** Existing Haiku 4.5 prompts "should perform well without changes, unless they ask the model to write its reasoning in the response". That can return `stop_reason: "refusal"` with `stop_details.category` of `reasoning_extraction`. Haiku 5.5 has no server-side fallback. Handle the refusal in your client. Retrying the same request usually returns another refusal. ([prompting Haiku 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5))
- **Distillation — Emerging, not verified for current Claude models.** Amazon Bedrock Model Distillation is "the process of transferring knowledge from a larger more intelligent model (known as teacher) to a smaller, faster, cost-efficient model (known as student)". You choose a teacher and a student, prepare prompts as `.jsonl` files (optionally labeled prompt-response pairs, or existing teacher responses from invocation logs in S3 via CloudWatch Logs invocation logging), then create a distillation job. Data synthesis may grow the dataset to a maximum of 15k prompt-response pairs and adds teacher inference charges at on-demand rates. Only you can access the distilled model. With invocation-log pairs, the teacher model in the job must match the model in the log, or the logs are not used. `requestMetadata` can be added to `InvokeModel` or `Converse` calls to filter logs. ([Bedrock distillation](https://docs.aws.amazon.com/bedrock/latest/userguide/model-distillation.html)) We did not open the page that lists supported models, so we cannot say whether current Claude 5.x models can be a teacher or student. We also found no Anthropic page on fine-tuning current models.
- **Content team's judgement, not from a source:** consider distillation or fine-tuning only after effort, prompt changes and a cheaper model have failed your evaluation and your volume is high. It adds a data pipeline, training cost, and a model you must re-validate at each base-model release.
- **Prompt-optimisation tool:** not verified. The prompt-improver page we tried redirected to the general prompting guide, so its behaviour is not described here.

**When not to move a step to a cheaper model**

- When you have no evaluation set that exercises the step. Build the set first. ([choosing-a-model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))
- When the candidate fails your pass rule. A valid outcome of this lesson is "the step stays where it is".
- When the step's prompts go over 100,000 tokens and the candidate is Haiku 5.5. The higher price tier applies to those requests, so redo the cost sum before assuming a saving. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- When the step is a long agent prompt and you planned to run Haiku 5.5 at `low`. The docs warn that it is then more likely to skip a search, stop early or skip a check. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))
- When the step is a small share of total cost in your 11.1 report. Content team's judgement: the experiment may cost more than it saves.

---

## 8. Common mistakes

**1. Changing two things at once**

- *How to spot it:* the model ID changed and no effort value is set in the request. Sonnet 5.5 defaults to `high` and Haiku 5.5 to `medium`, so effort changed too. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort)) The same applies if the prompt or tools were edited in the same change.
- *How to fix it:* set `output_config.effort` explicitly on both runs. Change one thing per experiment (content team's advice).

**2. Comparing price per token instead of cost per task**

- *How to spot it:* the claimed saving comes from the price table, not from measured runs.
- *How to fix it:* compute cost from the `usage` object of every call in the step, and add them up. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)) Content team's advice: a cheaper model that makes more tool calls or retries can lose its saving.

**3. Using one model's prices for another model**

- *How to spot it:* one set of price constants in the code, or a cache-read price computed with the wrong multiplier.
- *How to fix it:* keep a price row per model. Cache reads are 0.05x base input on Opus 5.5 and Sonnet 5.5, 0.025x on Fable 5.2 and 0.1x on other models. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**4. Forgetting the Haiku 5.5 price tier**

- *How to spot it:* the measured bill is higher than your calculation, and some requests have prompts over 100,000 tokens.
- *How to fix it:* price each request on its own prompt length. Count all input tokens, including cache reads and writes. Above 100,000, use $0.50 / $2.50. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**5. Deciding from one run**

- *How to spot it:* each case ran once, and the result changes when you run it again.
- *How to fix it:* repeat each case and look at the spread. Sampling settings cannot be used to steady the output on the current API version. ([versioning](https://platform.claude.com/docs/en/api/versioning))

**6. Trying to set `temperature` to make the comparison fair**

- *How to spot it:* a 400 error on every model.
- *How to fix it:* remove `temperature`, `top_p` and `top_k` from the request. API version `2026-10-21` rejects them. ([versioning](https://platform.claude.com/docs/en/api/versioning))

**7. Writing the pass rule after seeing the results**

- *How to spot it:* the rule's threshold sits just below the number the candidate scored.
- *How to fix it:* write the rule first and keep it with the results (content team's advice).

**8. An evaluation set that does not exercise the step**

- *How to spot it:* both models score the same, and when you read the cases, none of them is hard for this step.
- *How to fix it:* add cases specific to the step, including edge cases. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**9. Switching model without trying effort first**

- *How to spot it:* the results table has no row for "current model, lower effort".
- *How to fix it:* add that row. The docs say to sweep effort on your current model before adding a second model. ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

**10. A request setting the new model rejects**

- *How to spot it:* a 400 error straight after the swap, on a request that worked before. A common cause is `thinking: {"type": "disabled"}`, which Opus 5.5 always rejects and Haiku 5.5 accepts only at `high` effort or below. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))
- *How to fix it:* check the candidate model's rules for thinking (3.11) and for forced `tool_choice` (3.14) before the swap. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort), [Opus 5.5 what's new](https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5), [Sonnet 5.5 what's new](https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5))

**11. Changing effort mid-conversation in a cached step**

- *How to spot it:* `cache_read_input_tokens` drops after you start varying effort between requests.
- *How to fix it:* hold top-level `output_config.effort` constant within cached conversations. Per-message effort (beta header `mid-conversation-output-config-2026-07-01`, needs adaptive thinking) keeps the cache; see section 6. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort), [prompting Haiku 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5))

**12. Carrying an old model's settings over**

- *How to spot it:* the effort value was copied from a config written for an earlier model.
- *How to fix it:* run a fresh effort sweep on your own evaluations. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))

**13. No rollback**

- *How to spot it:* the model ID is written in several places in the code.
- *How to fix it:* one config value per step (content team's advice).

**14. Forced `tool_choice` carried to Sonnet 5.5 or Opus 5.5 (added 2026-11, deepening)**

- *How to spot it:* a 400 `invalid_request_error`: `tool_choice: type "tool" and "any" are not supported for this model.` It appears after a swap up from Haiku 5.5, or when a token-counting call uses the same settings.
- *How to fix it:* use `tool_choice: {"type": "auto"}` with `strict: true`, or structured outputs, and say in the prompt when the tool applies. ([Opus 5.5 what's new](https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5))

**15. Calling a 9-trial result a pass (added 2026-11, deepening)**

- *How to spot it:* the rule says "within 2 points" but the set has 3 cases x 3 runs. One trial is 11 points.
- *How to fix it:* use an interval-based rule and enough cases (3.9, Part 3). Fix margin and sample size together before running. (content team's advice and arithmetic)

**16. Treating repeated runs as independent cases (added 2026-11, deepening)**

- *How to spot it:* the CI is computed over all runs pooled, and it is narrower than the per-case spread suggests.
- *How to fix it:* average runs per case, then treat the case as the unit, as the error-bars post advises for resampling. ([error bars post](https://www.anthropic.com/research/statistical-approach-to-model-evals))

**17. An escalation checker that passes bad work (added 2026-11, deepening)**

- *How to spot it:* escalation rate is near zero, yet downstream errors rise. The check only tests format.
- *How to fix it:* use a checker tied to the outcome (compare with a known answer, run a test). The docs: "a checker that passes bad work lets those failures through". ([optimizing](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence))

**18. Judging with the model under test (added 2026-11, deepening)**

- *How to spot it:* `JUDGE_MODEL` equals the candidate or baseline model.
- *How to fix it:* use a different model as judge, per the docs' code comment, and check the judge against hand labels (3.13). ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**19. Comparing cost but not latency (added 2026-11, deepening)**

- *How to spot it:* the results table has no TTFT, TTLT or p90 column, or the cheap model makes more calls.
- *How to fix it:* time the step with a streaming call at p50 and p90 and add a latency line to the pass rule (3.10, Part 6). Remember that failed first passes double the time of that task. ([cookbook](https://platform.claude.com/cookbook/latency-optimization-latency-optimization))

**20. Planning to use fast mode on the cheap model (added 2026-11, deepening)**

- *How to spot it:* `speed: "fast"` in a request for Haiku 5.5 or Sonnet 5.5.
- *How to fix it:* fast mode is listed for Fable 5.2, Mythos 5.2 and Opus 5.5 only. Do not plan on it for these two models. ([fast mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))

**21. Reading content blocks by position (added 2026-11, deepening)**

- *How to spot it:* `message.content[0].text` fails or returns nothing on some models. A response can start with `thinking` blocks even when the request never mentions thinking.
- *How to fix it:* select blocks by `type`, as the example does with `b.type == "text"`. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**22. Asking Haiku 5.5 to write its reasoning in the reply (added 2026-11, deepening)**

- *How to spot it:* `stop_reason: "refusal"` with `stop_details.category` of `reasoning_extraction`, and retries give the same result.
- *How to fix it:* remove the "write your reasoning" instruction. Handle the refusal in the client, because Haiku 5.5 has no server-side fallback. ([prompting Haiku 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5))

**23. A gateway fallback to an untested model (added 2026-11, deepening)**

- *How to spot it:* the logged model ID differs from the one in your step config, or the 11.1 report shows costs you cannot match to a model.
- *How to fix it:* log the resolved model ID on every call and only list fallbacks your evaluation has passed (content team's advice).

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You change a step's model ID from `claude-sonnet-5-5` to `claude-haiku-5-5` and change nothing else in the request. No effort value is set. How many things actually changed, and why? What do you add to the request so that only one thing changes?
2. Haiku 5.5 has a much lower price per token than Sonnet 5.5. Give three separate reasons why moving a step to it might still not lower the cost of that step, or might lower it less than the price table suggests.
3. Describe the full experiment for moving one step: what you fix, what you vary, which two candidates you test against the baseline, when you write the pass rule, and why each case is run more than once. Then say what you do if no candidate passes.

Added 2026-11, deepening:

4. Your pass rule says "no more than 2 points below baseline" and your set is 3 cases x 3 runs. Explain why this cannot work. What would you change in the rule so that it depends on a confidence interval, and what do you decide before running?
5. A teammate wants to send every ticket to Haiku 5.5 first and re-run failures on Sonnet 5.5. Say what the docs measured and what they did not. Name the two conditions the docs give for this policy. How would you compute its cost per task?
6. You plan to swap a step from Haiku 5.5 up to Sonnet 5.5. List three settings in the request you must check first, and say how the Models API helps with one of them and not with another.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Choosing the right model — https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
- Models overview — https://platform.claude.com/docs/en/models/overview
- Pricing — https://platform.claude.com/docs/en/about-claude/pricing
- Effort — https://platform.claude.com/docs/en/build-with-claude/effort
- Optimizing for cost and intelligence — https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence (resources.md records that only the first part of this page was read)
- Create strong empirical evaluations — https://platform.claude.com/docs/en/test-and-evaluate/develop-tests (resources.md records that only the first part of this page was read)
- API versioning — https://platform.claude.com/docs/en/api/versioning
- Quickstart (SDKs read the key from `ANTHROPIC_API_KEY`) — https://platform.claude.com/docs/en/get-started
- `anthropic` on PyPI (version 2.14.0, Python 3.10 or later; install with `pip install anthropic`) — https://pypi.org/project/anthropic/

Added 2026-11, deepening (all from resources.md):

- Building effective agents (routing) — https://www.anthropic.com/engineering/building-effective-agents
- Adding error bars to evals — https://www.anthropic.com/research/statistical-approach-to-model-evals
- Adding Error Bars to Evals (paper, HTML) — https://arxiv.org/html/2411.00640v1
- statsmodels `proportion_confint` — https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html
- Thinking — https://platform.claude.com/docs/en/build-with-claude/thinking
- Opus 5.5 what's new — https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5
- Sonnet 5.5 what's new — https://platform.claude.com/docs/en/models/sonnet-5-5/whats-new-sonnet-5-5
- Haiku 5.5 what's new — https://platform.claude.com/docs/en/models/haiku-5-5/whats-new-haiku-5-5
- Prompting Claude Haiku 5.5 — https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-haiku-5-5
- Advisor tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool
- Fast mode — https://platform.claude.com/docs/en/build-with-claude/fast-mode
- Reduce latency — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Latency optimization cookbook — https://platform.claude.com/cookbook/latency-optimization-latency-optimization
- List Models API — https://platform.claude.com/docs/en/api/models/list
- Define success criteria — https://platform.claude.com/docs/en/test-and-evaluate/define-success
- LiteLLM Router — https://docs.litellm.ai/docs/routing
- Bedrock model distillation — https://docs.aws.amazon.com/bedrock/latest/userguide/model-distillation.html
- Handle tool calls — https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Build a tool-using agent — https://platform.claude.com/docs/en/agents-and-tools/tool-use/build-a-tool-using-agent
- Define tools — https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
- Python SDK (retries, streaming helper) — https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

**Not verified in resources.md — check in the lab before relying on it**

- The example code was adapted from the docs and has not been run.
- This lesson does not name your evaluation set's files.
- (Closed 2026-11-27.) The exact `tool_choice` restrictions for Opus 5.5 and Sonnet 5.5 are now in section 3.14. (Updated 2026-12-02.) The advisor page says adaptive thinking supports forced tool use (3.14), so that question is answered in general. Still open: no page names Haiku 5.5 with forced `tool_choice` and thinking together, so confirm it with a real call. Also open: the `capabilities` object has no key for forced `tool_choice`.
- No source gave a measured model-to-model cascade or router. The measured escalation result is across effort levels of one model.
- No source gave LLM-judge bias or calibration guidance. The advice in 3.13 is common practice from the content team.
- Whether current Claude 5.x models can be distilled on Bedrock, and any Anthropic page on fine-tuning them, were not found. The prompt-improver tool's behaviour is not verified.
- Absolute TTFT or OTPS numbers per model: none in the docs read, only relative labels and cookbook results.
- The LiteLLM reliability and fallback page, other gateways, the per-message effort page and the Opus 5.5 and Sonnet 5.5 migration guides were not opened. The cost and latency of a gateway, and its effect on prompt caching, are unknown.
- The paper's formulas were read through a processed copy of the HTML version. Check the symbols against the original paper. The `anthropic` package version was last checked 2026-11-25. Statsmodels and LiteLLM version numbers were not shown on the pages opened.
- The long tails of the develop-tests, define-success and optimizing pages were not read.
- The Haiku 5.5 two-tier price was read from the pricing page only and not cross-checked elsewhere.
- No source gave a measured accuracy of Haiku 5.5 against Sonnet 5.5 on general agent steps, so none is claimed.
- resources.md does not say whether changing the model ID affects an existing prompt cache. Measure `cache_read_input_tokens` after a swap rather than assuming.
- The later parts of the develop-tests page and the optimizing page were not read. They may hold details this lesson does not mention.
- (Updated 2026-11-27.) The tool loop in Part 7 and the `max_retries=0` and `client.messages.stream` forms in Part 6 are now sourced (resources.md facts 85 to 96). Still open: the tool-use tutorial page was read only to character 100,000 of 138,645, so a loop cap may exist in the unread part; the SDK page shows the streaming helper only in async form, so the sync form is inferred from the cookbook; and resources.md does not say where the 286-token tool prompt appears in `usage`.
- (Added after review.) `sigma_A^2` and `sigma_B^2` in Eq. 9 are not defined in resources.md, and the false-positive and false-negative reading of alpha and beta is standard statistics, not confirmed in our copy of the paper.
- (Added after review.) The Fable 5.2 forced-tool-use rejection is inferred from the advisor page's executor list (fact 56).
