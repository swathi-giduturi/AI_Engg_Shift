Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.8 Worked reference answers

There are many good answers. Compare decisions, not wording. The aggregation (`sum`, `by`) and label-matcher forms used below come from the Prometheus operators and querying basics pages (`resources.md` key facts 27 and 28). As always, run each expression in the Prometheus query box before you trust a rule.

---

## Part 1. The exercise

### `summariser.py`

```python
"""Document-summary agent with Prometheus metrics. Learning prototype."""
import random
import time

from prometheus_client import Counter, Histogram, start_http_server

from mock_model import MockApiError, call_model

# USD per token. List price per million tokens divided by 1,000,000
# (resources.md key fact 26: Haiku 5.5 from $0.10 / $0.50, Sonnet 5.5 $2 / $10).
# Check the pricing page before hard-coding prices in a real service.
PRICES = {
    'claude-haiku-5-5': (0.10 / 1_000_000, 0.50 / 1_000_000),
    'claude-sonnet-5-5': (2 / 1_000_000, 10 / 1_000_000),
}

REQUESTS = Counter('requests_total', 'Summary requests handled',
                   labelnames=['model'], namespace='summariser')
ERRORS = Counter('errors_total', 'Summary requests that failed',
                 labelnames=['model', 'error_type'], namespace='summariser')
COST = Counter('cost_usd_total', 'Estimated model spend in USD',
               labelnames=['model'], namespace='summariser')
LATENCY = Histogram('request_duration_seconds', 'Summary request latency',
                    namespace='summariser',
                    buckets=[.5, 1, 2, 5, 10, 20, 30, 60, 120])


def handle_request(model, doc_id):
    # Reject unknown models first. The model name becomes a label value, so a
    # free-text value would let the number of series grow without limit.
    if model not in PRICES:
        raise ValueError(f"Unknown model {model!r}. Known: {sorted(PRICES)}")
    REQUESTS.labels(model=model).inc()          # count every request, failed or not
    with LATENCY.time():                        # failed calls are timed too
        try:
            tokens_in, tokens_out = call_model(model, doc_id)
        except MockApiError as exc:
            ERRORS.labels(model=model, error_type=exc.error_type).inc()
            return False
        except Exception:
            ERRORS.labels(model=model, error_type='unexpected').inc()
            return False
    price_in, price_out = PRICES[model]
    COST.labels(model=model).inc(tokens_in * price_in + tokens_out * price_out)
    return True                                  # cost added only on success


if __name__ == '__main__':
    start_http_server(8001)   # metrics at http://localhost:8001/metrics
    n = 0
    while True:
        model = random.choices(['claude-haiku-5-5', 'claude-sonnet-5-5'], weights=[8, 2])[0]
        n += 1
        handle_request(model, f'doc-{n}')   # doc_id is never used as a label
        time.sleep(2)
```

**Reasoning for each decision**

- **Counters carry only `model` and `error_type`.** Both come from small fixed sets. `doc_id` is passed to the call but never to a metric, because each distinct label value is its own series (mistake 6). In a real service, validate `error_type` against the known Claude API error types too, and map anything else to `unexpected`. The mock is trusted here.
- **`REQUESTS` is raised before the call.** The error ratio needs every request on the bottom line. If you count only successes, the ratio is wrong.
- **The `try` is inside the `with LATENCY.time()`.** The histogram records failed calls as well, so the latency alert reflects what the user waited. The `return` leaves the block normally, so the timer still records.
- **Buckets reach 120 seconds.** The defaults stop at 10 seconds, which would pin p95 in slow mode (mistake 3). The `slow` mode sleeps 8 seconds, which lands in the `(5, 10]` bucket.
- **Cost is added after success only.** A failed call returned no tokens, so it adds no cost. The check script tests this.
- **The model check is before everything.** Raising `ValueError` stops a bad name from reaching the labels or the call.
- **A catch-all `except Exception`** keeps the service alive on a bug and still counts it, under a name that tells the on-call person it is not an API error.

**A point about labelled counters.** `summariser_errors_total` has no series until the first error with a given label set. So `/metrics` shows no error line at first. The ratio rule returns nothing until the first failure (an empty vector is not true, so no alert), and that is fine. It is why the check script allows the errors series to be missing at the start. You could create the series at 0 with `ERRORS.labels(model=..., error_type=...)` at start-up if you want it visible from the first scrape.

### `prometheus.yml`

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - summariser_alerts.yml

scrape_configs:
  - job_name: summariser
    static_configs:
      - targets: ['localhost:8001']
```

### `summariser_alerts.yml`

```yaml
# LESSON VALUES: 2m windows and for: 1m so the alerts can be watched firing.
# Production: 5m to 10m windows and for: 5m or more, so that a short blip does not page
# someone. The cost threshold below must be re-derived from real traffic, not copied.
groups:
- name: summariser
  rules:
  - alert: SummariserHighErrorRatio
    # sum(rate(...)) first, then divide: rate() before combining, so restarts are handled.
    expr: sum(rate(summariser_errors_total[2m])) / sum(rate(summariser_requests_total[2m])) > 0.1
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "Summariser error ratio is {{ $value }} (limit 0.1)"
      first_check: "Graph errors by error_type. 529 is the provider; 400 is our own request."
  - alert: SummariserSlowP95
    expr: histogram_quantile(0.95, rate(summariser_request_duration_seconds_bucket[2m])) > 5
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "Summariser p95 latency is {{ $value }} seconds (limit 5)"
      first_check: "Open a slow trace and find the step with the longest span."
  - alert: SummariserCostOverBudget
    # No for: the 10m window already smooths blips, and cost is a ticket, not a page.
    expr: sum(increase(summariser_cost_usd_total[10m])) > 1
    labels:
      severity: ticket
    annotations:
      summary: "Summariser spent {{ $value }} USD in 10 minutes (limit 1)"
      first_check: "Has traffic risen, or cost per request? Check the token counts per call."
```

Check each expression in the query box. `sum(v)` sums sample values across the labelled series (key fact 27), so `sum(rate(...))` gives one number across all models and error types. Dividing one such sum by another is the content team's construction, not a docs example, so the query box is where you confirm it returns a number.

**Reasoning**

- **Error rule.** `sum` of the error rates over `sum` of the request rates gives the share of requests that failed, across all models and error types. `rate()` is applied before `sum`, as the functions page requires. A raw count would fire on busy days and miss failures on quiet ones (mistake 1).
- **Latency rule.** `histogram_quantile(0.95, ...)` on the bucket series. The histogram has no labels, so no aggregation is needed. An average (`_sum / _count`) hides the slow tail (mistake 4). Only this one place pages on latency, as the Prometheus guidance says.
- **Why 5 seconds?** Normal runs take 0.2 to 1.0 seconds. The slow mode is 8 seconds. 5 sits between them with room either side.
- **Cost rule.** Derive the threshold from evidence. Expected readings (your numbers will differ a little because the model mix is random):
  - Normal: about 231 requests in 10 minutes (about 2.6 seconds each including the sleep) at an average of about $0.0017 each, so about **$0.4**. Haiku costs $0.00035 per request (1500 in, 400 out); Sonnet costs $0.007.
  - Costly: 60000 in and 3000 out gives $0.0075 on Haiku and $0.15 on Sonnet, about $0.036 on average, so about **$8** when the window is full.
  - A threshold of $1 sits between them, with a clear gap above normal. It fires some minutes after costly mode starts, once the window holds enough costly requests.
- **No `for` on cost** with one comment line saying why. Giving it `for` would also be acceptable if justified. The one-hour or ten-minute window already smooths the number.
- **Severity.** Errors and latency are what the user feels, so they page. Cost is a ticket: nobody needs waking for it unless it is a runaway, and a hard spend limit set with the provider is the brake for that case.
- **Annotations.** `$value` appears in each summary. `first_check` is actionable and feeds 13.9.

### Example `evidence.md` (shape and typical numbers)

```text
Alert: SummariserHighErrorRatio. Fault: echo overloaded > fault.txt at 14:02:10.
Pending 14:02:45. Firing 14:03:45. Removed fault.txt at 14:06:00. Resolved 14:08:00.
ALERTS row: ALERTS{alertname="SummariserHighErrorRatio", alertstate="firing", severity="page"} 1
Cost readings (10m increase): normal 0.41, costly 7.9. Threshold: 1.
Delays: scrape up to 15 s, window 2 m (must fill), evaluation up to 15 s, for 1 m.
Dashboard:
  traffic:          sum(rate(summariser_requests_total[5m]))                     -> about 0.38
  errors by type:   sum by (error_type) (rate(summariser_errors_total[5m]))      -> empty
  p95 latency:      histogram_quantile(0.95, rate(summariser_request_duration_seconds_bucket[5m])) -> about 0.9
  cost per hour:    sum(increase(summariser_cost_usd_total[1h]))                 -> a few cents to about 0.4
Change before production: longer windows and for, and re-derive the cost threshold.
```

`sum by (error_type) (...)` uses the `by` clause (key fact 27): it keeps only the `error_type` label and drops the others, so you get one row per error type. In normal mode there are no error series yet, so it is empty.

### Stretch answers

- **Split by type.** An alert with `sum(rate(summariser_errors_total{error_type="overloaded_error"}[2m]))` over the request rate points at the provider: first check is the provider status and whether you can fall back or wait. An alert on `invalid_request_error` points at your own code: first check is the last release. `{error_type="overloaded_error"}` is a label matcher with `=` (key fact 28; the page's example is `http_requests_total{job="prometheus",group="canary"}`). Run it in the query box to confirm.
- **Dead-man.** A rule that is true when the request rate is zero, for example `sum(rate(summariser_requests_total[5m])) == 0` with a `for`, catches a service that is up but idle. It only works if the series still exists. If the whole target dies and its series goes away, the expression may return nothing, so no alert. That is why the pair in Part B (`up == 0` and `absent(up{job=...})`) is the main answer (lesson 3.15). Say in your answer what your version can and cannot see.
- **`keep_firing_for: 2m`** keeps the alert firing for 2 minutes after the condition last held. It delays the clearing time by that amount and stops a flapping signal from firing again and again.

---

## Part 2. The debug task

### Fault 1: a raw count (common mistake 1)

**Where:** `buggy_alerts.yml`, `expr: increase(bugsvc_errors_total[2m]) > 10`.

**Why it matches the symptom:** at traffic 20 and 2% errors, 0.4 errors a second give about 48 errors in 2 minutes, above 10. At traffic 1 the same 2% gives about 2. The rule measures traffic as much as failure.

**Fix:** use a ratio.

```yaml
expr: rate(bugsvc_errors_total[2m]) / rate(bugsvc_requests_total[2m]) > 0.1
```

This is the form from `lesson.md`. The counters have no labels here, so no `sum` is needed.

**Proof:** traffic 20 with 2% errors: the ratio is about 0.02 and the alert stays inactive. Traffic 1 with `error_pct.txt` 50: the ratio is about 0.5, so it goes pending, then firing in about 2 to 3 minutes.

### Fault 2: the default histogram buckets (common mistake 3)

**Where:** `buggy_service.py`, `LATENCY = Histogram('request_duration_seconds', 'Request latency', namespace='bugsvc')`. No `buckets=`.

**Why it matches the symptom:** the default buckets stop at 10 seconds, then `+Inf`. Every simulated run takes 15 to 45 seconds, so every observation falls in the `+Inf` bucket. `histogram_quantile` has no finite upper bound to interpolate towards, so p95 sits at the highest finite bound, 10. It is below the 30-second limit however slow the runs get.

**Fix:** set buckets that reach past the slowest normal run, as in the lab.

```python
LATENCY = Histogram('request_duration_seconds', 'Request latency', namespace='bugsvc',
                    buckets=[.5, 1, 2, 5, 10, 20, 30, 60, 120])
```

Restart the service.

**Proof:** after a few minutes the p95 expression in the query box shows a number above 30 (an estimate that interpolates inside the `(30, 60]` bucket, so it is higher than the true value of about 43), and not exactly 10. The alert goes pending, then firing.

### Fault 3: the wrong series name, `_total` missing (common mistake 8)

**Where:** `buggy_alerts.yml`, `expr: increase(bugsvc_cost_usd[10m]) > 5`.

**Why it matches the symptom:** the Python code names the counter `cost_usd_total`, and the namespace is added in front, so the published series is `bugsvc_cost_usd_total`. `bugsvc_cost_usd` does not exist, so the query is empty and an empty result is never true. That is also why the symptom said the graph of the real series climbed.

**Fix:**

```yaml
expr: increase(bugsvc_cost_usd_total[10m]) > 5
```

Restart Prometheus.

**Proof:** paste the expression in the query box: it now returns a number. With `cost_x.txt` at 200, the rate is about 0.04 USD a second, so the 10-minute increase passes 5 within a few minutes and the alert fires with no pending state (it has no `for`).

### Fault 4 (added 2026-11, deepening): only `up == 0` for a dead service (common mistake 16)

**Where:** `buggy_alerts.yml`, `BugsvcTargetDown`, `expr: up{job="bugsvc"} == 0`. It is not wrong. It is incomplete. The fault is the missing second rule.

**Why it matches the symptom:** `up == 0` fires only when a target exists and its scrape fails. It was tested by stopping the service, which is exactly the case it covers. After the job was renamed to `bugsvc_v2`, the series became `up{job="bugsvc_v2"}`. There is no `up{job="bugsvc"}` series at all, so the expression returns nothing, and nothing is never true. The other rules also saw nothing wrong: they select on metric names and not on `job`, and a stopped service produces no errors. The graphs of `bugsvc_requests_total` still looked fine because those series now carry `job="bugsvc_v2"`. (Lesson 3.15, and the lab's Step 30.)

**Fix:** add the second dead-man form, from the same pattern as the documented `absent(nonexistent{job="myjob"})`.

```yaml
  - alert: BugsvcTargetMissing
    expr: absent(up{job="bugsvc"})
    for: 2m
    labels:
      severity: page
    annotations:
      summary: "No up series for job bugsvc"
      first_check: "Is the target still listed under scrape_configs, with the same job_name?"
```

Restart Prometheus.

**Proof:** in the query box, `absent(up{job="bugsvc"})` returns an empty result in the normal setup, because the series exists. Rename the job to `bugsvc_v2` and restart Prometheus. The same query now returns one row, `{job="bugsvc"}` with value 1. The alert goes pending, then firing after the 2-minute `for`. Rename the job back and restart, and it clears. A third rule on a zero request rate would cover a service that is up but idle (lesson Part 4b). Treat that as a bonus, not as the fix for this symptom.

A caution: a `job` rename also means the other rules keep working only by luck, since none of them select on `job`. A rule that does select on `job` would have gone quiet in the same way.

### How to find each one yourself

- A rule that never fires: run its `expr` in the query box. "Empty query result" means a naming problem. A number that never moves means a measurement problem (fault 2).
- A rule that fires too often: read what it measures. Does the number depend on traffic? (fault 1)
- Copy series names from the `/metrics` page.
- A dead-man rule that has only been tested against one kind of failure: ask what happens when the thing it selects on disappears altogether (fault 4). Test the second kind of failure on purpose.

### Other things to say in your write-up

- Alerts that have never been seen firing are untested. The planted-fault method in the lab is how the first three would have been caught on day one (mistake 9). The fourth needs a second kind of fault: stopping the service tests `up == 0`, and only removing the target from the config tests the `absent()` form.
- After the four fixes, the remaining rule weaknesses (lesson-sized windows, no burn-rate alert, no inhibition, nothing watching Prometheus itself) are the ones the exercise's rubric asks you to list.

---

## Part 3. Exercise Part B (added 2026-11, deepening)

### `slo_calc.py`

```python
"""SLO, quantile and agent-signal helpers. Learning prototype, standard library only."""
import math

INF = float("inf")
SLO_WINDOW_HOURS = 720   # 30 days: the window the SRE Workbook page states for its Table 5-8 (resources fact 31)


def burn_threshold(burn_rate, slo):
    return burn_rate * (1 - slo)


def budget_consumed(burn_rate, window_hours, slo_window_hours=SLO_WINDOW_HOURS):
    return burn_rate * window_hours / slo_window_hours


def would_page(long_ratio, short_ratio, burn_rate, slo):
    limit = burn_threshold(burn_rate, slo)
    return long_ratio > limit and short_ratio > limit      # AND of the two windows


def merge_buckets(*hists):
    bounds = [le for le, _ in hists[0]]
    for h in hists[1:]:
        if [le for le, _ in h] != bounds:
            raise ValueError("bucket bounds differ")
    return [(le, sum(h[i][1] for h in hists)) for i, le in enumerate(bounds)]


def histogram_quantile(q, buckets):
    if not 0 <= q <= 1:
        raise ValueError("q must be between 0 and 1")
    if len(buckets) < 2 or buckets[-1][0] != INF:
        return math.nan                       # documented: fewer than two buckets, or no +Inf
    total = buckets[-1][1]
    if total == 0:
        return math.nan                       # documented: no observations
    rank = q * total
    prev_le, prev_cnt = 0.0, 0
    for le, cnt in buckets:
        if cnt >= rank:
            if le == INF:
                return prev_le                # documented: second highest bound
            if cnt == prev_cnt:
                return prev_le
            return prev_le + (le - prev_le) * (rank - prev_cnt) / (cnt - prev_cnt)
        prev_le, prev_cnt = le, cnt


def cache_hit_rate(usages):
    read = sum(u.get("cache_read_input_tokens", 0) for u in usages)
    created = sum(u.get("cache_creation_input_tokens", 0) for u in usages)
    plain = sum(u.get("input_tokens", 0) for u in usages)
    total = read + created + plain             # total_input_tokens formula from the prompt-caching page
    return read / total if total else 0.0


def stop_reason_share(counts, reason):
    total = sum(counts.values())
    return counts.get(reason, 0) / total if total else 0.0
```

**Reasoning**

- **`would_page` uses `and`, not `or`.** The long window shows the burn is large, and the short window shows it is still happening. With only the long window, a one-hour alert keeps firing for a long time after the errors stop (the page's 58-minute reset time).
- **`merge_buckets` adds before `histogram_quantile` runs.** This is the code form of `sum by (le) (rate(...))`. Averaging the p95 of each instance weights a quiet instance the same as a busy one. With the lab's numbers it gives 29.23 instead of 0.97.
- **`histogram_quantile` copies the documented edge cases:** `NaN` for no observations, for fewer than two buckets and for a missing `+Inf` bucket, and the second highest bound when the quantile falls in the `+Inf` bucket. That last case is what pins the p95 at 10 in the debug task. Raising `ValueError` for `q` outside 0 to 1 is our toy's choice. The functions page does not say what Prometheus itself does there, so the check only tests the toy.
- **`cache_hit_rate` uses all three input fields.** Using `input_tokens` alone gives a figure that is wrong whenever caching is on. The `.get(..., 0)` handles a response that has no cache fields. Returning `0.0` for an empty total avoids a division by zero. A hit rate of 0 with caching on usually means the prompt is under the model's minimum, because short prompts are processed without caching and return no error.
- **`stop_reason_share` guards the empty case** for the same reason. A rising `max_tokens` share is a truncation signal.

### `summariser_slo.yml`

```yaml
# SLO 99%: error budget fraction 1 - 0.99 = 0.01. Fast-burn threshold = 14.4 * 0.01 = 0.144.
# 99% and not 99.9%: provider 529 errors count against us, so a looser target is realistic.
# Guard 0.1 requests per second: normal traffic is about 0.38 per second (from
# sum(rate(summariser_requests_total[5m])) in the query box), so the guard sits below it.
# summariser_errors_total has labels, so it has no series before the first error. Until then
# the recorded ratios are empty and the alert's `and` is empty: no alert, which is safe, since
# nothing has failed yet.
groups:
- name: summariser_slo_recording
  rules:
  - record: job:summariser_errors_per_request:ratio_rate5m
    expr: sum by (job) (rate(summariser_errors_total[5m])) / sum by (job) (rate(summariser_requests_total[5m]))
  - record: job:summariser_errors_per_request:ratio_rate1h
    expr: sum by (job) (rate(summariser_errors_total[1h])) / sum by (job) (rate(summariser_requests_total[1h]))
- name: summariser_slo_alerts
  rules:
  - alert: SummariserErrorBudgetFastBurn
    expr: |
      job:summariser_errors_per_request:ratio_rate1h > (14.4*0.01)
      and job:summariser_errors_per_request:ratio_rate5m > (14.4*0.01)
      and sum by (job) (rate(summariser_requests_total[1h])) > 0.1
    labels:
      severity: page
    annotations:
      summary: "Burning the 99% error budget 14.4x too fast (value {{ $value }})"
      first_check: "Graph errors by error_type. 529 is the provider; 400 is our own request."
  - alert: SummariserTargetDown
    expr: up{job="summariser"} == 0
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: "The summariser cannot be scraped"
      first_check: "Is the service running? Open http://localhost:8001/metrics."
  - alert: SummariserTargetMissing
    expr: absent(up{job="summariser"})
    for: 2m
    labels:
      severity: page
    annotations:
      summary: "No up series for job summariser"
      first_check: "Is the target still listed under scrape_configs with this job_name?"
  - alert: SummariserNoTraffic
    expr: sum(rate(summariser_requests_total[5m])) == 0
    for: 5m
    labels:
      severity: ticket
    annotations:
      summary: "The summariser is up but handled no requests for 5 minutes"
      first_check: "Is traffic still routed to it?"
```

**Reasoning**

- **Two recording rules, one alert.** Each ratio is computed once and stored, and the alert reads the stored series. The names follow the docs' `level:metric:operations` shape.
- **`sum by (job)` on both sides** drops `instance`, `model` and `error_type`, so the division matches on `job` alone. `rate()` is inside `sum`, as the functions page requires.
- **Threshold `14.4*0.01`.** Burn rate times the budget fraction. For 99.9% it would be `14.4*0.001`. The 1h/5m windows keep the 1-to-12 ratio from the page.
- **No `for`.** The two windows do the smoothing, as on the page. The guard line handles thin traffic.
- **Guard below normal traffic.** If it sat above the real rate, the third line would always be false and the alert could never fire. A guard far below the rate does nothing. Check it against the query box.
- **Time to fire (our estimate).** In `overloaded` mode every request fails at once, so the loop sends one failing request about every 2 seconds, and normal requests take about 2.6 seconds each. The 5-minute ratio passes 0.144 within roughly 35 seconds of failures, then add up to one scrape and one evaluation. Expect about one to two minutes, with no pending state. Your Prometheus has little history, so the 1-hour ratio rises quickly too. With a full hour of history it would take longer.
- **`$value` in the summary.** In PromQL `and` keeps the left-hand side's sample values, so `$value` should be the 1-hour ratio, not the 5-minute one. The operators page says the metric name and values are carried over from the left-hand side vector (`resources.md` fact 74). Confirm it by comparing the summary with the two recorded series in the query box.
- **Dead-man pair, with different severities.** `up == 0` fires when the scrape fails. `absent(up{job="summariser"})` fires when the series is gone, as after a rename. Stopping the service tests only the first. Renaming the job tests the second. The idle rule is a third, for a live but unused service. `SummariserTargetDown` is `critical` so that it does not match the inhibit rule's `severity="page"` target.

### `alertmanager.yml`

```yaml
route:
  receiver: default
  group_by: [alertname]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - matchers: ['severity=~"page|critical"']
      receiver: pager
receivers:
  - name: default
    webhook_configs:
      - url: http://localhost:5001/
  - name: pager
    webhook_configs:
      - url: http://localhost:5002/
inhibit_rules:
  - source_matchers: ['alertname="SummariserTargetDown"']
    target_matchers: ['severity="page"']
    equal: ['job']
```

**Reasoning**

- Every key is documented on the Alertmanager configuration page. The receiver names and URLs are ours. The three timing values are the page's defaults, written out.
- **Inhibition.** While `SummariserTargetDown` fires, `page` alerts with the same `job` are muted, so an outage does not also page for the error ratio and latency. The source has `severity: critical` and the target is `severity="page"`, so no alert matches both sides. `equal: ['job']` limits the muting to the same job.
- **A regex matcher** (`=~`) is one of the documented operators. Whether Alertmanager anchors regexes the way Prometheus selectors do was not in `resources.md`. If in doubt, write two child routes, one for `page` and one for `critical`, each with `=`.
- **Not run.** To see a notification you also need the `alerting` block in `prometheus.yml`: `alerting:`, then `alertmanagers:`, then `- static_configs:` with `- targets: ['localhost:9093']` (the Alertmanager README example, `resources.md` fact 75), and Alertmanager started with `--config.file` (fact 76). Lab Steps 40 to 42 do exactly this for the stand-in service and show the firing and resolved POSTs; Step 31 shows the routing logic offline. In the lab the two child routes use `=` (one for `page`, one for `critical`) instead of the regex, so it does not depend on how Alertmanager anchors regexes.
- **Silences and this file.** A silence is not in this file. It is made at runtime in the Alertmanager web interface, for a given time (fact 67), whereas an inhibit rule is config keyed on another alert's labels (fact 66). The silence form's fields were not verified, so lab Step 43 has you read them and record what you see. A good practice, from the team's advice: give every silence an end time, a creator and a comment saying why.

### Example `evidence-b.md` (shape and typical numbers)

```text
B3.1 normal mode: ratio_rate5m {job="summariser"} -> empty (no errors series yet); requests rate 0.38;
     up -> 1; absent(up{job="summariser"}) -> empty.
B3.2 fault: echo overloaded > fault.txt at 15:10:00. Fast-burn fired 15:11:20, no pending state.
     ALERTS{alertname="SummariserErrorBudgetFastBurn", alertstate="firing", severity="page"} 1
     Removed fault 15:13:00. Fast-burn cleared about 15:17:30 (5m window). SummariserHighErrorRatio
     cleared about 15:15:30 (2m window). The 5-minute window is slower to forget, so it clears later.
B3.3 stopped service: SummariserTargetDown pending then firing after 1 m. TargetMissing inactive (the up
     series still exists, value 0).
B3.4 job renamed: SummariserTargetMissing pending then firing after 2 m. TargetDown inactive.
B3.5 guard 0.1 is under 0.38. Above 0.38 the third line would always be false and the alert could never fire.
B3.6 $value is the 1h ratio: matches ratio_rate1h in the query box, not ratio_rate5m.
```

The clear times above are plausible and approximate. Note that the 2-minute alert has a shorter window than the 5-minute recorded series used in the burn-rate alert, so in this setup the burn-rate alert clears after the plain ratio alert.

### B4 answers

1. `histogram_quantile(0.95, sum by (le) (rate(summariser_request_duration_seconds_bucket[5m])))`. Averaging the instances' p95 values weights a quiet instance the same as a busy one (29.23 against 0.97 in the lab's numbers), and Prometheus's own histogram page marks averaging quantiles as BAD. A `sum by (job)` without `le` removes the bucket bound that `histogram_quantile` needs for classic histograms, so the result is wrong or empty.
2. Any four of these. Cache hit rate, from `cache_read_input_tokens`, `cache_creation_input_tokens` and `input_tokens` (total input is their sum). Truncation and refusal share, from the `stop_reason` value counter (`max_tokens`, `refusal`, `model_context_window_exceeded`). Non-success runs, from `ResultMessage.subtype` (`error_max_turns`, `error_max_budget_usd`). Turns per run, from `num_turns`. In-flight runs, from a `Gauge` with `track_inprogress()`. 529 share of errors, from an `error_type` label. Tool-call error rate, from the `claude_code.tool_result` event's `success` field (an event, not a Prometheus metric, in Claude Code telemetry). Retries, from `attempt` on the `claude_code.api_error` event.
3. Judge scores are noisy and each sampled run costs money, so a rolling-mean drop is a ticket, not a page. What was verified: how Langfuse online evaluation rules work (filters, sampling rate, evaluators, reviewing seven days of volume and the estimated cost). What was not: any Anthropic page on sampled production evals, and any source on user-feedback (thumbs up or down) monitoring. Langfuse is one vendor example.
