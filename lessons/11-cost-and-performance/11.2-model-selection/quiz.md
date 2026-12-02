# 11.2 Quiz — self-check

Answer all 10 (and the 7 added questions 11 to 17, marked "added 2026-11, deepening") before you look at the answers at the end. Prices and defaults are dated 2026-11-25.

**1.** Why is model selection done per step and not per agent?

**2.** The docs name four criteria for choosing a model. Name them.

**3.** You change a request's model from `claude-sonnet-5-5` to `claude-haiku-5-5` and send no effort value. How many things changed, and why?

**4.** Which API request field sets effort, and which five levels exist?

**5.** A colleague adds `temperature=0` to make a model comparison "fair". What happens, and what do you do instead?

**6.** Calculate the cost of one call with 2,000 input tokens and 300 output tokens, no caching, on Sonnet 5.5 ($2 / $10 per million) and on Haiku 5.5 ($0.10 / $0.50 per million, prompt under 100,000 tokens).

**7.** A Haiku 5.5 request has 60,000 input tokens, 50,000 cache-read tokens and 500 output tokens. Which price tier applies, and why?

**8.** Name three reasons a cheaper model might fail to lower the cost of a step, or lower it less than the price table suggests.

**9.** Your pass rule says "accuracy no more than 2 points below baseline". When must you write it, and what two things go wrong if you write it afterwards or run each case only once?

**10.** Haiku 5.5 passes your dev set at the same effort as Sonnet 5.5 with a 90% cost saving, but you did not test Sonnet 5.5 at `low` effort. Why is your result incomplete, and what else would you check before changing the config?

### Added 2026-11, deepening (questions 11 to 17)

**11.** You run 3 cases x 3 runs and every trial passes (9 of 9). Roughly what is the lower bound of the 95% Wilson interval, and what does it say about a rule such as "no more than 2 points below the baseline"?

**12.** Why do you compare two models with a paired difference per case rather than two separate confidence intervals? And why should the 5 runs of one case not be pooled as 5 independent samples?

**13.** A cascade runs Haiku 5.5 first and Sonnet 5.5 on failure. A call costs $0.00035 on Haiku 5.5 and $0.007 on Sonnet 5.5, and 20% of tasks escalate. What is the cost per task, using the lesson's formula? Name the two conditions the docs give for this policy, and say what the docs measured and did not measure.

**14.** Which of these requests fails with a 400 on `claude-sonnet-5-5`? (a) `tool_choice` set to `{"type": "any"}`. (b) `thinking` set to `{"type": "disabled"}`. (c) `thinking` set to `{"type": "between_tools"}` at effort `high`. (d) `temperature` set to 0. Which of the failing ones would also fail on `claude-haiku-5-5`?

**15.** A step makes 5 calls. Time to first token is 0.3 s, the step outputs 600 tokens in total and the output rate is 200 tokens per second. With the lesson's model, what is the time to last token, ignoring extra latency? Would fast mode help a Haiku 5.5 step, and what does fast mode change?

**16.** What can the Models API `capabilities` object tell you before a swap, and what can it not tell you? Give one example of each.

**17.** You use an LLM judge to grade a free-text step. What do the docs show for the judge, what do they not show, and what would you check yourself before using it to decide a swap?

---

## Answers

**1.** An agent is made of steps with different difficulty. The model is one setting on each request, so each step can use its own model. An easy step can run on a cheaper model while a hard one stays where it is.

**2.** Capabilities, Speed, Cost and Effort.

**3.** Two things changed: the model and the effort. Sonnet 5.5 defaults to `high` and Haiku 5.5 to `medium`, so leaving effort out changes effort silently. Set `output_config={"effort": ...}` to the same explicit value on both runs.

**4.** `output_config.effort`. The levels are `max`, `xhigh`, `high`, `medium` and `low`.

**5.** The request returns a 400 on every model, because API version `2026-10-21` rejects `temperature`, `top_p` and `top_k`. Remove it and repeat each case several times, then compare the spread.

**6.** Sonnet 5.5: (2,000 x 2 + 300 x 10) / 1,000,000 = 7,000 / 1,000,000 = $0.007. Haiku 5.5: (2,000 x 0.10 + 300 x 0.50) / 1,000,000 = 350 / 1,000,000 = $0.00035. About 20 times cheaper for the same token counts.

**7.** The higher tier ($0.50 / $2.50). Prompt length counts all input tokens, including cache reads and writes: 60,000 + 50,000 = 110,000, which is over 100,000. Each request is priced on its own prompt length.

**8.** Any three of: the cheaper model makes more tool calls or retries, so the whole step costs more; its answers are longer or it needs more output tokens; a prompt over 100,000 tokens on Haiku 5.5 pays the higher tier; tool use adds overhead tokens (286 with `tool_choice` auto or none and at least one tool; check the pricing table for forced tool use), so a step with tools has a cost floor; cache read prices differ by model; changing effort between requests can break cached prefixes.

**9.** Before you run anything. If you write it afterwards, you tend to pick a threshold the results already pass. If you run each case only once, output varies from run to run and you cannot tell a real difference from noise, since sampling settings cannot be used to steady it.

**10.** The docs say to sweep effort on your current model before adding a second model, and that tuning effort is often a better lever than switching models. Sonnet 5.5 at `low` may be cheap enough and keep accuracy. Also check: the worst run and spread over repeated runs, the failing outputs (grader or model), a held-out set, cost for the whole step, latency from your 11.1 measurements, and that the request settings (for example `thinking` or forced `tool_choice`) are accepted by the new model.

**11.** About 0.70 (n / (n + 1.96^2) = 9 / 12.84). The data cannot rule out a true pass rate of 70%. One trial is worth 11 points, so a 2-point rule is smaller than one trial and cannot be checked at this size. Write the rule about the interval's lower bound, and fix the margin and the number of cases together before running.

**12.** Both models answer the same cases, so the per-case difference removes the variance that comes from some cases being harder than others. Anthropic's error-bars post recommends it and says to report the mean difference, its standard error, its interval and the correlation. Runs of one case are one cluster: they share the same case. Treating them as independent makes the standard error too small and the interval too narrow. Average per case first, then use the case as the unit.

**13.** Cost per task is about cheap cost + escalation rate x strong cost = 0.00035 + 0.2 x 0.007 = $0.00175, a quarter of the $0.007 for always using Sonnet 5.5. Conditions: you need a failure signal ("a checker that passes bad work lets those failures through"), and every first-pass failure takes two runs' worth of wall-clock time. Measured: escalation across effort levels of one model (`low` then re-run failures at `high` solved about 97% for about $0.17 per task, against 95.3% for $0.29 at `high` everywhere). Not measured in any source we opened: a model-to-model cascade. The formula hides quality loss when the checker is weak, so also log first-pass rate and escalation rate.

**14.** (a), (b) and (d) fail on Sonnet 5.5. Forced `tool_choice` (`any` or `tool`) is rejected on Sonnet 5.5 and Opus 5.5. `"disabled"` is rejected on Sonnet 5.5, which uses `between_tools` instead. Option (c) is accepted at `high` or below. `temperature` is rejected on every model on API version `2026-10-21`. On Haiku 5.5: (d) fails, (b) is accepted at `high` effort or below, and (a) is shown accepted in the docs. So only (d) of the three would also fail there.

**15.** 5 x 0.3 + 600 / 200 = 1.5 + 3.0 = 4.5 seconds. Fast mode is not listed for Haiku 5.5 or Sonnet 5.5, so it cannot speed up that step. Where it is available it gives up to 2.5x output tokens per second at premium pricing. It does not change time to first token and does not change the model's intelligence.

**16.** It can tell you whether the model supports a given effort level or thinking type (for example, `effort.xhigh` may be null, and `thinking.types.disabled.supported` is false exactly when a request that sends it gets a 400). It cannot tell you whether forced `tool_choice` works, because the object has no key for it. It also does not cover server tools such as web fetch, and cannot show that your organisation has a tool turned off.

**17.** The docs show two patterns (a Likert scale and binary classification) with output constrained to a bare number or yes or no, and a comment that it is best practice to judge with a different model from the one that wrote the output. They show no reasoning field, no bias test and no agreement check with human labels. Check yourself (common practice, not documented): hand-label 30 to 50 cases and compute agreement, count wrongly formatted answers as their own category, swap the order of answers to test position bias, and make sure the judge is not the model under test.
