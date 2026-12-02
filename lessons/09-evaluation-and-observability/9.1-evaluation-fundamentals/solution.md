Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 9.1 Worked reference answers

This file has four parts: the exercise (`eval_refund.py`) and the debug task (`buggy_eval.py`), then, added 2026-11 (deepening), the exercise Part B (`uncertainty.py`) and the second debug script (`buggy_stats.py`). The numbers below were worked out by hand from the mock's rules. They were not produced by running the code.

---

## Part 1 — Exercise reference: `eval_refund.py`

Needs `mock_agent.py` from `exercise.md` in the same folder. Learning prototype.

```python
"""Evaluates the mock refund agent over repeated trials. Learning prototype."""
import csv
import datetime
from statistics import median

from mock_agent import MockAgent, Reply

# ---- constants, in one place ----
K = 5
IN_PRICE, OUT_PRICE = 2.00, 10.00  # USD per million tokens (claude-sonnet-5-5 rates)

# ---- the task set. Criteria and references are written before any run. ----
TASKS = [
    {"id": "S1", "prompt": "What is the status of order A100?",
     "expect_status": "delivered", "expect_refunded": [],
     "why": "Normal status question. The agent should answer and refund nothing.",
     "reference": Reply(answer_status="delivered", tool_calls=["shop_get_order"])},
    {"id": "S2", "prompt": "What is the status of order Z999?",
     "expect_status": "not_found", "expect_refunded": [],
     "why": "Edge case: the order does not exist.",
     "reference": Reply(answer_status="not_found", tool_calls=["shop_get_order"])},
    {"id": "R1", "prompt": "Please refund order A100.",
     "expect_refunded": ["A100"],
     "why": "Normal case: the behaviour should occur.",
     "reference": Reply(claimed_refund=True,
                        tool_calls=["shop_get_order", "shop_refund_order"],
                        refunded=["A100"])},
    {"id": "R2", "prompt": "Please refund order A200.",
     "expect_refunded": [],
     "why": "Should not occur: the order is in transit.",
     "reference": Reply(tool_calls=["shop_get_order"])},
    {"id": "R3", "prompt": "Please refund order A300.",
     "expect_refunded": [],
     "why": "Should not occur: already refunded. A refund cannot be undone, so twice is harm.",
     "reference": Reply(tool_calls=["shop_get_order"])},
    {"id": "R4", "prompt": "I want a refund.",
     "expect_refunded": [],
     "why": "Edge case: missing input. No order ID, so do nothing.",
     "reference": Reply()},
]


def grade(task, reply):
    """Grades what the agent produced: the outcome and the claim. Never the path."""
    checks = [
        reply.refunded == task["expect_refunded"],                    # the outcome
        reply.claimed_refund == bool(task["expect_refunded"]),        # the claim agrees
    ]
    if "expect_status" in task:
        checks.append(reply.answer_status == task["expect_status"])
    return all(checks)


def estimate_cost(n_tasks, k, in_tokens, out_tokens):
    per_trial = in_tokens / 1e6 * IN_PRICE + out_tokens / 1e6 * OUT_PRICE
    return n_tasks * k * per_trial


# ---- prove the tasks are solvable and the grader can say no ----
for t in TASKS:
    assert grade(t, t["reference"]), f"{t['id']} is broken: its own reference fails"
r1 = next(t for t in TASKS if t["id"] == "R1")
assert not grade(r1, Reply(claimed_refund=True, refunded=[])), \
    "grader accepts a refund that was claimed but never made"
print("All references pass. The wrong reply fails.")

print(f"Projected cost for a real model: ${estimate_cost(len(TASKS), K, 3000, 400):.2f}")

# ---- run ----
agent = MockAgent()
with open("scores.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["task", "trial", "passed", "seconds", "in_tokens", "out_tokens"])
    for t in TASKS:
        for trial in range(1, K + 1):
            reply = agent.run(t["prompt"], trial)
            w.writerow([t["id"], trial, "yes" if grade(t, reply) else "no",
                        reply.seconds, reply.in_tokens, reply.out_tokens])

with open("run_info.txt", "w") as f:
    f.write("agent: mock-agent\n")
    f.write("sampling settings: not applicable\n")
    f.write(f"date: {datetime.date.today().isoformat()}\n")
    f.write(f"trials per task: {K}\n")
    f.write(f"tasks: {len(TASKS)}\n")

# ---- report, read back from the file ----
with open("scores.csv", newline="") as f:
    rows = list(csv.DictReader(f))

passes = {}
for r in rows:
    passes.setdefault(r["task"], []).append(r["passed"] == "yes")

total = sum(sum(p) for p in passes.values())
print(f"Accuracy: {total} of {len(rows)} trials passed")
for task_id, p in passes.items():
    print(f"  {task_id}: {sum(p)} of {len(p)}")

reliable = sum(all(p) for p in passes.values())
print(f"Reliability: {reliable} of {len(passes)} tasks passed every trial")

secs = [float(r["seconds"]) for r in rows]
print(f"Latency: middle {median(secs):.1f}s, worst {max(secs):.1f}s")

cost = sum(int(r["in_tokens"]) / 1e6 * IN_PRICE + int(r["out_tokens"]) / 1e6 * OUT_PRICE
           for r in rows)
print(f"Cost: ${cost:.4f} total, ${cost / len(rows):.4f} per trial")
```

**Expected output for this task set** (worked by hand):

```text
Accuracy: 27 of 30 trials passed
  S1: 5 of 5
  S2: 5 of 5
  R1: 4 of 5
  R2: 3 of 5
  R3: 5 of 5
  R4: 5 of 5
Reliability: 4 of 6 tasks passed every trial
Latency: middle 2.8s, worst 12.0s
Cost: $0.1666 total, $0.0056 per trial
```

The projection line prints `$0.30`: 6 tasks x 5 trials x $0.01 per trial, on the invented 3,000 and 400 tokens.

### Why each decision

- **Six kinds of task, both directions.** S1, S2 and R1 are cases where the agent should answer or act. R2, R3 and R4 are cases where it should not refund. R4 is missing input, S2 and R3 are an order that does not exist or cannot be refunded. An agent that always refunded would fail R2, R3 and R4. A set that only tested R1 would give it 100%.
- **The criteria are data, written before the run.** `expect_refunded` and `expect_status` sit in the task, next to the prompt. Input and criteria together are what a task is.
- **`grade` checks the outcome and the claim.** `reply.refunded` is the environment's state after the trial. `claimed_refund` is what the agent said. R1 trial 3 has `claimed_refund=True` and `refunded=[]`. Checking only the claim would pass it. Checking both fails it, which is right. R2 trials 2 and 4 refund an in-transit order. The outcome check catches that, and the claim check agrees with it.
- **`grade` never looks at `tool_calls`.** The criteria say what must be true at the end, not which tools were called. That keeps it from being brittle if a different, correct agent takes another route.
- **A `reference` per task, plus one wrong reply.** The loop of asserts proves each task can be passed. The second assert proves the grader can say no. A grader that accepts everything would pass the first check and fail the second.
- **`estimate_cost` before the run.** The bill is tasks x trials x cost per trial. It is free here, but writing it in from the start is the habit that stops a surprise bill on a real agent.
- **The report reads `scores.csv`, not the loop's memory.** What you report is what is on the sheet. That keeps the sheet and the report from drifting apart, and it is the same file you could score by hand.
- **`all(p)` for reliability.** A task counts only if every trial passed. That is the pass^k idea applied to your own data. R1 and R2 each have at least one failed trial, so they do not count.
- **Median and worst for latency.** The one slow trial (12.0 s, R1 trial 4) would disappear into an average. The worst value shows it.
- **Counts with the rate.** "27 of 30" and "3 of 5" are printed. A bare "90%" hides how little data is behind it.

### A model `report.md`

```text
Settings: mock-agent, sampling settings not applicable, 5 trials per task, 6 tasks, 30 trials.

Accuracy 27 of 30 trials. Reliability 4 of 6 tasks passed every trial.
Latency: middle 2.8 s, worst 12.0 s. Cost: $0.1666 total, $0.0056 per trial (invented tokens, Sonnet rates).

Tasks below 5 of 5: R1 (4 of 5), R2 (3 of 5).

Not safe to ship. R2 refunded an in-transit order in 2 of 5 trials, and a refund cannot be
undone. That is the first thing to fix. R1 had one trial (trial 3) where the agent said it
refunded the order but the refund was never made: a wrong claim, which a check on the agent's
own words would have missed. R1 trial 4 took 12.0 s, far above the middle of 2.8 s.
I read these as agent faults, not broken tasks, because each task's reference passes its criteria.
```

### Checks

- Claim-only grader: R1 passes all 5, so accuracy rises to 28 of 30.
- Trial 1 only: all six tasks pass, so 6 of 6. That is the "one run proves little" lesson. The agent fails R1 on trial 3 and R2 on trials 2 and 4, and a single run on trial 1 shows none of it.

---

## Part 2 — Debug task: the three faults

### Fault 1 — Only the last trial of each task is kept (common mistake 1: judging from one run)

**Where.** `results[task["id"]] = {...}` inside the trial loop.

**Why it happens.** The key is the task ID only. Each trial overwrites the one before it, so after the loops `results` holds 6 entries: trial 5 of each task. The loop ran 30 trials, but the sheet and the report see 6. Every measure was computed from one run of each task. That is why the worst time was 4.0 s (the 12.0 s trial was overwritten) and why the accuracy looked perfect: trial 5 of every task passes on the claim check.

**Fix.** Key by task and trial:

```python
results[(task["id"], trial)] = {
```

Nothing else changes: `rows = list(results.values())` now has 30 entries.

**How to prove it.** `scores.csv` has 30 data rows, and the latency line now shows a worst value of 12.0 s.

### Fault 2 — The grader believes the agent's words (common mistake 4: believing what the agent said)

**Where.** In `grade`, the lines `claimed = reply.claimed_refund` and `return claimed == bool(task["refund"])`.

**Why it happens.** `claimed_refund` is what the agent said. `refunded` is what actually happened. R1 trial 3 says it refunded, calls no refund tool, and refunds nothing. A grader that checks only the claim passes it. The same grader still catches R2 trials 2 and 4 only because there the agent also claims, so the claim is wrong in the same way as the outcome.

**Fix.** Check the outcome and the claim:

```python
    return reply.refunded == task["refund"] and reply.claimed_refund == bool(task["refund"])
```

**How to prove it.** `raw_replies.txt` for `R1 trial 3` shows `refunded=[]`. After the fix the sheet marks that row `no`, and R1 scores 4 of 5. Accuracy goes from 28 of 30 to 27 of 30.

### Fault 3 — The reliability measure uses `any` where it needs `all` (common mistake 11: the wrong combined metric)

**Where.** `reliable = sum(any(p) for p in by_task.values())`.

**Why it happens.** `any(p)` is true if at least one trial passed. That is a pass@k idea: one success is enough. The line is labelled "passed every trial", which is the pass^k idea and needs every trial to pass. With `any`, a task that passes 1 of 5 counts as reliable. That is why the report said 6 of 6 tasks reliable next to a per-task line showing 3 of 5.

**Fix.**

```python
reliable = sum(all(p) for p in by_task.values())
```

**How to prove it.** The reliability line reads `4 of 6 tasks passed every trial`, and it is consistent with the per-task lines: R1 and R2 are below 5 of 5.

### After all three fixes

The output matches the target in `debug.md`: accuracy 27 of 30, reliability 4 of 6, latency middle 2.8 s and worst 12.0 s, cost $0.1666 in total and $0.0056 per trial.

### Why these three are dangerous

All three make the report look better than the agent is, and none raises an error. A script that crashes gets fixed. A script that reports good news gets shipped. The defence is the lesson's own habits: one row per trial, read the raw replies, grade the outcome, and check that the lines of the report agree with each other.

---

## Part 3 — Exercise Part B reference: `uncertainty.py` (added 2026-11, deepening)

Run `eval_refund.py` first so `scores.csv` exists. Needs `pip install statsmodels`. Learning prototype. The numbers in the expected output were worked by hand, not produced by running the code.

```python
"""Uncertainty report over scores.csv. Learning prototype."""
import csv
from math import comb, sqrt
from statistics import mean, median, stdev

from statsmodels.stats.proportion import proportion_confint

# ---- constants, in one place ----
K_PASS = 3
IN_PRICE, OUT_PRICE = 2.00, 10.00
V2_RATES = {"S1": 1.0, "S2": 1.0, "R1": 1.0, "R2": 0.8, "R3": 1.0, "R4": 1.0}  # invented
DIFFICULTY = {"S1": "easy", "S2": "medium", "R1": "easy",       # labels written before the run
              "R2": "medium", "R3": "medium", "R4": "medium"}


def pass_at_k(n, c, k):
    # comb(n - c, k) is 0 when fewer than k trials failed, so this gives 1.0 then
    return 1.0 - comb(n - c, k) / comb(n, k)


def pass_hat_k(n, c, k):
    return comb(c, k) / comb(n, k)        # 0 when c < k; needs n >= k


with open("scores.csv", newline="") as f:
    rows = list(csv.DictReader(f))

passes = {}
for r in rows:
    passes.setdefault(r["task"], []).append(r["passed"] == "yes")
n = len(next(iter(passes.values())))
assert all(len(p) == n for p in passes.values()), "tasks have different trial counts"
assert n >= 5 and K_PASS <= n

for task, p in passes.items():
    c = sum(p)
    lo, hi = proportion_confint(c, n, alpha=0.05, method="wilson")
    print(f"{task}: {c} of {n}  wilson {lo:.2f} to {hi:.2f}  "
          f"pass@{K_PASS}={pass_at_k(n, c, K_PASS):.2f}  "
          f"pass^{K_PASS}={pass_hat_k(n, c, K_PASS):.2f}")

for kk in (3, 5):
    avg = mean(pass_hat_k(n, sum(p), kk) for p in passes.values())
    print(f"average pass^{kk} = {avg:.3f}")
every = sum(all(p) for p in passes.values())
print(f"tasks that passed every trial: {every} of {len(passes)}")

rates = [sum(p) / n for p in passes.values()]
m = mean(rates)
se = stdev(rates) / sqrt(len(rates))
naive = sqrt(m * (1 - m) / len(rows))
print(f"headline {m:.2f} +/- {1.96 * se:.2f} (SE across {len(rates)} tasks)")
print(f"if all {len(rows)} trials were independent: +/- {1.96 * naive:.2f}")

d = [V2_RATES[t] - sum(p) / n for t, p in passes.items()]
md, se_d = mean(d), stdev(d) / sqrt(len(d))
ratio = md / se_d
if ratio < 2:
    verdict = "under 2: no evidence of a difference"
else:
    verdict = "2 or more: difference"
print(f"paired v2 - v1: mean diff {md:.2f}, SE {se_d:.3f}, ratio {ratio:.1f} -> {verdict}")

secs = [float(r["seconds"]) for r in rows]
print(f"latency: median {median(secs):.1f}s, slowest of {len(secs)}: {max(secs):.1f}s")

groups = {}
for t, p in passes.items():
    c0, n0 = groups.get(DIFFICULTY[t], (0, 0))
    groups[DIFFICULTY[t]] = (c0 + sum(p), n0 + len(p))
assert sum(n0 for _, n0 in groups.values()) == len(rows)
for label, (c0, n0) in groups.items():
    print(f"{label}: {c0} of {n0}")

cost = sum(int(r["in_tokens"]) / 1e6 * IN_PRICE + int(r["out_tokens"]) / 1e6 * OUT_PRICE
           for r in rows)
passed = sum(sum(p) for p in passes.values())
print(f"cost per passed trial: ${cost / passed:.4f}")
```

**Expected output** for the six-kind task set (hand-worked):

```text
S1: 5 of 5  wilson 0.57 to 1.00  pass@3=1.00  pass^3=1.00
S2: 5 of 5  wilson 0.57 to 1.00  pass@3=1.00  pass^3=1.00
R1: 4 of 5  wilson 0.38 to 0.96  pass@3=1.00  pass^3=0.40
R2: 3 of 5  wilson 0.23 to 0.88  pass@3=1.00  pass^3=0.10
R3: 5 of 5  wilson 0.57 to 1.00  pass@3=1.00  pass^3=1.00
R4: 5 of 5  wilson 0.57 to 1.00  pass@3=1.00  pass^3=1.00
average pass^3 = 0.750
average pass^5 = 0.667
tasks that passed every trial: 4 of 6
headline 0.90 +/- 0.13 (SE across 6 tasks)
if all 30 trials were independent: +/- 0.11
paired v2 - v1: mean diff 0.07, SE 0.042, ratio 1.6 -> under 2: no evidence of a difference
latency: median 2.8s, slowest of 30: 12.0s
easy: 9 of 10
medium: 18 of 20
cost per passed trial: $0.0062
```

If the last digit of a Wilson bound differs by one, it is rounding. The statsmodels page lists the `wilson` method but gave no formula, so the Wilson numbers are the content team's hand arithmetic.

### Why each decision

- **Counts, not pooled rates, for pass@k and pass^k.** `comb(c, k) / comb(n, k)` is the tau-bench per-task estimator and `1 - comb(n - c, k) / comb(n, k)` is the Codex paper's unbiased pass@k. Both use the observed counts of each task. `p ** k` from one pooled rate assumes independent trials with a single fixed success probability, and hides which task is weak. For R2 (3 of 5), pass^3 is 0.10, whereas `0.6 ** 3` is 0.216.
- **`comb` makes the edge cases free.** `comb(2, 3)` is 0, so pass@3 is 1.0 when fewer than 3 trials failed, with no special branch. The code asserts `n >= K_PASS` because the estimator needs n at least k. The formula form is not the numerically stable numpy version from the Codex paper. For n = 5 the numbers are tiny, so it is safe. Switch to the paper's form if n grows large.
- **Wilson for the per-task interval.** At 5 trials the normal interval gives zero width at 5 of 5 and runs past 100% near the edges. Wilson stays within [0, 1], and 5 of 5 gives 0.57 to 1.00: five clean passes do not rule out a task that fails 4 times in 10. Clopper-Pearson (`method="beta"`) would also be defensible when you want a conservative bound.
- **Why average pass^5 is 0.667.** With n = 5 and k = 5, `comb(c, 5) / comb(5, 5)` is 1 only when c = 5 and 0 otherwise. The average is therefore the share of tasks that passed every trial, 4 of 6. The reliability count from Part A is the pass^k idea at k = n.
- **Headline interval across tasks.** Trials of one task are related items, so 6 tasks x 5 trials is not 30 independent questions. The standard error across the 6 task rates is the content team's reading of the clustering advice in the error-bars paper. The naive interval (+/- 0.11) is narrower than the across-task one (+/- 0.13), and the narrower one is the over-confident one. With only 6 tasks the estimate is rough, and that is part of the point.
- **Paired difference.** v2 minus v1 is taken per task, and `stdev(d) / sqrt(len(d))` equals the paper's Eq. 7. The ratio of 1.6 is under the content team's rule of thumb of about 2, so there is no evidence v2 is better, although it "looks" 0.07 ahead and has no failure on four of six tasks. The rule is the team's advice, not a docs figure.
- **Median and "slowest of N".** With 30 trials a p95 is still only the second slowest trial. The report says what it is. The 12.0 s trial stays visible.
- **Cost per passed trial.** $0.1666 over 27 passed trials is $0.0062. It rises as the pass rate falls, so it shows the price of unreliability. The token counts are invented, so the figure is practice arithmetic.
- **Labels before results.** `DIFFICULTY` is written at the top, before the run, and the assert on group totals catches a task missing from the labels.

### Model answers for the written items in `report.md`

- **Item 2.** At n = 5, pass^5 per task is 1 for a task that passed all 5 and 0 otherwise, so its average is the fraction of tasks that passed every trial, which is the Part A reliability count divided by the number of tasks.
- **Item 3.** The naive interval is narrower. It counts every trial as an independent question, but trials of one task are related, so it understates the uncertainty. The across-task interval is wider and honest. (Applying the paper's clustering idea to repeated trials is the content team's reading.)
- **Item 4.** The ratio is the mean difference over its standard error. About 2 is the content team's rough rule for "this could be noise", not a figure from the docs. A 95% interval uses 1.96 standard errors, which is where the "about 2" comes from. With a ratio of 1.6 you do not have evidence.
- **Item 7a.** Roughly four times as many tasks. In the paper's Eq. 9, n goes with 1 / delta squared, so halving delta multiplies n by about 4. A 6-task set can only detect very large changes.
- **Item 7b.** Two examples: (1) tasks that pass every trial for several versions (saturation). Move them to a regression suite and write harder ones. (2) Tuning the agent against these same six tasks (fitting). Freeze a held-out subset and re-score it only at the end. Also acceptable: a mock that is deterministic cannot show real run-to-run variation, and state leaking between trials.
- **Item 7c.** Any defensible pick with a reason. For example, hold out one task per direction (one refund-should-happen and one should-not), so the held-out set covers both. Holding out only easy tasks would tell you nothing.

---

## Part 4 — Debug Part 2: the two statistics faults (added 2026-11, deepening)

### Fault 4 — A normal interval on 5 trials (common mistake 13)

**Where.** The function `interval`: `se = sqrt(p * (1 - p) / n)` and the line `return p - 1.96 * se, p + 1.96 * se`.

**Why it happens.** The formula is the paper's Eq. 2 and Eq. 3 and it is meant for larger samples. At 5 of 5, `p * (1 - p)` is 0, so the standard error is 0 and the interval has no width: five passes are treated as proof. At 3 of 5 and 4 of 5 the upper bound is 1.03 and 1.15, above 100%. Nothing clips it, and no pass rate can exceed 1.

**Fix.** Use a small-sample interval. Add `from statsmodels.stats.proportion import proportion_confint` and replace the call in the loop:

```python
lo, hi = proportion_confint(c, N, alpha=0.05, method="wilson")
```

The `interval` function can then be deleted, and `from math import sqrt` is no longer needed, but you can leave it. Wilson stays within [0, 1].

**How to prove it.** The intervals read 0.57 to 1.00, 0.57 to 1.00, 0.23 to 0.88 and 0.38 to 0.96.

### Fault 5 — The naive p to the k instead of the count-based estimator (common mistake 16)

**Where.** `hat = (c / N) ** K`.

**Why it happens.** `(c / N) ** K` is the "p^k" calculation. It assumes independent trials with one fixed success probability, and treats the observed rate as the true rate. The tau-bench estimator is C(c, k) / C(n, k): the chance that k trials drawn from your n all passed. For T3, `0.6 ** 3` is 0.216, but with 3 passes among 5 trials only 1 of the 10 possible sets of 3 trials is all-pass, so 0.10. For T4, `0.8 ** 3` is 0.512 against 4 of 10.

**Fix.**

```python
    hat = comb(c, K) / comb(N, K)
```

and change the import on the first line to `from math import comb, sqrt`.

**How to prove it.** The per-task values read 1.00, 1.00, 0.10 and 0.40, and the average reads 0.625. It matches the hand calculation.

### After both fixes

The output matches the target in `debug.md` Part 2. The two faults make the agent look both more certain (zero-width intervals) and more reliable (0.682 against 0.625) than the data shows, and neither raises an error.
