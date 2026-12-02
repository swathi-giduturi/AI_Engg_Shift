Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 11.2 Solo exercise — a model-swap experiment for a different step

**Time:** about 90 to 120 minutes.

**Code quality target:** a learning prototype, tested.

**Cost:** the full run calls the API about 150 to 200 times with short prompts. By the lesson's 2026-11-25 prices that is likely a few cents, not verified. Part of the work (cost function, decision function) is tested offline and is free. Run the model parts only when the offline tests pass.

## The task

In the lab you moved a ticket-classification step. Now build the experiment as a reusable tool, for a different step, starting from a blank file.

**The step:** "extract purchase-order fields". The input is a short synthetic email. The model must reply with only JSON of this shape:

```json
{"vendor": "Northwind Traders", "total": 1250.00, "currency": "USD"}
```

Your tool decides whether this step can move from `claude-sonnet-5-5` to a cheaper option, using your own evaluation set and a rule you wrote first.

## Requirements

**Files and data**

1. `pass_rule.json`, written before any model call. It holds at least: maximum drop in mean accuracy, minimum accuracy of the worst single run, and maximum cost ratio against the baseline.
2. `step_config.json` holds the step's current model and effort. It is the only place the baseline model ID is written.
3. An evaluation set of at least 8 dev cases and 4 held-out cases, written by you with synthetic data only. At least 3 dev cases must be hard for this step (for example: several amounts in one email, a thousands separator, a total that differs from a subtotal). Each case has an unambiguous expected answer.

**Code**

4. A cost function with one price row per model, for `claude-sonnet-5-5` and `claude-haiku-5-5`. It must use the Haiku 5.5 higher price tier for any request whose prompt length is over 100,000 tokens, counting input, cache reads and cache writes together. The higher tier is $0.50 input, $0.05 cache read and $2.50 output per million, with cache writes at 1.25x (5-minute) and 2x (1-hour) the tier's input price (`resources.md` facts 7 and 9). Each request is priced on its own prompt length.
   - Your 11.1 names are `cost_report.py`, `cost_of(usage, prices)` and a `PRICES` dict with keys `input`, `write_5m`, `read`, `output`. 11.1 has no Haiku 5.5 row and prices 5-minute writes only. You may build on them (add two Haiku rows and the 1-hour write), or write a new function with a `(model, usage)` signature as the lab does. If you write a new one, keep the tests below as the check.
5. A grader that returns pass or fail for one output. A case passes only if all three fields match. A reply that is not valid JSON fails. Currency and vendor ignore case and surrounding spaces. The total matches within half a cent.
6. A runner that, for a given model and effort, runs every case N times (N at least 5) and returns the per-run accuracy (so mean, worst run and best run), the mean cost per call and the list of failing outputs.
7. Three configurations compared: the baseline from `step_config.json`; candidate 1 is `claude-haiku-5-5` at the baseline's effort; candidate 2 is the baseline model at effort `low`. Every request sets `output_config.effort` explicitly.
8. A separate decision function that takes baseline results, candidate results and the rule, and returns pass or fail with the reasons. The tool prints the verdict for each candidate, and if none passes, prints that the step stays on the baseline.
9. A held-out mode that runs only the baseline and the chosen candidate on the held-out cases and applies the same rule. The held-out cases must not be used in the dev run.
10. A report written to `results.json` with the rule, every configuration's numbers and the verdicts.

**Constraints**

- Do not send `temperature`, `top_p` or `top_k`.
- No API key in any file. Read it from the environment.
- Change only one thing between the baseline and each candidate.
- The model call lives in one small function so tests can replace it. Tests must not call the API.
- Use only what `lesson.md` teaches. No framework.

## How to check it works

Do these in order. Stop at the first thing that fails.

1. **Cost function, offline.** Write tests with fake usage objects. Your function must give, to 6 decimal places:
   - Sonnet 5.5, 2,000 input and 300 output tokens: `0.007`
   - Haiku 5.5, 2,000 input and 300 output tokens: `0.00035`
   - Haiku 5.5, 150,000 input and 1,000 output tokens: `0.0775`
   - Sonnet 5.5, 1,000 input, 10,000 cache read and 200 output tokens: `0.005`
   - Sonnet 5.5, 1,000 tokens written to the 5-minute cache, nothing else: `0.0025`
   - Haiku 5.5, 1,000 tokens written to the 1-hour cache, nothing else: `0.0002`
   - Haiku 5.5, 150,000 input tokens, 100 cache-read tokens and 10 output tokens: `0.07503` (long tier, cache read at $0.05)
2. **Grader, offline.** Test at least: a perfect reply passes; invalid JSON fails; a missing field fails; a wrong total fails; a reply wrapped in text fails; `" northwind traders "` with currency `usd` passes.
3. **Decision function, offline.** Write three fake result sets: one that must pass, one that fails only on accuracy, one that fails only on cost. Check the reasons name the right rule.
4. **Pass rule exists first.** Running the tool without `pass_rule.json` must stop with a clear message before any API call.
5. **Dev run.** Run on the real API. You should get three result lines, three verdicts and a `results.json`. Read the failing outputs of every configuration before you accept a verdict, and say in a short note whether each failure is a model error or a grader error.
6. **Held-out run** for the winner, or a written "keep the baseline" if none passed.
7. **One-line rollback.** Change only `step_config.json` to the winner, and confirm the step runs from config. Then say in a comment what you would change to roll back.
8. **Break it.** Add `temperature=0` and confirm it fails with 400. Remove it again.

When you are done with Part A and Part B, grade yourself with `rubric.md`. Only then read `solution.md`.

---

## Part B — statistics, escalation and a swap lint (added 2026-11, deepening)

**Time:** about 60 to 90 minutes more. **Cost:** none. Everything in Part B is tested offline with fake numbers and fake models. You only reuse the extraction step from Part A as the subject. Start each file from a blank file. Do not copy the lab's files.

### B1. `stats.py`: decide with an interval

Write these four functions. Use only the standard library.

1. `wilson(passed, n)` returns `(lower, upper)`, a 95% Wilson interval for a pass rate, with z = 1.96, clipped to 0 and 1.
2. `paired_difference(base_rates, cand_rates)` takes per-case pass rates (each already averaged over that case's runs, same case order) and returns `(mean, se, lower, upper)` of candidate minus baseline. It must raise `ValueError` when fewer than 2 cases are given.
3. `interval_rule(base_rates, cand_rates, margin)` returns `True` only when the lower bound is above minus `margin`.
4. `cases_needed(omega2, delta)` returns the number of cases from lesson 3.9 (Eq. 9, keeping only the omega^2 term), rounded up, with z for alpha 1.96 and z for beta 0.8416.

**Check it** (offline, to 3 decimals unless stated):

- `wilson(9, 9)` gives lower 0.701 and upper 1.0. `wilson(0, 9)` gives lower 0.0 and upper 0.299. `wilson(50, 50)` gives lower 0.929.
- Baseline rates `[1.0] * 8` and candidate rates `[1.0] * 7 + [0.5]` give mean -0.0625, se 0.0625, lower -0.185, upper 0.06.
- On those same rates, `interval_rule(..., margin=0.1)` is `False` and `interval_rule(..., margin=0.2)` is `True`.
- `cases_needed(1 / 9, 0.03)` is 970 and `cases_needed(1 / 9, 0.05)` is 349. The paper's worked example quotes "about 969". The exact value is 969.008, and the function rounds up, so a correct function returns 970.
- Identical baseline and candidate lists give mean 0 and se 0. In your notes, write two sentences: why that interval has zero width, and why it is not proof that the two models are the same.

Then write a short `preregistration.txt` for your extraction step, before any model call. It must give: the margin, the number of cases you plan, why that number is enough for that margin (use `cases_needed` and say where your omega^2 came from), and what you will do if the interval is too wide to decide (more cases, not a looser margin). Say plainly if your Part A set of 8 dev cases is too small for your margin.

### B2. `cascade.py`: escalation with two different checkers

Write `run_cascade(tasks, call, first, second, check)`.

- `tasks` is a list of `(email, expected)` pairs, as in Part A.
- `call(model, effort, prompt)` returns `(text, cost)`. It is passed in, so tests use a fake.
- `first` and `second` are `(model, effort)` pairs. `check(expected, text)` returns `True` when the first answer is accepted.
- It returns a dict with `first_pass_rate` (share accepted at the first attempt), `escalation_rate`, `total_cost`, `correct` (tasks whose final answer matches `expected` with your Part A grader) and `cost_per_success` (total cost divided by `correct`). Both attempts of an escalated task are paid for.

Write two checkers: `format_check`, which accepts any valid JSON with the three fields, and `outcome_check`, which uses your Part A grader against the known answer.

**Check it** with fakes. The fake cheap model returns the correct JSON for 5 of 8 tasks, text that is not JSON for 1 task, and valid JSON with a wrong total for 2 tasks. The fake strong model is always correct. Every cheap call costs 0.001 and every strong call costs 0.01. Round to 6 places.

- With `format_check`: escalation rate 0.125, total cost 0.018, correct 6, cost per success 0.003.
- With `outcome_check`: first-pass rate 0.625, escalation rate 0.375, total cost 0.038, correct 8, cost per success 0.00475.
- A test that shows the formula "cheap cost + escalation rate x strong cost" equals the cost per task for the outcome check.
- A test that always using the strong model costs 0.08 in total for these 8 tasks.

In your notes, answer: which checker could you run in production, and which only on your evaluation set? What would you use in production for this step instead?

### B3. `lint.py`: catch a bad swap before the API does

Write `lint(model, request)` that returns `(errors, warnings)`. `request` is a dict like the arguments of `messages.create`. Use only the rules in lesson 3.11 (thinking values per model, and the effort limit on the "off" values), 3.14 (forced `tool_choice`) and mistake 6 (sampling settings). Cover all four current models. Effort not set explicitly is a warning, not an error.

**Check it** with a test table you write yourself. It must at least show, with your own requests:

- a request that is clean on `claude-haiku-5-5` and has exactly two errors on `claude-sonnet-5-5` after the swap (use forced `tool_choice` and `thinking` type `disabled`);
- `thinking` type `between_tools` accepted on Sonnet 5.5 at effort `high` and rejected at `xhigh`, and rejected on Haiku 5.5 and Opus 5.5 at any effort;
- `thinking` type `disabled` rejected on Opus 5.5 at every effort level, and accepted on Haiku 5.5 at `medium`;
- `thinking` type `enabled` rejected on all four models;
- `temperature`, `top_p` and `top_k` each rejected on all four;
- a request with no effort gives a warning and no error.

In your notes, name two things your lint cannot know. (Think about what only a real call on Haiku 5.5 can confirm, such as forced `tool_choice` together with adaptive thinking, which the advisor page says is supported but which no page names for Haiku 5.5, and what the Models API `capabilities` object cannot report.)

### B4. Write-up: three questions, five lines each

1. Your pairing idea is "Haiku 5.5 first, Sonnet 5.5 on failure". What is measured in the docs and what is not? Which two rivals must it beat, and what would you log?
2. If the extraction step used an LLM judge for free-text fields, what would you do before you trusted it? Name the check and a number you would want to see.
3. Your candidate is only a little cheaper per call but you suspect it is slower. Which numbers would you collect, and how would you add them to `pass_rule.json`?

### How to check Part B

1. The offline checks above pass.
2. Every figure in `preregistration.txt` was written before you ran the dev set.
3. Your B2 notes name the outcome-check limit in production.
4. Run `lint` on the request your Part A tool actually sends and show it gives no errors for the baseline and each candidate.

## Hints (use only if stuck)

- Start with the cost function and its tests. Everything else depends on it.
- Pass the model-calling function as an argument to the runner. A fake one that returns canned text and a fake usage object lets you test the runner for free.
- Per-run accuracy is the number of passed cases in one pass over the set, divided by the number of cases.
