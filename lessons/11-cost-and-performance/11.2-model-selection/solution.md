Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 11.2 Reference answers

This is one good answer, not the only one. Check your own against the reasoning, not the exact code. Prices are dated 2026-11-25.

---

## Part 1 — Exercise: the model-swap experiment

### Files

`pass_rule.json` (written first):

```json
{
  "max_mean_accuracy_drop": 0.02,
  "min_worst_run_accuracy": 0.75,
  "max_cost_ratio": 0.8
}
```

`step_config.json`:

```json
{"extract_po": {"model": "claude-sonnet-5-5", "effort": "medium"}}
```

### The code: `swap_eval.py` (learning prototype)

```python
import json
import os
import statistics
import sys
import anthropic

PRICES = {
    "claude-sonnet-5-5": (2.00, 0.10, 10.00),   # input, cache read, output; per million tokens
    "claude-haiku-5-5": (0.10, 0.01, 0.50),     # prompts up to 100,000 tokens
}
HAIKU_LONG = (0.50, 0.05, 2.50)  # Haiku 5.5, prompts over 100,000 tokens (writes: 1.25x / 2x of 0.50)
STEP = "extract_po"
RUNS = 5

PROMPT = ("Extract the vendor, total and currency from this purchase-order email. "
          'Reply with only JSON like {"vendor": "...", "total": 0.00, "currency": "USD"}. '
          "The total is the final amount due for the whole order.\n\n")

DEV = [
    ("PO 1182 from Northwind Traders. Total due: $1,250.00 USD.",
     {"vendor": "Northwind Traders", "total": 1250.00, "currency": "USD"}),
    ("Order from Bluepeak Ltd, amount EUR 480.50 including tax.",
     {"vendor": "Bluepeak Ltd", "total": 480.50, "currency": "EUR"}),
    ("Vendor: Kiran & Sons. Subtotal 900 INR, shipping 100 INR, total 1,000 INR.",
     {"vendor": "Kiran & Sons", "total": 1000, "currency": "INR"}),
    ("Harbor Cafe quote: 75 GBP per box, 4 boxes, total 300 GBP.",
     {"vendor": "Harbor Cafe", "total": 300, "currency": "GBP"}),
    ("Greenfield Supply, total $99 USD. (Last month we paid $80 USD.)",
     {"vendor": "Greenfield Supply", "total": 99, "currency": "USD"}),
    ("Lumen Works: 1,000 USD deposit now, 4,000 USD on delivery. Total order value 5,000 USD.",
     {"vendor": "Lumen Works", "total": 5000, "currency": "USD"}),
    ("PO from Zenith Labs. Total: 2,500 CAD.",
     {"vendor": "Zenith Labs", "total": 2500, "currency": "CAD"}),
    ("Orchard Press ordered 3 items at 12.50 AUD each. Order total 37.50 AUD.",
     {"vendor": "Orchard Press", "total": 37.50, "currency": "AUD"}),
]
HELD_OUT = [
    ("Riverbend Foods, amount payable $310.40 USD.",
     {"vendor": "Riverbend Foods", "total": 310.40, "currency": "USD"}),
    ("Order confirmation from Tidewater Inc. Total 8,200 JPY.",
     {"vendor": "Tidewater Inc", "total": 8200, "currency": "JPY"}),
    ("Skyline Partners: item A 40 EUR, item B 60 EUR. Order total: 100 EUR.",
     {"vendor": "Skyline Partners", "total": 100, "currency": "EUR"}),
    ("Maple & Co, total USD 15,000.75.",
     {"vendor": "Maple & Co", "total": 15000.75, "currency": "USD"}),
]


def request_cost(model, usage):
    writes = usage.cache_creation
    w1h = writes.ephemeral_1h_input_tokens if writes else 0
    w5m = writes.ephemeral_5m_input_tokens if writes else 0
    reads = usage.cache_read_input_tokens or 0
    prompt_tokens = usage.input_tokens + reads + w1h + w5m   # all input tokens count
    if model == "claude-haiku-5-5" and prompt_tokens > 100_000:
        inp, cache_read, out = HAIKU_LONG       # the whole request uses the higher tier
    else:
        inp, cache_read, out = PRICES[model]
    return (usage.input_tokens * inp
            + w1h * inp * 2.0
            + w5m * inp * 1.25
            + reads * cache_read
            + usage.output_tokens * out) / 1_000_000


def grade(text, expected):
    try:
        got = json.loads(text.strip())
        return (got["vendor"].strip().lower() == expected["vendor"].lower()
                and abs(float(got["total"]) - expected["total"]) < 0.005
                and got["currency"].strip().upper() == expected["currency"].upper())
    except (ValueError, KeyError, TypeError, AttributeError):
        return False


def call_model(client, model, effort, prompt):
    message = client.messages.create(
        model=model, max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
        output_config={"effort": effort},      # always explicit; never temperature
    )
    text = next((b.text for b in message.content if b.type == "text"), "")
    return text, message.usage


def run_config(client, cfg, cases, runs=RUNS, call=call_model):
    run_acc, costs, failures = [], [], []
    for _ in range(runs):
        passed = 0
        for email, expected in cases:
            text, usage = call(client, cfg["model"], cfg["effort"], PROMPT + email)
            ok = grade(text, expected)
            passed += ok
            costs.append(request_cost(cfg["model"], usage))
            if not ok:
                failures.append({"email": email, "expected": expected, "got": text})
        run_acc.append(passed / len(cases))
    return {"mean": statistics.mean(run_acc), "min": min(run_acc), "max": max(run_acc),
            "cost": statistics.mean(costs), "failures": failures}


def decide(base, cand, rule):
    reasons = []
    if base["mean"] - cand["mean"] > rule["max_mean_accuracy_drop"]:
        reasons.append("max_mean_accuracy_drop exceeded")
    if cand["min"] < rule["min_worst_run_accuracy"]:
        reasons.append("min_worst_run_accuracy not met")
    if cand["cost"] > rule["max_cost_ratio"] * base["cost"]:
        reasons.append("max_cost_ratio exceeded")
    return (not reasons, reasons)


def configs(base_cfg):
    return {
        "baseline": base_cfg,
        "cand1_cheaper_model": {"model": "claude-haiku-5-5", "effort": base_cfg["effort"]},
        "cand2_lower_effort": {"model": base_cfg["model"], "effort": "low"},
    }


def main(mode):
    if not os.path.exists("pass_rule.json"):
        sys.exit("Write pass_rule.json before running any experiment.")
    rule = json.load(open("pass_rule.json"))
    base_cfg = json.load(open("step_config.json"))[STEP]
    client = anthropic.Anthropic()
    cfgs = configs(base_cfg)

    if mode == "dev":
        results = {n: run_config(client, c, DEV) for n, c in cfgs.items()}
        verdicts = {}
        for name in ("cand1_cheaper_model", "cand2_lower_effort"):
            ok, reasons = decide(results["baseline"], results[name], rule)
            verdicts[name] = {"pass": ok, "reasons": reasons}
        for name, r in results.items():
            print(f"{name}: mean {r['mean']:.0%} worst {r['min']:.0%} best {r['max']:.0%} "
                  f"cost/call ${r['cost']:.6f} failures {len(r['failures'])}")
        for name, v in verdicts.items():
            print(name, "PASS" if v["pass"] else "FAIL " + "; ".join(v["reasons"]))
        if not any(v["pass"] for v in verdicts.values()):
            print("No candidate passed: the step stays on the baseline.")
        json.dump({"rule": rule, "configs": cfgs, "results": results, "verdicts": verdicts},
                  open("results.json", "w"), indent=2)
    else:  # python swap_eval.py heldout cand1_cheaper_model
        name = sys.argv[2]
        base = run_config(client, cfgs["baseline"], HELD_OUT)
        cand = run_config(client, cfgs[name], HELD_OUT)
        ok, reasons = decide(base, cand, rule)
        print("held-out", name, "PASS" if ok else "FAIL " + "; ".join(reasons))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "dev")
```

### Offline tests: `test_swap_eval.py`

```python
from types import SimpleNamespace as NS
from swap_eval import request_cost, grade, decide, run_config

def u(i, o, read=0, w5=0, w1=0):
    cc = NS(ephemeral_5m_input_tokens=w5, ephemeral_1h_input_tokens=w1)
    return NS(input_tokens=i, output_tokens=o, cache_read_input_tokens=read, cache_creation=cc)

def test_costs():
    assert round(request_cost("claude-sonnet-5-5", u(2000, 300)), 6) == 0.007
    assert round(request_cost("claude-haiku-5-5", u(2000, 300)), 6) == 0.00035
    assert round(request_cost("claude-haiku-5-5", u(150_000, 1000)), 6) == 0.0775
    assert round(request_cost("claude-sonnet-5-5", u(1000, 200, read=10_000)), 6) == 0.005
    assert round(request_cost("claude-sonnet-5-5", u(0, 0, w5=1000)), 6) == 0.0025
    assert round(request_cost("claude-haiku-5-5", u(0, 0, w1=1000)), 6) == 0.0002
    assert round(request_cost("claude-haiku-5-5", u(150_000, 10, read=100)), 6) == 0.07503

EXP = {"vendor": "Northwind Traders", "total": 1250.0, "currency": "USD"}

def test_grade():
    assert grade('{"vendor":"Northwind Traders","total":1250,"currency":"USD"}', EXP)
    assert grade('{"vendor":" northwind traders ","total":1250.0,"currency":"usd"}', EXP)
    assert not grade("not json", EXP)
    assert not grade('{"vendor":"Northwind Traders","total":1250}', EXP)
    assert not grade('{"vendor":"Northwind Traders","total":1200,"currency":"USD"}', EXP)
    assert not grade('Here you go: {"vendor":"Northwind Traders","total":1250,"currency":"USD"}', EXP)

RULE = {"max_mean_accuracy_drop": 0.02, "min_worst_run_accuracy": 0.75, "max_cost_ratio": 0.8}
BASE = {"mean": 0.95, "min": 0.90, "max": 1.0, "cost": 0.001}

def test_decide():
    assert decide(BASE, {"mean": 0.95, "min": 0.9, "max": 1.0, "cost": 0.0002}, RULE)[0]
    ok, why = decide(BASE, {"mean": 0.80, "min": 0.75, "max": 0.9, "cost": 0.0002}, RULE)
    assert not ok and why == ["max_mean_accuracy_drop exceeded"]
    ok, why = decide(BASE, {"mean": 0.95, "min": 0.9, "max": 1.0, "cost": 0.0009}, RULE)
    assert not ok and why == ["max_cost_ratio exceeded"]

def test_runner_with_fake_model():
    calls = []
    def fake(client, model, effort, prompt):
        calls.append((model, effort))
        return '{"vendor":"A","total":1,"currency":"USD"}', u(100, 10)
    cases = [("x", {"vendor": "A", "total": 1, "currency": "USD"})]
    r = run_config(None, {"model": "claude-haiku-5-5", "effort": "medium"}, cases, runs=5, call=fake)
    assert r["mean"] == 1.0 and len(calls) == 5
    assert all(e == "medium" for _, e in calls)

if __name__ == "__main__":
    test_costs()
    test_grade()
    test_decide()
    test_runner_with_fake_model()
    print("all tests passed")
```

Run it with `python test_swap_eval.py`. No test framework is needed.

### Reasoning for each decision

- **Rule file first, and the tool refuses to run without it.** The check is crude, since a file can still be edited later, but it forces the order and puts the rule into `results.json` next to the numbers (mistake 7).
- **Three rule lines.** Mean accuracy handles the average. The worst-run line handles spread, which the lesson says to compare instead of one number. The cost ratio makes the saving part of the pass. The thresholds are examples. Yours may differ, but they must be numbers.
- **With a small set, the rule has coarse steps.** 8 cases means one run moves in 12.5-point steps. A "2 points" rule on the mean over 5 runs works out as "almost no drop". State this in your notes. A bigger set gives finer steps.
- **One price row per model, and a tier check.** Sonnet and Haiku differ in input, output and cache-read prices (0.05x vs 0.1x of base). Prompt length is all input tokens, because the pricing page counts cache reads and writes (mistakes 3 and 4). The pricing page lists the long tier for Haiku 5.5 too: $0.50 input, $0.05 cache read, $2.50 output, with writes at $0.625 (5-minute) and $1 (1-hour). Those are 1.25x and 2x of the tier's input price, so one tier tuple plus the same write multipliers covers it, and there is no price hole to raise an error on. The test with 100 cache-read tokens on a 150,000-token prompt checks that the cache read is billed at the long-tier $0.05, not $0.01.
- **11.1 names.** 11.1's `cost_of(usage, prices)` and `PRICES` (keys `input`, `write_5m`, `read`, `output`) do the same job. This answer uses a `(model, usage)` signature and tuples so it can hold both Haiku tiers. Building on the 11.1 function is equally good if you add the Haiku rows and the 1-hour write.
- **Effort is always sent.** `call_model` has no default effort, and the candidates are built so that candidate 1 changes only the model and candidate 2 changes only effort (mistake 1). Each candidate differs from the baseline in exactly one thing.
- **No sampling settings.** Variation is handled by `RUNS = 5`, and spread is reported (mistakes 5 and 6).
- **Strict grader, with failures kept.** Invalid JSON fails, and a reply wrapped in text fails. That is strict on purpose, and every failure's raw output is saved to `results.json` so you can tell a grader or prompt problem from a model error before you blame a model. If most failures are "text around the JSON", fix the prompt or grader for all configs and rerun everything.
- **The decision function is pure.** It takes numbers and a rule, and is tested offline with fake results. The model call is passed in as `call`, so the runner is tested for free.
- **Held-out is a separate mode.** It runs once, for the chosen candidate, and uses the same rule. In real use the held-out set should be larger than 4.
- **"No pass" is a result.** The tool prints that the step stays on the baseline. That is a valid outcome of the lesson.
- **Rollback lives in `step_config.json`.** The baseline ID is written once. Changing the winner into it is the swap, and putting the old value back is the rollback.
- **Not covered, on purpose.** Latency comes from your 11.1 measurements. API errors and retries belong to topic 2.4. A step with tool calls would need cost summed over all calls.

---

## Part 2 — Debug task

### Fault 1: `temperature=0` in `run_model` (mistake 6)

- **Symptom:** an HTTP 400 on the first call, on any model.
- **Cause:** API version `2026-10-21` rejects any request that sends `temperature`, `top_p` or `top_k`, on every model.
- **Fix:** delete the `temperature=0,` line. To reduce the effect of variation, the script already repeats each case `RUNS` times. That is the substitute.

### Fault 2: one set of price constants for both models (mistake 3)

- **Symptom:** Haiku's cost looks only slightly below Sonnet's.
- **Cause:** `INPUT_PRICE`, `CACHE_READ_PRICE` and `OUTPUT_PRICE` are Sonnet 5.5's prices, and `request_cost(usage)` is used for both models. Haiku is billed at $2 / $10 in the report instead of $0.10 / $0.50.
- **Fix:** one row per model, and pass the model in.

```python
PRICES = {
    "claude-sonnet-5-5": (2.00, 0.10, 10.00),
    "claude-haiku-5-5": (0.10, 0.01, 0.50),
}

def request_cost(model, usage):
    inp, cache_read, out = PRICES[model]
    return (usage.input_tokens * inp
            + (usage.cache_read_input_tokens or 0) * cache_read
            + usage.output_tokens * out) / 1_000_000
```

and `costs.append(request_cost(model, message.usage))`.

- **Check:** by hand, 2,000 input and 300 output tokens is $0.007 on Sonnet and $0.00035 on Haiku. A cheap hint that the report is wrong is that the ratio of the two costs is far from the ratio of the price rows.
- **Related gap:** the Haiku row is only right for prompts up to 100,000 tokens. These prompts are tiny, so it is fine here. A real step with long prompts needs the tier check from the exercise.

### Fault 3: effort is printed but never sent (mistake 1)

- **Symptom:** the header says `medium` for both models, but the request has no `output_config`, so each model ran at its own default: `high` for Sonnet 5.5 and `medium` for Haiku 5.5. The two runs differ in model and in effort, and Sonnet's longer outputs come partly from the effort.
- **Cause:** `EFFORT` is a constant that nothing uses except `print`.
- **Fix:** add `output_config={"effort": EFFORT},` to `client.messages.create(...)`.
- **Why it matters:** with the fix, only the model differs. Without it, you cannot say whether a change in accuracy or cost came from the model or from effort.

### Fixed `run_model` call

```python
message = client.messages.create(
    model=model,
    max_tokens=1024,
    messages=[{"role": "user", "content": PROMPT + text}],
    output_config={"effort": EFFORT},
)
```

### The last question: is the verdict trustworthy?

Not yet. Things to add, from the lesson's list of what the prototype does not do:

- **A pass rule written first.** The line `cand_accuracy >= base_accuracy - 0.02` is in the script, but it only looks at mean accuracy, and was not written down with the results. Add cost and worst-run limits.
- **Spread.** It reports one average over 3 runs. Show the worst and best run.
- **A candidate that is the same model at lower effort.** There is no "current model, lower effort" row (mistake 9).
- **An evaluation set that exercises the step.** Six easy cases may never be hard. Add edge cases, and keep held-out cases.
- **Read the failures.** A wrong answer might be a grader problem, such as `Sales.` with a full stop.
- **Cost for the whole step**, not one call, if the real step has tools or retries.

---

## Part 3 — Exercise Part B: statistics, escalation and lint (added 2026-11, deepening)

Learning prototypes, written offline and not run by us. Check your own against the reasoning. The thresholds are examples.

### `stats.py`

```python
import math


def wilson(passed, n, z=1.96):
    p = passed / n
    denom = 1 + z * z / n
    centre = (p + z * z / (2 * n)) / denom
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denom
    return max(0.0, centre - half), min(1.0, centre + half)


def paired_difference(base_rates, cand_rates):
    diffs = [c - b for b, c in zip(base_rates, cand_rates)]
    n = len(diffs)
    if n < 2:
        raise ValueError("need at least 2 cases")
    mean = sum(diffs) / n
    var = sum((d - mean) ** 2 for d in diffs) / (n - 1)   # Eq. 1 on the differences (Eq. 7)
    se = math.sqrt(var / n)
    return mean, se, mean - 1.96 * se, mean + 1.96 * se   # Eq. 3


def interval_rule(base_rates, cand_rates, margin):
    return paired_difference(base_rates, cand_rates)[2] > -margin


def cases_needed(omega2, delta, z_alpha=1.96, z_beta=0.8416):
    return math.ceil((z_alpha + z_beta) ** 2 * omega2 / delta ** 2)   # Eq. 9, omega^2 term only
```

Tests, `test_stats.py`:

```python
from stats import wilson, paired_difference, interval_rule, cases_needed

lo, hi = wilson(9, 9)
assert round(lo, 3) == 0.701 and round(hi, 3) == 1.0
lo, hi = wilson(0, 9)
assert round(lo, 3) == 0.0 and round(hi, 3) == 0.299
assert round(wilson(50, 50)[0], 3) == 0.929

BASE, CAND = [1.0] * 8, [1.0] * 7 + [0.5]
mean, se, lower, upper = paired_difference(BASE, CAND)
assert round(mean, 4) == -0.0625 and round(se, 4) == 0.0625
assert round(lower, 3) == -0.185 and round(upper, 3) == 0.06
assert not interval_rule(BASE, CAND, 0.1) and interval_rule(BASE, CAND, 0.2)

assert cases_needed(1 / 9, 0.03) == 970 and cases_needed(1 / 9, 0.05) == 349

mean, se, lower, upper = paired_difference(BASE, BASE)
assert mean == 0 and se == 0 and lower == 0 and upper == 0
try:
    paired_difference([1.0], [1.0])
    raise SystemExit("should have raised")
except ValueError:
    pass
print("stats tests passed")
```

**Reasoning**

- **Unit of analysis is the case.** The inputs are per-case pass rates, already averaged over runs. That follows the error-bars post: resample, average per case, then treat the case as one unit. Pooling runs would make the interval too narrow (debug fault 4).
- **Pairing.** Both models answer the same cases, so the difference per case removes the variance from some cases being harder than others. Only cases where the models disagree contribute. In the 8-case test, one case differs, and that single case makes the interval wide.
- **The rule is about the lower bound,** with a margin chosen from what a false pass costs. At margin 0.1 the 8-case data cannot approve the candidate, although the point estimate (-0.0625) is inside the margin. At margin 0.2 it can. The margin is a decision about the cost of being wrong, not something to tune until the data pass.
- **Identical lists give a zero-width interval.** There is no variance among the differences, so the standard error is 0. That reflects only that these cases never disagreed. It does not show the models are equal: the set may be too easy, or too small, and the interval formula has nothing to measure. Use a larger set, include hard cases, and use `wilson` on the candidate's own pass rate or the rule of three (about 3 / n as a rough upper bound on the failure rate, general statistics from the lesson) as a cross-check.
- **`cases_needed` keeps only the omega^2 term.** That is how the paper's example gets about 969 (the exact value is 969.008, so rounding up gives 970). The other two variance terms shrink with more samples per question. Omega^2 is not known before you have data, so the plan needs a pilot or an honest assumption. The lesson says to check the symbols against the original paper.

**A model `preregistration.txt`** (example numbers, written before any model call):

```text
Step: extract purchase-order fields. Baseline: claude-sonnet-5-5 at medium.
Margin: the candidate passes only if the lower bound of the 95% CI of (candidate - baseline) per-case pass rate is above -0.10.
Cases planned: 90 dev cases, 5 runs each, averaged per case. 40 held-out cases.
Why 90: cases_needed(1/9, 0.10) = 88. The omega^2 of 1/9 is the paper's example value, not my data. I have no pilot, so I treat 90 as a floor and re-estimate omega^2 from the first 30 cases.
If the interval is too wide to decide: add cases. Do not widen the margin.
Latency: p90 time to last token no more than 1.2x baseline. Cost: no more than 0.8x baseline per successful task.
```

(88 comes from 7.84896 x (1/9) / 0.01 = 87.2, rounded up.) With the 8 dev cases of Part A the tool can reject a candidate with a clear failure, but it cannot approve one at this margin. Say so in your notes.

### `cascade.py`

```python
import json
from swap_eval import grade


def format_check(expected, text):
    try:
        got = json.loads(text.strip())
        return all(k in got for k in ("vendor", "total", "currency"))
    except (ValueError, TypeError):
        return False


def outcome_check(expected, text):
    return grade(text, expected)


def run_cascade(tasks, call, first, second, check):
    accepted = escalated = correct = 0
    total = 0.0
    for email, expected in tasks:
        text, cost = call(first[0], first[1], email)
        if check(expected, text):
            accepted += 1
        else:
            text, cost2 = call(second[0], second[1], email)
            cost += cost2                       # both attempts are paid for
            escalated += 1
        total += cost
        correct += bool(grade(text, expected))
    n = len(tasks)
    return {"first_pass_rate": accepted / n, "escalation_rate": escalated / n,
            "total_cost": total, "correct": correct,
            "cost_per_success": total / correct if correct else float("inf")}
```

Tests, `test_cascade.py`:

```python
import json
from cascade import run_cascade, format_check, outcome_check

def exp(i):
    return {"vendor": f"V{i}", "total": float(i + 1), "currency": "USD"}

TASKS = [(str(i), exp(i)) for i in range(8)]
FIRST, SECOND = ("claude-haiku-5-5", "medium"), ("claude-sonnet-5-5", "medium")

def fake(model, effort, prompt):
    i = int(prompt)
    if model == "claude-sonnet-5-5":
        return json.dumps(exp(i)), 0.01
    if i <= 4:
        return json.dumps(exp(i)), 0.001
    if i == 5:
        return "sorry, I cannot", 0.001
    return json.dumps({**exp(i), "total": 999.0}), 0.001      # i = 6, 7: valid but wrong

r = run_cascade(TASKS, fake, FIRST, SECOND, format_check)
assert r["escalation_rate"] == 0.125 and round(r["total_cost"], 6) == 0.018
assert r["correct"] == 6 and round(r["cost_per_success"], 6) == 0.003

r = run_cascade(TASKS, fake, FIRST, SECOND, outcome_check)
assert r["first_pass_rate"] == 0.625 and r["escalation_rate"] == 0.375
assert round(r["total_cost"], 6) == 0.038 and r["correct"] == 8
assert round(r["cost_per_success"], 6) == 0.00475
assert round(0.001 + r["escalation_rate"] * 0.01, 6) == round(r["total_cost"] / 8, 6)

always = sum(fake(SECOND[0], SECOND[1], t[0])[1] for t in TASKS)
assert round(always, 6) == 0.08
print("cascade tests passed")
```

**Reasoning**

- **Format check passes bad work.** Two tasks return valid JSON with a wrong total. `format_check` accepts them, so only one task escalates, the policy looks cheap at $0.003 per success, and 2 of 8 answers are wrong. The docs' warning: "a checker that passes bad work lets those failures through".
- **Outcome check is honest and dearer.** It escalates 3 of 8, costs $0.00475 per success and gets all 8. Still far below always using the strong model ($0.01 per task here). The formula (cheap cost + escalation rate x strong cost) matches the measured cost when every call has the same price, but it hides quality loss when the checker is weak. Log first-pass rate and escalation rate as well.
- **In production you cannot run `outcome_check`,** because you do not have the expected answer. It is for your evaluation set. In production use a signal tied to the outcome that does not need the answer: for this step, checks such as that the total equals the sum of line items if the email has them, that currency is a known code, or a downstream validation that already exists. The choice is yours, and it should be tested on the evaluation set against `outcome_check` to see how much bad work it lets through.
- **Latency.** Every escalated task takes two calls' worth of time. A cascade is paid for in latency on the failures (lesson 3.12).
- **What is not evidence.** The docs measured escalation across effort levels of one model. No measured model-to-model cascade was found. These fakes prove the bookkeeping, not that Haiku 5.5 then Sonnet 5.5 works for your step.

### `lint.py`

```python
ALLOWED_THINKING = {
    "claude-opus-5-5": {"adaptive"},
    "claude-sonnet-5-5": {"adaptive", "between_tools"},
    "claude-haiku-5-5": {"adaptive", "disabled"},
    "claude-fable-5-2": {"adaptive"},
}
OFF_SWITCHES = {"between_tools", "disabled"}
# Opus 5.5 and Sonnet 5.5 are documented (resources fact 54). The Fable 5.2 entry is INFERRED:
# its only source is the advisor page's list of executors that reject forced tool_choice
# (fact 56), and the Opus 5.5 page says its breaking changes apply on Fable 5.1, not 5.2.
# Confirm it on the Fable 5.2 page or with a real call before relying on it.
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
```

Tests, `test_lint.py`:

```python
from lint import lint

MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5", "claude-fable-5-2"]

def req(effort="medium", **extra):
    return {"output_config": {"effort": effort}, **extra}

clean = req(thinking={"type": "disabled"}, tool_choice={"type": "any"})
assert lint("claude-haiku-5-5", clean) == ([], [])
assert len(lint("claude-sonnet-5-5", clean)[0]) == 2

bt = lambda e: req(e, thinking={"type": "between_tools"})
assert lint("claude-sonnet-5-5", bt("high"))[0] == []
assert len(lint("claude-sonnet-5-5", bt("xhigh"))[0]) == 1
for m in ("claude-haiku-5-5", "claude-opus-5-5"):
    for e in ("low", "max"):
        assert lint(m, bt(e))[0]

for e in ("low", "medium", "high", "xhigh", "max"):
    assert lint("claude-opus-5-5", req(e, thinking={"type": "disabled"}))[0]
assert lint("claude-haiku-5-5", req("medium", thinking={"type": "disabled"}))[0] == []

for m in MODELS:
    assert lint(m, req(thinking={"type": "enabled", "budget_tokens": 2000}))[0]
    for key in ("temperature", "top_p", "top_k"):
        assert lint(m, req(**{key: 0}))[0]

errors, warnings = lint("claude-haiku-5-5", {"messages": []})
assert errors == [] and warnings == ["effort not set explicitly"]
print("lint tests passed")
```

**Reasoning**

- **Table, not if-chains.** The rules are data from lesson 3.11 and 3.14, so a new model release is a table edit and a re-read of the docs.
- **Direction.** `clean` is fine on Haiku 5.5 and has two errors on Sonnet 5.5, the swap-up trap in lesson 3.14.
- **Effort limit on the off switches.** `between_tools` and `disabled` work only at `high` or below, so `xhigh` and `max` fail.
- **Warning vs error.** A missing effort is not rejected by the API. It breaks the experiment, since the defaults differ (mistake 1), so it is a warning.
- **What the lint cannot know.** (1) Whether forced `tool_choice` works together with Haiku 5.5 thinking: the advisor page says adaptive thinking supports forced tool use and that forcing it with `thinking: {type: "enabled"}` returns a 400, and Haiku 5.5 thinking is adaptive by default. No page read names Haiku 5.5 with both together, so the lint does not check it and a real call on Haiku 5.5 is the confirmation. (2) Anything the Models API `capabilities` object does not report, such as forced `tool_choice`, and organisation-level switches such as an admin turning a server tool off. Also, the lint is only as current as the lesson (2026-11-25). A real call, or the `capabilities` pre-flight, remains the test.

### B4 write-up, key points

1. **Haiku first, Sonnet on failure.** Measured in the docs: escalation across effort levels of one model (`low` then `high` solved about 97% for about $0.17 per task against 95.3% for $0.29 at `high` everywhere). Not measured in any source we opened: a model-to-model cascade. Rivals to beat: the same model (Sonnet 5.5) at lower effort, and the next model down (Haiku 5.5) alone. Log first-pass rate, escalation rate, cost per successful task, p90 latency, and the model that served each call.
2. **LLM judge.** Use a different model from the one under test. Hand-label 30 to 50 cases, compute agreement with the judge, count format errors separately, swap answer order to test position bias, and compare with an outcome check where one exists. A number worth wanting: agreement high enough that disagreements are rarer than the margin you are trying to detect, written down before you look. The docs give no bias or calibration method, so this is the content team's practice.
3. **Slower than it looks.** Time a streaming call with the real prompt: time to first token, time to last token and output tokens per second, at p50 and p90, with retries outside the timed section. Count calls per task, since each call pays the first-token delay. Add lines such as `"max_p90_ttlt_ratio": 1.2` to `pass_rule.json` and make `decide` fail on them.

---

## Part 4 — Debug task, Part 2 (`decide.py`) (added 2026-11, deepening)

### Fault 4: runs pooled as if they were independent cases (mistake 16)

- **Symptom:** a narrow interval and a PASS, although the candidate fails 2 of 20 cases on every run.
- **Cause:** the loop builds `trial_diffs` with one entry per run, so `paired_ci` sees 100 "independent" samples. The 5 runs of one case are one cluster. Counting each as independent shrinks the standard error. The pooled run gives `(-0.159, -0.041)`.
- **Fix:** average the runs per case first, and use the case as the unit.

```python
case_diffs = [(c - b) / RUNS for b, c in zip(BASE, CAND)]
mean, lo, hi = paired_ci(case_diffs)
```

- **Result:** `mean diff -0.100, 95% CI (-0.235, 0.035)` and `FAIL`, because the lower bound -0.235 is below -0.20. The data cannot rule out a drop bigger than the team's margin, and the interval includes zero, so it cannot show a real drop either. The honest conclusion is "undecided at this size, add cases". Clustered errors in the source can be over three times the naive ones. Here the case-level standard error is about 2.3 times the pooled one.

### Fault 5: an escalation check that passes bad work (mistake 17)

- **Symptom:** escalation rate 0%, cost per task equal to the cheap price, accuracy 70%.
- **Cause:** `if answer not in VALID` tests only format. The cheap model always returns a valid label, so nothing escalates, and three wrong labels pass through.
- **Fix:** on the evaluation set, compare with the known answer.

```python
    if answer != right:
```

- **Result:** `escalation rate 30%, accuracy 100%, cost per task $0.002450`. That is 0.00035 + 0.3 x 0.007. Note that this check needs the known answer, which exists only on an evaluation set. In production you need a signal tied to the outcome that does not need the answer, tested against this one. Log first-pass rate and escalation rate.

### Fault 6: forced `tool_choice` carried up to Sonnet 5.5 (mistake 14)

- **Symptom:** the same request is fine on Haiku 5.5 and returns a 400 on Sonnet 5.5.
- **Cause:** `tool_choice: {"type": "any"}` forces a tool call. Opus 5.5 and Sonnet 5.5 do not support forced tool use: they return a 400 `invalid_request_error` for `tool` and `any`. The docs show Haiku 5.5 accepting it. So the swap down is safe on this point and the swap up is not.
- **Fix:** use `tool_choice: {"type": "auto"}` (the default) with `strict: true` on the tool, or move the schema to structured outputs, and say in the prompt when the tool applies (Opus 5.5 "What's new").

```python
REQUEST = {"tool_choice": {"type": "auto"}, "output_config": {"effort": "medium"}}
```

- **Afterwards:** the stub only encodes the lesson's rule. Test the new request on the real model with your evaluation set. The model may now answer in text instead of calling the tool at times, which is a quality change to measure. Lint the request before each swap (lab step 18). The token counting endpoint applies the same check.
