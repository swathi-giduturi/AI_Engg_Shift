Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `mock_model.py`, `check_metrics.py` and `check_slo.py`.

# 13.8 Solo exercise — monitor a document-summary agent

**Goal:** build the metrics, the Prometheus config and the alert rules for a document-summary agent that uses two models and can fail in several ways. Then show one alert firing and resolving, with evidence.

**Time:** about 90 minutes.

**Cost:** none. The model is a mock (`mock_model.py` below). No API key is needed, and you must not put any key in any file. All data is synthetic.

**Difference from the lab:** in the lab you copied working code. Here you write the instrumented service from a blank file. It has labels, two models with different prices, and errors split by type. You also choose your own thresholds.

**What the mock covers, and the gap:** the mock stands in for the Claude API so that you practise the alerting skill (labels, ratios, percentiles, cost thresholds from evidence) at no cost. It does not connect your rules to your 13.7 service. Lab section 8 shows how to do that. The mock also returns fixed token counts, so the cost counter is not fed from a real `usage` object here. The lab's section 8 shows that step.

You may use `lesson.md` and the Prometheus and client docs listed in `resources.md`. Do not read `solution.md` until you have graded yourself with `rubric.md`.

---

## What you are given

Work in a new folder, for example `~/lab-13-8/exercise`, with the same virtual environment and Prometheus download as the lab. Save this as `mock_model.py`. Do not change it.

```python
"""Mock of a model call. No network, no cost. Reads fault.txt in the current folder."""
import random
import time
from pathlib import Path


class MockApiError(Exception):
    """Stand-in for an API error. error_type holds a Claude API error type name."""
    def __init__(self, error_type):
        super().__init__(error_type)
        self.error_type = error_type


def _mode():
    p = Path("fault.txt")
    return p.read_text().strip() if p.exists() else "none"


def call_model(model, doc_id):
    """Returns (input_tokens, output_tokens). Raises MockApiError in fault modes."""
    mode = _mode()
    if mode == "overloaded":
        raise MockApiError("overloaded_error")        # provider side (529)
    if mode == "bad_request":
        raise MockApiError("invalid_request_error")   # our own bug (400)
    if mode == "slow":
        time.sleep(8)
    else:
        time.sleep(random.uniform(0.2, 1.0))
    if mode == "costly":
        return 60000, 3000                            # a runaway loop: about 40x the input tokens
    return 1500, 400
```

The mode comes from the text in a file named `fault.txt`: `none`, `overloaded`, `bad_request`, `slow` or `costly`. No file means `none`. You switch modes while the service runs with a command such as `echo slow > fault.txt`, and back with `rm fault.txt`.

---

## The task

Write three things from blank files.

### 1. `summariser.py` — the instrumented service

Requirements:

1. A function `handle_request(model, doc_id)` that calls `call_model(model, doc_id)` and returns `True` on success and `False` on a failed call.
2. Metrics, all with the namespace `summariser`. Series names as published must be exactly:
   - `summariser_requests_total`, with a label `model`.
   - `summariser_errors_total`, with labels `model` and `error_type`.
   - `summariser_cost_usd_total`, with a label `model`.
   - `summariser_request_duration_seconds` (a histogram, no labels), with buckets that reach at least 120 seconds.
3. A price table for exactly two models, `claude-haiku-5-5` and `claude-sonnet-5-5`. Use the per-million-token prices in `resources.md` (key fact 26) and turn them into a cost per request from the token counts. Add the cost only for successful requests.
4. Every request is counted, failed or not. A failed call is timed too. A failed call must not crash the service: count it with the right `error_type` and return `False`. If the exception is not a `MockApiError`, count it with `error_type="unexpected"`.
5. `handle_request` must raise `ValueError` for a model that is not in the price table, before it counts or calls anything. Explain in a comment why.
6. A `__main__` block that starts the metrics server on port **8001** and then loops: pick a model (about 80% Haiku, 20% Sonnet), call `handle_request`, sleep 2 seconds.

### 2. `prometheus.yml` and `summariser_alerts.yml`

Requirements:

1. A job named `summariser` scraping `localhost:8001`, with 15-second scrape and evaluation intervals, and your rule file listed.
2. Three alerts, named `SummariserHighErrorRatio`, `SummariserSlowP95` and `SummariserCostOverBudget`:
   - **Error ratio:** the share of requests that failed across all models and error types. Use a ratio, not a raw count. The service must not be paged for one failure.
   - **Latency:** the 95th percentile, not the average.
   - **Cost:** dollars spent across all models in a window that you choose, compared with a threshold that you choose.
3. Every alert has a `severity` label, a `summary` annotation that shows the evaluated value, and a `first_check` annotation that names the first thing the person on call should look at.
4. The error and latency alerts must have slack (`for`), and the cost alert's choice of `for` or no `for` must be justified in one comment line.
5. Lesson values are allowed: windows of 2 minutes for error and latency, and `for: 1m`. Write a comment in the file saying what you would use in production and why.
6. Pick the cost threshold from evidence, not by guessing. In normal mode, run `sum(increase(summariser_cost_usd_total[10m]))` in the Prometheus query box after the service has run for 10 minutes. Then do the same in `costly` mode. Put your threshold between the two readings. Record both readings in `evidence.md`.

Hints (not answers):

- The error and cost counters have labels. Combine the labelled series with `sum(...)`, and apply `rate()` or `increase()` before you combine them (resources.md key fact 11).
- PromQL aggregation: read the operators page (resources.md key fact 27) and work out how to combine the labelled series and how to split errors by `error_type` in your dashboard.
- Label matchers: read the querying basics page (resources.md key fact 28). You need matchers only for the stretch tasks.
- A counter with labels exists only after the first time it is used with a given label set. Think about what that does to a rule on the first minutes of running.
- In normal mode Haiku costs far less per request than Sonnet. Check the numbers in `evidence.md` against your own arithmetic.

### 3. `evidence.md` — prove it

Pick **one** alert (not the cost alert) and show it firing and resolving. Record:

1. The fault you used, and the clock time you started it.
2. The time it went pending, the time it went firing, and the time it resolved.
3. The output of the `ALERTS` query while firing (copy the row).
4. The two cost readings from requirement 2.6, and the threshold you chose.
5. A list of the delays that added up before the alert fired (scrape, window, evaluation, `for`).
6. A 3-line "dashboard": the PromQL query for each of traffic, error split by `error_type`, and p95 latency, plus cost per hour. Run each in the Prometheus query box and write down what it showed in normal mode.
7. One thing in your alerts that you would change before using them in production, and why.

---

## Constraints

- Never use `doc_id`, a prompt, a user or a request ID as a label. Never put prompt text anywhere in the metrics.
- Never write an API key in any file. This exercise needs none.
- Do not call the Claude API. Use the mock.
- Do not change `mock_model.py`.
- Series names in the rules must be copied from the `/metrics` page, not from your Python code.
- Do not reuse the lab's metric names (`agent_...`).

---

## How to check it works

### Check A: the metrics, offline

With your service running (`python summariser.py` in one terminal, from the exercise folder), save this as `check_metrics.py` and run it in another terminal from the same folder. It takes about 45 seconds. It waits up to about 20 seconds at the start for the first successful request, because a labelled counter is published only after its first use. If you run it a second after starting the service and it still reports a missing cost series, wait a few seconds and run it again. It writes `fault.txt` itself and deletes it at the end.

```python
"""Check for the 13.8 exercise. The service must already be running on port 8001.
No API calls, no cost."""
import re
import sys
import time
import urllib.request
from pathlib import Path

URL = "http://localhost:8001/metrics"
LINE = re.compile(r'^([a-zA-Z_:][a-zA-Z0-9_:]*)(\{[^}]*\})?\s+(\S+)')
results = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + ("" if ok or not detail else " -- " + detail))
    results.append(ok)


def scrape():
    with urllib.request.urlopen(URL, timeout=5) as r:
        text = r.read().decode()
    rows = []
    for line in text.splitlines():
        if line.startswith("#"):
            continue
        m = LINE.match(line)
        if m:
            try:
                rows.append((m.group(1), m.group(2) or "", float(m.group(3))))
            except ValueError:
                pass
    return text, rows


def total(rows, name, label_part=""):
    return sum(v for n, lab, v in rows if n == name and label_part in lab)


def window(mode, seconds):
    Path("fault.txt").write_text(mode)
    time.sleep(4)                      # let a request that was already running finish
    _, before = scrape()
    time.sleep(seconds)
    _, after = scrape()
    return before, after


text, rows = "", []
for _ in range(20):                    # wait up to about 20 s for the first successful request
    try:                               # (a labelled counter is published only after its first use)
        text, rows = scrape()
    except OSError as exc:
        print("FAIL cannot reach", URL, "-", exc)
        sys.exit(1)
    if any(n == "summariser_cost_usd_total" for n, _, _ in rows):
        break
    time.sleep(1)

body = "\n".join(l for l in text.splitlines() if not l.startswith("#"))
names = {n for n, _, _ in rows}
for name in ["summariser_requests_total", "summariser_errors_total",
             "summariser_cost_usd_total", "summariser_request_duration_seconds_bucket",
             "summariser_request_duration_seconds_sum",
             "summariser_request_duration_seconds_count"]:
    check("series exists: " + name, name in names or name == "summariser_errors_total")
check("requests has label model",
      any(n == "summariser_requests_total" and 'model="' in l for n, l, _ in rows))
check("cost has label model",
      any(n == "summariser_cost_usd_total" and 'model="' in l for n, l, _ in rows))
check("a bucket reaches 120 s or more",
      any(n.endswith("_bucket") and re.search(r'le="(\d+)(\.0)?"', l)
          and float(re.search(r'le="([\d.]+)"', l).group(1)) >= 120 for n, l, _ in rows),
      "set buckets=[...] up to at least 120")
check("no high-cardinality labels",
      not any(w in body for w in ["doc_id", "prompt", "user", "request_id"]))

try:
    import summariser
    try:
        summariser.handle_request("claude-unknown-9", "doc-x")
        check("unknown model raises ValueError", False, "no exception was raised")
    except ValueError:
        check("unknown model raises ValueError", True)
except ImportError as exc:
    check("summariser.py can be imported", False, str(exc))

try:
    b, a = window("none", 12)
    check("normal: requests rise", total(a, "summariser_requests_total") > total(b, "summariser_requests_total"))
    check("normal: cost rises", total(a, "summariser_cost_usd_total") > total(b, "summariser_cost_usd_total"))
    check("normal: no new errors", total(a, "summariser_errors_total") == total(b, "summariser_errors_total"))

    b, a = window("overloaded", 12)
    check("overloaded: errors rise with error_type overloaded_error",
          total(a, "summariser_errors_total", 'error_type="overloaded_error"')
          > total(b, "summariser_errors_total", 'error_type="overloaded_error"'))
    check("overloaded: requests still counted",
          total(a, "summariser_requests_total") > total(b, "summariser_requests_total"))
    check("overloaded: failed calls cost nothing",
          total(a, "summariser_cost_usd_total") <= total(b, "summariser_cost_usd_total") + 1e-12)

    b, a = window("bad_request", 12)
    check("bad_request: errors rise with error_type invalid_request_error",
          total(a, "summariser_errors_total", 'error_type="invalid_request_error"')
          > total(b, "summariser_errors_total", 'error_type="invalid_request_error"'))
finally:
    Path("fault.txt").unlink(missing_ok=True)

print()
print("ALL PASS" if all(results) else f"{results.count(False)} check(s) failed")
```

**What you should see when your code is right:** every line starts with `PASS` and the last line is `ALL PASS`. A `FAIL` line names the check and, where useful, the fix to look at.

The check cannot see your Prometheus rules. Check B does.

### Check B: the rules, in the Prometheus web page

1. Start Prometheus from your exercise folder with your config. Open `http://localhost:9090` and run each expression from your rules in the query box. Each must return a value (not "Empty query result") once the service has run for a minute or two. If one returns nothing, you have a naming or syntax problem. One exception: `summariser_errors_total` has labels, so it has no series until the first failure. Your error-ratio expression may legitimately be empty in normal mode, unless you create the label sets at start-up with `ERRORS.labels(...)` (the Python client's labels page recommends calling `.labels()` on its own for this). To test that rule, run it once in `overloaded` mode.
2. Create `fault.txt` with `overloaded`. The error alert must go pending, then firing. Run `ALERTS` and confirm the row. Remove the file and watch it clear.
3. Repeat with `slow` for the latency alert. Then with `costly` to check your threshold (the cost alert should fire in a few minutes). Then check that normal mode does not fire any alert for 15 minutes.
4. Switch between `overloaded` and `bad_request`. Look at the error split by `error_type` in your dashboard query. You should be able to tell which fault is running from the query alone.

### Check C: grade yourself

Open `rubric.md`. Grade strictly, then read `solution.md`.

---

## Stretch (optional)

- Add a separate rule that fires only for `error_type="overloaded_error"` and one for `invalid_request_error`, with different `first_check` text. Say why a 529 spike and a 400 spike deserve different first checks.
- Add a dead-man alert for "no requests". Part B below asks for the `up` and `absent()` pair. For this stretch, write the third rule, for a service that is up but idle, and say what it can and cannot see.
- Add `keep_firing_for` to one rule and explain what it changes in the clearing time.

---

## Part B: SLO alerts, dead-man rules, quantile maths and agent signals (added 2026-11, deepening)

**Goal:** extend the summariser monitoring with a burn-rate alert, a dead-man pair and inhibition, and write the small pieces of maths and counting that sit behind them as plain Python that you test offline.

**Time:** about 75 minutes. **Cost:** none. No model call, no API key. All data is synthetic.

**Difference from the lab:** Section 9 of the lab gave you the scripts and the YAML to copy. Here you write them from blank files, for the summariser, with a looser SLO.

### B1. `slo_calc.py` (offline, no Prometheus)

Write these functions. A histogram is a list of `(upper_bound, cumulative_count)` tuples in ascending order, with `float("inf")` as the last bound.

| Function | Behaviour |
|---|---|
| `burn_threshold(burn_rate, slo)` | `burn_rate * (1 - slo)` |
| `budget_consumed(burn_rate, window_hours, slo_window_hours=720)` | the fraction of the whole error budget used if the burn lasts `window_hours` |
| `would_page(long_ratio, short_ratio, burn_rate, slo)` | `True` only if **both** ratios are above the threshold |
| `merge_buckets(*hists)` | adds the cumulative counts bucket by bucket. Raises `ValueError` if the bounds differ |
| `histogram_quantile(q, buckets)` | the documented behaviour: raises `ValueError` if `q` is outside 0 to 1. Returns `NaN` (`math.nan`) if there are fewer than two buckets, if the last bound is not `inf`, or if there are no observations. Interpolates linearly inside the bucket (the lower bound of the first bucket is 0). If the quantile falls in the `inf` bucket, returns the upper bound of the second highest bucket |
| `cache_hit_rate(usages)` | `usages` is a list of dicts with the Messages API field names. Returns `cache_read_input_tokens / (cache_read_input_tokens + cache_creation_input_tokens + input_tokens)` summed over all dicts. A missing field counts as 0. Returns `0.0` if the total is 0 |
| `stop_reason_share(counts, reason)` | `counts` is a dict from `stop_reason` to a count. Returns the share of `reason`, or `0.0` if the total is 0 |

Hints (not answers): the lesson sections 3.12, 3.13 and Part 7 give every formula. The lab's Steps 27 to 29 show the numbers you should be able to reproduce, but not the code you must write.

Save this as `check_slo.py`, next to `slo_calc.py`, and run `python check_slo.py`. It needs nothing but the standard library and your file.

```python
"""Check for exercise Part B1. Offline. Needs slo_calc.py in the same folder."""
import math
import slo_calc as s

INF = float("inf")
results = []


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)
    results.append(bool(ok))


def close(a, b, tol=1e-9):
    return abs(a - b) <= tol


def raises(fn, exc):
    try:
        fn()
    except exc:
        return True
    except Exception:
        return False
    return False


A = [(1, 990), (5, 1000), (10, 1000), (60, 1000), (INF, 1000)]
B = [(1, 0), (5, 0), (10, 0), (60, 10), (INF, 10)]

check("burn_threshold 14.4 at 99.9%", close(s.burn_threshold(14.4, 0.999), 0.0144))
check("burn_threshold 14.4 at 99%", close(s.burn_threshold(14.4, 0.99), 0.144))
check("burn_threshold 1 at 99.9%", close(s.burn_threshold(1, 0.999), 0.001))
check("budget_consumed 14.4 for 1 h is 2%", close(s.budget_consumed(14.4, 1), 0.02))
check("budget_consumed 6 for 6 h is 5%", close(s.budget_consumed(6, 6), 0.05))
check("budget_consumed 1 for 72 h is 10%", close(s.budget_consumed(1, 72), 0.10))
check("would_page: both high", s.would_page(0.02, 0.02, 14.4, 0.999) is True)
check("would_page: short window clean", s.would_page(0.02, 0.0, 14.4, 0.999) is False)
check("would_page: long window low", s.would_page(0.0, 0.02, 14.4, 0.999) is False)
check("would_page: both below", s.would_page(0.01, 0.01, 14.4, 0.999) is False)
check("quantile p95 of A", close(s.histogram_quantile(0.95, A), 950 / 990))
check("quantile p50 of A", close(s.histogram_quantile(0.5, A), 500 / 990))
check("quantile p95 of B is 57.5", close(s.histogram_quantile(0.95, B), 57.5))
merged = s.merge_buckets(A, B)
check("merge_buckets adds counts", merged[0] == (1, 990) and merged[3] == (60, 1010) and merged[-1] == (INF, 1010))
check("quantile p95 of merged", close(s.histogram_quantile(0.95, merged), 959.5 / 990))
check("merge_buckets rejects different bounds", raises(lambda: s.merge_buckets(A, [(2, 1), (INF, 1)]), ValueError))
check("quantile pinned to second highest bound",
      close(s.histogram_quantile(0.95, [(0.5, 0), (1, 0), (5, 0), (10, 0), (INF, 100)]), 10))
check("quantile NaN with no observations", math.isnan(s.histogram_quantile(0.95, [(5, 0), (INF, 0)])))
check("quantile NaN without an inf bucket", math.isnan(s.histogram_quantile(0.95, [(1, 5), (5, 10)])))
check("quantile NaN with one bucket", math.isnan(s.histogram_quantile(0.95, [(INF, 5)])))
check("quantile rejects q > 1", raises(lambda: s.histogram_quantile(1.5, A), ValueError))
usages = [
    {"input_tokens": 50, "cache_creation_input_tokens": 2000, "cache_read_input_tokens": 0, "output_tokens": 100},
    {"input_tokens": 60, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 2000, "output_tokens": 150},
    {"input_tokens": 70, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 2000, "output_tokens": 4096},
    {"input_tokens": 40, "output_tokens": 80},
]
check("cache_hit_rate of four responses", close(s.cache_hit_rate(usages), 4000 / 6220))
check("cache_hit_rate without cache fields is 0", s.cache_hit_rate([{"input_tokens": 100}]) == 0.0)
check("cache_hit_rate of nothing is 0", s.cache_hit_rate([]) == 0.0)
check("stop_reason_share max_tokens", close(s.stop_reason_share({"end_turn": 2, "tool_use": 1, "max_tokens": 1}, "max_tokens"), 0.25))
check("stop_reason_share of nothing is 0", s.stop_reason_share({}, "max_tokens") == 0.0)

print()
print("ALL PASS" if all(results) else f"{results.count(False)} check(s) failed")
```

**What you should see when your code is right:** 26 lines starting with `PASS`, then a blank line and `ALL PASS`.

### B2. `summariser_slo.yml` and `alertmanager.yml`

1. Add `summariser_slo.yml` to `rule_files` in your `prometheus.yml`. It must contain:
   - Two recording rules for the error ratio of the summariser over 5 minutes and over 1 hour, across all models and error types, named in the `level:metric:operations` style of the docs' example (for example `job:summariser_errors_per_request:ratio_rate5m`).
   - An alert `SummariserErrorBudgetFastBurn` for a **99% SLO** (a looser target than the page's 99.9%, because provider 529 errors count against you). It ANDs the long and short windows, uses a threshold of `burn rate * (1 - SLO)` with the page's burn rate of 14.4, and has a minimum-traffic condition. It has `severity: page`, a `summary` that shows the value, and a `first_check`.
   - A comment giving the threshold arithmetic and the traffic figure that you based the guard on. Your normal request rate is in the query box: `sum(rate(summariser_requests_total[5m]))`. The guard must sit below it.
   - Two dead-man alerts for the `summariser` job: one for a failed scrape and one for a target that is missing from the config. Give the first `severity: critical`.
   - One more alert for a service that is up but idle.
2. Write `alertmanager.yml` with a root route and one child route that sends `severity` `page` or `critical` alerts to a receiver called `pager`. Both receivers are webhooks to local ports. Add one inhibit rule: while the scrape-failed alert fires, mute `severity="page"` alerts that carry the same `job`. Choose `source_matchers`, `target_matchers` and `equal` so that no alert matches both sides.
3. Run `promtool check rules summariser_slo.yml` if you have `promtool`. Where it comes from is not stated in `resources.md`, so check the Prometheus download page. If you do not have it, say so in `evidence-b.md` and rely on the query box.

Constraints and hints:

- Rule expressions use only your own series names, copied from `/metrics`.
- `summariser_errors_total` has labels, so it does not exist until the first error. Think about what that does to the recorded series and to the `and` in the alert in the first minutes, and say in a comment whether it is safe.
- Apply `rate()` before `sum` (key fact 11). Use `sum by (job)` on both sides of a division so the labels match.
- The `severity: page` line in the SRE Workbook sample is a bare line. In a rule file it belongs under `labels:`.
- Do not copy lab Section 9. Write it from the lesson, and compare afterwards.

### B3. Prove it: `evidence-b.md`

1. Run each new expression in the query box and write down what it returned in normal mode (the two recorded ratios, the guard query, `up`, `absent(up{job="summariser"})`).
2. Set `fault.txt` to `overloaded`. Record the time the fast-burn alert fired and whether it passed through pending. Copy the `ALERTS` row. Remove the fault and record when the alert cleared, and compare it with `SummariserHighErrorRatio`.
3. Stop the service. Record which dead-man alert went pending and firing, and which stayed inactive, with one sentence on why.
4. Rename the job in `prometheus.yml` to `summariser_renamed`, restart Prometheus and record which dead-man alert fires. Rename it back.
5. Say in two lines why your guard value is below your normal request rate, and what would go wrong if it were above.
6. Say what `$value` shows in your fast-burn alert's summary (the 1-hour ratio or the 5-minute ratio) and how you know from the query box.

### B4. Short written answers (in `evidence-b.md`)

1. Three instances of the summariser run behind one URL. Write the p95 expression and say what goes wrong if you average the instances' p95 values, and what goes wrong if you write `sum by (job)` without `le`.
2. Name four agent-specific signals beyond errors, latency and cost, and for each the field or label it comes from.
3. Why would you alert on a judge score at `severity: ticket` and not `page`? Say plainly which part of online quality monitoring this lesson verified and which it did not.
