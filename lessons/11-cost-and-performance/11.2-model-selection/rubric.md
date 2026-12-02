# 11.2 Rubric — grade your own exercise

Score the exercise (`exercise.md`) before you read `solution.md`. Mark each item yes or no. Be strict: if you are not sure, mark no.

## Must-have (all required to call the exercise done)

- [ ] `pass_rule.json` exists with numbers for accuracy drop, worst-run accuracy and cost ratio, and the tool refuses to run without it.
- [ ] The baseline model and effort are written in one place only (`step_config.json`).
- [ ] The evaluation set has at least 8 dev and 4 held-out cases, all synthetic, at least 3 of the dev cases hard for the step, and every answer unambiguous.
- [ ] The cost function has one price row per model and passes all seven offline checks in the exercise, including the Haiku long-prompt tier and the cache-read-in-long-tier check (0.07503).
- [ ] Every request sets `output_config.effort` explicitly, and no request sends `temperature`, `top_p` or `top_k`.
- [ ] Each case is run at least 5 times, and the report shows mean, worst run and best run, not one number.
- [ ] Three configurations are compared, and each candidate differs from the baseline in exactly one thing (model, or effort).
- [ ] A separate decision function applies the pre-written rule and returns reasons. It is tested offline with fake numbers.
- [ ] The held-out set is used only in a separate final check.
- [ ] A verdict is printed per candidate, and a "step stays on the baseline" message when none passes.
- [ ] You read the failing outputs and noted whether each was a model error or a grader error.
- [ ] No API key in any file, and no API call in the tests.

## Quality items (each one raises the quality of the work)

- [ ] The model call is one small function passed in as an argument, so the runner is tested with a fake.
- [ ] Grader tests cover invalid JSON, a missing field, a wrong total, text around JSON, and case and space handling.
- [ ] `results.json` stores the rule, configurations, numbers, failing outputs and verdicts together.
- [ ] You wrote down what the rule's thresholds mean for your set size (for example, 12.5-point steps with 8 cases).
- [ ] You explained how you would roll back, and it is one value in one file.
- [ ] You listed what the tool does not do (latency, retries, multi-call steps).
- [ ] Names and structure are clear enough that a reader can find the rule, the cases, the cost function and the decision in under a minute.

## Gaps to look for

### Architecture

- Is the model ID written in more than one place? If yes, a rollback is not one line.
- Is the decision mixed into the code that calls the API? It should be separate and testable.
- Does each candidate change exactly one thing? If a candidate changes the model and the prompt, you cannot say what caused the result.
- Is there a "current model, lower effort" candidate? Without it you skipped the docs' first lever.
- Did the dev set decide, and the held-out set only confirm? If you tuned on the held-out set, it is no longer held out.
- Does your design say what happens when no candidate passes?

### Code

- Does the cost function pass the hand sums exactly, not roughly?
- Did you count cache reads and writes in prompt length for the Haiku tier?
- Does the grader fail safely on bad input (invalid JSON, missing key, wrong type) instead of crashing the run?
- Is the grader the same for every configuration? Fixing it for only one is a fault.
- Do your tests contain at least one case where a candidate should fail only on cost, and one only on accuracy?
- Is per-run accuracy computed per pass over the set, so the worst run is real?

### Security

- Is the API key read from the environment only, and absent from files, logs and `results.json`?
- Do test inputs and cases contain only synthetic data? No real vendors, amounts or customer text.
- Do failing outputs saved to `results.json` contain only synthetic content? They are model output on your cases, so check before sharing the file.
- Are there no sampling settings, and did you check that the 400 on `temperature` is a safe failure and not swallowed?

### Performance

- Is the cost number measured from `usage` of real calls, and not taken from the price table?
- Did you report cost for the whole step? For a step with several calls, did you say that you must sum them?
- Is the number of runs and cases small enough to keep the experiment cheap, yet large enough to see spread? State your reasoning.
- Did you note that latency comes from your 11.1 measurements, and not from this tool?
- If a candidate passes on a very small set, did you note that the experiment may be too small to trust?

## Part B items (added 2026-11, deepening)

Grade these after Part A. They are separate from the Part A must-haves above, but all are required to call Part B done.

**Must-have for Part B**

- [ ] `wilson`, `paired_difference`, `interval_rule` and `cases_needed` pass every number in `exercise.md` B1, and `paired_difference` raises `ValueError` for fewer than 2 cases.
- [ ] `preregistration.txt` has a margin, a planned number of cases with the reason, what you do if the interval is too wide, and was written before any model call.
- [ ] The interval is computed over per-case pass rates (runs averaged first), not over pooled runs.
- [ ] `run_cascade` pays for both attempts of an escalated task, and its numbers match every figure in B2 for both checkers.
- [ ] You wrote down which checker can run in production and which only on an evaluation set.
- [ ] `lint` covers all four current models, separates errors from warnings, and passes the test table in B3, including the swap-up case with two errors.
- [ ] You named two things the lint cannot know.
- [ ] B4 answers are written, each saying what is measured in the docs and what is not.
- [ ] No test calls the API, and nothing in Part B needs a key.

**Quality items for Part B**

- [ ] You explained the zero-width interval for identical lists and why it is not proof of equality.
- [ ] You said that your 8 dev cases cannot approve a candidate at your margin, or you built a larger set.
- [ ] You logged first-pass rate, escalation rate and cost per successful task, and not only total cost.
- [ ] The lint rules are a table, so a model release changes data and not logic.
- [ ] Your B4 answer on the judge names a check (agreement with hand labels, count of format errors, swapped order) and says it is common practice, not a documented method.
- [ ] Latency lines (p90 time to last token) appear in your `pass_rule.json` idea, and you said how many runs are needed for p90 to mean anything.

**Gaps to look for in Part B**

*Architecture*

- Does the cascade's failure signal exist in production, or only on your evaluation set? If only there, you have not designed a cascade yet.
- Did you compare the pairing against both rivals (same model at lower effort, next model down alone)? A pairing with no rival row is untested.
- Does the fallback or router list only models your evaluation passed, and is the served model logged on every call?
- Did you say that every escalated task costs two calls of time?

*Code*

- Are runs of one case treated as independent? If the interval is computed on every run, it is too narrow.
- Does `paired_difference` fail clearly on one case, and handle a variance of zero without dividing by zero?
- Is the cost of a failed first attempt added to the total, or only the final call's cost?
- Is `cost_per_success` guarded against zero successes?
- Is `lint` a pure function with tests on all four models, and does it treat `xhigh` and `max` as the limit for the off switches?

*Security*

- Is any text from the model, such as failing outputs, written to files? It is synthetic here, but check before sharing.
- Does the escalation path send the same input to a second model? In a real step, check that it does not send data the second model's platform or policy should not see.
- Is anything in the lint or tests reading a key or an environment variable? It should not need one.
- Did you keep test emails synthetic, with no real vendors or amounts?

*Performance*

- Are the margin and the number of cases fixed together, and is the cost of running that many cases written down?
- Is the number of cases enough for the interval to be useful? A set of 8 cases at a 10-point margin is not.
- Did you add up all calls of a multi-call step, and compare cost per successful task and p90 latency, not only per-call price?
- Did you note that a cascade saves money at the price of latency on first-pass failures?

## Scoring

- Any must-have missing: the exercise is not done. Fix it and re-grade.
- All must-have, fewer than half of quality items: done, but revisit the gaps before you use this on a real agent.
- All must-have and most quality items, with the gaps above checked: ready to move on. Add your weak items to your revision list.
