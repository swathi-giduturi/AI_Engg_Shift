Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 11.2 Guided lab — move one step to a cheaper model, and prove it

**What you build:** a small experiment script for one step, "classify a support ticket". You write the pass rule first. You then measure a baseline and two candidates, apply the rule, check held-out cases and put the model ID in one config value.

**Time:** about 60 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost, read this first.** Steps 4 to 11 call the Claude API, and that costs money. The set is 10 short tickets, 5 repeats, 3 configurations: about 150 short calls, plus a few more for the held-out check. Each call is roughly 100 input tokens and a one-word answer. By our own arithmetic at the 2026-11-25 prices in `resources.md` ($2 / $10 per million tokens for Sonnet 5.5, $0.10 / $0.50 for Haiku 5.5) that is a few cents in total. We did not run it, so treat that as an estimate and watch your usage page. If you want to spend less, set `RUNS = 3`. There is no free route for the model steps, because the point is to compare real models. Steps 1 to 3 cost nothing.

**Use your own step if you can.** The lesson says the set must exercise the step you move. If you have your 11.1 outputs (`baseline_report.json`, written by `cost_report.py`) and a 9.x evaluation set, you may use your own step instead of the ticket step. If you do not, use the ticket step below. It is a self-contained fallback.

**How this lab's names relate to 11.1.** 11.1 has `cost_of(usage, prices)` and a `PRICES` dict keyed by model ID, each with keys `input`, `write_5m`, `read`, `output`. It has no Haiku 5.5 row and prices 5-minute writes only. This lab uses a simpler `request_cost(model, usage)` and a tuple-based `PRICES` so it can handle both Haiku tiers. They do the same job. If you use your own 11.1 step, either add a Haiku 5.5 row and the 1-hour write to your `cost_of`, or copy `request_cost` from step 2. Your 11.1 `baseline_report.json` gives the model and the "before" cost for your step.

### Adapting to your own step (added 2026-11, deepening)

Read this block before step 3 if you use your own step. It shows three changes. Everything else in the lab stays the same. What resources.md records about 11.1 is only its names: the step runner `run_task(task_id, trial, prompt)`, the report keys, and that each report row has `cost_usd`, `model_s`, `tool_s` and `stop_reason`. It does not record what `run_task` returns, the file names of your 9.x cases, or their format. So the code below is a sketch with stated assumptions. Open your own 11.1 and 9.x files and change the names to match. (Learning prototype. Not run by the content team — you will run and verify it in the lab.)

**1. Split your 9.x cases into DEV and HELD_OUT, once.** Content team's advice, not from a source: shuffle with a fixed seed, save the split to a file, and never change it after you have seen results. Do not look at model outputs on `HELD_OUT` until step 10. Here each case is assumed to be `(task_id, prompt, expected)`.

```python
import json, random

def split_cases(cases, held_out_share=0.3, seed=11):
    shuffled = list(cases)
    random.Random(seed).shuffle(shuffled)
    k = max(1, round(len(shuffled) * held_out_share))
    return shuffled[k:], shuffled[:k]          # DEV, HELD_OUT

# DEV, HELD_OUT = split_cases(load_my_9x_cases())   # load_my_9x_cases is yours
# json.dump({"dev": DEV, "held_out": HELD_OUT}, open("split.json", "w"))
```

**2. Call your step instead of `client.messages.create`.** In `run_config` (step 5), replace the `client.messages.create(...)` call and the `STEP_PROMPT + ticket` prompt with a call to 11.1's `run_task(task_id, trial, prompt)`. Use the run number as `trial`. `run_task` has no model or effort argument in resources.md, so make it read both from one config value (the `STEP_CONFIG` you build in step 11), or add the two parameters. The grader is your 9.x pass check instead of `evaluate_exact_match`.

```python
for trial in range(RUNS):
    for i, (task_id, prompt, expected) in enumerate(cases):
        result = run_task(task_id, trial, prompt)   # ASSUMPTION: returns .output and .usages
        ok = my_9x_check(result.output, expected)   # your 9.x pass criterion
        spent = step_cost(model, result.usages)     # see point 3
```

**3. Sum cost over every call of the step.** A step with tools makes several calls, and the cheaper model may make more of them (lesson 3.8). Price each call from its own `usage` and add them up. `step_cost` is from lesson section 5, Part 7. It uses `request_cost` from step 2, so a Haiku 5.5 request over 100,000 prompt tokens gets the higher tier.

```python
def step_cost(model, usages):
    return sum(request_cost(model, u) for u in usages)
```

If your `run_task` does not return the usages, use the alternative: it writes rows with `cost_usd` (resources.md). Add up `cost_usd` over every row with the same `task_id` and `trial`. Either way, check one task by hand against the lesson's hand sums before you trust the totals. Also record calls per task: a rise from 2 calls to 6 can cancel a price saving. Report cost per successful task (total cost divided by tasks that passed), as in lesson Part 7.

---

## Step 0 — Setup

**Do this**

1. Check Python is 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and virtual environment (topic 1.1).

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   pip install anthropic
   ```

3. Set `ANTHROPIC_API_KEY` in your shell (topic 1.6). Never write the key in a file. Check it without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** Python 3.10 or higher, a clean install, and `key set`.

**Why:** `anthropic.Anthropic()` reads the key from the environment. `resources.md` records SDK version 2.14.0. If `pip install` or an import fails, check the PyPI page and the docs.

**Model IDs.** This lab uses `claude-sonnet-5-5` (current model) and `claude-haiku-5-5` (cheaper candidate). They are dated 2026-11-25. If the API says a model is unknown, take the current ID from the models overview page.

---

## Step 1 — Write the pass rule before you run anything

**Do this.** Create `pass_rule.txt` with your own numbers. Here is a starting point. Change it if you wish, but write it now, and do not edit it after step 5.

```text
Step: classify a support ticket (billing / bug / other)
Baseline: claude-sonnet-5-5, effort medium   (replace "medium" with the effort your step runs at today)
A candidate passes only if ALL are true, measured over 5 runs of the 10 dev cases:
1. Mean accuracy is no more than 2 points below the baseline mean.
2. Its worst single run is at least 80% accurate.
3. Cost per call is at most 80% of the baseline cost per call.
4. (interval rule, applied in step 9b) The lower bound of the 95% CI of the paired per-case difference
   (candidate minus baseline pass rate) is above -0.05.
If no candidate passes, the step stays on the baseline.
```

**You should see:** a file, and nothing else. No model has been called.

**Which baseline effort?** The baseline must be the setting your step really runs at today. Sonnet 5.5 defaults to `high`, so if your production step sets no effort, your true "before" state is `high`, not `medium`. This lab uses `medium` for the ticket step so the three-row comparison is simple and the baseline matches Haiku 5.5's default. If your real step runs at `high`, use `high` as the baseline here. Moving from `high` to `medium` is itself a change, so it needs its own row in the table (like candidate 2 in step 7), not a silent switch.

**Why:** a rule chosen after you see the numbers will be a rule the numbers pass (lesson 3.6, mistake 7). Rule 2 looks at the spread, because one number from one run proves little. Rule 3 makes cost part of the decision, not an afterthought.

**Note (added 2026-11, deepening).** "No more than 2 points below" is a teaching rule here, not a sound one. With 10 cases x 5 runs one flipped case moves a run by 10 points, and the interval around a mean this small is wide (lesson 3.9). You will see how wide in steps 13 and 14. Rule 4 above is the interval rule. Steps 1 to 9 apply rules 1 to 3 as written, so you learn the mechanics. Step 9b then applies rule 4 to your own real per-case results and records that verdict next to the step 9 verdict. If the two disagree, the interval rule is the one the lesson trusts.

---

## Step 2 — Price table and cost function, tested offline

**Do this.** Create `costs.py`.

```python
# Dollars per million tokens: (input, cache read, output). Dated 2026-11-25.
PRICES = {
    "claude-sonnet-5-5": (2.00, 0.10, 10.00),
    "claude-haiku-5-5": (0.10, 0.01, 0.50),  # prompts up to 100,000 tokens
}
HAIKU_LONG = (0.50, 0.05, 2.50)  # Haiku 5.5, prompts over 100,000 tokens (cache writes: 1.25x / 2x of 0.50)


def request_cost(model, usage):
    writes = usage.cache_creation
    writes_1h = writes.ephemeral_1h_input_tokens if writes else 0
    writes_5m = writes.ephemeral_5m_input_tokens if writes else 0
    cache_reads = usage.cache_read_input_tokens or 0
    prompt_tokens = usage.input_tokens + cache_reads + writes_1h + writes_5m
    if model == "claude-haiku-5-5" and prompt_tokens > 100_000:
        input_price, cache_read_price, output_price = HAIKU_LONG
    else:
        input_price, cache_read_price, output_price = PRICES[model]
    return (
        usage.input_tokens * input_price
        + writes_1h * input_price * 2.0
        + writes_5m * input_price * 1.25
        + cache_reads * cache_read_price
        + usage.output_tokens * output_price
    ) / 1_000_000
```

Then create `test_costs.py` and run it.

```python
from types import SimpleNamespace
from costs import request_cost

def usage(i, o, cache_read=0):
    return SimpleNamespace(input_tokens=i, output_tokens=o,
                           cache_read_input_tokens=cache_read, cache_creation=None)

print(round(request_cost("claude-sonnet-5-5", usage(2000, 300)), 6))
print(round(request_cost("claude-haiku-5-5", usage(2000, 300)), 6))
print(round(request_cost("claude-haiku-5-5", usage(150_000, 1000)), 6))
print(round(request_cost("claude-sonnet-5-5", usage(1000, 200, cache_read=10_000)), 6))
print(round(request_cost("claude-haiku-5-5", usage(150_000, 10, cache_read=100)), 6))
```

```bash
python test_costs.py
```

**You should see:**

```text
0.007
0.00035
0.0775
0.005
0.07503
```

**Why:** these match the lesson's hand sums. Line 3 is a Haiku request over 100,000 tokens, which pays $0.50 / $2.50: (150,000 x 0.50 + 1,000 x 2.50) / 1,000,000 = 0.0775. Line 4 shows the Sonnet cache read at $0.10 per million. Line 5 is a long Haiku prompt that also has cache-read tokens. The prompt length is 150,000 + 100 tokens, so the higher tier applies to everything in the request, including the cache read at $0.05: (150,000 x 0.50 + 100 x 0.05 + 10 x 2.50) / 1,000,000 = 0.07503. The price table has one row per model, because using one model's prices for another is mistake 3. Cache writes use 1.25x (5-minute) and 2x (1-hour) of the tier's input price, which gives $0.625 and $1 per million in the long tier, as the pricing page lists. The token counts in the test are made up to show the arithmetic. The fake `usage` object has the same field names as a real one.

---

## Step 3 — The evaluation set

**Do this.** Create `cases.py`. The labels follow the rule in the prompt, so every label is defensible.

```python
STEP_PROMPT = (
    "Classify this support ticket as billing, bug or other.\n"
    "billing = charges, invoices, refunds or payment problems.\n"
    "bug = the product does not work as designed.\n"
    "other = anything else.\n"
    "Reply with one word.\n\n"
)

# Dev set: used to decide. Includes cases that are hard for the step.
DEV = [
    ("I was charged twice this month.", "billing"),
    ("The export button crashes the app.", "bug"),
    ("Do you have an office in Pune?", "other"),
    ("Please send me a copy of last month's invoice.", "billing"),
    ("After the update, the search box returns nothing for any query.", "bug"),
    ("Why was my card declined when I tried to pay?", "billing"),
    ("Thanks for the quick help yesterday!", "other"),
    ("I clicked Save and nothing happens. No error, no message.", "bug"),
    ("Who is the CEO of your company?", "other"),
    ("I want to cancel my subscription and get a refund.", "billing"),
]

# Held-out set: do NOT look at model outputs on these until step 10.
HELD_OUT = [
    ("My receipt shows the wrong company name.", "billing"),
    ("The mobile app logs me out every few minutes.", "bug"),
    ("Do you offer phone support at weekends?", "other"),
    ("I was billed in euros but my account is set to dollars.", "billing"),
]
```

**You should see:** nothing yet. Read each case and check you agree with its label.

**Why:** a case set that never exercises the step proves nothing (mistake 8). Real sets are bigger, and 10 cases is only enough to practise the method. The held-out cases are kept aside so you do not tune the prompt to them.

---

## Step 4 — One call, with effort set explicitly

**Do this.** Create `run_one.py`.

```python
import anthropic
from cases import STEP_PROMPT, DEV
from costs import request_cost

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"

ticket, correct = DEV[0]
message = client.messages.create(
    model=MODEL, max_tokens=1024,
    messages=[{"role": "user", "content": STEP_PROMPT + ticket}],
    output_config={"effort": "medium"},
)
text = next((b.text for b in message.content if b.type == "text"), "")
print(repr(text), "expected:", correct)
print(message.usage)
print(f"cost: ${request_cost(MODEL, message.usage):.6f}")
```

```bash
python run_one.py
```

**You should see:** `'billing'` (maybe with different case), the `usage` object with `input_tokens` and `output_tokens`, and a cost of a fraction of a cent.

**Why:** `output_config={"effort": "medium"}` is the request setting from the lesson. Sonnet 5.5 defaults to `high` and Haiku 5.5 to `medium`. If you left it out, the two models would differ in effort as well as model (mistake 1). `usage` is the source of every cost number. Note that there is no `temperature` in the request.

---

## Step 5 — The experiment harness

**Do this.** Create `experiment.py`.

```python
import statistics
import anthropic
from cases import STEP_PROMPT, DEV
from costs import request_cost

client = anthropic.Anthropic()
RUNS = 5  # temperature cannot be set on this API version, so we repeat


def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()


def run_config(model, effort, cases):
    run_accuracies, costs, failures = [], [], []
    case_passes = [0] * len(cases)      # passes per case, summed over runs
    for _ in range(RUNS):
        passed = 0
        for i, (ticket, correct) in enumerate(cases):
            message = client.messages.create(
                model=model, max_tokens=1024,
                messages=[{"role": "user", "content": STEP_PROMPT + ticket}],
                output_config={"effort": effort},
            )
            text = next((b.text for b in message.content if b.type == "text"), "")
            ok = evaluate_exact_match(text, correct)
            passed += ok
            case_passes[i] += ok
            costs.append(request_cost(model, message.usage))
            if not ok:
                failures.append((ticket, correct, text))
        run_accuracies.append(passed / len(cases))
    return {
        "mean": statistics.mean(run_accuracies),
        "min": min(run_accuracies),
        "max": max(run_accuracies),
        "cost": statistics.mean(costs),
        "failures": failures,
        # per-case pass rate = passes per case / RUNS, same order as `cases` (used in step 9b)
        "case_rates": [p / RUNS for p in case_passes],
    }


def show(name, r):
    print(f"{name}: mean {r['mean']:.0%}  worst run {r['min']:.0%}  best run {r['max']:.0%}  "
          f"cost/call ${r['cost']:.6f}  failures {len(r['failures'])}")


if __name__ == "__main__":
    baseline = run_config("claude-sonnet-5-5", "medium", DEV)
    show("baseline  sonnet-5-5 medium", baseline)
```

```bash
python experiment.py
```

**You should see:** one line, for example `baseline  sonnet-5-5 medium: mean 100%  worst run 100%  best run 100%  cost/call $0.000xxx  failures 0`. Your numbers may differ.

**Why:** this is your baseline, "before" number. It uses the same exact-match grader as the lesson. The result is a mean plus the worst and best run, so you see spread, not one number. It also keeps `case_rates`, the pass rate of each case averaged over its runs. Step 9b needs them, because the case, not the run, is the unit the interval rule works on (lesson 3.9). Cost is the average per call, and since this step is one call, that is also the cost per task. For a step with tools you would add up every call of the step.

---

## Step 6 — Candidate 1: cheaper model, same effort

**Do this.** Replace the `__main__` block with:

```python
if __name__ == "__main__":
    baseline = run_config("claude-sonnet-5-5", "medium", DEV)
    show("baseline   sonnet-5-5 medium", baseline)
    cand1 = run_config("claude-haiku-5-5", "medium", DEV)
    show("candidate1 haiku-5-5  medium", cand1)
```

Run it.

**You should see:** a second line, with a cost per call roughly an order of magnitude lower than the baseline. Accuracy may be the same or lower.

**Why:** only the model ID changed. Effort is `medium` on both, set in the request, so the model is the only difference. The price gap in the lesson was 20 times for equal token counts. Your measured gap will differ a little, because token counts and output lengths differ.

---

## Step 7 — Candidate 2: the current model at lower effort

**Do this.** Add a third run:

```python
    cand2 = run_config("claude-sonnet-5-5", "low", DEV)
    show("candidate2 sonnet-5-5 low   ", cand2)
```

**You should see:** a third line. Cost should be at or below the baseline, since lower effort means fewer output tokens. For a one-word answer the saving may be small.

**Why:** the docs say tuning effort is often a better lever than switching models, and to sweep effort on your current model before adding a second one. A table with no "current model, lower effort" row is mistake 9. Effort is a behaviour signal, not a token cap, so measure the effect.

---

## Step 8 — Read the failures before you blame a model

**Do this.** Make the `run_config` edit shown under "Empty failure text" below, so each failure keeps its `stop_reason`. Then add the loop below after the three runs. It is the same loop as in part 2 of that edit.

```python
    for name, r in [("baseline", baseline), ("cand1", cand1), ("cand2", cand2)]:
        for ticket, correct, text, stop in r["failures"][:3]:
            print(f"{name} FAIL: {ticket!r} expected {correct!r} got {text!r} stop_reason={stop}")
```

**You should see:** either no failure lines, or lines showing what the model said. Look at each. A wrong label is a model error. An answer like `Billing.` with a full stop, or a sentence instead of one word, is a grader or prompt problem, because exact match only strips surrounding whitespace.

**Why:** a failure that comes from the grader would punish a candidate for the wrong reason. If you find one, fix the grader the same way for all configs and rerun everything. Never fix it for one config only.

**Empty failure text (added 2026-11, deepening: applies to every configuration).** If a failing `text` is empty (`''`), the reply may have had no text block, because thinking counts toward `max_tokens` on all current models, the baseline included, and a 1,024 cap can be used up. Check `stop_reason` for every configuration, not only Haiku 5.5. The edit has three parts.

1. In `run_config`, store the stop reason as a fourth tuple element:

   ```python
   if not ok:
       failures.append((ticket, correct, text, message.stop_reason))
   ```

2. Unpack and print it in the Step 8 loop:

   ```python
   for name, r in [("baseline", baseline), ("cand1", cand1), ("cand2", cand2)]:
       for ticket, correct, text, stop in r["failures"][:3]:
           print(f"{name} FAIL: {ticket!r} expected {correct!r} got {text!r} stop_reason={stop}")
   ```

3. If a failure shows `stop_reason=max_tokens`, raise `max_tokens` (for example to 4096) for all configurations and rerun everything. Do not count it as a model failure.

---

## Step 9 — Apply the pass rule in code

**Do this.** Add a function above `__main__` and call it for each candidate.

```python
def check_rule(base, cand):
    reasons = []
    if base["mean"] - cand["mean"] > 0.02:
        reasons.append("mean accuracy more than 2 points below baseline")
    if cand["min"] < 0.80:
        reasons.append("worst run below 80%")
    if cand["cost"] > 0.8 * base["cost"]:
        reasons.append("cost per call above 80% of baseline")
    return reasons
```

```python
    for name, r in [("candidate1", cand1), ("candidate2", cand2)]:
        reasons = check_rule(baseline, r)
        print(name, "PASS" if not reasons else "FAIL: " + "; ".join(reasons))
```

**You should see:** `PASS` or `FAIL: ...` per candidate. Compare the thresholds in your code with `pass_rule.txt`. They must match.

**Why:** the rule was written in step 1, before any numbers. The code only applies it. If neither candidate passes, the right result is "the step stays on the baseline". That is a valid outcome, so write it down and stop. If both pass, take the cheaper one.

---

## Step 9b — Apply the interval rule to your real results (added 2026-11, deepening)

**Do this.** Add these functions above `__main__` in `experiment.py` (the same `paired_difference` you will meet in step 14, with a guard added), and call `interval_verdict` for each candidate next to the step 9 lines.

```python
import math


def paired_difference(base_rates, cand_rates):
    diffs = [c - b for b, c in zip(base_rates, cand_rates)]
    n = len(diffs)
    if n < 2:
        raise ValueError("need at least 2 cases")
    mean = sum(diffs) / n
    var = sum((d - mean) ** 2 for d in diffs) / (n - 1)
    se = math.sqrt(var / n)
    return mean, se, mean - 1.96 * se, mean + 1.96 * se


def interval_verdict(base, cand, margin=0.05):      # margin from pass_rule.txt rule 4
    mean, se, lower, upper = paired_difference(base["case_rates"], cand["case_rates"])
    if se == 0:
        return (f"NO VERDICT: every per-case difference is {mean:+.3f}, so the interval has zero "
                f"width. That is not proof the models are equal. Add hard cases.")
    ok = lower > -margin
    return (f"{'PASS' if ok else 'FAIL'}: mean diff {mean:+.3f}, se {se:.3f}, "
            f"95% CI ({lower:.3f}, {upper:.3f}), needs lower bound above {-margin}")
```

```python
    for name, r in [("candidate1", cand1), ("candidate2", cand2)]:
        print(name, "point rule:", "PASS" if not check_rule(baseline, r) else "FAIL",
              "| interval rule:", interval_verdict(baseline, r))
```

Write both verdicts per candidate in your notes.

**You should see:** two verdicts per candidate. Your numbers will differ. Three outcomes are normal.

- Both candidates have identical per-case rates to the baseline, for example all 1.0. You get `NO VERDICT` with a zero-width interval.
- The point rule passes but the interval rule fails, because the lower bound is below -0.05. This is the case the lesson warns about.
- Both pass, which needs a candidate with almost no case-level disagreement and enough cases for the interval to be narrow. With 10 cases this is rare unless the differences are exactly zero.

**Why the lab is stricter than the lesson's `candidate_passes` (se == 0).** The lesson's function falls back to a pooled Wilson bound when `se == 0`, and so can return a pass. The lesson itself says that fallback pools runs and is optimistic (mistake 16). This lab deliberately returns no verdict instead, because a pass from zero-width evidence is the false pass you are guarding against. If you want the two to match, change the lesson's function to return `None` in that branch. Treat the lab's behaviour as the safer one.

**Why:** this applies the rule the lesson calls sound to your own data, not synthetic lists. `case_rates` are per-case pass rates averaged over `RUNS` runs, so each case counts once. With only 10 cases the interval is usually wide, so expect the interval rule to refuse to approve anything unless the candidate matches the baseline on every case. That is the honest answer for a set this small. The fix is more cases (step 14, `cases_needed`), not a looser margin. The `se == 0` branch matters. If no case differs, the formula gives an interval of exactly zero width, and an unguarded rule would pass the candidate. That is the false pass the lesson warns about, so the code reports no verdict, and a real rule should also require a minimum number of cases fixed in advance. The `n < 2` guard stops a division by zero. Your final decision on the step should use this verdict, with step 10's held-out check as a second look.

---

## Step 10 — Final check on held-out cases

**Only do this if a candidate passed.** If none did, skip to step 11 and record the keep-the-baseline decision.

**Do this.** Add a second block. Replace `WINNER` with the winning config.

```python
    from cases import HELD_OUT
    WINNER = ("claude-haiku-5-5", "medium")   # change to your winner
    hb = run_config("claude-sonnet-5-5", "medium", HELD_OUT)
    hw = run_config(WINNER[0], WINNER[1], HELD_OUT)
    show("held-out baseline", hb)
    show("held-out winner  ", hw)
    print("held-out:", "PASS" if not check_rule(hb, hw) else "FAIL: " + "; ".join(check_rule(hb, hw)))
```

**You should see:** two lines and a verdict. With only 4 held-out cases, accuracy moves in steps of 25 points per run, so the 80% worst-run rule is strict. Treat a fail as a reason to look closer, not as proof.

**Why:** you chose the winner by looking at the dev results. Held-out cases check you did not just pick the candidate that happened to fit the dev set. In real work the held-out set must be larger than 4, so one slip does not decide the result.

---

## Step 11 — One config value, and a rollback

**Do this.** Create `config.py`.

```python
STEP_CONFIG = {
    "classify_ticket": {"model": "claude-sonnet-5-5", "effort": "medium"},
}
```

If a candidate passed both dev and held-out checks, change the values here to the winner. Then make `run_one.py` read `STEP_CONFIG["classify_ticket"]["model"]` and `["effort"]` instead of its own constants, and run it.

**You should see:** the same output as step 4, now for the configured model. To roll back, you change one line in `config.py`, and nothing else.

**Why:** a model ID written in several places makes a rollback slow and risky (mistake 13). Keep the old ID in a comment next to the new one, so the rollback is a one-line edit. The prices and defaults are dated 2026-11-25, so keep your evaluation to re-run it when models change.

---

## Step 12 — Break it on purpose

**Do this.** Run each change separately in `run_one.py`, then put it back.

1. Delete the `output_config=...` line, switch `MODEL` to `claude-haiku-5-5` and then to `claude-sonnet-5-5`. Compare `usage.output_tokens` over a few runs.
2. Add `temperature=0` to the request.

**You should see:**

1. Both calls work, but without effort the models run at different default levels (`high` for Sonnet 5.5 and `medium` for Haiku 5.5). A difference you see may be effort and not model. For a one-word answer the difference in tokens can be small, so you may see nothing. The point is that the request no longer pins it.
2. An error with HTTP status 400 on the current API version, on either model.

**Why:** 1 is mistake 1. 2 is mistake 6, since API version `2026-10-21` rejects `temperature`, `top_p` and `top_k`. This is why the lab repeats runs instead. Remove `temperature=0` and restore the effort line.

---

## Adapting to your own step (added 2026-11, deepening)

Use this block if you run the lab on your own agent step from 11.1 and 9.x instead of the ticket step. Everything below is a sketch of the changes. Names such as `run_task` come from your own 11.1 code, so check the real signature and return value before you copy.

1. **Replace the API call in `run_config`.** Instead of `client.messages.create(...)`, call your 11.1 function `run_task(task_id, trial, prompt)` with the candidate model and effort passed in (add them as parameters, or set them in your config). ASSUMPTION: it returns the final output text and the list of usage objects for every API call the step made. If yours returns something else, adapt the two lines that unpack it.

   ```python
   output_text, usages = run_task(task_id, trial, prompt)   # your 11.1 function
   ok = evaluate(output_text, case)                         # your 9.x grader, same for every config
   ```

2. **Sum cost over every call of the step.** A tool loop makes several calls, so a single `message.usage` undercounts. Use `step_cost` from Step 20, or sum `request_cost` yourself, and store that as the cost of the trial:

   ```python
   trial_cost = sum(request_cost(model, u) for u in usages)
   costs.append(trial_cost)
   ```

   If your 11.1 report already records `cost_usd` per task, you can sum that field instead, but only if it prices each call at the model that served it.

3. **Split your 9.x cases into DEV and HELD_OUT before you look at any result.** Do it once, with a fixed rule, and write it down.

   ```python
   import random
   cases = load_my_9x_cases()          # your own loader, returns a list of case objects
   random.Random(0).shuffle(cases)     # fixed seed so the split never changes
   cut = int(len(cases) * 0.7)
   DEV, HELD_OUT = cases[:cut], cases[cut:]
   ```

   Make sure both parts contain hard cases. Do not look at model outputs on `HELD_OUT` until Step 10.

4. **Keep everything else.** Same pass rule written first (Step 1), explicit effort on every configuration, a "current model at lower effort" row, failure reading (Step 8) and the interval rule (Step 9b). Your 11.1 `baseline_report.json` gives the "before" model and cost for the baseline row, but re-measure the baseline in the same run so conditions match.

---

## Steps 13 to 21 (added 2026-11, deepening) — statistics, cascades, judges, pre-flight checks, latency, multi-call cost

**Cost of these steps: nothing, with one exception.** Every step below runs offline with stand-ins and synthetic numbers. No API key is needed and no model is called. The live parts are the `curl` in step 17, which lists models, and step 19b, which makes 20 short paid calls (about 100 input tokens and a one-word answer each, so likely a fraction of a cent by the lab's 2026-11-25 prices, not run by us). Skip 19b if you want a zero-cost run. Steps 18 and 20 to 21 also stay offline. This lab does not run the lesson's advisor sample or its escalation and judge code against a live model. Make a new folder `deep/` inside `work/` for these files. Steps 15 and 20 import `costs.py` from step 2, so copy it into `deep/`.

**What "synthetic" means here.** The numbers below are invented to show the arithmetic. They are not measurements of any real model. Mock functions stand in for model calls. They prove that your code does what you think, not how a real model behaves.

### Step 13 — What 9 trials can and cannot prove (Wilson interval)

**Do this.** Create `deep/wilson.py`. It uses only the standard library. It follows lesson 3.9: the Wilson interval for a pass rate, and the rule of three.

```python
import math

def wilson(passed, n, z=1.96):
    p = passed / n
    denom = 1 + z * z / n
    centre = (p + z * z / (2 * n)) / denom
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denom
    return max(0.0, centre - half), min(1.0, centre + half)

for passed, n in [(9, 9), (50, 50), (100, 100)]:
    lo, hi = wilson(passed, n)
    print(f"{passed} of {n}: lower {lo:.3f}, upper {hi:.3f}, rule of three upper bound on failure rate {3 / n:.3f}")
```

```bash
cd deep && python wilson.py
```

**You should see:**

```text
9 of 9: lower 0.701, upper 1.000, rule of three upper bound on failure rate 0.333
50 of 50: lower 0.929, upper 1.000, rule of three upper bound on failure rate 0.060
100 of 100: lower 0.963, upper 1.000, rule of three upper bound on failure rate 0.030
```

**Why:** a perfect 9 of 9 (3 cases x 3 runs) still has a 95% lower bound of about 0.70, so the data cannot rule out a true pass rate of 70%. That matches the lesson's arithmetic, n / (n + 1.96^2) = 9 / 12.84. Even 100 perfect trials only lower-bound the pass rate at about 0.96. The "rule of three" column is general statistics, not from the opened pages (lesson 3.9). If you installed `statsmodels`, `proportion_confint(9, 9, alpha=0.05, method="wilson")` should agree to three decimals. That check is optional. Note that 100 trials of one case are not 100 independent samples (mistake 16): the formula is only a lower bound on what the data can show.

### Step 14 — A paired interval rule, and how many cases you need

**Do this.** Create `deep/paired.py`. The per-case pass rates are synthetic: each is already averaged over 5 runs of that case, as lesson 3.9 says to do.

```python
import math

def paired_difference(base_rates, cand_rates):
    diffs = [c - b for b, c in zip(base_rates, cand_rates)]
    n = len(diffs)
    mean = sum(diffs) / n
    var = sum((d - mean) ** 2 for d in diffs) / (n - 1)
    se = math.sqrt(var / n)
    return mean, se, mean - 1.96 * se, mean + 1.96 * se

def cases_needed(omega2, delta, z_alpha=1.96, z_beta=0.8416):
    return math.ceil((z_alpha + z_beta) ** 2 * omega2 / delta ** 2)

BASE = [1.0, 1.0, 1.0, 0.8, 1.0, 1.0, 0.8, 1.0, 1.0, 1.0]
CAND = [1.0, 1.0, 0.8, 0.8, 1.0, 1.0, 0.6, 1.0, 1.0, 1.0]
MARGIN = 0.05   # written BEFORE looking at the numbers

mean, se, lower, upper = paired_difference(BASE, CAND)
print(f"mean difference {mean:.4f}, se {se:.4f}, 95% CI ({lower:.4f}, {upper:.4f})")
print("point-estimate rule:", "PASS" if -mean <= MARGIN else "FAIL")
print("interval rule      :", "PASS" if lower > -MARGIN else "FAIL")
print("cases needed, omega^2 = 1/9, delta 0.03:", cases_needed(1 / 9, 0.03))
print("cases needed, omega^2 = 1/9, delta 0.05:", cases_needed(1 / 9, 0.05))
```

**You should see:**

```text
mean difference -0.0400, se 0.0267, 95% CI (-0.0923, 0.0123)
point-estimate rule: PASS
interval rule      : FAIL
cases needed, omega^2 = 1/9, delta 0.03: 970
cases needed, omega^2 = 1/9, delta 0.05: 349
```

**Why:** the candidate is 4 points worse on average, which a "no more than 5 points" point rule accepts. But the interval reaches down to about minus 9 points, so the data cannot rule out a drop bigger than your margin. The interval rule asks for the lower bound to clear the margin (lesson 3.9, content team's advice). Only two cases differ at all, which is why the interval is wide: the paired difference only learns from cases where the two models disagree. `paired_difference` is Eq. 1 applied to per-case differences (Eq. 7) with the CI from Eq. 3. `cases_needed` is Eq. 9 with only the omega^2 term kept, which is how the paper's worked example gets about 969 (omega^2 = 1/9, delta = 0.03, alpha = 0.05, beta = 0.20, z for beta 0.8416). The exact value is 969.008, so rounding up, as the code does, gives 970. The other two variance terms of Eq. 9 shrink with more samples per question. Omega^2 here is an assumption copied from the paper's example, so for your own step estimate it from data, and check the symbols against the paper before relying on them (lesson 3.9). The point is the order: fix the margin and the number of cases together, before you run.

### Step 15 — A cascade, run offline with a mock model

**Do this.** Create `deep/cascade_mock.py`. It imports `request_cost` from `costs.py` (step 2). The mock cheap model gives one answer that is right, one that is a wrong but valid label, and one that is right but badly formatted. The mock strong model is always right. Every call uses 2,000 input and 300 output tokens, so the cost per call is $0.00035 for Haiku and $0.007 for Sonnet, your step 2 hand sums.

```python
from types import SimpleNamespace
from costs import request_cost

CHEAP, STRONG = "claude-haiku-5-5", "claude-sonnet-5-5"
VALID = {"billing", "bug", "other"}
ANSWER = {"t1": "billing", "t2": "bug", "t3": "other",
          "t4": "billing", "t5": "bug", "t6": "other"}
CHEAP_SAYS = {"t1": "billing", "t2": "bug", "t3": "other", "t4": "billing",
              "t5": "billing",             # wrong, but a valid label
              "t6": "Other, I think."}     # right idea, wrong format


def usage(i, o):
    return SimpleNamespace(input_tokens=i, output_tokens=o,
                           cache_read_input_tokens=0, cache_creation=None)


def mock_call(model, task):
    text = CHEAP_SAYS[task] if model == CHEAP else ANSWER[task]
    return text, request_cost(model, usage(2000, 300))


def format_check(task, text):
    return text.strip().lower() in VALID


def outcome_check(task, text):
    return text.strip().lower() == ANSWER[task]


def run(check, always_strong=False):
    escalated = correct = 0
    cost = 0.0
    for task in ANSWER:
        text, spent = mock_call(STRONG if always_strong else CHEAP, task)
        if not always_strong and not check(task, text):
            text, spent2 = mock_call(STRONG, task)   # both attempts are paid for
            spent += spent2
            escalated += 1
        cost += spent
        correct += text.strip().lower() == ANSWER[task]
    n = len(ANSWER)
    return escalated / n, correct / n, cost, cost / correct


for name, args in [("format check ", (format_check,)),
                   ("outcome check", (outcome_check,)),
                   ("always strong", (None, True))]:
    e, a, c, p = run(*args)
    print(f"{name}: escalation {e:.0%}, accuracy {a:.0%}, cost ${c:.6f}, per successful task ${p:.6f}")
```

```bash
python cascade_mock.py
```

**You should see:**

```text
format check : escalation 17%, accuracy 83%, cost $0.009100, per successful task $0.001820
outcome check: escalation 33%, accuracy 100%, cost $0.016100, per successful task $0.002683
always strong: escalation 0%, accuracy 100%, cost $0.042000, per successful task $0.007000
```

**Why:** this is the policy from lesson 3.12 in miniature. The format-only check passes the wrong but valid label `billing` for `t5`, so it escalates only one task and looks cheap, but accuracy is 83%. That is mistake 17: "a checker that passes bad work lets those failures through". The outcome check escalates two tasks and reaches 100%. Check the lesson's formula by hand for the outcome check: cheap cost + escalation rate x strong cost = 0.00035 + (2/6) x 0.007 = 0.002683. Every first-pass failure is paid twice, in money and in wall-clock time. An outcome check like this one needs a known answer, so you only have it on your evaluation set, not in production. This is a stand-in. The docs measured escalation across effort levels of one model, and no source we opened measured a model-to-model cascade, so your own evaluation is the only evidence for a real one.

### Step 16 — Calibrating an LLM judge, offline

**Do this.** Create `deep/judge_check.py`. The hand labels and the "judge answers" are synthetic. They stand in for a real judge such as the Part 5 judge in the lesson. The docs show no bias or agreement check, so this step is the content team's common-practice method, not a documented one (lesson 3.13).

```python
HUMAN = ["yes", "yes", "no", "yes", "no", "no", "yes", "yes", "no", "yes"]
JUDGE = ["yes", "yes", "no", "yes", "yes", "no", "Yes, it does.", "yes", "no", "no"]


def agreement(human, judge):
    clean = [(h, j.strip().lower()) for h, j in zip(human, judge)]
    bad = [j for _, j in clean if j not in ("yes", "no")]
    valid = [(h, j) for h, j in clean if j in ("yes", "no")]
    agree = sum(h == j for h, j in valid)
    return len(bad), agree, len(valid)


bad, agree, n_valid = agreement(HUMAN, JUDGE)
print(f"format errors: {bad}")
print(f"agreement on valid answers: {agree}/{n_valid} = {agree / n_valid:.0%}")
print(f"counting format errors as misses: {agree}/{len(HUMAN)} = {agree / len(HUMAN):.0%}")


def judge_always_first(a, b):
    return "first"


def judge_longer(a, b):
    return "first" if len(a) >= len(b) else "second"


PAIRS = [("ok", "a longer, fuller answer"), ("a detailed reply with steps", "short"),
         ("yes", "a considered reply"), ("one two three four", "five")]


def flips(judge):
    n = 0
    for x, y in PAIRS:
        win1 = x if judge(x, y) == "first" else y
        win2 = y if judge(y, x) == "first" else x
        n += win1 != win2
    return n


print(f"always-first judge: {flips(judge_always_first)} of {len(PAIRS)} pairs flip when order is swapped")
print(f"longer-answer judge: {flips(judge_longer)} of {len(PAIRS)} pairs flip")
```

**You should see:**

```text
format errors: 1
agreement on valid answers: 7/9 = 78%
counting format errors as misses: 7/10 = 70%
always-first judge: 4 of 4 pairs flip when order is swapped
longer-answer judge: 0 of 4 pairs flip
```

**Why:** the answer `Yes, it does.` is neither `yes` nor `no`. The lesson says to count such answers as their own category, not as a "no". The two agreement lines show how much that choice moves the number. The swap test catches a judge that follows position: the always-first judge flips on every pair. The longer-answer judge never flips, yet it is not a good judge: it just prefers long answers. A judge that is consistent under a swap can still be biased in another way, so agreement with human labels is the check that matters. In a real judge, use a different model from the one under test (lesson 3.13, mistake 18) and 30 to 50 hand-labelled cases, as the content team suggests.

### Step 17 — Pre-flight check of a candidate's capabilities

**Do this.** Create `deep/capcheck.py`. It holds the lesson's `capability_problems` function and a synthetic stand-in for the Models API response. The two model IDs are made up, so no real capability is claimed.

```python
def capability_problems(models_json, model_id, efforts=("low", "medium"),
                        thinking_type="adaptive"):
    models = {m["id"]: m for m in models_json["data"]}
    caps = models[model_id]["capabilities"]
    if caps is None:                      # the List Models page types it "ModelCapabilities or null"
        return ["capabilities not reported"]
    problems = []
    for level in efforts:
        leaf = caps["effort"].get(level)  # xhigh can be null
        if not (leaf and leaf["supported"]):
            problems.append(f"effort {level} not supported")
    if not caps["thinking"]["types"][thinking_type]["supported"]:
        problems.append(f"thinking type {thinking_type} not supported")
    return problems


def make(effort, adaptive):
    return {"capabilities": {
        "effort": effort,
        "thinking": {"types": {"adaptive": {"supported": adaptive}}},
    }}


DATA = {"data": [
    {"id": "synthetic-a", **make({"low": {"supported": True}, "medium": {"supported": True},
                                  "xhigh": None}, True)},
    {"id": "synthetic-b", **make({"low": {"supported": False}, "medium": {"supported": True},
                                  "xhigh": None}, False)},
], "has_more": False}

print(capability_problems(DATA, "synthetic-a"))
print(capability_problems(DATA, "synthetic-b"))
print(capability_problems(DATA, "synthetic-a", efforts=("xhigh",)))
DATA["data"].append({"id": "synthetic-n", "capabilities": None})
print(capability_problems(DATA, "synthetic-n"))
try:
    capability_problems(DATA, "synthetic-z")
except KeyError as err:
    print("KeyError", err)
```

```bash
python capcheck.py
```

**You should see:**

```text
[]
['effort low not supported', 'thinking type adaptive not supported']
['effort xhigh not supported']
['capabilities not reported']
KeyError 'synthetic-z'
```

**Why:** the List Models page types `capabilities` as an object or null. When it is not null, it always has the keys the function reads. When it is null, the function reports `capabilities not reported` instead of raising a `TypeError`. The synthetic response has only the keys the function reads. A real `capabilities` object has more keys, listed in lesson section 4. The third line shows why the function uses `.get`: `xhigh` can be null. The last line is the lesson's warning: if the model is not on the page you fetched, the lookup fails with a `KeyError`. The default `limit` is 20, so a real run may need to page with `has_more` and `after_id`, or raise `limit`. The function checks effort and thinking only. It cannot check forced `tool_choice`, because the `capabilities` object has no key for it (lesson 3.14). Step 18 covers that gap with a hand-written table.

**Optional live check (read-only listing, no tokens).** Save the real response and run the same function on it. Replace `synthetic-a` with a real model ID such as `claude-haiku-5-5`. The call needs your key in the environment.

```bash
curl https://api.anthropic.com/v1/models \
    -H 'anthropic-version: 2026-10-21' \
    -H "Authorization: Bearer $ANTHROPIC_API_KEY" > models.json
```

We found no price for this endpoint in the sources, so check your usage page if cost worries you. We did not run it. If your step needs a model beyond the first 20, add `?limit=100`.

### Step 18 — A request lint for the swap direction

**Do this.** Create `deep/request_lint.py`. It encodes lesson 3.11 (thinking values per model), 3.14 (forced `tool_choice`) and mistake 6 (sampling settings) as a table, so a swap can be checked without the API. It is only as current as the lesson (dated 2026-11-25). Re-check the rules against the thinking page and the "What's new" pages when models change.

```python
ALLOWED_THINKING = {
    "claude-opus-5-5": {"adaptive"},
    "claude-sonnet-5-5": {"adaptive", "between_tools"},
    "claude-haiku-5-5": {"adaptive", "disabled"},
    "claude-fable-5-2": {"adaptive"},
}
OFF_SWITCHES = {"between_tools", "disabled"}     # allowed only at high effort or below
# Opus 5.5 and Sonnet 5.5 are documented. The Fable 5.2 entry is INFERRED from the advisor
# page's list of executors that reject forced tool_choice (the Opus 5.5 page says its breaking
# changes apply on Fable 5.1, not 5.2). Confirm it on the Fable 5.2 page or with a real call.
REJECTS_FORCED_TOOL = {"claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5-2"}


def lint(model, request):
    errors, warnings = [], []
    for key in ("temperature", "top_p", "top_k"):
        if key in request:
            errors.append(f"{key} returns 400 on every model")
    effort = (request.get("output_config") or {}).get("effort")
    kind = (request.get("thinking") or {}).get("type")
    if kind is not None:
        if kind not in ALLOWED_THINKING[model]:
            errors.append(f"thinking {kind} returns 400 on {model}")
        elif kind in OFF_SWITCHES and effort in ("xhigh", "max"):
            errors.append(f"thinking {kind} returns 400 at effort {effort}")
    forced = (request.get("tool_choice") or {}).get("type")
    if forced in ("any", "tool") and model in REJECTS_FORCED_TOOL:
        errors.append(f"tool_choice {forced} returns 400 on {model}")
    if effort is None:
        warnings.append("effort not set explicitly")
    return errors, warnings


R1 = {"output_config": {"effort": "medium"}, "thinking": {"type": "disabled"},
      "tool_choice": {"type": "any"}}
R2 = {"output_config": {"effort": "xhigh"}, "thinking": {"type": "disabled"}, "temperature": 0}
R3 = {"thinking": {"type": "enabled", "budget_tokens": 2000}}

for label, model, req in [("A haiku  R1", "claude-haiku-5-5", R1),
                          ("B sonnet R1", "claude-sonnet-5-5", R1),
                          ("C haiku  R2", "claude-haiku-5-5", R2),
                          ("D sonnet R3", "claude-sonnet-5-5", R3)]:
    errors, warnings = lint(model, req)
    print(f"{label}: errors={errors} warnings={warnings}")
```

```bash
python request_lint.py
```

**You should see:**

```text
A haiku  R1: errors=[] warnings=[]
B sonnet R1: errors=['thinking disabled returns 400 on claude-sonnet-5-5', 'tool_choice any returns 400 on claude-sonnet-5-5'] warnings=[]
C haiku  R2: errors=['temperature returns 400 on every model', 'thinking disabled returns 400 at effort xhigh'] warnings=[]
D sonnet R3: errors=['thinking enabled returns 400 on claude-sonnet-5-5'] warnings=['effort not set explicitly']
```

**Why:** case A is a working Haiku 5.5 request. Case B is the same request after a swap up to Sonnet 5.5, and it fails twice, which is the direction warning in lesson 3.14. Case C shows the `xhigh` limit on the "off" switch and the sampling ban. Case D shows the warning that is not an API error but breaks your experiment: no explicit effort (mistake 1). Two limits. The table treats forced `tool_choice` on Haiku 5.5 as accepted because the docs show it, but whether it works together with Haiku 5.5 thinking was not found. And for Opus 5.5 the thinking error text is quoted in lesson 3.11, so a real 400 will read differently from these lint messages. The lint only predicts. A real call is the test. The `claude-fable-5-2` entry in `REJECTS_FORCED_TOOL` is inferred, not documented for plain requests: its only source is the advisor page's list of executors, and the Opus 5.5 page says its breaking changes apply on Fable 5.1, not 5.2. Confirm it on the Fable 5.2 page or with a real call before you trust it.

### Step 19 — Percentiles, TTLT and a fake clock

**Do this.** Create `deep/latency.py`. It shows the arithmetic of lesson 3.10 with a fake clock, so you can test the timing logic before you spend a token. Step 19b then times both configurations live with the cookbook's streaming pattern.

```python
import math


def percentile(values, q):
    """Nearest-rank percentile: the value at rank ceil(q * n) in sorted order."""
    ordered = sorted(values)
    return ordered[math.ceil(q * len(ordered)) - 1]


def ttlt(calls, ttft, out_tokens, otps, extra=0.0):
    return calls * ttft + out_tokens / otps + extra


def mark_times(events, clock):
    start = clock()
    marks = {}
    for kind in events:                     # "thinking" or "text"
        marks.setdefault(kind, clock() - start)
    return {**marks, "done": clock() - start}


SAMPLES = [1.2, 1.0, 1.1, 1.3, 1.0, 1.2, 1.1, 4.0, 1.2, 1.1]   # seconds, synthetic
print("p50", percentile(SAMPLES, 0.5), "p90", percentile(SAMPLES, 0.9), "max", max(SAMPLES))
print("1 call :", round(ttlt(1, 0.4, 300, 100), 2))
print("3 calls:", round(ttlt(3, 0.4, 300, 100), 2))
print("3 calls, output rate x2.5:", round(ttlt(3, 0.4, 300, 250), 2))

fake = iter([0.0, 0.5, 0.9, 1.0, 2.0, 2.5])
print(mark_times(["thinking", "thinking", "text", "text"], lambda: next(fake)))
```

```bash
python latency.py
```

**You should see:**

```text
p50 1.1 p90 1.3 max 4.0
1 call : 3.4
3 calls: 4.2
3 calls, output rate x2.5: 2.4
{'thinking': 0.5, 'text': 1.0, 'done': 2.5}
```

**Why:** with 10 samples, p90 is the 9th value, so the one slow run of 4.0 s does not show in p50 or p90. A latency line in the pass rule needs enough runs for the tail to appear (lesson 3.10). The `ttlt` function is the cookbook's model: calls x TTFT + output tokens / OTPS + extra. Three calls pay the first-token delay three times. The third line imitates a higher output rate only: fast mode gives up to 2.5x output tokens per second and does not change time to first token. It is not available on Haiku 5.5 or Sonnet 5.5, so for a cheap candidate this line is arithmetic, not an option. `mark_times` keeps the first mark of each kind with `setdefault`, like the cookbook. The real code also ignores an empty `thinking` delta. The fake clock proves the logic; it says nothing about real speed. Measure that with the real stream, `max_retries=0`, alternating order and medians. Step 19b does that.

### Step 19b — Time both configurations with a real stream (added 2026-11, deepening)

**Cost: 20 short paid calls.** Each is about 100 input tokens and a one-word answer, so likely well under a cent in total at the lab's prices. Not run by us.

**Do this.** Create `deep/live_latency.py`. It imports `cases.py` from step 3 and `latency.py` from step 19, so copy both into `deep/`. The `timed_stream` function is the cookbook fragment (resources.md, reference code F) wrapped into a complete function. The cookbook sets `max_retries=0` so retries stay outside the timed section (resources.md fact 49). The SDK's default is 2 retries, and the page gives the client form `Anthropic(max_retries=0)` (resources.md fact 93 and reference code I). `client.messages.stream(...)` is a context manager with `get_final_message()` (resources.md fact 95). The SDK page shows it in the async form only. The sync form here is the same without `async` and `await`, as the cookbook's sync `with api.stream(...)` shows. The wrapper function itself is ours. If a call fails, check the [Python SDK page](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python).

```python
import time
import anthropic
from cases import STEP_PROMPT, DEV
from latency import percentile

client = anthropic.Anthropic(max_retries=0)   # retries would hide inside the timed section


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


CONFIGS = {"baseline sonnet medium": ("claude-sonnet-5-5", "medium"),
           "candidate haiku medium": ("claude-haiku-5-5", "medium")}
N = 10
ticket = DEV[0][0]
ttft = {name: [] for name in CONFIGS}
ttlt = {name: [] for name in CONFIGS}

for i in range(N):
    order = list(CONFIGS) if i % 2 == 0 else list(reversed(CONFIGS))   # alternate order
    for name in order:
        model, effort = CONFIGS[name]
        _, marks = timed_stream(client, model=model, max_tokens=1024,
                                messages=[{"role": "user", "content": STEP_PROMPT + ticket}],
                                output_config={"effort": effort})
        ttft[name].append(marks.get("text", marks["done"]))
        ttlt[name].append(marks["done"])

for name in CONFIGS:
    print(f"{name}: TTFT p50 {percentile(ttft[name], 0.5):.2f}s  "
          f"TTLT p50 {percentile(ttlt[name], 0.5):.2f}s  p90 {percentile(ttlt[name], 0.9):.2f}s  "
          f"max {max(ttlt[name]):.2f}s")
```

```bash
python live_latency.py
```

**You should see:** two lines, one per configuration, each with TTFT p50, TTLT p50, TTLT p90 and max in seconds. Your numbers will differ from anyone else's, and we have no expected values: the docs give no absolute seconds per model (only the relative labels Haiku 5.5 "Fastest" and Sonnet 5.5 "Fast"). Expect the Haiku line to be lower, but let your data say.

**Why:** the function starts `time.perf_counter()` before the request. It records the first `text` delta (and the first non-empty `thinking` delta) and takes stream completion as TTLT, as the cookbook does. Alternating the order spreads drift (a slow minute on the network) across both configurations. With N = 10, p90 is the 9th sorted value (step 19), so one slow call shows only in `max`; you need more runs to see a tail. For a short one-word answer, TTFT and TTLT will be close together. A fast first token matters more for chat, and p90 TTLT for voice. If a text mark is missing (the reply has no text block), the code falls back to the done time and your TTFT is wrong for that call, so check `stop_reason` in `message` if a number looks odd. Add one line to `pass_rule.txt` if you care: for example, p90 TTLT of the candidate no more than the baseline's. Write it before you look.

### Step 20 — Multi-call cost, advisor billing and the pairing rule

**Do this.** Create `deep/multicall.py` (it needs `costs.py` beside it). Part 1 prices a tool-loop step as several calls. Part 2 sums advisor iterations at two rates. Part 3 applies the docs' rule for pairings. All numbers are synthetic.

```python
from types import SimpleNamespace as NS
from costs import request_cost


def usage(i, o):
    return NS(input_tokens=i, output_tokens=o, cache_read_input_tokens=0, cache_creation=None)


def step_cost(model, usages):
    return sum(request_cost(model, u) for u in usages)


haiku = step_cost("claude-haiku-5-5", [usage(1500, 200)] * 4)     # 4 calls
sonnet = step_cost("claude-sonnet-5-5", [usage(1500, 200)] * 2)   # 2 calls
print(f"Haiku step (4 calls): ${haiku:.6f}   Sonnet step (2 calls): ${sonnet:.6f}")
print(f"per successful task, 10 tasks, Haiku passes 8: haiku ${10 * haiku / 8:.6f}, sonnet ${10 * sonnet / 10:.6f}")
print("Haiku calls that would cancel the saving:",
      round(sonnet / request_cost("claude-haiku-5-5", usage(1500, 200))))

# Part 2: advisor billing. ASSUMPTION: each usage.iterations entry carries input_tokens and
# output_tokens like top-level usage. The sources we have name only `type`. Check a real response.
RATES = {"claude-sonnet-5-5": (2.00, 10.00), "claude-opus-5-5": (4.00, 20.00)}   # input, output


def iterations_cost(executor, advisor, iterations):
    total = {"executor": 0.0, "advisor": 0.0}
    for it in iterations:
        who, model = ("advisor", advisor) if it.type == "advisor_message" else ("executor", executor)
        inp, out = RATES[model]
        total[who] += (it.input_tokens * inp + it.output_tokens * out) / 1_000_000
    return total


ITERATIONS = [NS(type="message", input_tokens=1500, output_tokens=200),
              NS(type="advisor_message", input_tokens=3000, output_tokens=600),
              NS(type="message", input_tokens=1500, output_tokens=200)]
t = iterations_cost("claude-sonnet-5-5", "claude-opus-5-5", ITERATIONS)
print(f"executor ${t['executor']:.6f}, advisor ${t['advisor']:.6f}, total ${sum(t.values()):.6f}")


# Part 3: a pairing must beat both rivals (same model at lower effort; next model down alone)
def dominated_by(pair, rivals):
    return [name for name, (score, cost) in rivals.items() if score >= pair[0] and cost <= pair[1]]


RIVALS = {"same model, lower effort": (0.96, 0.020), "next model down alone": (0.90, 0.005)}
print("pairing A dominated by:", dominated_by((0.96, 0.034), RIVALS))
print("pairing B dominated by:", dominated_by((0.98, 0.034), RIVALS))
```

```bash
python multicall.py
```

**You should see:**

```text
Haiku step (4 calls): $0.001000   Sonnet step (2 calls): $0.010000
per successful task, 10 tasks, Haiku passes 8: haiku $0.001250, sonnet $0.010000
Haiku calls that would cancel the saving: 40
executor $0.010000, advisor $0.024000, total $0.034000
pairing A dominated by: ['same model, lower effort']
pairing B dominated by: []
```

**Why:** the per-call price gap was 20 times, but Haiku made twice as many calls, so the step gap is 10 times. At these made-up token counts it would take 40 calls to lose the saving, but real tool loops grow their context with each call, so measure. Cost per successful task divides by the tasks that passed, so a cheaper model that fails more pays for it there. In part 2, the advisor's tokens bill at the advisor's rates and the executor's at its own, so top-level `usage` alone would miss $0.024. The tool definition's own prompt tokens are not modelled. In part 3 pairing A scores the same as the same model at lower effort and costs more, so by the docs' rule ("Build a pairing only if it beats the single model's whole curve of score against spend") it is not worth building. Pairing B is not beaten by either rival here. The docs' rule is on a whole curve, so this two-point check is a simplification.

### Step 21 — A fallback that only lists tested models

**Do this.** Create `deep/fallback.py`. It is a stand-in for gateway behaviour. It is not LiteLLM, and it does not call any API.

```python
TESTED = {"claude-haiku-5-5", "claude-sonnet-5-5"}   # models that passed YOUR evaluation


def call_with_fallback(order, call, log):
    untested = [m for m in order if m not in TESTED]
    if untested:
        raise ValueError(f"untested models in fallback order: {untested}")
    for model in order:
        try:
            result = call(model)
        except RuntimeError as err:
            log.append((model, f"failed: {err}"))
            continue
        log.append((model, "ok"))
        return result
    raise RuntimeError("all models failed")


def fake_call(model):
    if model == "claude-haiku-5-5":
        raise RuntimeError("529")
    return f"answer from {model}"


log = []
print(call_with_fallback(["claude-haiku-5-5", "claude-sonnet-5-5"], fake_call, log))
print(log)
try:
    call_with_fallback(["claude-haiku-5-5", "some-other-model"], fake_call, [])
except ValueError as err:
    print(err)
```

```bash
python fallback.py
```

**You should see:**

```text
answer from claude-sonnet-5-5
[('claude-haiku-5-5', 'failed: 529'), ('claude-sonnet-5-5', 'ok')]
untested models in fallback order: ['some-other-model']
```

**Why:** the log records which model actually served the call. Without it, your 11.1 cost report cannot tell a Haiku cost from a Sonnet cost (mistake 23). The allowlist stops a fallback from routing to a model your evaluation never tested. The real exception types and retry rules of a gateway are on the LiteLLM pages, and we did not open its fallback page, so this sketch makes no claim about them. Also remember that a fallback order is a latency cost: the failed first call is time you already spent.

---

## Finish

1. Keep the files. `exercise.md` asks you to build a similar experiment from a blank file on a different step, with a Part B for the added material.
2. Write the six "Explain it back" answers from `lesson.md` section 9 before you start `exercise.md`.

**Checklist, each seen with your own eyes**

- [ ] A pass rule written before any model call.
- [ ] A cost function checked against hand sums for both models, including the Haiku long-prompt tier.
- [ ] Baseline, cheaper-model and lower-effort rows, all with effort set explicitly.
- [ ] A mean with worst and best run, not a single number.
- [ ] The failing outputs read before a model was blamed.
- [ ] A pass or fail verdict from the pre-written rule.
- [ ] A held-out check on the winner, or a recorded "keep the baseline".
- [ ] A 400 from `temperature`.
- [ ] (added 2026-11, deepening) A Wilson lower bound near 0.70 for 9 of 9, and a paired interval rule that fails a candidate the point-estimate rule passes.
- [ ] (added 2026-11, deepening) A cascade run where a format-only check lets a wrong answer through, and cost per successful task for three policies.
- [ ] (added 2026-11, deepening) A judge agreement figure with format errors counted separately, and a position-swap test.
- [ ] (added 2026-11, deepening) A capability pre-flight and a request lint that flags a swap from Haiku 5.5 up to Sonnet 5.5.
- [ ] (added 2026-11, deepening) p50 and p90 from a list of timings, a TTLT estimate for 1 and 3 calls, and a multi-call cost per successful task.
- [ ] (added 2026-11, deepening) Per-case pass rates from your real runs fed to the interval rule (step 9b), with both verdicts written down.
- [ ] (added 2026-11, deepening) Real p50 and p90 TTLT for the baseline and candidate from a stream with `max_retries=0` and alternating order (step 19b), or a note that you skipped it.
- [ ] (added 2026-11, deepening) A fallback list limited to tested models, with the served model logged.
