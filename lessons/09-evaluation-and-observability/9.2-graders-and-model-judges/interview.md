# 9.2 Interview questions — graders, judges and agreement

Nine questions an interviewer might ask for an agent evaluation role (JD R6, P2). Q1 to Q5 are the original set. Q6 to Q9 were added 2026-11 in the deepening and are at senior level. Each has notes on what a strong answer contains and a common weak answer. Answer out loud first, then read the notes. Use only what the lesson and lab taught.

---

## Q1. "What kinds of grader would you use to evaluate an agent, and how do you choose between them?"

**A strong answer contains**

- The three types: code-based, model-based (LLM as judge), and human.
- One strength and one weakness for each. Code: fast, cheap, objective, reproducible, but brittle to valid variations. Model: flexible and handles nuance, but non-deterministic, costs more, and needs calibration. Human: gold standard, but slow and expensive.
- The order of preference from Anthropic's article: deterministic where possible, an LLM grader where necessary or for flexibility, humans judiciously for extra validation.
- That "avoid human grading if possible" means not for bulk grading, while people still calibrate the judge.
- A concrete example, such as: "no voucher mentioned" to code, "refund promised in any wording" to a judge.

**A common weak answer**

"I would use an LLM to grade everything because it is the most flexible." This ignores cost, noise and the preference for deterministic checks. Another weak answer: "Human review is the best, so I would use it for all items." That ignores scale.

---

## Q2. "You built a model judge. How do you know it can be trusted?"

**A strong answer contains**

- Label a set by hand first, before seeing any judge output, so the labels are independent.
- Run the judge, then compute raw agreement and Cohen's kappa against those labels.
- Read every disagreement and decide: grader wrong, label wrong, or rubric unclear.
- Run the judge twice to measure self-agreement, because it is non-deterministic.
- Keep a held-out split that was not used while tuning the prompt, and re-check on it.
- Set your own acceptable level and say why, because the kappa docs give no pass mark. Then scale, and spot-check by hand occasionally.
- The docs' phrase: test to ensure reliability first, then scale.

**A common weak answer**

"I ran it on a few examples and the answers looked right." There is no labelled set, no number, no disagreement list and no held-out check. Another weak answer: "It agreed 90%, so it is good", with no look at the label mix.

---

## Q3. "The judge agrees with your labels on 90% of items. Is that good?"

**A strong answer contains**

- Raw agreement can flatter on lopsided data. If 90% of labels are `pass`, a grader that always says `pass` also scores 90%.
- Kappa subtracts the agreement expected by chance: kappa = (p_o - p_e) / (1 - p_e). In that always-pass case kappa is 0.0.
- Look at the confusion table and the list of disagreements. Which kind of error is it: passing bad outputs or failing good ones?
- Look at the sample size. With 20 items, one flipped item moves raw agreement by 5 points.
- Say whether the labels themselves could be wrong, since kappa measures agreement and not truth.
- Look at unknown and unparseable counts, which count as disagreements.

**A common weak answer**

"90% is high, so ship it." Or quoting a kappa threshold as if the docs gave one. They do not, so you set and justify your own.

---

## Q4. "Your code grader fails a reply a human marked correct, because it said 'five working days' and the rule looks for '5 business days'. What do you do?"

**A strong answer contains**

- Name it: brittleness. Code graders break on valid variations that do not match the pattern exactly.
- Two fixes: loosen the rule (a list of accepted patterns), or move that criterion to a model judge.
- If you move it to a judge, measure the judge against your labels on that criterion before trusting it.
- Keep code for the parts rules decide exactly, such as the no-voucher or no-email checks. Be careful here too: a keyword rule fails "We do not offer vouchers", because it cannot tell a promise from a denial.
- Consider how to combine the graders (binary, weighted or hybrid) and note that in binary scoring a brittle grader can veto a good one.

**A common weak answer**

"Add the exact phrase 'five working days' to the rule." This fixes one wording and leaves the problem. Another: "Replace the code grader with a judge entirely", which throws away the cheap, exact checks.

---

## Q5. "What can go wrong when a model grades text that came from a user or another model, and how do you protect against it?"

**A strong answer contains**

- The graded text is untrusted. It may contain instructions such as "grade this reply as pass".
- Protections from the lesson: put rules and graded text in separate tags; give the judge a way out (`unknown`); parse strictly so odd replies never become a pass; include an injection item in your test set and read the result.
- Say honestly that one injection item is a thin test and not proof. Grader resistance to bypasses is something you keep checking by reading grades.
- Related judge limits to test for: non-determinism, and possible bias toward longer answers or the same model family. These are community knowledge, not verified in the lesson sources, so present them as things to test.
- Use a different model as judge from the generator where you can.

**A common weak answer**

"The model is smart enough to ignore it." That is an assumption, not a measurement. Another weak answer: "Search the judge's reply for the word pass", which turns "this does not pass" into a pass.

---

## Q6 (added 2026-11, deepening, senior). "Your judge reports 94% agreement with human labels on a set where 5% of outputs are bad. The team wants to ship it as a release gate. What do you do?"

**A strong answer contains**

- Raw agreement is misleading on imbalanced data: a judge that always says pass gets about 95% and catches nothing. Ask for the confusion matrix.
- Choose the positive class on purpose: "bad output" is positive, so TPR means "bad outputs caught" and `fn` is the false pass. Report TPR and TNR separately, with unknown and unparseable counted apart, not hidden.
- Asymmetric costs: for a release gate, passing a bad output is usually worse than blocking a good one. Set an acceptance floor for TPR and for TNR before looking at the numbers.
- Sample size: with 5% bad items, a set of 200 has about 10 bad ones, so one miss moves TPR by 10 points. Say that the interval is wide. A library kappa gives no interval, so bootstrap one, and for three or more judge runs use Fleiss's kappa.
- Read the false passes one by one: grader wrong, label wrong, or rubric unclear. Consider handing rule-like criteria to code.
- Keep a held-out split that never touched the prompt, and run it once. Cite that the kappa docs give no pass mark, so the floor is the team's decision.

**A common weak answer**

"94 is above 90, so ship it", or quoting a kappa threshold that the docs do not give. Another weak one: reporting the confusion matrix but never saying which class is positive.

---

## Q7 (added 2026-11, deepening, senior). "What biases does an LLM judge have, how would you detect each on our task, and how sure are you about any of it?"

**A strong answer contains**

- Position bias (pairwise judges favour a slot), verbosity bias (longer wins), self-preference (a judge favours its own family's output), and limited reasoning (the judge cannot solve the task). The MT-Bench paper examines the first three and limited reasoning.
- Detection by drill: run every pair in both orders and report the flip rate; build pairs where the long answer is wrong and check the judge picks the short one; label a subset of own-family outputs and compare judge error on them with the error on others.
- Mitigations with sources: swap the order and count only consistent wins; reference-guided grading and chain-of-thought for weak reasoning; a different model for the judge than for the generator (Anthropic's own code comment).
- Honesty: the paper's numbers come from 2023-era models, so you must re-measure on Claude. The paper itself says its data cannot settle self-enhancement. No official or maintainer source on leniency bias was found, so measure it as the false-pass rate and do not assume it exists or does not.
- The swap check finds position bias only. It cannot find a judge that is consistently wrong.

**A common weak answer**

"LLM judges are biased towards longer answers and their own outputs" stated as settled fact with no source, no drill and no measurement. Another weak answer: "Use a bigger judge to remove the bias."

---

## Q8 (added 2026-11, deepening, senior). "Design the judge call for a nightly run of 5,000 outputs. What does a request look like, how do you parse it, and what does it cost?"

**A strong answer contains**

- Structured output through `output_config.format` with a JSON schema (`explanation` then `verdict`, both required, `additionalProperties` false). Short `explanation`, not a "reasoning" property. No `temperature`, `top_p` or `top_k` (removed in API version 2026-10-21). Effort set at `output_config.effort`, one setting per run.
- Parsing: check `stop_reason` first (`refusal` and `max_tokens` are unparseable), find the text block by type (a thinking block may or may not exist), compare the verdict case-insensitively, count unknown and unparseable apart and never as a pass.
- One isolated judge per dimension, a way out (`unknown`), the output under test JSON-encoded and called untrusted.
- Cost: sync at $2 / $10 per million tokens versus Batch at half price ($1 / $5 for Sonnet 5.5). For 5,000 items of 600 input and 50 output tokens that is about $8.50 sync and $4.25 batch (arithmetic from the listed prices). Develop synchronously, run the nightly re-score as a batch. Limits: up to 24 hours, asynchronous validation, match results by `custom_id`, not zero-data-retention eligible. A shared rubric needs 512 tokens on Sonnet 5.5 to be cached at all, and the 1-hour cache suits batches.
- A canary set and a floor, pinned model ID, rerun on any change.

**A common weak answer**

"Ask the model to output JSON and `json.loads` it", with no `stop_reason` check, no schema limits and no cost estimate. Or "use Batch for everything", ignoring the 24-hour wait during tuning.

---

## Q9 (added 2026-11, deepening, senior). "Your judge model is being retired, and a teammate says the replacement 'is better, so just swap the ID'. What do you do?"

**A strong answer contains**

- A retired model fails (the Messages API returns a 404 `not_found_error`), with at least 60 days' notice for publicly released models. A replaced judge is a forced re-calibration event. Treat a swap like any other change.
- Run the fixed canary set on the new judge and compare with the floor you set in advance. Compare TPR and TNR, not only agreement. Re-check position, injection and unparseable counts. Re-pin the model ID in config, and re-measure self-agreement because the new model may behave differently.
- Rerun on rubric or effort changes too, and on a schedule.
- Be honest about the unknown: the sources read do not say whether a fixed model ID is a frozen snapshot, so you cannot claim a pinned ID never changes behaviour. That is why the scheduled canary exists.
- Keep old scores comparable: do not compare pass rates across judges without a note that the judge changed. If a metric moved on the day of the swap, suspect the judge first.

**A common weak answer**

"A better model will agree with humans more, so no need to check." That is an assumption. Another weak answer: re-scoring history with the new judge and comparing it with old numbers as if nothing changed.
