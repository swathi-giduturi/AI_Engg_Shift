# 13.8 Interview questions — production monitoring

Practise each answer out loud in under two minutes. Notes describe what a strong answer contains and a common weak answer.

---

## 1. "You deployed an agent service. What would you alert on, and how would you decide each threshold?"

**A strong answer contains**
- Symptoms the user feels: error ratio, p95 latency, cost per window. Not causes.
- A ratio for errors (errors over requests), a percentile for latency (not the average), and a dollar figure for cost compared with a budget.
- Thresholds from evidence: measure normal running and a planted fault, then put the threshold between them. Say how long the window and `for` are and why.
- Each alert is actionable: a `first_check` annotation, a severity (page for errors and latency, ticket for cost).
- A mention of traffic and a dead-man check.

**A common weak answer**
- "Alert on errors, latency and cost." with numbers picked from nowhere, or "alert on every exception". No mention of ratios, percentiles, slack or what the person does when paged.

---

## 2. "Why do agent services need a cost alert when they already have error and latency alerts?"

**A strong answer contains**
- A fault that only cost catches: a looping prompt that uses many more tokens per request while every request still succeeds in normal time.
- Two sources: your own counter (fast, per service, an estimate from a price table that must be kept current, and caching changes the real price) and Anthropic's Usage and Cost API (an Admin API key in an organization, daily cost buckets, labelled legacy, used to reconcile).
- Layers: a ticket-level alert earlier, a hard spend limit as the brake (it makes requests fail with 400 or 429), and the cloud account alert for the hosting bill.
- Honest about maturity: cost alerting is Emerging.

**A common weak answer**
- "To save money." No fault example, no source of data, and no sense that the Usage and Cost API is daily and needs an admin key.

---

## 3. "Your p95 latency alert never fires although users say the agent is slow. What do you check?"

**A strong answer contains**
- Histogram buckets: the defaults stop at 10 seconds, so p95 pins at the top bound if runs are slower. Check the value in the query box.
- Whether the rule uses an average instead of `histogram_quantile`.
- Whether the series name matches the `/metrics` page (the `_total` or `_bucket` suffix).
- Whether the window is too long, the threshold too loose, or `for` too long.
- Whether the slow part is outside what is timed (for example the time is measured inside the call, not from the user's view).
- Run the rule's expression in the query box first. "Empty query result" means a naming problem.

**A common weak answer**
- "Lower the threshold." That treats the symptom and may be right only by luck. No mention of buckets or of running the expression.

---

## 4. "Explain what happens between a service starting to fail and a person being notified. Where does the delay come from?"

**A strong answer contains**
- Counter raised in the service, scrape on an interval, rule evaluated on an interval, the `rate()` window filling with bad data, the `for` period (pending, then firing), then the Alertmanager's grouping wait, then the notification.
- The states: pending then firing. `ALERTS` records them.
- Prometheus decides and the Alertmanager routes, groups and notifies. Alertmanager is optional for seeing an alert fire.
- The trade-off: shorter values are faster and noisier, longer values are calmer and slower. "Every page should be actionable."

**A common weak answer**
- "Prometheus sends an email when the metric is high." Misses the roles, `for`, the window and the idea of delay as a design choice.

---

## 5. "How do you know your alerts actually work?"

**A strong answer contains**
- Plant a fault (a toggle that makes the call fail or sleep), watch the alert go pending then firing, check `ALERTS`, then watch it resolve. Time each step.
- Use short values for the demonstration, then restore production values and write down why.
- Run each rule expression in the query box so that a typing error cannot leave it silent for ever.
- Watch the watcher: a dead-man check and meta-monitoring of Prometheus and the Alertmanager.
- Mention that metrics do not see wrong answers: evaluation (module 9) covers quality, and traces (13.9) explain why.

**A common weak answer**
- "We wrote the rules and they look right." An alert never seen firing is untested.

---

## Senior-level questions (added 2026-11, deepening)

## 6. "Design the alerting for an agent service from an SLO. Walk me through the numbers."

**A strong answer contains**
- An SLI as good events over total events. For an agent: HTTP 2xx and `ResultMessage.subtype == "success"` (and perhaps latency under a threshold).
- An SLO chosen for the agent, looser than the SRE Workbook's 99.9% example, because the provider's own 529 errors count against you. Error budget fraction `1 - SLO`.
- Burn rate arithmetic: threshold is `burn rate * (1 - SLO)`. For 99.9% and 14.4 that is 0.0144. Table 5-8 tiers: 1h/5m at 14.4 (page), 6h/30m at 6 (page), 3d/6h at 1 (ticket).
- Why two windows: a single 1-hour window has a 58-minute reset time. The short window is 1/12 of the long one, so the alert stops about five minutes after the errors do.
- Recording rules for each window's ratio, with `rate()` inside `sum`. A minimum-traffic guard, because at low volume one failure can exceed the threshold. Start with one tier, then add others.
- Says the 30-day window is an assumption read from the table's arithmetic, not stated on the page.

**A common weak answer**
- "99.9% uptime and alert when errors go above 0.1%." No budget, no burn rate, no short window, no traffic guard, and no thought about provider-side errors.

## 7. "We run four instances and the p95 on the dashboard looks fine, but users complain. What could be wrong?"

**A strong answer contains**
- Averaging per-instance quantiles, or a `sum by (job)` with no `le`. The correct form is `histogram_quantile(0.95, sum by (le) (rate(x_bucket[5m])))`, with `rate()` inside `sum()`.
- Bucket layout: the default buckets stop at 10 s, so a quantile in the highest bucket is pinned to the second highest bound. Error control with a histogram is "in the dimension of the observed value", set by bucket bounds. Estimates interpolate inside a bucket.
- Where latency is measured (inside the call or at the user's edge), and a single point in the stack for paging.
- Native histograms: stable since Prometheus v3.8.0 and preferred by the docs, but the Python client was not on the supported list at the page's date, so classic histograms stay. A strong candidate states this limit plainly and does not claim more.
- Cardinality cost: a classic histogram is one series per bucket per label combination.

**A common weak answer**
- "Use the average" or "add more instances". No mention of bucket aggregation, `le`, or pinned quantiles.

## 8. "Your monitoring said everything was fine during an outage. How can that happen, and how do you design against it?"

**A strong answer contains**
- A dead service sends no errors, so ratio alerts have no data. `up == 0` covers a failing scrape. `absent(up{job="agent"})` covers a vanished target (renamed job, removed from config). A zero-request-rate rule covers a service that is up but idle. The pair is reasoning from the docs, not a documented pair.
- Meta-monitoring: alerts that Prometheus and Alertmanager are available. The Prometheus page prefers a blackbox test of the whole alert path, plus external blackbox monitoring as a fallback.
- Testing each form with its own kind of failure (stop the service, then rename the job).
- Alertmanager: route only `severity="page"` to the pager, inhibit page alerts for the same `job` while the dead-service alert fires (source and target must not match the same alert, `equal: ['job']`), time-boxed silences with a record of who set them.
- Offline checks with `promtool check rules` and `promtool test rules`, so a typo cannot leave a rule silent.

**A common weak answer**
- "Add an alert for downtime." No distinction between a failed scrape, a missing series and an idle service, and no mention of who watches the watcher.

## 9. "Beyond errors, latency and cost, what would you measure on an LLM agent, and what can metrics not tell you?"

**A strong answer contains**
- Cache hit rate from the three input fields: total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. `input_tokens` alone misleads. Short prompts under the model minimum are not cached and give no error.
- `stop_reason` shares (`max_tokens`, `refusal`, `model_context_window_exceeded`), `ResultMessage.subtype` non-success rate (`error_max_turns`, `error_max_budget_usd`), turns per run, an in-flight gauge for saturation, and the 529 share of errors from an `error_type` label.
- Spend can pass `max_budget_usd`, so leave headroom. Cost counter is an estimate from a price table, ignoring cache pricing unless modelled.
- Limits: metrics miss wrong answers. Sampled online evaluation (an LLM judge, for example in Langfuse) is one answer. It costs money per run, so lower the sampling rate, and judge-score alerts are noisy, so use a ticket.
- Honesty about maturity: OpenTelemetry GenAI metrics are in Development, native histograms and the Cloud Run sidecar are Emerging, and no Anthropic source was verified for sampled production evals or user-feedback monitoring.

**A common weak answer**
- "Track tokens and accuracy." No fields, no truncation or turn-limit signals, and no admission of what metrics cannot see.

## 10. "The service is on Cloud Run. Which metrics do you get for free, and what do you add?"

**A strong answer contains**
- Platform metrics with no setup and no charge on fully managed Cloud Run: `request_count` (by `response_code_class`), `request_latencies` (milliseconds, so convert before comparing with a seconds histogram), instance count, CPU and memory utilizations, `max_request_concurrencies` for saturation.
- These know nothing about tokens, cost or turns, so add a sidecar (the managed Prometheus sidecar: port 8080, `/metrics`, 30 s by default) or OpenTelemetry, or log-based metrics. Billing is by samples ingested.
- Limits: sidecar scrapes can fail when CPU is throttled at low volume, so use instance-based billing; the example manifests are `ALPHA`.
- Honest about the gap: the Cloud Monitoring alerting-policy steps were not verified. Push over OTLP needs `--web.enable-otlp-receiver` and a unique `service.instance.id` per instance, and delta versus cumulative temporality needs care.

**A common weak answer**
- "Use Cloud Monitoring" with no detail, or claiming exact alerting-policy steps from memory.
