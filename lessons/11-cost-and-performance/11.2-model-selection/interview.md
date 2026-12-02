# 11.2 Interview questions

Answer each one aloud, in about two minutes, before you read the notes. Use your own lab and exercise as examples. Model names and prices were current on 2026-11-25.

---

## 1. "Your agent calls the same large model for every step. How do you decide which step to move to a cheaper model?"

**A strong answer contains**

- Start from a per-step cost and latency report (your 11.1 numbers), and pick the step with a large share of cost. A step that is already cheap is not worth an experiment.
- Change one step at a time, with everything else fixed (prompt, tools, evaluation set, effort).
- Check that the evaluation set exercises that step, including its hard cases.
- Write the pass rule first, with numbers.
- Test two candidates: the cheaper model at the same effort, and the current model at lower effort.
- Keep the current model if no candidate passes.

**A common weak answer:** "Use the smallest model for simple tasks and the biggest for hard ones." It gives no way of measuring, no pass rule, and no mention of the evaluation set.

---

## 2. "How do you know a cheaper model is 'good enough'?"

**A strong answer contains**

- It is an experiment with a rule written before the numbers: mean accuracy no more than X points below baseline, a floor on the worst run, and a limit on cost.
- Runs are repeated, because output varies and sampling settings cannot be used to fix it. Report spread, not one number.
- The graded outputs are read, to separate model errors from grader errors.
- A held-out check on the winner.
- Honest limits: a small set gives coarse results, and a pass is only as good as the set.

**A common weak answer:** "I ran it a few times and it looked fine." There is no rule, no spread and no held-out check.

---

## 3. "You switched a step from Sonnet to Haiku and the bill went up. What happened?"

**A strong answer contains**

- Price per token is not cost per task. Look at the whole step's cost from `usage` on every call.
- Possible causes: more tool calls or retries; longer outputs; effort left at a different default (Sonnet 5.5 `high`, Haiku 5.5 `medium`); a prompt over 100,000 tokens paying Haiku's higher tier; cache prefixes broken by changing effort between requests; wrong prices in the cost code.
- How to find the cause: compare per-call token counts between baseline and candidate, and check the request has an explicit effort.
- Fix, or roll back by changing one config value.

**A common weak answer:** "The cheaper model must be worse, so we go back." It does not investigate, and it misses that cost depends on tokens and calls.

---

## 4. "Why do you try lowering effort before switching models?"

**A strong answer contains**

- The docs say tuning effort is often a better lever than switching models, and to sweep effort on the current model before adding another.
- Effort affects all output tokens, including tool calls and thinking, and is a behaviour signal, not a token cap.
- Lower effort has costs: `low` brings some capability reduction, and on Haiku 5.5 long agent prompts at `low` may skip a search or a check.
- It is a rival candidate in the same table, so the decision compares both.
- Effort should be fixed per step, since changing it can break cached prefixes.

**A common weak answer:** "Effort just makes it think harder, so it is the same as picking a bigger model." It misses that effort is a setting within one model and that you must measure it.

---

## 5. "What could make your model-swap result wrong or out of date?"

**A strong answer contains**

- A weak evaluation set that never exercises the step. Too few cases or runs, so differences are noise.
- Tuning the prompt or choosing the rule after seeing results, and no held-out set.
- A grader that punishes the wrong thing (for example a full stop after a label).
- Two things changed at once (model and effort, or model and prompt).
- Request settings that one model rejects (`thinking` disabled, forced `tool_choice`), or wrong per-model prices.
- Time: models, prices and defaults change, and each model ID has a retirement date. Keep the evaluation and re-run it.

**A common weak answer:** "The model might get updated." It is true but incomplete, and it ignores that most of the risk comes from the experiment design.

---

## Senior-level questions (added 2026-11, deepening)

## 6. "Your cheap model scores 3 points lower than the baseline on a 40-case set. Do you ship it?"

**A strong answer contains**

- Not enough information yet: a point estimate is not a decision. Ask what a 3-point drop costs and what the interval is.
- Use a paired comparison per case with runs averaged first, and report the mean difference, its standard error and a 95% interval (mean plus or minus 1.96 x standard error), as Anthropic's error-bars post advises.
- State the rule as the lower bound of the interval against a margin chosen from the cost of a false pass, written before the run. A false pass costs more than a false fail.
- Say how many cases that margin needs (the paper's Eq. 9, with its omega^2 assumption) and that repeated runs of one case are one cluster, not independent samples.
- Check for a grader problem by reading failures, and use a held-out set for the final check.
- Say what you would do if the interval is too wide: add cases, not loosen the margin.

**A common weak answer:** "3 points is small, so yes" or "it is lower, so no". It treats one number from a small set as the answer and has no interval or margin.

---

## 7. "Design a router or cascade for an agent whose requests vary in difficulty. How do you show it beats the simpler options?"

**A strong answer contains**

- Start simple, as the "Building effective agents" post advises: tune effort on one model first, then consider a router (classify the input, send it down a path) or an escalation policy (run cheap first and re-run only failures).
- The docs measured escalation across effort levels of one model, with cost and solved rates, and they gave two conditions: a failure signal that does not pass bad work, and two runs' worth of wall-clock time on first-pass failures. No source measured a model-to-model cascade, so your own evaluation is the only evidence.
- The rivals to beat are the same model at lower effort and the next model down alone. The docs: "Build a pairing only if it beats the single model's whole curve of score against spend."
- Measure first-pass rate, escalation rate, cost per successful task (all attempts, escalations and judge calls over passing tasks) and p90 latency. Measure router errors as their own evaluation: what share of hard cases went to the cheap model.
- Roll out in shadow on a traffic slice, then keep the evaluation suite running, as the docs' four-step method says. Re-check at every model release.

**A common weak answer:** "Send easy questions to Haiku and hard ones to Sonnet." It does not say how difficulty is known, what the failure signal is, what it is compared with, or that the latency cost exists.

---

## 8. "How do you grade a step with no single right answer, and how do you trust the grader?"

**A strong answer contains**

- Exact match suits clear-cut answers. For tone or empathy, use an LLM grader: the docs show a Likert scale and binary classification, with the output constrained to a number or yes or no, and a different model from the one under test. The docs also say to automate and to prefer volume over hand-graded quality.
- Say honestly what the docs do not show: no reasoning field, no bias test and no agreement check. The rest is common practice: hand-label 30 to 50 cases and compute agreement, count wrongly formatted answers separately, swap answer order for position bias, and watch for bias towards long answers or the judge's own model family.
- Treat the judge's cost as part of the cost per successful task.
- Prefer an outcome check where one exists, and use the judge for the part that has none.

**A common weak answer:** "Ask GPT or Claude to score it from 1 to 10." It uses the model under test as the judge, has no calibration, and treats the score as ground truth.

---

## 9. "A request that works on your Haiku 5.5 step fails with a 400 after you upgrade the step to Sonnet 5.5. How do you find the cause, and how do you stop it happening again?"

**A strong answer contains**

- Candidate causes in order: forced `tool_choice` (`any` or `tool`) is rejected on Opus 5.5 and Sonnet 5.5 and shown accepted on Haiku 5.5; `thinking` set to `disabled` is rejected on Sonnet 5.5 (it uses `between_tools`, which fails at `xhigh` and `max`); `temperature`, `top_p` or `top_k` are rejected on every model on API version `2026-10-21`.
- Fixes the docs give: keep `tool_choice` as `auto` with `strict: true`, or use structured outputs, and say in the prompt when the tool applies.
- Prevention: read the Models API `capabilities` for effort levels and thinking types before the swap, keep a separate test for forced `tool_choice` because the object has no key for it, and lint the request in a pre-swap test.
- Direction matters: a swap down from Sonnet to Haiku does not break forced `tool_choice`, and a swap up does.
- Admit the remaining caveat: the advisor page says adaptive thinking supports forced tool use (and that forcing it with `thinking: {type: "enabled"}` returns a 400), but no page names Haiku 5.5 with both together, so confirm with a real call. Models change, so re-check at each release.

**A common weak answer:** "Retry it or catch the exception." A 400 is a request error and a retry gives the same error. It misses the per-model rules and the pre-flight check.

---

## 10. "You route the same model across several platforms or through a gateway with fallbacks. What can go wrong with a model-selection result?"

**A strong answer contains**

- IDs differ by platform (for example Bedrock IDs differ from Claude API IDs), and some features are not on every platform (fast mode, the advisor tool, thinking-block carry-over after a switch).
- A fallback can silently route to a model your evaluation never tested. List only models that passed, and log the served model ID on every call, or the cost report cannot tell which model served a request.
- A fallback after a failure costs latency already spent. Gateway cost and latency, and its effect on prompt caching, are not known from the sources we read. Measure them.
- Keep the evaluation and re-run it when models or fallbacks change. Treat gateway choices as Emerging.

**A common weak answer:** "A gateway makes it all the same API, so the evaluation carries over." It ignores platform differences, untested fallback models and the missing cost and caching facts.
