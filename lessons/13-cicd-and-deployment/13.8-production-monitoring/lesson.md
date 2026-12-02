# 13.8 Production monitoring: dashboards and alerts on error rate, latency and cost

**Outcome:** you can set alerts on error rate, latency and cost for a deployed agent and show one alert firing.

**Maturity:** three labels apply.

- Metrics, dashboards and threshold alerts on error rate, latency and traffic are **Established**. The practice is long-standing and its documentation is stable. ([sre-book](https://sre.google/sre-book/monitoring-distributed-systems/), [prom-practices](https://prometheus.io/docs/practices/alerting/))
- Alerting on model cost and per-request token spend is **Emerging**. The tooling exists, but the Usage and Cost API is labelled legacy in favour of a newer Analytics API, and the `claude_code.*` metrics are Claude Code telemetry, not a general standard for agent services. This label is the content team's judgement from those two facts. ([usage-cost](https://platform.claude.com/docs/en/manage-claude/usage-cost-api), [monitoring](https://code.claude.com/docs/en/monitoring-usage))
- Agent SDK tracing used as a monitoring input is **Experimental** (beta, as topic 9.5 taught).

**Cost and account note:** the example in this lesson uses a stand-in for the agent, so it makes no model call and needs no account. Prometheus runs on your own machine with no account. ([prom-start](https://prometheus.io/docs/prometheus/latest/getting_started/)) Monitoring a hosted deployment from 13.7 may need a cloud account. Any real model call has a small cost.

**Stack note:** this lesson uses Prometheus, a vendor-neutral tool that works on any host and on your laptop. The 13.7 service is hosted on Google Cloud Run, with Docker Compose as the local route. ([13.7 lesson](../13.7-deploy-agent-service/lesson.md)) Section 6 now covers Cloud Run's platform metrics and its managed Prometheus sidecar. The steps for creating an alerting policy in Google Cloud Monitoring were not verified, so they are not taught. No other provider's screens are covered.

**Added 2026-11, deepening:** SLOs and burn-rate alerts, histogram correctness across instances, native histograms, recording rules, cardinality, dead-man expressions, gauges for saturation, Grafana, Cloud Run monitoring, agent-specific signals, online quality checks, Alertmanager routing, inhibition and silences, `promtool` rule tests, and OpenTelemetry push versus scrape. Each added heading is marked "(added 2026-11, deepening)".

Maturity of the added material: SLOs, error budgets, burn-rate alerts, recording rules, `sum by (le)` aggregation, Alertmanager routing and inhibition are **Established**. Prometheus native histograms are **Emerging** (stable since v3.8.0, but the Python client is not on the supported list). The Cloud Run managed Prometheus sidecar is **Emerging** (the docs' example manifests use `launch-stage: ALPHA`). Online LLM-judge sampling is **Emerging** (vendor tooling). OpenTelemetry GenAI metrics are **Experimental** (status Development, names may change).

---

## 1. Why this matters

**In the job description**

- **R8** — "Monitor agents in production, debug failures, and drive continuous improvement." This lesson is the "monitor" part: numbers that are always collected, and alerts that tell a person when those numbers go wrong.
- **P2** — "Experience with evaluation frameworks, LLM observability, and tracing tools." Topic 9.5 covered traces. This lesson covers the metric and alert side of observability.

**In real systems**

In 13.7 you deployed an agent service. Nobody watches a deployed service all day. So the service must report on itself, and something must wake a person when it is unhealthy.

Monitoring answers two questions: what is broken, and why. The "what" is the **symptom**. The "why" is the **cause**. ([sre-book](https://sre.google/sre-book/monitoring-distributed-systems/))

This lesson handles the "what": an alert fires. Topic 13.9 handles the "why": you diagnose the failure from traces and write the runbook entry. Keep your alert rules from this topic. 13.9 and the module lab (Lab 13) use them.

An agent service adds one concern that ordinary web services do not have: every request spends money on model tokens. A bug that makes the agent loop longer shows up as a bill, not as an error. So cost gets its own alert. (Content team's advice.)

---

## 2. Prerequisites

- **13.7 Deploying an agent service.** You have an agent running as a long-lived service, configured through environment variables, with a health check. You know that a bad release can be rolled back.
- **9.5 Observability: structured logs, traces, metrics, and tracing tools.** You know the three signals. A log answers "what happened", a metric answers "how much and how often", and a trace answers "why did this one run behave this way". You know the agent can export telemetry when `CLAUDE_CODE_ENABLE_TELEMETRY=1` is set.

This lesson does not depend on other topics. Two small refreshers cover what it borrows.

- **Token counts.** A Messages API response carries a `usage` object. The docs' examples show `"usage": {"input_tokens": 12, "output_tokens": 6}`. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) When prompt caching is used, the prompt-caching page lists more fields: `cache_creation_input_tokens`, `cache_read_input_tokens`, and a `cache_creation` object with `ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens`. The total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`, and `input_tokens` counts only the tokens after the last cache breakpoint. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **Cost arithmetic.** Prices are listed per million tokens, input and output separately. Cost of one request = input tokens × (input price ÷ 1,000,000) + output tokens × (output price ÷ 1,000,000). Example from the models table: Haiku 5.5 from $0.10 input and from $0.50 output per million. ([models](https://platform.claude.com/docs/en/about-claude/models/overview))

Setup for this topic:

- `pip install prometheus-client` (version 0.26.0, needs Python 3.9 or later). ([pypi](https://pypi.org/project/prometheus-client/))
- The Prometheus server. Download a release, then run `tar xvfz prometheus-*.tar.gz`, `cd prometheus-*`, and `./prometheus --config.file=prometheus.yml`. Its web page is at `http://localhost:9090`. It stores data in `./data`. ([prom-start](https://prometheus.io/docs/prometheus/latest/getting_started/)) Versions checked on 2026-11-25: 3.16.0 latest, 3.13.5 LTS. ([prom-download](https://prometheus.io/download/))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Metric, dashboard, alert

A **metric** is a number about your system that is measured again and again over time. "Requests handled so far" is a metric.

A **dashboard** is a page of graphs of metrics. A person looks at it. It is for understanding.

An **alert** is a rule that watches a metric and notifies a person when a condition holds. Nobody has to be looking. It is for being interrupted.

The difference matters. A dashboard only helps when someone opens it. An alert works at 3 a.m.

### 3.2 The four golden signals, plus cost

Google's site reliability engineering book names four signals to watch on any user-facing system. ([sre-book](https://sre.google/sre-book/monitoring-distributed-systems/))

| Signal | Definition from the book |
|---|---|
| **Latency** | "The time it takes to service a request." |
| **Traffic** | "A measure of how much demand is being placed on your system..." |
| **Errors** | "The rate of requests that fail, either explicitly (e.g., HTTP 500s)" and related failures. |
| **Saturation** | "How "full" your service is." |

For an agent we add a fifth: **cost**, the money spent on model tokens. (Content team's addition.)

This lesson's outcome names three of them: error rate, latency and cost. Traffic appears too, because an error rate is errors divided by traffic.

### 3.3 Symptom and cause

Alert on symptoms, not causes. This is the Prometheus project's own advice: "alert on symptoms rather than causes". ([prom-practices](https://prometheus.io/docs/practices/alerting/))

A symptom is something the user feels: requests fail, or answers are slow. A cause is something inside: one tool timed out, or the model provider is overloaded.

Why symptoms? One symptom can have many causes. If you alert on every cause, you need a rule for each one, and you still miss the cause you did not think of. If you alert on the symptom, you catch all of them. (Content team's reasoning.)

For a service that answers requests, the guidance is specific. ([prom-practices](https://prometheus.io/docs/practices/alerting/))

- "Typically alert on high latency and error rates as high up in the stack as possible." The **stack** is the chain of parts a request passes through. "High up" means close to the user.
- "Only page on latency at one point in a stack."
- "For error rates, page on user-visible errors."

### 3.4 What makes a good alert

A **page** is an alert that interrupts a person right now, for example on their phone.

Three rules for pages. ([sre-book](https://sre.google/sre-book/monitoring-distributed-systems/))

- "Every page should be actionable." If there is nothing to do, it should not page.
- "Every page response should require intelligence." If a script could handle it, write the script.
- Do not alert just because "something seems a bit weird".

Two more from the Prometheus guidance. ([prom-practices](https://prometheus.io/docs/practices/alerting/))

- "Allow for slack in alerting to accommodate small blips". **Slack** means tolerance: one failed request should not wake anyone.
- "avoid having pages where there is nothing to do".

### 3.5 Prometheus and scraping

**Prometheus** is a program that collects metrics and stores them with timestamps. It can also evaluate alert rules.

Prometheus collects by **scraping**: on a fixed interval it sends an HTTP request to each service and reads the current numbers. You list the services under `scrape_configs` as **targets**. `global.scrape_interval` sets how often, for example every 15 seconds. ([prom-start](https://prometheus.io/docs/prometheus/latest/getting_started/))

So your service does not send metrics anywhere. It only publishes a page of numbers. Prometheus comes and reads it.

### 3.6 Counter

A **counter** is a metric that only goes up. Requests handled, errors seen and dollars spent are all counters.

In the Python client you create one with `Counter(name, documentation, ...)` and raise it with `inc(amount=1)`. The amount must not be negative. When the counter is published, a `_total` suffix is added to its name. ([client-counter](https://prometheus.github.io/client_python/instrumenting/counter/))

A raw counter value is not useful by itself. "41,203 requests since start" tells you nothing about now. What you want is how fast it is rising. That is the next idea.

### 3.7 `rate()` and `increase()`

**PromQL** is the query language of Prometheus.

`rate(counter[5m])` gives the average increase per second over the last 5 minutes. The `[5m]` part is the **window**: how far back to look. Use `rate()` only with counters. The docs call it best suited for alerting. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

When a service restarts, its counters start again from zero. This is a **counter reset**. `rate()` deals with resets, as long as you apply `rate()` first and combine series afterwards. Do it the other way round and resets go undetected. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

`increase(counter[1h])` gives the total rise over the window. The docs say it is for human readability. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

### 3.8 Histogram and percentile

Latency is not a counter. Each request has its own duration, and you care about the spread.

An average hides slow requests. If 95 requests take 1 second and 5 take 60 seconds, the average is under 4 seconds, and 5 users waited a minute.

So we use a **percentile**. The 95th percentile, written **p95**, is the value that 95% of requests are at or below. "p95 is 8 seconds" means 1 request in 20 is slower than 8 seconds.

A **histogram** is the metric type that makes percentiles possible. It sorts each observation into **buckets**. A bucket is a counter of "observations at or below this bound". ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/))

A histogram publishes three series. ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/))

- `<name>_bucket{le="<bound>"}` — cumulative counts. `le` means "less than or equal".
- `<name>_sum` — the total of all observed values.
- `<name>_count` — how many observations.

The default buckets run from `.005` to `10.0` seconds, plus `+Inf`. They are tuned for web latency. You can pass your own ascending list with `buckets=[...]`. ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/)) Agent runs take seconds to minutes, so the defaults are too small. (Content team's advice.)

The PromQL function `histogram_quantile(φ, b)` computes a percentile from the buckets. φ is between 0 and 1, so p95 is `0.95`. It estimates the value by interpolating inside the bucket, so the answer is an estimate, not an exact figure. With no observations it returns `NaN` ("not a number"). ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

Two more rules from the same page matter for buckets. "If a quantile is located in the highest bucket, the upper bound of the second highest bucket is returned." So if most runs are slower than your top bucket, p95 stops at a fixed bound and tells you nothing. Also, the highest bucket must have an upper bound of `+Inf`, otherwise `NaN` is returned. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/)) The Python client adds `+Inf` for you, as its default bucket list shows. ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/))

### 3.9 Label

A **label** is a key-value tag on a metric, such as `error_type="rate_limit_error"`. The Python client's labels page says "All metrics can have labels, allowing grouping of related time series". In the client you write `c.labels(method='get', endpoint='/').inc()`. ([client-labels](https://prometheus.github.io/client_python/instrumenting/labels/)) The next sentence is the content team's explanation, not a claim from that page: each distinct combination of label values is its own time series.

A labelled metric has no series when you declare it. A series appears the first time a label set is used. The labels page recommends calling `.labels(...)` on its own, for example `ERRORS.labels(error_type="rate_limit_error")`, which creates that series at 0. ([client-labels](https://prometheus.github.io/client_python/instrumenting/labels/)) Why it matters (content team's reasoning): a ratio rule such as errors divided by requests, over a series that does not exist yet, returns an empty result until the first error. Starting the series at 0 avoids that.

`le` is reserved for histogram buckets. You cannot use it as your own label name. ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/))

Keep the number of distinct label values low. Never label by user ID, prompt text or request ID. (Content team's advice.)

### 3.9a Selecting and combining labelled series

Once a metric has labels, a query often needs to pick some series or merge several. Two pieces of PromQL syntax do this.

**Label matchers** go in curly braces after the metric name. ([promql-basics](https://prometheus.io/docs/prometheus/latest/querying/basics/))

| Matcher | Meaning |
|---|---|
| `=` | exactly equal |
| `!=` | not equal |
| `=~` | matches a regular expression |
| `!~` | does not match a regular expression |

Regular expressions are fully anchored: `env=~"foo"` is treated as `env=~"^foo$"`. The page's examples are `http_requests_total{job="prometheus",group="canary"}` and `http_requests_total{environment=~"staging|testing|development",method!="GET"}`. Adding a duration in square brackets, as in `http_requests_total{job="prometheus"}[5m]`, makes it a range selector. ([promql-basics](https://prometheus.io/docs/prometheus/latest/querying/basics/))

For our counter, `agent_errors_total{error_type="overloaded_error"}` would select only the 529 errors. (The metric name is ours; the syntax is the page's.)

**Aggregation** merges many series into fewer. `sum(v)` adds sample values. The syntax is `<aggr-op> [without|by (<label list>)] ([parameter,] <vector expression>)`, or with the `by` or `without` clause after the brackets. `without` removes the listed labels and keeps the others. `by` "drops labels that are not listed in the `by` clause". The page's example is `sum without (instance) (memory_consumption_bytes)`. ([promql-operators](https://prometheus.io/docs/prometheus/latest/querying/operators/))

So for a labelled error counter:

- `sum(rate(agent_errors_total[2m]))` merges every `error_type` into one total rate.
- `sum by (error_type) (rate(agent_errors_total[2m]))` keeps one line per error type.

Note the order: `rate()` first, `sum()` outside it. That follows the rule in 3.7. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/)) Using these two together in an error-ratio rule is the content team's construction. Test it in the query page.

### 3.10 Alerting rule and its states

An **alerting rule** is a named condition that Prometheus checks on a fixed interval. `evaluation_interval` sets how often, for example every 15 seconds. Rules live in files listed under `rule_files`. ([prom-start](https://prometheus.io/docs/prometheus/latest/getting_started/))

A rule has these fields. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))

| Field | Meaning |
|---|---|
| `alert` | The alert's name. |
| `expr` | The condition, written in PromQL. |
| `for` | Optional. How long the condition must stay true before the alert fires. |
| `keep_firing_for` | Optional. How long to keep firing after the condition last held. |
| `labels` | Extra labels on the alert, for example a severity. |
| `annotations` | Longer text for the person who receives it. |

An alert moves through states. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))

- **Pending**: the condition is true, but not yet for as long as `for` demands.
- **Firing**: the condition has held for the whole `for` period.

Without `for`, an alert becomes active on the first evaluation where the condition holds, and stops on the first evaluation where it does not. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)) So `for` is how you build in slack.

Two timers now stack. The `rate()` window keeps old failures in the answer for about the window's length after they stop. `for` then asks the condition to hold for a further stretch. (Content team's reasoning.) So a short burst of failures can still fire an alert, because the window keeps the condition true long after the burst ended. Worked example in section 5.

### 3.11 Alertmanager

Prometheus decides that an alert is firing. It does not send the email.

"Alerting rules in Prometheus servers send alerts to an Alertmanager." The **Alertmanager** is a separate program that "manages those alerts, including silencing, inhibition, aggregation" and sends notifications "via methods such as email, on-call notification systems, and chat platforms." ([am-overview](https://prometheus.io/docs/alerting/latest/overview/))

For this lesson's outcome the Alertmanager is optional. A rule shows as pending or firing inside Prometheus itself. The Alertmanager only adds routing, grouping, silencing and notification. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/), [am-overview](https://prometheus.io/docs/alerting/latest/overview/))

### 3.12 SLI, SLO, error budget and burn rate (added 2026-11, deepening)

So far a rule says "error ratio above 0.1". Where does 0.1 come from? Often a guess. The SRE Workbook gives a method that starts from a promise to users. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))

- **SLI** (service level indicator): a measured ratio of good events to total events. The page has no formal definition, but it recommends "using SLIs that capture the ratio of good events to total events." For an agent, one choice is: good = HTTP 2xx and the run ended with `ResultMessage.subtype == "success"` and latency under a threshold. (The agent definition is the content team's choice. The `subtype` values are in section 6.)
- **SLO** (service level objective): a target for the SLI. The page says an SLO measures "the reliability of your platform, as experienced by your customers." Example: 99.9% of requests are good.
- **Error budget**: "The error budget gives the number of allowed bad events." The fraction is `1 - SLO`. For 99.9% that is `0.001`.
- **Burn rate**: "how fast, relative to the SLO, the service consumes the error budget." A burn rate of 1 uses exactly the full budget by the end of the SLO window. A burn rate of 14.4 uses it 14.4 times faster.

The alert threshold is `burn rate * (1 - SLO)`. For a burn rate of 14.4 and a 99.9% SLO that is `14.4*0.001`, which is an error ratio of 0.0144. (Arithmetic on the page's formula. The 0.0144 reading is ours.)

**Why two windows.** An alert that looks at one long window, say 1 hour, keeps firing long after the problem ends. The page defines **reset time** as "How long alerts fire after an issue is resolved". A single 1-hour-window alert has a 58-minute reset time, which the page calls "still too long". So the page adds a short window and requires both to be true. It says to "make the short window 1/12 the duration of the long window." With the short window, the alert ceases about five minutes after the errors stop. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))

The page's recommended parameters for a 99.9% SLO (its Table 5-8):

| Severity | Long window | Short window | Burn rate | Budget consumed |
|---|---|---|---|---|
| Page | 1 hour | 5 minutes | 14.4 | 2% |
| Page | 6 hours | 30 minutes | 6 | 5% |
| Ticket | 3 days | 6 hours | 1 | 10% |

A check on the table: 14.4 times 1 hour is 14.4 hours of budget burn. If that is 2% of the budget, the SLO window is 720 hours, which is 30 days. The same check gives 6 x 6 h = 36 h = 5%, and 1 x 72 h = 10%. The page states this window itself: "With an SLO of 99.9% over a time window of 30 days, a constant 0.1% error rate uses exactly all of the error budget." So the arithmetic agrees with the source. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))

**Low-traffic services (added 2026-11, deepening).** A ratio alert on a service with few requests is jumpy. The same page lists four options, under these headings. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))

- **Generating Artificial Traffic.** "A system can synthesize user activity to check for potential errors and high-latency requests." The page warns it can hide issues that affect only real users.
- **Combining Services.** "Combining their requests into a single higher-level group can detect significant events more precisely." It works best when the services share a failure domain, such as a database.
- **Making Service and Infrastructure Changes.** Reduce the user impact of a single failed request. The page's text covers requiring more requests before a failure counts, or lowering the impact of one failure, for example with client retries (exponential backoff and jitter) or fallback paths that capture requests for later execution.
- **Lowering the SLO or Increasing the Window.** A lower SLO (for example 99.9% to 99%) or a longer alerting window pages engineers only for larger sustained outages. The page says lowering the SLO "involves a product decision".

The minimum-traffic guard in Part 4 is the content team's own idea. It is not on that page.

Content team's advice. A 99.9% target is the page's worked example. An LLM agent should probably use a looser target, because the provider's own 529 errors count against you. With a 99% target the budget fraction is `0.01` and the 14.4 threshold becomes `14.4*0.01`. Teach yourself one tier first (1 hour and 5 minutes), then add the others.

### 3.13 Histograms across many instances, and native histograms (added 2026-11, deepening)

A deployed service often runs as several copies (**instances**). Each copy has its own histogram. A single p95 for the service must be computed from all copies together.

- **Wrong:** averaging per-instance quantiles. The Prometheus histogram page marks `avg(http_request_duration_seconds{quantile="0.95"}) // BAD!` for summaries. A **summary** is the other client metric type that exposes pre-computed quantiles. You cannot average quantiles.
- **Right:** add the bucket counters first, then take the quantile. The page marks this GOOD: `histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))`. ([prom-histograms](https://prometheus.io/docs/practices/histograms/))

The functions page explains why `le` must be in the `by` clause: "Since the `le` label is required by `histogram_quantile()` to deal with classic histograms, it has to be included in the `by` clause." Its per-job form is `histogram_quantile(0.9, sum by (job, le) (rate(http_request_duration_seconds_bucket[10m])))`. Put `sum()` around `rate()`. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

So the lesson's own latency rule, `histogram_quantile(0.95, rate(agent_request_duration_seconds_bucket[2m]))`, is correct for one instance. With several instances it should be `histogram_quantile(0.95, sum by (le) (rate(agent_request_duration_seconds_bucket[2m])))`. The metric name is ours. The form is the page's.

**Error control.** With a summary you control the error "in the dimension of φ" but cannot aggregate across instances. With a histogram you control the error "in the dimension of the observed value" through the bucket layout. ([prom-histograms](https://prometheus.io/docs/practices/histograms/))

**Native histograms.** A **native histogram** carries the whole histogram in one sample, with dynamic, sparse, exponential buckets, instead of one series per bucket. The histogram page says: "If you can, use native histograms and prefer them over both classic histograms and summaries." ([prom-histograms](https://prometheus.io/docs/practices/histograms/)) Facts from the native-histogram spec page ([native-hist](https://prometheus.io/docs/specs/native_histograms/)):

- "Starting with v3.8.0, native histograms are supported as a stable feature."
- Scraping needs `scrape_native_histograms` set explicitly. From v3.9 the old flag `--enable-feature=native-histograms` does nothing. Remote write needs `send_native_histograms`. "From v4 on" both default to true.
- The query drops `_bucket` and `le`: `histogram_quantile(0.9, sum by (job) (rate(http_request_duration_seconds[10m])))`. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))
- **Python gap.** As of that page's 2026-06-15 text, the official libraries that support native histograms are Go, Java and Rust. The Python client is not on that list. So this lesson's Python service exposes classic histograms, and we do not build on native ones. (The page was read only to character 100000 of 155683, so the Python gap is inferred from the three listed libraries.)

### 3.14 Recording rules, cardinality and naming (added 2026-11, deepening)

A **recording rule** precomputes an expression and stores the result as a new series. The docs say recording rules "allow you to precompute frequently needed or computationally expensive expressions." ([recording-rules](https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/))

The file shape from the page:

```yaml
groups:
  - name: example
    rules:
    - record: code:prometheus_http_requests_total:sum
      expr: sum by (code) (prometheus_http_requests_total)
```

`record` is the new series name and must be a valid metric name. A group's `interval` defaults to `global.evaluation_interval`. Rules in a group run one after another with the same evaluation time. Rule files reload at runtime when Prometheus gets `SIGHUP`, and only if all rule files are well-formed. You can check a file without a server: `promtool check rules /path/to/example.rules.yml` (exit 0 valid, 1 error). The page does not mention a `/-/reload` endpoint. ([recording-rules](https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/))

Recording rules matter for burn-rate alerts. The page's rule uses windows of 5 minutes, 30 minutes, 1 hour and 6 hours. Recording each ratio once is cheaper than recomputing it inside every alert. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/)) The PromQL functions page says recording rules should use `rate`, not `increase`. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

**Cardinality** is the number of distinct series. The naming page says: "Do not use labels to store dimensions with high cardinality (many different label values)" and "every unique combination of key-value label pairs represents a new time series, which can dramatically increase the amount of data stored." This confirms the earlier claim about label combinations. ([prom-naming](https://prometheus.io/docs/practices/naming/)) The next subsection shows how to measure and limit it.

**Naming rules** from the same page: use base units (seconds, bytes, not milliseconds), put a unit suffix in plural form, an accumulating counter has `total` as a suffix, and a metric must refer to a single unit. That is why our cost counter is `cost_usd_total` and our histogram is `request_duration_seconds`.

### 3.14a Measuring and limiting cardinality (added 2026-11, deepening)

**A worked example of the failure.** Suppose someone adds a `user_id` label to the latency histogram from Part 1. A histogram publishes one `_bucket` series per bound, plus `_sum` and `_count`. ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/)) Our bucket list has 9 bounds plus `+Inf`, so that is 10 bucket series, plus 2, which is 12 series for each label value. With 1,000 users the histogram is 12,000 series, where it was 12 before. With 100,000 users it is 1,200,000. Each new user adds a new set of series, so the number never stops growing. (The count of 12 is our arithmetic on the page's three series types. The growth rule is the naming page's: every unique label combination is a new series.) ([prom-naming](https://prometheus.io/docs/practices/naming/))

**Measure it.** Prometheus records automatic series on every scrape: `scrape_samples_scraped`, `scrape_samples_post_metric_relabeling` and `scrape_series_added`, next to `up`. ([jobs-instances](https://prometheus.io/docs/concepts/jobs_instances/)) The page opened lists these names. What each one counts was not read in detail, so go by the names and check them in the query page:

```text
scrape_samples_scraped{job="agent"}    # by its name: samples scraped from the target
scrape_series_added{job="agent"}       # by its name: series added by the scrape
```

Plot both. A healthy service shows a flat line. After a label with unbounded values is added, `scrape_samples_scraped` climbs. (Reading by name. Our expectation, to confirm in the lab.)

**Limit it.** The `scrape_config` section has these settings. All default to `0`, which means no limit. ([prom-config](https://prometheus.io/docs/prometheus/latest/configuration/configuration/))

| Setting | What it limits | When exceeded |
|---|---|---|
| `sample_limit` | "Per-scrape limit on the number of scraped samples that will be accepted." | "the entire scrape will be treated as failed." |
| `label_limit` | Labels per sample | Same wording: the entire scrape is treated as failed |
| `label_name_length_limit`, `label_value_length_limit` | Length in bytes | Same wording |
| `target_limit` | Number of targets | "Prometheus will mark the targets as failed without scraping them." |

Example, a learning prototype. Add `sample_limit` to the scrape job from Part 2:

```yaml
scrape_configs:
  - job_name: agent
    sample_limit: 5000     # placeholder: read scrape_samples_scraped first, then set well above it
    static_configs:
      - targets: ['localhost:8000']
```

Not run by the content team — you will run and verify it in the lab.

Read the failure mode carefully. A limit does not drop the extra series. It fails the whole scrape. Every metric from that target is lost until the series count falls. And `up` is `0` "if the scrape failed" ([jobs-instances](https://prometheus.io/docs/concepts/jobs_instances/)), so by the page's wording `AgentTargetDown` would fire although the service is healthy. (Joining the two pages is our reasoning. Test it by setting a very low `sample_limit` in the lab.) So set the limit well above normal, and alert on `scrape_samples_scraped` approaching it, so you learn about growth before the scrape fails.

The configuration page has `metric_relabel_configs` ("List of metric relabel configurations."), which can change series after the scrape. The part of the page that was read has no `action: drop` example. So this lesson does not teach dropping series by relabelling, and the permanent fix stays at the source: remove the unbounded label from the code and put per-request detail in traces. ([prom-config](https://prometheus.io/docs/prometheus/latest/configuration/configuration/))

### 3.15 Telling "dead" from "quiet": `up` and `absent()` (added 2026-11, deepening)

Prometheus records `up` on every scrape, with labels `job` and `instance`. Its value is `1` "if the instance is healthy, i.e. reachable, or `0` if the scrape failed." It also records `scrape_duration_seconds`, `scrape_samples_scraped`, `scrape_samples_post_metric_relabeling` and `scrape_series_added`. ([jobs-instances](https://prometheus.io/docs/concepts/jobs_instances/))

The alerting-rules page has its own example: "# Alert for any instance that is unreachable for >5 minutes." with `expr: up == 0`. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))

`absent(v)` returns an empty vector if `v` has elements, and a one-element vector with value 1 if it has none. Page examples: `absent(nonexistent{job="myjob"})` gives `{job="myjob"}`. `absent(sum(nonexistent{job="myjob"}))` gives `{}`, with no labels because the aggregation drops them. `absent_over_time(v[1h])` is the range form. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

**Why you need both.** `up == 0` fires only when a target exists and its scrape fails. If the target vanishes from `scrape_configs`, there is no `up` series, and `up == 0` returns nothing. `absent(up{job="agent"})` covers that case. (This pairing combines the three facts above. The pages do not state it as a pair.) Add a third check for a service that is alive but idle: an alert on a zero request rate or on `absent` of the request counter. (Content team's advice.)

### 3.16 Gauge and saturation (added 2026-11, deepening)

A **gauge** is a metric that can go up and down, such as "requests in progress right now". In the Python client: `Gauge(name, documentation, labelnames=(), namespace='', subsystem='', unit='', registry=REGISTRY, multiprocess_mode='all')`. Methods: `set(value)`, `inc(amount=1)`, `dec(amount=1)`, `set_function(f)`, and `track_inprogress()`, which adds one on entry and takes one off on exit, as a decorator or a context manager. ([client-gauge](https://prometheus.github.io/client_python/instrumenting/gauge/))

An in-progress gauge is a saturation signal for an agent: if it sits near the number of runs your service can handle at once, new requests will queue or fail.

### 3.17 Routing, grouping, inhibition and silences (added 2026-11, deepening)

Definitions from the Alertmanager page ([am-overview-page](https://prometheus.io/docs/alerting/latest/alertmanager/)):

- **Grouping** "categorizes alerts of similar nature into a single notification."
- **Inhibition** is "suppressing notifications for certain alerts if certain other alerts are already firing."
- **Silences** "mute alerts for a given time" and "are configured in the web interface of the Alertmanager." More in 3.17a.
- Alertmanager supports high-availability clustering. Prometheus should point to a list of all Alertmanagers rather than load balancing across them.

Route fields from the configuration page ([am-config](https://prometheus.io/docs/alerting/latest/configuration/)):

| Field | Meaning |
|---|---|
| `receiver` | Who gets the notification. |
| `group_by` | Labels that define a group. The special value `...` disables aggregation. |
| `matchers` | Which alerts this route takes. Operators `=`, `!=`, `=~`, `!~`. `match` and `match_re` are deprecated. |
| `continue` | Default false. True keeps checking later sibling routes. |
| `routes` | Child routes. They form a tree. |
| `group_wait`, `group_interval`, `repeat_interval` | 30s, 5m, 4h by default. |
| `mute_time_intervals`, `active_time_intervals` | Not inherited from the parent route. |

Inhibition rules (`inhibit_rules`) have `source_matchers`, `target_matchers` and `equal`. "An alert matching the target matchers is muted while an alert matching the source matchers exists", provided the `equal` labels carry the same values on both. A missing label and an empty label count as the same. If none of the `equal` labels are present, the rule still applies. The page also covers an alert that matches both the source and the target side of a rule: "To prevent an alert from inhibiting itself, an alert that matches both the target and the source side of a rule cannot be inhibited by alerts for which the same is true (including itself). However, we recommend to choose target and source matchers in a way that alerts never match both sides." So matching both sides is a recommendation to avoid, not a ban. The documented special case stops such an alert from inhibiting itself, but it is harder to reason about. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))

### 3.17a Silences versus inhibition and mute intervals (added 2026-11, deepening)

Three mechanisms can stop a notification. They are easy to mix up.

| Mechanism | Where it is set | What triggers it | Source |
|---|---|---|---|
| **Inhibition** | `inhibit_rules` in the config file | Another alert (the source) is firing and the `equal` labels match | [am-config](https://prometheus.io/docs/alerting/latest/configuration/) |
| **`mute_time_intervals`** | A route field in the config file. Not inherited from the parent route | A time interval (the page lists the field name; how intervals are defined was not read, so it is not taught here) | [am-config](https://prometheus.io/docs/alerting/latest/configuration/) |
| **Silence** | The Alertmanager web interface, at run time | A person decides to "mute alerts for a given time" | [am-overview-page](https://prometheus.io/docs/alerting/latest/alertmanager/) |

So inhibition and intervals are written ahead of time in the config. A silence is a decision made by a person during an incident, for example during planned maintenance.

What the sources confirm about silences:

- A silence "mute[s] alerts for a given time" and is "configured in the web interface of the Alertmanager". ([am-overview-page](https://prometheus.io/docs/alerting/latest/alertmanager/))
- The command line tool `amtool` can make one. The README example is `amtool silence add alertname=Test_Alert`. The text `alertname=Test_Alert` looks like a label matcher, which suggests a silence picks alerts by label. ([alertmanager-readme](https://github.com/prometheus/alertmanager)) (The "looks like a matcher" reading is ours.)
- With several Alertmanagers in a cluster, Prometheus should point to all of them. ([am-overview-page](https://prometheus.io/docs/alerting/latest/alertmanager/))

**What could not be verified.** The pages opened for this lesson do not list the silence form's fields, the matcher syntax inside a silence, the start and end times, the creator and comment fields, what happens at expiry, or any `amtool` flags beyond the one example. Do not rely on this lesson for those. Open the web interface at `http://localhost:9093/` (the default port, see Part 6a) and read the form yourself.

A worked silence, as advice rather than documented fact:

1. `AgentHighErrorRatio` is firing during a planned load test.
2. Create a silence that matches `alertname="AgentHighErrorRatio"`. Our adaptation of the README pattern: `amtool silence add alertname=AgentHighErrorRatio`.
3. Give it a short end time, such as one hour. Record who made it and why. (Content team's advice: time-box silences and record who set them.)
4. Expect the notification to stop. The alert itself stays firing in Prometheus, because Prometheus decides firing and the Alertmanager decides notification. (Our reading of the two roles in the overview page. Check it by querying `ALERTS` while the silence is active.)
5. After the end time the silence no longer applies. If the alert is still firing, expect notifications again. (Our reading of "for a given time". Confirm it in the lab.)

### 3.18 Push versus scrape, and exemplars (added 2026-11, deepening)

So far Prometheus **pulls** (scrapes). OpenTelemetry, which 9.5 introduced, usually **pushes**: the app sends metrics to a receiver. Prometheus can accept pushes too. ([prom-otel](https://prometheus.io/docs/guides/opentelemetry/))

- The OTLP receiver is off by default. Turn it on with `--web.enable-otlp-receiver`. It serves `/api/v1/otlp/v1/metrics`.
- Sender variables from the guide: `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT=http://localhost:9090/api/v1/otlp` (the `/v1/metrics` suffix is appended), `OTEL_TRACES_EXPORTER=none`, `OTEL_LOGS_EXPORTER=none`, `OTEL_METRIC_EXPORT_INTERVAL` (default 60 s), `OTEL_SERVICE_NAME`, and `OTEL_RESOURCE_ATTRIBUTES=service.instance.id=...`, unique for each instance.
- Names: the setting `otlp.translation_strategy` defaults to `UnderscoreEscapingWithSuffixes`. Dots become underscores and type and unit suffixes are added. Other values are `UnderscoreEscapingWithoutSuffixes`, `NoUTF8EscapingWithSuffixes` and `NoTranslation`. Resource attributes become labels on `target_info`. `job` and `instance` come from `service.name` and `service.instance.id`.
- Temporality: Prometheus uses cumulative temporality by default. Delta support is experimental, behind the feature flag `otlp-deltatocumulative`. The Claude Code metrics default to `delta` temporality. ([monitoring](https://code.claude.com/docs/en/monitoring-usage)) Whether Claude Code's own Prometheus exporter converts between the two was not stated in the parts of the page that were read, so check it before you alert on those metrics.

**Exemplars.** "Exemplars are references to data outside of the MetricSet." Enable storage with `--enable-feature=exemplar-storage`. The page says OpenMetrics "introduces the ability for scrape targets to add exemplars to certain metrics" but does not state that OpenMetrics is required. The Python `Counter.inc(amount=1, exemplar=None)` accepts an exemplar. ([feature-flags](https://prometheus.io/docs/prometheus/latest/feature_flags/), [client-counter](https://prometheus.github.io/client_python/instrumenting/counter/)) A working exemplar example, and the Grafana steps to link an exemplar to a trace, were not verified. The idea is a link from a metric spike to one trace, which would help 13.9.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart LR
    U[Users] --> A[Agent service<br/>counters + histogram<br/>metrics page on port 8000]
    A -- "model calls" --> M[Claude API]
    P[Prometheus<br/>port 9090] -- "scrape every 15 s" --> A
    P -- "evaluate rules every 15 s" --> R[Alert rules<br/>error ratio, p95 latency, cost]
    R -- "pending, then firing" --> P
    P -. "optional" .-> AM[Alertmanager<br/>group, silence, route]
    AM -. "email, chat, on-call" .-> H[Person on call]
    P --> D[Queries and graphs<br/>for a person to read]
```

### The life of one alert

```text
time  ------------------------------------------------------------------>
fault starts   condition true      "for" satisfied      fault fixed
     |              |                     |                  |
     |  inactive    |      PENDING        |     FIRING       |  inactive
     |              |<----- for: 1m ----->|                  |
```

### What happens inside, step by step

1. **A request arrives at the agent service.** The code raises the request counter by one. ([client-counter](https://prometheus.github.io/client_python/instrumenting/counter/))
2. **The code times the agent run.** When the run ends, the duration is recorded in the histogram. The bucket counters at or above that duration go up, and so do `_sum` and `_count`. ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/))
3. **If the run failed, the error counter goes up.** If it succeeded, the code works out the dollar cost from the token counts and adds it to the cost counter. (The cost counter design is the content team's advice.)
4. **The service publishes the current numbers over HTTP.** `start_http_server(8000)` runs a small HTTP server in a background thread for this. ([client-http](https://prometheus.github.io/client_python/exporting/http/))
5. **Prometheus scrapes the target** on its `scrape_interval` and stores each number with a timestamp. ([prom-start](https://prometheus.io/docs/prometheus/latest/getting_started/))
6. **Prometheus evaluates every rule** on its `evaluation_interval`. It computes each rule's `expr`. ([prom-start](https://prometheus.io/docs/prometheus/latest/getting_started/))
7. **If an `expr` is true, the alert becomes pending.** Prometheus starts waiting for the `for` period. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))
8. **If the condition holds for the whole `for` period, the alert is firing.** If the condition stops holding first, the alert goes away and nobody is disturbed. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))
9. **Prometheus records the state as a series of its own.** For pending and firing alerts it stores `ALERTS{alertname="<alert name>", alertstate="<pending or firing>", ...}` with the value `1` while active. You can query `ALERTS` to see what is firing. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))
10. **If an Alertmanager is configured, Prometheus sends the alert to it.** The Alertmanager groups alerts and waits before notifying. Its defaults are `group_wait` 30 seconds before the first notification for a new group, `group_interval` 5 minutes before further notifications for that group, and `repeat_interval` 4 hours before repeating the last one. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))
11. **A person is notified** by email, chat or an on-call system. ([am-overview](https://prometheus.io/docs/alerting/latest/overview/))
12. **The fault is fixed and the condition stops holding.** The alert stops, either at the next evaluation or after `keep_firing_for` if you set it. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))

### Where delay comes from

An alert is never instant. Add up: the scrape interval, the `rate()` window filling with bad data, the evaluation interval, the `for` period, and the Alertmanager's `group_wait`. (This sum is the content team's reasoning from the fields above.) The `rate()` window also keeps failures in the result after they stop, so it extends the time the condition holds. It stacks with `for`. (Content team's reasoning.) Shorter values mean faster alerts and more false alarms. Longer values mean calmer alerts and slower ones. That is the central trade-off of this topic.

### Inside a burn-rate alert (added 2026-11, deepening)

```mermaid
flowchart LR
    C[Counters:<br/>requests, errors] --> RR[Recording rules<br/>error ratio over 5m, 30m, 1h, 6h]
    RR --> T1{1h ratio > 14.4*0.001<br/>AND 5m ratio > 14.4*0.001}
    RR --> T2{6h ratio > 6*0.001<br/>AND 30m ratio > 6*0.001}
    T1 --> OR((OR))
    T2 --> OR
    OR --> A[Alert: severity page]
```

1. **Recording rules compute the error ratio** once per window and store it as a series. ([recording-rules](https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/))
2. **Each tier ANDs a long and a short window.** The long window shows the burn is large. The short window shows it is still happening. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))
3. **The tiers are ORed.** A fast, hot burn and a slower, cooler burn can each page. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))
4. **Each side compares to `burn_rate * error_budget_fraction`.** ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))
5. **When errors stop, the short window clears first.** The alert ends about five minutes later, not 58. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))

### Inside Alertmanager routing (added 2026-11, deepening)

```mermaid
flowchart TD
    P[Prometheus alert<br/>labels: alertname, severity, job] --> R{Root route<br/>receiver: default<br/>group_by: alertname}
    R -- "matchers: severity=~page|critical" --> PG[Child route<br/>receiver: pager]
    R -- "no child matches" --> DF[receiver: default]
    I[Inhibit rule:<br/>AgentTargetDown mutes severity=page<br/>when job is equal] -. "suppresses" .-> PG
    PG --> W[Webhook POST]
    DF --> W
```

1. **An alert arrives** with its labels. ([am-overview](https://prometheus.io/docs/alerting/latest/overview/))
2. **The route tree is searched** from the root. A child route whose `matchers` fit takes the alert. With `continue: true` later siblings are checked too. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))
3. **Inhibition is checked.** If a source alert is firing and the `equal` labels match, the target alert is muted. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))
4. **The alert joins a group** defined by `group_by`. The first notification waits `group_wait`. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))
5. **The receiver sends the notification.** A webhook receiver POSTs JSON. Later changes to the group wait `group_interval`. An unchanged alert repeats after `repeat_interval`. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))
6. **A silence mutes it for a set time**, set in the Alertmanager web interface. ([am-overview-page](https://prometheus.io/docs/alerting/latest/alertmanager/)) A silence is a separate mechanism from routes and inhibition. See 3.17a for how it differs and what could not be verified.

### Push and scrape side by side (added 2026-11, deepening)

```text
Scrape: Prometheus --HTTP GET /metrics--> service          (service only publishes)
Push:   service --OTLP over HTTP--> Prometheus :9090/api/v1/otlp/v1/metrics
        (receiver off unless --web.enable-otlp-receiver; each instance needs a unique service.instance.id)
```

---

## 5. Small working example

Three short files. The agent is replaced by a stand-in function, so the example costs nothing and you can break it on purpose.

### Part 1 — the instrumented service (learning prototype)

Save as `agent_service.py`.

```python
import os, random, time
from prometheus_client import Counter, Histogram, start_http_server

REQUESTS = Counter('requests_total', 'Agent requests handled', namespace='agent')
ERRORS = Counter('errors_total', 'Agent requests that failed', namespace='agent')
COST = Counter('cost_usd_total', 'Estimated model spend in USD', namespace='agent')
LATENCY = Histogram('request_duration_seconds', 'Agent request latency',
                    namespace='agent', buckets=[.5, 1, 2, 5, 10, 20, 30, 60, 120])

# Claude Haiku 5.5 list price "from" $0.10 input / $0.50 output per million tokens.
PRICE_IN, PRICE_OUT = 0.10 / 1_000_000, 0.50 / 1_000_000

def fake_agent_run():
    """Stand-in for the real agent. Returns (input_tokens, output_tokens)."""
    if os.path.exists('FAULT_ERROR'):       # planted fault 1: every run fails
        raise RuntimeError('planted failure')
    if os.path.exists('FAULT_SLOW'):        # planted fault 2: every run is slow
        time.sleep(8)
    else:
        time.sleep(random.uniform(0.2, 1.0))
    return 1200, 300

def handle_request():
    REQUESTS.inc()
    with LATENCY.time():
        try:
            tokens_in, tokens_out = fake_agent_run()
        except Exception:
            ERRORS.inc()
            return
    COST.inc(tokens_in * PRICE_IN + tokens_out * PRICE_OUT)

if __name__ == '__main__':
    start_http_server(8000)  # exposes metrics at http://localhost:8000/metrics
    while True:              # stand-in for real traffic: about one request a second
        handle_request()
        time.sleep(1)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the Counter and Histogram reference samples. ([client-counter](https://prometheus.github.io/client_python/instrumenting/counter/), [client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/)) What we changed: the namespace is `agent` instead of `myapp`; the metrics have no labels; the buckets are our own; and the stand-in agent, the two fault files, the cost counter and the traffic loop are the content team's additions. The docs samples use `count_exceptions()`; we use a plain `try` / `except` so the failure is counted and the loop keeps running.

**What each important part does**

- `Counter('requests_total', ..., namespace='agent')` creates the traffic counter. The namespace is put in front of the name, so the published series is `agent_requests_total`. The reference sample shows the same pattern producing `myapp_requests_total`. ([client-counter](https://prometheus.github.io/client_python/instrumenting/counter/))
- `ERRORS` and `COST` are also counters. They publish as `agent_errors_total` and `agent_cost_usd_total`.
- `Histogram(..., buckets=[.5, 1, 2, 5, 10, 20, 30, 60, 120])` replaces the default buckets, which stop at 10 seconds. The list must be ascending. It publishes `agent_request_duration_seconds_bucket`, `_sum` and `_count`. ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/)) Our list reaches 120 seconds because agent runs are slow. If every run is slower than the top bucket, p95 pins at the top and tells you nothing. (Content team's advice.)
- `PRICE_IN` and `PRICE_OUT` turn the listed price per million tokens into a price per token. The figures are from the models overview table: Haiku 5.5 from $0.10 input and from $0.50 output. Check the pricing page before you hard-code a price. ([models](https://platform.claude.com/docs/en/about-claude/models/overview))
- `fake_agent_run` stands in for the agent. It returns fixed token counts. Two files act as switches. If a file named `FAULT_ERROR` exists, every run fails. If `FAULT_SLOW` exists, every run takes 8 seconds. Creating and deleting a file lets you break and repair the service without restarting it. (Content team's design.)
- `REQUESTS.inc()` counts the request before anything can go wrong. Every request is counted, failed or not, so the error ratio has the right bottom number.
- `with LATENCY.time():` times the block in seconds and records the result when the block ends. ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/)) The `return` inside it leaves the block normally, so failed runs are timed too.
- `ERRORS.inc()` counts a failure. `COST.inc(...)` adds this request's dollar cost. `inc` accepts any non-negative amount, not only 1. ([client-counter](https://prometheus.github.io/client_python/instrumenting/counter/))
- `start_http_server(8000)` starts the metrics page in a daemon thread, so the main loop carries on. ([client-http](https://prometheus.github.io/client_python/exporting/http/))

**What to look for:** open `http://localhost:8000/metrics` and find the series named above. The counter page's sample comment gives the `/metrics` address. The HTTP page says to visit `http://localhost:8000/`. Try both. ([client-counter](https://prometheus.github.io/client_python/instrumenting/counter/), [client-http](https://prometheus.github.io/client_python/exporting/http/))

**What this prototype does not do**

- It calls no model. In a real service the token counts come from the API response. See the bridge at the end of this section.
- It has no `error_type` label. See section 6.
- A real service handles requests from users. It does not generate its own traffic in a loop.

### Part 2 — the Prometheus configuration (learning prototype)

Save as `prometheus.yml`, in the folder you start Prometheus from.

```yaml
global:
  scrape_interval: 15s      # read every target's metrics every 15 seconds
  evaluation_interval: 15s  # evaluate rules every 15 seconds

rule_files:
  - agent_alerts.yml

scrape_configs:
  - job_name: agent
    static_configs:
      - targets: ['localhost:8000']
```

Not run by the content team — you will run and verify it in the lab.

Built from the field names in the getting-started guide. ([prom-start](https://prometheus.io/docs/prometheus/latest/getting_started/)) The job name, the target and the rule file name are ours. The exact layout was assembled by the content team from those field names, so check it against the guide's own sample in the lab.

**What each important part does**

- `scrape_interval` is how often Prometheus reads the service's metrics page.
- `evaluation_interval` is how often it checks the alert rules.
- `rule_files` names the file in Part 3.
- `scrape_configs` lists what to scrape. `job_name` is a name for this group of targets. `targets` holds the address of the metrics server from Part 1.

Start it with `./prometheus --config.file=prometheus.yml` and open `http://localhost:9090`. ([prom-start](https://prometheus.io/docs/prometheus/latest/getting_started/))

### Part 3 — the three alert rules (learning prototype)

Save as `agent_alerts.yml`, next to `prometheus.yml`.

```yaml
groups:
- name: agent
  rules:
  - alert: AgentHighErrorRatio
    expr: rate(agent_errors_total[2m]) / rate(agent_requests_total[2m]) > 0.1
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "Agent error ratio is {{ $value }} (limit 0.1)"
      first_check: "Was there a release? Then read failed traces (topic 13.9)."
  - alert: AgentSlowP95
    expr: histogram_quantile(0.95, rate(agent_request_duration_seconds_bucket[2m])) > 5
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "Agent p95 latency is {{ $value }} seconds (limit 5)"
      first_check: "Compare span durations in a slow trace to find the slow step."
  - alert: AgentCostOverBudget
    expr: increase(agent_cost_usd_total[1h]) > 2
    labels:
      severity: ticket
    annotations:
      summary: "Agent spent {{ $value }} USD in the last hour (budget 2)"
      first_check: "Has traffic risen, or has cost per request risen?"
```

Not run by the content team — you will run and verify it in the lab.

The structure and field names are from the alerting-rules page. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)) The three rules, their names, thresholds and annotation text are the content team's. The brief's own sample rule is illustrative and uses a made-up expression, so these expressions replace it.

**What each important part does**

- `groups`, `name` and `rules` are the outer shape of a rule file. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))
- **Error rule.** `rate(agent_errors_total[2m])` is failures per second. `rate(agent_requests_total[2m])` is requests per second. One divided by the other is the share of requests that failed. `> 0.1` means more than 10%. We use a ratio, not a raw count, so that a rise in traffic alone does not trigger it. (Content team's advice.) Dividing one `rate()` by another is the content team's construction; the brief holds no docs example of it. Test the expression in the Prometheus query page before you trust the rule.
- **Latency rule.** This has the same form as the docs example `histogram_quantile(0.9, rate(http_request_duration_seconds_bucket[10m]))`, with `0.95` for p95 and our metric name. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/)) `> 5` means p95 is above 5 seconds.
- **Cost rule.** `increase(agent_cost_usd_total[1h])` is the dollars spent in the last hour. The stand-in spends $0.00027 per request (1200 × $0.0000001 plus 300 × $0.0000005). At under one request per second, that is well below $2 an hour, so this rule stays quiet in normal running. Note that the docs prefer `rate()` for alerting and describe `increase()` as for human readability. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/)) The team chose `increase()` here because "dollars in the last hour" compares directly with a budget.
- `for: 1m` is the slack. The condition must hold for a full minute. A single blip does not fire. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/), [prom-practices](https://prometheus.io/docs/practices/alerting/))
- The cost rule has no `for`. Its one-hour window already smooths out blips. (Content team's choice.)
- `labels: severity:` tags the alert. `page` appears in the docs' example. `ticket` is the content team's choice, not from the page. A router such as the Alertmanager can use the label to decide who is told and how. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))
- `{{ $value }}` is a template. Prometheus replaces it with the number the expression produced. `{{ $labels.<labelname> }}` inserts a label value in the same way. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))
- `first_check` is an annotation we invented. Annotation names are yours to choose. It names the first thing to look at, and it feeds the runbook you write in 13.9. (Content team's advice.)

**These numbers are lesson values, not production values.** A 2-minute window and `for: 1m` make the alert fire quickly so that you can watch it. In production you would use longer values, such as the 5 and 10 minutes in the docs' own sample rule, to avoid false alarms. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))

### Showing one alert firing

The method is the content team's. The pieces it relies on are documented.

1. Start `agent_service.py`, then Prometheus. Let them run for a few minutes with no fault.
2. Plant the fault: create an empty file named `FAULT_ERROR` in the folder where the service runs.
3. Open the Prometheus web page and find its alerts view. `AgentHighErrorRatio` should show as **pending** first.
4. Wait for the `for` period. It should change to **firing**. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))
5. In the query box, run `ALERTS`. You should see a series with `alertname="AgentHighErrorRatio"`, `alertstate="firing"` and the value `1`. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/))
6. Remove the fault: delete `FAULT_ERROR`. Watch the alert stop. An alert you have not seen resolve is only half tested.

The alert does not stop at once. The `rate(...[2m])` window still holds the failures, so the ratio stays above 0.1 until the failed requests leave the window, about 2 minutes later. (Content team's reasoning.) The same is true if the alert is still pending when you delete the file: the window keeps the failures, so the condition can stay true and the alert can still fire.

Try this: plant the fault for only 20 seconds, then remove it. About 20 failures sit against about 60 to 75 successes in the window, so the ratio stays near 0.2, above 0.1. The failures leave the window about 140 seconds after the fault starts. The condition holds well over the 1 minute that `for` asks, so the alert fires, even though the fault lasted under a minute. This is the slow-clearing effect, not a bug. To make a short fault not fire, use a shorter window. (Content team's arithmetic; check it in the lab.)

Record how long each step took. You will need those times when you choose production values.

### Bridge: pointing this at the 13.7 service

The stand-in above shows the alerting skill. To monitor a real agent, three things change.

1. **Add the same metrics to the 13.7 service.** Put the counters and histogram from Part 1 in the agent's request handler. The 13.7 service runs in a container that reads settings from the environment, and Cloud Run's container contract says to listen on `0.0.0.0` and read `PORT`. ([13.7 lesson](../13.7-deploy-agent-service/lesson.md)) The no-account route is the 13.7 Docker Compose run on your machine. Make its metrics page reachable from your machine and use that address as the Prometheus `targets` entry. (Content team's advice.)
2. **Feed the cost counter from the real response.** The Messages API docs' example responses show `"usage": {"input_tokens": 12, "output_tokens": 6}`. ([working-with-messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)) Cache token fields are in Part 7 below.

```python
# learning prototype: replaces the fixed return in fake_agent_run
response = {"usage": {"input_tokens": 12, "output_tokens": 6}}  # stand-in with the docs' JSON shape
usage = response["usage"]
tokens_in = usage["input_tokens"]
tokens_out = usage["output_tokens"]
print(tokens_in, tokens_out)            # expected: 12 6
```

Not run by the content team — you will run and verify it in the lab.

The JSON field names are from the docs page. How your SDK object exposes them (a dict key or an attribute) was not verified in the brief, so check it against your 2.6 code. Cache tokens are not counted here, so the estimate will be too high when caching is on. Part 7 adds them.

3. **Keep the rules.** The rules in Part 3 use only our own metric names, so they do not change.

How Prometheus reaches a Cloud Run service: Cloud Run's default is that only an identity with the Invoker role may call a service, so an unauthenticated scrape from outside would be refused. ([13.7 lesson](../13.7-deploy-agent-service/lesson.md)) Google's documented route for custom metrics is a sidecar, covered in section 6 ("Hosted monitoring on Cloud Run"). Whether IAM or ingress settings affect the sidecar or an OTLP push path was not verified.

To fire the latency alert instead, use `FAULT_SLOW`. Every run then takes 8 seconds, which falls in the 5-to-10-second bucket, above the 5-second limit.

### Part 4 — recording rules and a burn-rate alert (added 2026-11, deepening) (learning prototype)

Save as `agent_slo.yml`, next to `prometheus.yml`, and add `- agent_slo.yml` under `rule_files`.

```yaml
groups:
- name: agent_slo_recording
  rules:
  - record: job:agent_errors_per_request:ratio_rate5m
    expr: sum by (job) (rate(agent_errors_total[5m])) / sum by (job) (rate(agent_requests_total[5m]))
  - record: job:agent_errors_per_request:ratio_rate1h
    expr: sum by (job) (rate(agent_errors_total[1h])) / sum by (job) (rate(agent_requests_total[1h]))
- name: agent_slo_alerts
  rules:
  - alert: AgentErrorBudgetFastBurn
    expr: |
      job:agent_errors_per_request:ratio_rate1h > (14.4*0.001)
      and job:agent_errors_per_request:ratio_rate5m > (14.4*0.001)
      and sum by (job) (rate(agent_requests_total[1h])) > 0.05
    labels:
      severity: page
    annotations:
      summary: "Burning the 99.9% error budget 14.4x too fast (1h ratio {{ $value }})"
      first_check: "Was there a release? Compare with the AgentHighErrorRatio alert."
```

Not run by the content team — you will run and verify it in the lab.

The shape of the `expr` (long window AND short window, compared to `14.4*0.001`) is from the SRE Workbook's page rule. The recording-rule names follow the shape of the docs' `code:prometheus_http_requests_total:sum`. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/), [recording-rules](https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/)) The metric names, the `sum by (job)` division, the third line and its `0.05` are the content team's construction, so test each in the query page.

**What each important part does**

- The two `record:` rules store the error ratio over 5 minutes and 1 hour. The alert reads the stored series instead of recomputing.
- `sum by (job)` on both sides gives both a `job` label only, so the division matches.
- The `expr` ANDs the 1-hour and 5-minute ratios. Both must exceed 0.0144, an error ratio of 1.44%.
- The third line is a minimum-traffic guard. At low volume one failure can exceed the threshold, so pair a burn-rate alert with a minimum-request condition. `0.05` requests per second is a placeholder: pick a value for your traffic. (Content team's advice.)
- What `{{ $value }}` holds. The operators page says `and` returns the elements of the left vector that have a matching element on the right, and "The metric name and values are carried over from the left-hand side vector." The left side here is the 1-hour ratio, so `$value` is the 1-hour ratio, not the 5-minute one. That is why the summary says "1h ratio". The page's `or` keeps "all original elements (label sets + values) of `vector1`", and `unless` keeps elements of `vector1` with no match in `vector2`. ([promql-operators](https://prometheus.io/docs/prometheus/latest/querying/operators/)) The three terms are chained with `and`, so the first term's value survives and the other two only filter. (That reading applies the page's rule to our expression. Check the printed value in the lab.)
- There is no `for`. The two windows do the smoothing. The page's rule has no `for` either. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))
- The page's `severity: page` is a bare line in its sample. In a rule file it belongs under `labels:`, as above.
- Only the fast tier is shown. The 6-hour and 30-minute tier is the same shape with `6*0.001` and its own two recording rules.

**Try it:** with `FAULT_ERROR` set, every request fails. The 5-minute ratio rises to 1 within a minute or so. The 1-hour ratio passes 0.0144 once about 1.44% of the hour, roughly 52 seconds of failures, has accumulated. (Arithmetic of ours: check it in the lab.) Delete the file and watch the 5-minute ratio fall first. The alert should end soon after that, not an hour later.

### Part 4b — dead-man alerts (added 2026-11, deepening) (learning prototype)

Add these three rules to a group in `agent_alerts.yml`.

```yaml
  - alert: AgentTargetDown
    expr: up{job="agent"} == 0
    for: 1m
    labels: {severity: critical}   # not "page": see Part 6 (it is the inhibit source)
    annotations: {first_check: "Is the service running? Open its /metrics page."}
  - alert: AgentTargetMissing
    expr: absent(up{job="agent"})
    for: 2m
    labels: {severity: page}
    annotations: {first_check: "Is the target still listed under scrape_configs?"}
  - alert: AgentNoTraffic
    expr: sum(rate(agent_requests_total[5m])) == 0
    for: 5m
    labels: {severity: ticket}
    annotations: {first_check: "The service is up but idle. Is traffic routed to it?"}
```

Not run by the content team — you will run and verify it in the lab.

`up == 0` is verbatim from the alerting-rules page. `absent(up{job="agent"})` applies the documented `absent(nonexistent{job="myjob"})` pattern to our placeholder job name. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/), [promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/)) The third rule and the `for` values are ours. If the request counter itself disappears, `sum(rate(...)) == 0` returns nothing, so add `absent(agent_requests_total{job="agent"})` if you need that case too.

To test: stop `agent_service.py`. `AgentTargetDown` should go pending, then firing. To test the second rule, remove the target from `prometheus.yml` and reload. (A reload is by `SIGHUP` for rule files. The brief does not say how to reload `prometheus.yml` itself, so restart Prometheus to be safe.)

### Part 5 — test the rules offline with `promtool` (added 2026-11, deepening) (learning prototype)

You can test an alert rule without waiting. The command is `./promtool test rules test.yml`. ([unit-testing](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/)) Save as `test.yml`:

```yaml
rule_files:
  - agent_alerts.yml
evaluation_interval: 15s
tests:
  - interval: 15s
    input_series:
      - series: 'agent_requests_total'
        values: '0+10x40'
      - series: 'agent_errors_total'
        values: '0+5x40'
    alert_rule_test:
      - eval_time: 5m
        alertname: AgentHighErrorRatio
        exp_alerts:
          - exp_labels:
              severity: page
            exp_annotations:
              summary: "Agent error ratio is 0.5 (limit 0.1)"
              first_check: "Was there a release? Then read failed traces (topic 13.9)."
      - eval_time: 10s
        alertname: AgentHighErrorRatio
        exp_alerts: []
```

Not run by the content team — you will run and verify it in the lab.

The test-file fields (`rule_files`, `evaluation_interval` default 1m, `tests`, `interval`, `input_series` with `series` and `values`, `alert_rule_test` with `eval_time`, `alertname`, `exp_alerts`, `exp_labels`, `exp_annotations`) are from the docs page. An empty `exp_alerts` asserts that nothing fires. ([unit-testing](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/))

- `values` notation: `a+bxn` expands to `a, a+b, ... a+n*b`. So `0+10x40` is 0, 10, 20, ... 400, one value per `interval`. `axn` repeats `a` n+1 times. `_` is a missing sample. `stale` is a stale sample. `1 _x3 stale` becomes `1 _ _ _ stale`. ([unit-testing](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/))
- Here requests rise by 10 and errors by 5 each 15 seconds, so the ratio is 0.5, above 0.1. At 5 minutes the alert should be firing. At 10 seconds there is not enough data for it to have fired, so the second check expects nothing.
- Expected labels and annotations. The page says: "These are the expanded labels and annotations of the expected alert." Expected labels "also include the labels of the sample associated with the alert (same as what you see in `/alerts`, without series `__name__` and `alertname`)". So `alertname` is not written in `exp_labels`, which is why the test above lists only `severity`. ([unit-testing](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/))
- Our rule has two annotations, and the page's example lists every annotation with its expanded text. The page gives no rule on whether leaving `exp_annotations` out would pass, so the test lists both. "Expanded" means the template is filled in: `{{ $value }}` becomes the number. We expect `0.5` because errors rise at half the rate of requests. That number is our expectation. If `promtool` prints a diff, for example `0.5` written differently, copy the value it shows. The file is unverified against the real rule file.
- Check the rule file's syntax without a server: `promtool check rules agent_alerts.yml`. Exit 0 means valid, 1 means error. ([recording-rules](https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/)) Where `promtool` is installed from is not stated on those pages. Check the download page.

### Part 6 — an Alertmanager config and a local webhook (added 2026-11, deepening) (learning prototype)

Every key below is documented on the Alertmanager configuration page. The receiver names, URLs and the `AgentTargetDown` inhibition are invented for the lesson. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/)) Save as `alertmanager.yml`:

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
  - source_matchers: ['alertname="AgentTargetDown"']
    target_matchers: ['severity="page"']
    equal: ['job']
```

Not run by the content team — you will run and verify it in the lab.

- The root route sends everything to `default` and groups by `alertname`. The child route sends alerts whose `severity` is `page` or `critical` to `pager`. (`=~` is a documented Alertmanager matcher operator. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/)) The `page|critical` pattern is our construction. Two child routes, one with `severity="page"` and one with `severity="critical"`, would do the same.)
- The inhibit rule says: while `AgentTargetDown` fires, mute `severity="page"` alerts that have the same `job`. A dead service then does not also page for latency and error ratio. The page recommends choosing matchers so that alerts never match both sides. If `AgentTargetDown` carried `severity: page`, it would match both source and target. The page's special case then stops it from inhibiting itself, but the design is harder to reason about. So Part 4b labels it `severity: critical`, which is the cleaner design. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))
- Why the child route takes both values: `critical` alerts must still reach `pager`. If the route only matched `severity="page"`, the dead-service alert would fall through to `default`, and nobody would be paged for the worst failure.
- Webhooks need a listener to show anything. A webhook receiver POSTs JSON with `version`, `groupKey`, `status`, `receiver`, `groupLabels`, `commonLabels`, `commonAnnotations`, `externalURL` and an `alerts` array. Each alert has `status`, `labels`, `annotations`, `startsAt`, `endsAt`, `generatorURL` and `fingerprint`. `send_resolved` defaults to true for webhooks. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))
- Other receivers: `pagerduty_configs` takes `routing_key` or `routing_key_file` (Events API v2), or `service_key` or `service_key_file` (Prometheus integration). `slack_configs` takes `api_url` or `api_url_file`, a required `channel`, `send_resolved` (default false), `title` and `text`. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))
- Silences are covered in 3.17a. They are made in the Alertmanager web interface; only one `amtool` example and no silence field list could be verified.
- Prometheus is told where its Alertmanager is in Part 6a below.

A minimal local listener, so you can see the POST (standard library only):

```python
from http.server import BaseHTTPRequestHandler, HTTPServer

class Hook(BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        print(body.decode())
        self.send_response(200)
        self.end_headers()

HTTPServer(("localhost", 5001), Hook).serve_forever()
```

Not run by the content team — you will run and verify it in the lab.

Run a second copy on port 5002 for the `pager` receiver. The listener is the content team's own, not from the docs. This is a learning prototype only. It has no authentication.

### Part 6a — start Alertmanager and connect Prometheus to it (added 2026-11, deepening) (learning prototype)

Until Prometheus knows where Alertmanager is, no alert is ever sent to it. Add this block to `prometheus.yml`:

```yaml
alerting:
  alertmanagers:
    - static_configs:
        - targets:
            - localhost:9093
```

Not run by the content team — you will run and verify it in the lab.

The shape (`alerting:`, `alertmanagers:`, `- static_configs:`, `- targets:` and a list such as `alertmanager1:9093`) is the Alertmanager README's example. The Prometheus configuration page shows only the skeleton `alerting: alert_relabel_configs: [...] alertmanagers: [ - <alertmanager_config> ... ]`, described as "Alerting specifies settings related to the Alertmanager." The README advises listing all Alertmanager instances rather than load balancing. `localhost:9093` is our value for a single local copy. ([alertmanager-readme](https://github.com/prometheus/alertmanager), [prom-config](https://prometheus.io/docs/prometheus/latest/configuration/configuration/))

Start Alertmanager. The README gives `./alertmanager --config.file=<your_file>` after building from source, so here `./alertmanager --config.file=alertmanager.yml`. A Docker option on the README is `docker run --name alertmanager -d -p 127.0.0.1:9093:9093 quay.io/prometheus/alertmanager`. The web interface and API default to port 9093 ("reachable at http://localhost:9093/"). The cluster listener uses 9094. ([alertmanager-readme](https://github.com/prometheus/alertmanager)) The Docker line on the README does not show how to supply your own config file, so use the binary route for this lesson.

Run order for a full test:

1. Start the two listeners from Part 6 on ports 5001 and 5002.
2. Start Alertmanager with the Part 6 file. Open `http://localhost:9093/`.
3. Restart Prometheus so it reads the new `alerting` block. (The brief does not cover reloading `prometheus.yml` itself. A restart is the safe route.)
4. Plant `FAULT_ERROR`. `AgentHighErrorRatio` has `severity: page`, so after `group_wait` (30 s by default) one POST should reach the listener on port 5002. The JSON has a `status` field and an `alerts` array holding the rule's labels and annotations. (We expect the status to read firing; the value was not read.) ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))
5. Delete `FAULT_ERROR`. `send_resolved` defaults to true for webhooks, so a second POST should arrive after the alert clears. Expect its `status` to read resolved, and the alert's `endsAt` to be filled in. (The value `resolved` is our expectation; the page lists the `status` and `endsAt` fields but the value was not read. Later changes to a group wait `group_interval`, 5 minutes by default, so this can take a while.)

To see the routing change from this part's fix, stop `agent_service.py`. `AgentTargetDown` (`critical`) should reach port 5002 through the child route. Testing inhibition live is harder: with the service stopped there are no requests, so the error and latency alerts are not firing and there is nothing to mute. Treat inhibition as a config you have read, not one you have seen work, unless you find a way to fire both alerts at once. (Our reasoning.)

### Part 7 — agent-specific signals (added 2026-11, deepening) (learning prototype)

These metrics make tokens, caching, truncation, turns and in-flight runs visible. The Claude fields are from the prompt-caching, stop-reason and agent-loop pages. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [stop-reasons](https://platform.claude.com/docs/en/api/handling-stop-reasons), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

```python
from prometheus_client import Counter, Gauge, Histogram

TOKENS = Counter('input_tokens_total', 'Input tokens by kind', ['kind'], namespace='agent')
OUT = Counter('output_tokens_total', 'Output tokens', namespace='agent')
STOP = Counter('stop_reason_total', 'Responses by stop_reason', ['stop_reason'], namespace='agent')
RESULT = Counter('run_result_total', 'Agent SDK runs by subtype', ['subtype'], namespace='agent')
TURNS = Histogram('turns_per_run', 'Turns per run', namespace='agent',
                  buckets=[1, 2, 4, 8, 16, 32, 64])
INFLIGHT = Gauge('inflight_runs', 'Runs in progress', namespace='agent')

def record_response(usage, stop_reason):
    """usage: the response's usage object as a dict (JSON shape from the docs)."""
    TOKENS.labels(kind='input').inc(usage.get('input_tokens', 0))
    TOKENS.labels(kind='cache_read').inc(usage.get('cache_read_input_tokens', 0))
    TOKENS.labels(kind='cache_creation').inc(usage.get('cache_creation_input_tokens', 0))
    OUT.inc(usage.get('output_tokens', 0))
    STOP.labels(stop_reason=stop_reason).inc()

def record_result(subtype, num_turns):
    RESULT.labels(subtype=subtype).inc()      # success, error_max_turns, ...
    TURNS.observe(num_turns)

def run_agent():
    with INFLIGHT.track_inprogress():         # +1 on entry, -1 on exit
        ...                                   # the real agent run goes here
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `input_tokens_total{kind=...}` splits input into the three parts of the total-input formula: `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`. The page's formula is `total_input_tokens = cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. `.get(..., 0)` is used because a response may carry only some fields. If both cache fields are 0, the prompt was not cached. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Short prompts are not cached and return no error. The minimum is 512 tokens for Sonnet 5.5, Opus 5.5 and Haiku 5.5, 1,024 for Sonnet 5 and Sonnet 4.5, and 4,096 for Haiku 4.5. The default cache lifetime is 5 minutes, refreshed on each hit. `"ttl": "1h"` in `cache_control` costs extra. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- `stop_reason_total` counts every `stop_reason`. The values are `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn` (a server-tool loop hit its iteration limit, default 10), `refusal` (check `stop_details`, consider a fallback model) and `model_context_window_exceeded` (treat as truncated). A rising share of `max_tokens` or `model_context_window_exceeded` shows truncation. A rising `refusal` share shows refusals. ([stop-reasons](https://platform.claude.com/docs/en/api/handling-stop-reasons))
- `run_result_total{subtype}` counts the Agent SDK `ResultMessage.subtype`: `success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution` (for example a cancelled request) and `error_max_structured_output_retries`. `max_turns` caps turns, counting each tool-call turn plus one final text-only turn. Its default is no limit. When it is hit, the subtype is `error_max_turns` and there is no `result`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `TURNS` records `num_turns` per run. Every subtype carries `total_cost_usd`, `usage`, `num_turns` and `session_id`. In Python `total_cost_usd`, `usage` and `model_usage` are optional, so check for `None`. After a crash the cost fields may be zeroed. `usage` covers only the main loop. `model_usage` covers the whole tree of subagents. A single-shot `query()` raises after it yields an error result, so wrap it in `try`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `max_budget_usd` caps spend, default no limit. Hitting it gives `error_max_budget_usd`. Spend can pass the cap by up to the cost of the last response plus any still-running subagents, so leave headroom. The behaviour needs Claude Code v2.1.217 or later. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `INFLIGHT.track_inprogress()` is the saturation gauge from 3.16.
- How the SDK exposes `usage` (dict key or attribute) was not verified, so the function takes a plain dict. Convert your object first.

**Cost with caching.** A prompt cache read costs 10% of the base input price, and 5% on Opus 5.5 and Sonnet 5.5. ([models](https://platform.claude.com/docs/en/about-claude/models/overview)) A cost counter for Haiku 5.5 would be `input * price_in + cache_read * 0.10 * price_in + cache_creation * price_in * WRITE_MULT + output * price_out`. The price multiplier for cache writes was not in the brief, so `WRITE_MULT` is a placeholder you must read from the pricing page. Prices: Sonnet 5.5 $2 in and $10 out per million tokens, Opus 5.5 $4 and $20, Haiku 5.5 from $0.10 and from $0.50, Fable 5.2 $8 and $40. Check the Pricing page before you hard-code. ([models](https://platform.claude.com/docs/en/about-claude/models/overview))

For Agent SDK runs, also record `ResultMessage.total_cost_usd`. Do not use the Claude Code `claude_code.cost.usage` metric as the service's cost source unless the service really runs Claude Code. (Content team's advice.)

**Queries for these signals** (our construction on documented syntax. Test each in the query page):

```text
# cache hit rate (share of input tokens read from cache)
sum(rate(agent_input_tokens_total{kind="cache_read"}[1h])) / sum(rate(agent_input_tokens_total[1h]))
# 529 share of errors (needs an error_type label on agent_errors_total)
sum(rate(agent_errors_total{error_type="overloaded_error"}[5m])) / sum(rate(agent_errors_total[5m]))
# max_turns hits per second
sum(rate(agent_run_result_total{subtype="error_max_turns"}[15m]))
```

Not run by the content team — you will run and verify it in the lab.

The first query is the same as the team formula `read / (read + creation + input)`, because the three `kind` values are the three terms. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) A **retry** is not visible as its own metric from the Messages API. In Claude Code telemetry the event `claude_code.api_error` has an `attempt` field ("number of attempts made, including the initial request"). ([monitoring](https://code.claude.com/docs/en/monitoring-usage)) For your own service, the SDK retries up to two times by default, so only failures that survive them reach your counter. ([api-errors](https://platform.claude.com/docs/en/api/errors))

**Tool-call error rate (added 2026-12-02, deepening) (learning prototype)**

Your service runs tools for the model. A tool can fail. The API page says a `tool_result` block has an optional `is_error` field: "Set to `true` if the tool failed or the call was invalid." The app must send one `tool_result` per `tool_use` block "even if the tool failed". ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**The failure mode.** A failed tool does not raise out of your loop. The app sends back a `tool_result` with `is_error: true`, and Claude "can then call the tool again or tell the user what happened". The page warns that Claude "might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." So the run can end as a success while tools failed underneath. Exception counters do not see this. Your service must count tool outcomes itself. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

A counter that does this (the counter and its name are the content team's construction, not from the page):

```python
from prometheus_client import Counter

TOOL_CALLS = Counter('tool_calls_total', 'Tool calls by outcome',
                     ['tool', 'outcome'], namespace='agent')

def run_tool(name, tool_input, tools):
    """Run one client tool. Returns the tool_result block to send back."""
    TOOL_CALLS.labels(tool=name, outcome='error')   # creates the series at 0 (see 3.9)
    TOOL_CALLS.labels(tool=name, outcome='ok')
    try:
        content = tools[name](**tool_input)
        TOOL_CALLS.labels(tool=name, outcome='ok').inc()
        return {"type": "tool_result", "content": content}
    except Exception as exc:
        TOOL_CALLS.labels(tool=name, outcome='error').inc()
        return {"type": "tool_result", "content": f"{type(exc).__name__}: {exc}",
                "is_error": True}
```

Not run by the content team — you will run and verify it in the lab.

- The counter is raised wherever the service runs a tool. `outcome` is `ok` or `error`. The `tool` label holds the tool name, a small fixed set. Never use tool input as a label (see 3.9 on cardinality).
- The `except` branch both counts the error and returns `is_error: True`, the field the page documents. The `tool_use_id` field the page also lists is left out of this sketch. Add it in real code. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- **Server tools differ.** The page says "you don't send `is_error` results for server tools". The API returns the error inside the tool's result block. This counter covers client tools that your own code runs. How to count server-tool errors was not verified. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

The ratio query, per tool (content team's construction on documented PromQL, `rate()` inside `sum()` as in 3.9a. Test it in the query page):

```text
sum by (tool) (rate(agent_tool_calls_total{outcome="error"}[5m])) / sum by (tool) (rate(agent_tool_calls_total[5m]))
```

Not run by the content team — you will run and verify it in the lab.

Read the result as the share of calls to each tool that failed. A tool with no calls in the window gives no result. This is a ticket-level signal, not a page. Retried calls count each time, so a model that retries a broken tool pushes the ratio up. (Content team's reasoning.)

**Cost and tokens per request (added 2026-12-02, deepening)**

The cost alert in Part 3 asks, "Has traffic risen, or has cost per request risen?" Hourly totals cannot answer that. Divide the cost rate by the request rate. These queries are the content team's construction on documented PromQL (`rate()` first, then `sum()`, as in 3.7 and 3.9a). Test each in the query page.

```text
# USD per request
sum(rate(agent_cost_usd_total[1h])) / sum(rate(agent_requests_total[1h]))
# input tokens per request (all three kinds: input, cache_read, cache_creation)
sum(rate(agent_input_tokens_total[1h])) / sum(rate(agent_requests_total[1h]))
```

Not run by the content team — you will run and verify it in the lab.

How to read them. If the hourly cost doubles and cost per request stays flat, traffic doubled. If the hourly cost doubles and cost per request doubles too, each request got dearer. For example the agent loops longer, or a prompt grew. (Content team's reasoning.) Note that the cost counter in Part 1 only counts successful runs, while `agent_requests_total` counts all of them. So failed runs lower the ratio a little. (Our reading of the Part 1 code.) The input-token query uses the `kind` counter from the code above, so it needs that counter and sums all three kinds, which matches the page's total-input formula. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

Optional: for Agent SDK runs, `ResultMessage.total_cost_usd` is carried by every result subtype. You could observe it in a histogram per run. It is optional in Python, so check for `None`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) The histogram itself is the content team's idea.

---

## 6. Real-world use

**What counts as an error for an agent**

Count the errors the user sees. ([prom-practices](https://prometheus.io/docs/practices/alerting/)) For a service that calls the Claude API, three facts shape this.

- The SDK retries a failed request up to two times by default, three attempts in all. `max_retries` changes it. ([api-errors](https://platform.claude.com/docs/en/api/errors)) So an exception that reaches your code has already survived the retries. That is the user-visible failure to count. (The conclusion is the content team's.)
- An error can occur mid-stream, after a 200 response. The SDK does not retry an error in a stream. ([api-errors](https://platform.claude.com/docs/en/api/errors)) Counting HTTP status codes alone would miss these.
- A tool that returns an error does not raise in your code. The model reads the error and carries on, as 9.5 showed. So a run can "succeed" and still be wrong. Metrics on exceptions do not see that. Evaluation (module 9) and trace review (13.9) do.

**Split errors by type**

Add an `error_type` label to the error counter, holding the Claude API error type. Then one graph shows whose fault a spike is. (Content team's advice.) The types include these. ([api-errors](https://platform.claude.com/docs/en/api/errors))

| Status | Type | What it suggests |
|---|---|---|
| 400 | `invalid_request_error` | Usually a bug in your request. Also returned when a spend limit you set on the organization or workspace is reached. |
| 401 | `authentication_error` | A bad or missing key. |
| 429 | `rate_limit_error` | A rate limit, the tier's monthly spend cap, or a Claude Code workspace spend limit. A tier spend-cap 429 has no `retry-after` header. |
| 500 | `api_error` | Provider-side. Retry only if `x-should-retry` is not `false`. |
| 504 | `timeout_error` | The request timed out. |
| 529 | `overloaded_error` | The API is temporarily overloaded. Can occur under high traffic across all users. |

A 529 spike is the provider's side. A 400 spike is probably your own bug. A 429 from a spend cap needs a different response from a 429 from a rate limit, so treat them as different alerts. (Content team's advice.)

Two cautions. First, once the counter has a label, the ratio in Part 3 needs the per-type series combined before dividing. Use section 3.9a: `sum(rate(agent_errors_total[2m])) / sum(rate(agent_requests_total[2m])) > 0.1`, with `rate()` inside `sum()`. For a graph per type use `sum by (error_type) (rate(agent_errors_total[5m]))`, and to alert on one type use a matcher such as `{error_type="overloaded_error"}`. (Content team's construction; test it in the query page.) Second, the brief does not say how to read the error type from the SDK's exception. Check the errors page for that.

**Cost: two sources**

1. **Your own counter**, as in Part 1. It is fast and per service. It is an estimate from a price table that you must keep current. ([models](https://platform.claude.com/docs/en/about-claude/models/overview)) Prompt cache reads cost 10% of the base input price (5% on Opus 5.5 and Sonnet 5.5), so an estimate that ignores caching will be too high. ([models](https://platform.claude.com/docs/en/about-claude/models/overview))
2. **Anthropic's own figures.** The Usage and Cost API reports usage in `1m`, `1h` or `1d` buckets and cost in daily buckets only. Data "typically appears within 5 minutes". It needs an Admin API key (`sk-ant-admin01-...`); an ordinary workspace key does not work, and it is not available to individual Console accounts without an organization. The page calls it "a legacy API" that "remains supported" and points new integrations to the Usage and Cost Analytics API. ([usage-cost](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))

Use the first for alerts and the second as a daily check that your estimate matches the bill, because the cost report is daily and covers the whole organization. (Content team's advice.)

The same page lists partner integrations that provide dashboards and alerting for Claude API usage and cost: CloudZero, Datadog, Grafana Cloud, Harness, Honeycomb, Tempo and Vantage. It names "Budget monitoring: Set up alerts for spending thresholds" as a use case. ([usage-cost](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))

The spending alert you set on the cloud account in 13.6 is a third, coarser layer. It covers the hosting bill, not the model bill.

**The agent's built-in metrics**

If your agent runs on the Claude Agent SDK, it can publish metrics for Prometheus itself. Set `CLAUDE_CODE_ENABLE_TELEMETRY=1` and `OTEL_METRICS_EXPORTER=prometheus`. The metrics are then "scraped from `http://localhost:9464/metrics`". The export interval defaults to 60000 ms. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

Two metrics matter here. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

- `claude_code.cost.usage` — the cost of the session in USD, raised after each API request. Attributes include `model`.
- `claude_code.token.usage` — tokens, with `type` equal to `input`, `output`, `cacheRead` or `cacheCreation`.

The docs page has no alerting example. The brief could not confirm the exact metric names after conversion to Prometheus form, or whether the cost metric is a counter. Read the names from the metrics page itself before you write a rule on them.

**The dashboard**

Keep it to what a person on call needs: one row per golden signal, plus cost per hour. (Content team's advice.)

| Row | Query to graph |
|---|---|
| Traffic | `rate(agent_requests_total[5m])` |
| Errors | The error ratio from Part 3, and the error counter split by `error_type`. |
| Latency | `histogram_quantile(0.95, rate(agent_request_duration_seconds_bucket[5m]))` |
| Cost | `increase(agent_cost_usd_total[1h])` |
| Cost per request | `sum(rate(agent_cost_usd_total[1h])) / sum(rate(agent_requests_total[1h]))`, and the input-tokens-per-request query from Part 7. Flat while traffic changes means "more traffic". Rising means "dearer requests". (Content team's construction.) |
| Tool errors | The per-tool ratio from Part 7 on `agent_tool_calls_total`. (Content team's construction.) |
| Saturation | `agent_inflight_runs` (the gauge from Part 7). A rising count of 429 `rate_limit_error` is also a sign that you are close to a provider limit. (Content team's reasoning.) On Cloud Run, see the platform metrics below. |

You can run each query in the Prometheus web page. For a dashboard tool, see "Grafana" below (added 2026-11, deepening).

**Routing and notification**

In production an Alertmanager receives the alerts. `group_by` chooses the labels that group alerts into one notification. A `webhook_configs` receiver sends an HTTP POST to a `url` you give. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/)) A complete skeleton config, and how routes, inhibition and silences behave, are in section 3.17 and Part 6. Page only on `severity` `page` or `critical`, as the Part 6 child route does. Use inhibition so a dead-service alert suppresses latency and error alerts for the same `job`. Treat silences as time-boxed and record who set them. (Content team's advice.)

**Grafana (added 2026-11, deepening)**

Grafana is optional. The Prometheus web page is enough to show an alert firing. If you want a dashboard ([grafana-ds](https://grafana.com/docs/grafana/latest/datasources/prometheus/configure/), [grafana-docker](https://grafana.com/docs/grafana/latest/setup-grafana/installation/docker/)):

1. Run Grafana. The OSS image is `grafana/grafana`, on port 3000. `docker run -d -p 3000:3000 --name=grafana grafana/grafana` is the fetch tool's substitution for the Enterprise command the page shows, not a verbatim line. The default login was not on the page that was read.
2. Add the data source: Connections, Add new connection, search "Prometheus", Add new data source.
3. Set the server URL. For a local Prometheus it is `http://localhost:9090`. If Grafana runs in a container, `localhost` is the Grafana container itself. Use the host name or `http://host.docker.internal:9090`.
4. Leave the scrape interval setting at its default of `15s`. It should match Prometheus.
5. Check that Prometheus is ready: `curl -s http://localhost:9090/-/ready`. ([grafana-start](https://grafana.com/docs/grafana/latest/getting-started/get-started-grafana-prometheus/))

Then build one row per golden signal plus cost per hour, using the queries in the table above. The steps for building a panel from a PromQL query, provisioning, and Grafana-managed alert rules were not verified.

**Agent telemetry and standard names (added 2026-11, deepening)**

- The Claude Code telemetry has **events** as well as metrics. The event `claude_code.tool_result` has `tool_name`, `success` (`"true"` or `"false"`), `duration_ms` and `error_type`, which gives a tool-call error rate for Claude Code itself. For your own service, count outcomes with the `agent_tool_calls_total` counter from Part 7. `claude_code.api_request` has `model`, `duration_ms`, `cost_usd`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_creation_tokens` and `request_id`. `claude_code.api_error` has `status_code` (absent for connection failures), `attempt`, `model` and `duration_ms`. These are events (logs), not Prometheus metrics. The metrics listed on that page are `claude_code.session.count`, `lines_of_code.count`, `pull_request.count`, `commit.count`, `cost.usage`, `token.usage`, `code_edit_tool.decision` and `active_time.total`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage)) (Read only to character 100000 of 183752.)
- `OTEL_METRICS_EXPORTER` accepts `console`, `otlp`, `prometheus` and `none`. With `prometheus` as the only exporter, the units USD, tokens and s are left out of the names, to keep them valid Prometheus text. The default temporality is `delta`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
- OpenTelemetry's GenAI conventions define agent metrics. Their status is **Development**, so names may change: `gen_ai.invoke_agent.duration` (Histogram, seconds, buckets 0.1 up to 86400), `gen_ai.invoke_agent.inference_calls` and `gen_ai.invoke_agent.tool_calls` (Histograms, buckets 1, 2, 4, ... 128). On the client side `gen_ai.client.operation.duration`, but the page says not to report it for inference, embeddings, execute tool or invoke agent operations. On the server side `gen_ai.server.request.duration`, `gen_ai.server.time_to_first_token` and `gen_ai.server.time_per_output_token`. The token metrics (`gen_ai.client.inference.usage.*`) are in a separate document that was not opened. ([otel-genai](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md)) The old opentelemetry.io page says it is no longer maintained and points to the semantic-conventions-genai repository. ([otel-genai-old](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-metrics/))
- Whether `claude_code.cost.usage` is a counter or a histogram, and its exact Prometheus name, are not stated on the page. Read them from the live `/metrics` output.

**Online quality monitoring (added 2026-11, deepening)**

Metrics on exceptions miss wrong answers. One answer is to score a sample of live runs. Langfuse is a vendor tool and one example of the practice. A Langfuse online-evaluation rule "defines which incoming observations are scored: filters, sampling rate, and one or more evaluators." Evaluator types are LLM-as-a-Judge, decision-model and code. The first two need an LLM connection. Code evaluators do not. Before you activate a rule, review the last seven days of matching volume. For an LLM judge, "review the estimated cost and lower the sampling rate if needed." New matching observations get scores as they arrive. You can open one to see the judge's reasoning and chart the score with score analytics or a dashboard. ([langfuse](https://langfuse.com/docs/evaluation/get-started/online.md)) The mechanism of a judge itself is in 9.2.

Content team's advice. Sample a small fraction of production runs for judge scoring, store the score as a metric (a gauge or histogram) and alert on a rolling mean that drops. Judge-score alerts are noisy, so use `severity: ticket`, not `page`. **Not verified:** no official Anthropic page on sampled production evals was opened, and no source on user-feedback (thumbs up or down) monitoring was opened. Do not treat either as taught here.

**Watching the watcher**

- A dead service sends no errors. An error-ratio alert stays silent, and with no observations `histogram_quantile` has only `NaN` to offer. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/)) Add one **dead-man check**: an alert on "no requests" or "no scrapes". The expressions `up == 0` and `absent(up{job="agent"})` are in section 3.15 and Part 4b. (Content team's advice.)
- You need confidence that monitoring itself works. The docs call this **metamonitoring** (also written meta-monitoring). Alerts are needed to confirm that Prometheus servers, Alertmanagers, PushGateways and other monitoring parts are available. The page prefers a blackbox test of the whole alert path (for example PushGateway to Prometheus to Alertmanager to email) over separate alerts for each component. External blackbox monitoring also acts as a fallback if internal systems completely fail. ([prom-practices](https://prometheus.io/docs/practices/alerting/))

**Privacy**

Do not put prompt text or personal data in metric names or labels. Labels are visible to everyone who can open the dashboard. (Content team's advice.)

**On a hosted platform**

The 13.7 lesson deploys to Google Cloud Run. ([13.7 lesson](../13.7-deploy-agent-service/lesson.md)) The instrumentation in Part 1 and the rules in Part 3 do not depend on the host. How the metrics get collected does.

**Hosted monitoring on Cloud Run (added 2026-11, deepening)**

*Platform metrics.* Cloud Run publishes metrics with no setup, and "there is no charge for metrics on the fully managed version of Cloud Run." Types sit under `run.googleapis.com/`, on the monitored resource `cloud_run_revision`. ([run-monitoring](https://docs.cloud.google.com/run/docs/monitoring), [gcp-metrics](https://docs.cloud.google.com/monitoring/api/metrics_gcp_p_z))

| Metric | Kind | Use |
|---|---|---|
| `request_count` | DELTA INT64, labels `response_code`, `response_code_class`, `route` | Traffic and errors (outer golden signals). |
| `request_latencies` | DELTA DISTRIBUTION, ms, same labels | Latency. |
| `container/instance_count` | GAUGE, label `state` = active or idle | Scale. |
| `container/cpu/utilizations`, `container/memory/utilizations` | DELTA DISTRIBUTION, percent | Saturation. |
| `container/max_request_concurrencies` | DELTA DISTRIBUTION, peak concurrent requests per instance per minute, label `state` | Saturation. |

Note `request_latencies` is in milliseconds, while Prometheus naming advice says base units (seconds). Keep the two sets of numbers apart.

*Where to look.* Cloud Run page, Services, click the service, Metrics tab. The charts show deployment events. In Metrics Explorer, use the Configuration tab, choose Resource type and Metric, then Filter, Group By and Aggregator. ([run-monitoring](https://docs.cloud.google.com/run/docs/monitoring))

*Alerting policies.* The Cloud Run page gives no steps and points to "Create and manage alerting policies" in the Cloud Monitoring docs. That page was not opened, so no click path, condition syntax or `gcloud` command is taught here. The Cloud Run page also recommends alerts on Personalized Service Health events. ([run-monitoring](https://docs.cloud.google.com/run/docs/monitoring))

*Custom metrics.* Your agent metrics (tokens, cost, turns) are not platform metrics. The page says to "deploy a sidecar agent such as OpenTelemetry or Prometheus", or use log-based metrics. "Google Cloud Observability pricing applies" to these. ([run-monitoring](https://docs.cloud.google.com/run/docs/monitoring))

*Managed Prometheus sidecar.* ([run-sidecar](https://docs.cloud.google.com/run/docs/monitoring-managed-prometheus-sidecar))

1. Enable `run.googleapis.com`, `artifactregistry.googleapis.com`, `monitoring.googleapis.com` and `logging.googleapis.com`.
2. Make sure the service account has `roles/monitoring.metricWriter`. The default Compute Engine account usually has it.
3. Add a container named `collector` with the image `us-docker.pkg.dev/cloud-ops-agents-artifacts/cloud-run-gmp-sidecar/cloud-run-gmp-sidecar:1.2.0`.
4. Add the annotation `run.googleapis.com/container-dependencies: '{"collector":["app"]}'`.
5. Redeploy with `gcloud run services replace run-service.yaml --region=REGION`.
6. The default scrape config is `run-gmp-sidecar`: port `8080`, path `/metrics`, interval `30s`. A custom config uses `apiVersion: monitoring.googleapis.com/v1beta`, `kind: RunMonitoring`, stored in Secret Manager and mounted at `/etc/rungmp/`.
7. Metrics appear in Metrics Explorer in PromQL mode, stored as `prometheus.googleapis.com/<name>/gauge` on the resource `prometheus_target`.

Limits of the sidecar, from the same page: scrapes can fail when CPU is throttled at low request volume, so the page recommends instance-based billing (always-allocated CPU). The example manifests use `run.googleapis.com/launch-stage: ALPHA`. Metrics are billed by samples ingested. It is Prometheus-format only. For OTLP, use the OpenTelemetry sidecar. The full manifest is on that page and is not copied here. The sidecar's cardinality `limits` field was not read.

Content team's advice. Use platform metrics (`request_count` by `response_code_class`, `request_latencies`) for the outer golden signals, and a sidecar or OTLP for agent metrics. Because a sidecar scrape can fail under throttled CPU, run the lab with instance-based billing or minimum instances, and confirm an `up`-style signal exists for the sidecar's own scrape.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Metrics say that, not why.** An alert tells you the error ratio is high. It does not tell you which run failed or at which step. That needs traces (9.5) and the method in 13.9.
- **Metrics do not see wrong answers.** A run that returns a confident wrong answer counts as a success. Evaluation (module 9) covers quality.
- **Percentiles are estimates.** `histogram_quantile` interpolates inside a bucket, so its accuracy depends on your bucket bounds. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))
- **The cost counter is an estimate.** It depends on a hand-kept price table. ([models](https://platform.claude.com/docs/en/about-claude/models/overview))
- **Low traffic makes ratios jumpy.** With 5 requests in the window, one failure is 20%. (Content team's reasoning.) Use a longer window, or add a minimum-traffic condition.
- **Every alert has delay**, as section 4 showed.
- **The monitoring system can fail too.** Hence metamonitoring. ([prom-practices](https://prometheus.io/docs/practices/alerting/))

**Limits added 2026-11, deepening**

- **Burn-rate alerts need traffic.** At low volume one failure can exceed the threshold. Pair them with a minimum-request condition, as in Part 4. (Content team's advice.)
- **A 99.9% SLO is the page's example, not a target for an agent.** The provider's own 529 errors count against you. Pick a looser one. (Content team's advice.)
- **Native histograms are not usable from the Python client** at the time of the page's text (Go, Java and Rust only), so this lesson stays on classic histograms. ([native-hist](https://prometheus.io/docs/specs/native_histograms/)) Classic histograms cost one series per bucket per label combination.
- **Dead-man rules come in a pair.** `up == 0` alone misses a target that disappears from the config. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))
- **Cloud Run sidecar scrapes can fail** when CPU is throttled, and the sidecar example is `ALPHA`. ([run-sidecar](https://docs.cloud.google.com/run/docs/monitoring-managed-prometheus-sidecar))
- **Cloud Run platform metrics are ms; Prometheus advice is seconds.** Convert before you compare.
- **OpenTelemetry GenAI metric names may change** (status Development). Prometheus OTLP delta temporality is experimental. ([otel-genai](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md), [prom-otel](https://prometheus.io/docs/guides/opentelemetry/))
- **Judge-score alerts are noisy** and cost money per sampled run. ([langfuse](https://langfuse.com/docs/evaluation/get-started/online.md))
- **Silences hide real problems** if they never expire. Time-box them. (Content team's advice.)
- **Cardinality is a cost.** Every unique label combination is a new series. ([prom-naming](https://prometheus.io/docs/practices/naming/))

**Alternatives added 2026-11, deepening**

| Approach | Trade-off |
|---|---|
| Push (OTLP) instead of scrape | Needs `--web.enable-otlp-receiver`, unique `service.instance.id` per instance, and cumulative versus delta temporality care. ([prom-otel](https://prometheus.io/docs/guides/opentelemetry/)) |
| Cloud Run platform metrics only | Free and no setup, but no tokens, cost or turns. ([run-monitoring](https://docs.cloud.google.com/run/docs/monitoring)) |
| Managed Prometheus sidecar | Gets agent metrics into Cloud Monitoring, billed by samples ingested. ([run-sidecar](https://docs.cloud.google.com/run/docs/monitoring-managed-prometheus-sidecar)) |
| Single-threshold alerts (this lesson's Part 3) versus burn-rate alerts | Simple versus fewer false pages and faster reset. Threshold rules need hand-tuned numbers. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/)) |

**The main trade-off: fast against calm**

| Setting | Shorter | Longer |
|---|---|---|
| `rate()` window | Reacts quickly; noisy. | Smooth; slow to react and slow to clear. |
| `for` | Fires sooner; more false alarms. | Fewer false alarms; the user suffers longer first. |
| Threshold | Tight catches small problems; pages often. | Loose stays quiet; misses slow degradation. |

A team that is paged for nothing learns to ignore pages. That is why the rule is that every page must be actionable. ([sre-book](https://sre.google/sre-book/monitoring-distributed-systems/))

**Alternatives**

| Approach | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Your own Prometheus metrics and rules (this lesson) | Full control; runs anywhere; no account. ([prom-start](https://prometheus.io/docs/prometheus/latest/getting_started/)) | You run and monitor Prometheus yourself. | Established |
| The agent's built-in `claude_code.*` metrics | Cost and token metrics with no code of yours. ([monitoring](https://code.claude.com/docs/en/monitoring-usage)) | Claude Code telemetry, not a general standard. No latency histogram or error ratio for your own service. Names after conversion not confirmed. | Emerging |
| Usage and Cost API | Anthropic's own usage and cost figures. ([usage-cost](https://platform.claude.com/docs/en/manage-claude/usage-cost-api)) | Needs an Admin key and an organization. Cost is daily only. Labelled legacy. | Emerging |
| Partner integrations (for example Datadog, Grafana Cloud) | Ready-made dashboards and alerting for Claude usage and cost. ([usage-cost](https://platform.claude.com/docs/en/manage-claude/usage-cost-api)) | A paid third party in most cases. Not examined in the brief. | Emerging |
| A hard spend limit set with the provider | Stops spend outright. Requests then fail with 400 or 429. ([api-errors](https://platform.claude.com/docs/en/api/errors)) | It is a brake, not a warning: users see errors. Pair it with an alert that fires earlier. (Content team's advice.) | Established |

**When not to use it**

- Do not page on a cause when a symptom alert already covers it. ([prom-practices](https://prometheus.io/docs/practices/alerting/))
- Do not page when there is nothing to do. Make it a ticket, or a graph on the dashboard. ([prom-practices](https://prometheus.io/docs/practices/alerting/))
- Do not page on latency at several points in the stack. Pick one. ([prom-practices](https://prometheus.io/docs/practices/alerting/))
- Do not use a metric alert to judge answer quality. Use evaluation.
- Do not build a full alerting stack for a script you run by hand now and then. A log line and a cost total at the end are enough. (Content team's judgement.)

---

## 8. Common mistakes

**1. Alerting on a raw count**

- *How to spot it:* the rule reads like "errors > 10". It fires on busy days and stays silent on quiet ones.
- *How to fix it:* alert on a ratio, errors divided by requests over a window. (Content team's advice.)

**2. No `for`, so the alert flaps**

- *How to spot it:* the alert fires and clears again and again. Without `for`, it becomes active on the first evaluation where the condition holds and stops on the first where it does not.
- *How to fix it:* add `for`, and consider `keep_firing_for`. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)) Allow slack for small blips. ([prom-practices](https://prometheus.io/docs/practices/alerting/))

**3. Keeping the default histogram buckets**

- *How to spot it:* p95 sits at a fixed bucket bound, whatever happens. The defaults stop at 10 seconds. The docs say that when a quantile falls in the highest bucket, the upper bound of the second highest bucket is returned. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/)) So the value you see is pinned to a bound, not measured.
- *How to fix it:* pass `buckets=[...]` with bounds that reach past your slowest normal run. ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/))

**4. Alerting on the average latency**

- *How to spot it:* the rule divides `_sum` by `_count`. Users complain about slow answers and the alert is quiet.
- *How to fix it:* alert on a percentile with `histogram_quantile`. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

**5. Using `rate()` on something that is not a counter, or combining before `rate()`**

- *How to spot it:* odd spikes or drops in the graph each time the service restarts.
- *How to fix it:* use `rate()` only with counters, and apply it before any combining of series. ([promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

**6. Labels with unbounded values**

- *How to spot it:* a label holds a user ID, a request ID or prompt text. The metrics page grows without end.
- *How to fix it:* keep labels to a small fixed set of values, such as error type or model. Put per-request detail in traces. (Content team's advice.)

**7. Using the name `le` for your own label**

- *How to spot it:* the histogram fails when it is created.
- *How to fix it:* `le` is reserved. Choose another name. ([client-histogram](https://prometheus.github.io/client_python/instrumenting/histogram/))

**8. Getting the `_total` suffix wrong in a rule**

- *How to spot it:* the query returns nothing. You wrote the name from the Python code, but the published name has `_total` added.
- *How to fix it:* copy series names from the metrics page, not from the code. ([client-counter](https://prometheus.github.io/client_python/instrumenting/counter/))

**9. An alert that has never fired**

- *How to spot it:* nobody has seen it in the pending or firing state. A typing error in the expression can leave it silent for ever.
- *How to fix it:* plant a fault, watch the alert fire, check `ALERTS`, then watch it clear. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)) (The planted-fault method is the content team's.)

**10. Leaving lesson values in production**

- *How to spot it:* a 2-minute window and `for: 1m` on a real service, and frequent false pages.
- *How to fix it:* restore longer values once the demonstration is done, and write down why you chose them. (Content team's advice.)

**11. A dead service looks healthy**

- *How to spot it:* the service is down and no alert fired, because there were no requests and so no errors.
- *How to fix it:* add a dead-man check on "no requests" or "no scrapes", and monitor the monitoring system. ([prom-practices](https://prometheus.io/docs/practices/alerting/))

**12. Treating every error type the same**

- *How to spot it:* one alert for all errors. The on-call person cannot tell a provider overload (529) from your own bad request (400) or a spend cap (429).
- *How to fix it:* label errors by type and keep spend-cap errors as a separate alert. ([api-errors](https://platform.claude.com/docs/en/api/errors)) (Content team's advice.)

**13. Relying on the daily cost report for alerts**

- *How to spot it:* you learn about a cost spike the next day.
- *How to fix it:* alert on your own cost counter, and use the cost report to reconcile. The cost endpoint is daily only. ([usage-cost](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))

**14. Alerts with no guidance**

- *How to spot it:* the notification says only "HighErrorRate". The person paged does not know where to start.
- *How to fix it:* add annotations with the value and the first thing to check. ([alerting-rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)) Every page should be actionable. ([sre-book](https://sre.google/sre-book/monitoring-distributed-systems/))

**Mistakes added 2026-11, deepening**

**15. Averaging quantiles across instances, or leaving `le` out of `by`**

- *How to spot it:* the service has several instances and the p95 looks too good, or `histogram_quantile` returns nothing after you add `sum`. The rule has `avg(...{quantile="0.95"})`, or `sum by (job)` with no `le`.
- *How to fix it:* `histogram_quantile(0.95, sum by (le) (rate(..._bucket[5m])))`. Include `le`, and put `sum()` around `rate()`. ([prom-histograms](https://prometheus.io/docs/practices/histograms/), [promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/))

**16. Only `up == 0` for a dead service**

- *How to spot it:* you removed a target from `scrape_configs` and no alert fired.
- *How to fix it:* add `absent(up{job="agent"})` and a zero-traffic rule. (Reasoning from [jobs-instances](https://prometheus.io/docs/concepts/jobs_instances/) and [promql-functions](https://prometheus.io/docs/prometheus/latest/querying/functions/).)

**17. A burn-rate alert with one window, or on thin traffic**

- *How to spot it:* it keeps firing long after the incident (a single 1-hour window has a 58-minute reset time), or it pages on one failed request at night.
- *How to fix it:* AND a short window (1/12 of the long one) and add a minimum-request condition. ([sre-workbook](https://sre.google/workbook/alerting-on-slos/))

**18. Computing a cost or hit rate from `input_tokens` alone**

- *How to spot it:* cache hit rate always reads 0, or the cost estimate is far off when caching is on.
- *How to fix it:* total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. `input_tokens` counts only tokens after the last cache breakpoint. Prompts under the model minimum are not cached and give no error. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**19. Inhibit rule where one alert matches both sides**

- *How to spot it:* an alert you wanted is muted, or the rule seems to do nothing.
- *How to fix it:* give source and target different labels, and set `equal` to a label both carry. ([am-config](https://prometheus.io/docs/alerting/latest/configuration/))

**20. Expecting a rule-file change to apply by itself**

- *How to spot it:* you edited a rule and the old behaviour continues.
- *How to fix it:* send `SIGHUP` to Prometheus (applied only if all rule files are well-formed), or restart it. Check first with `promtool check rules`. ([recording-rules](https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/))

**21. Treating `error_max_turns` or `error_max_budget_usd` as success**

- *How to spot it:* the run ended with no `result`, and the dashboard shows it as fine.
- *How to fix it:* count `ResultMessage.subtype`, alert on non-`success` rates, and leave budget headroom because spend can pass the cap. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**22. Scraping a Cloud Run sidecar with throttled CPU**

- *How to spot it:* gaps in the custom metrics at low traffic.
- *How to fix it:* use instance-based billing (always-allocated CPU), as the page recommends. ([run-sidecar](https://docs.cloud.google.com/run/docs/monitoring-managed-prometheus-sidecar))

**23. Using a Grafana `localhost` URL from inside a container**

- *How to spot it:* the data source test fails although Prometheus is up.
- *How to fix it:* `localhost` is the Grafana container. Use the host name or `http://host.docker.internal:9090`. ([grafana-ds](https://grafana.com/docs/grafana/latest/datasources/prometheus/configure/))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your service fails every request starting at 10:00:00. Walk through everything that happens until a person is notified. Name each component, each interval or waiting period that adds delay, and the two states the alert passes through. Then say how you would confirm the state without opening the alerts view.
2. A colleague proposes three alerts: "more than 10 errors in 5 minutes", "average latency above 3 seconds", and "page whenever the order-lookup tool times out". Say what is wrong with each and write, in words, the alert you would use instead.
3. Why does an agent service need a cost alert when it already has error and latency alerts? Describe a fault that only the cost alert would catch. Then compare two sources of cost data, and say which you would alert on and which you would use to check the bill, and why.

**More prompts (added 2026-11, deepening)**

4. Explain the SLI, SLO, error budget and burn rate for an agent. For a 99.9% SLO, work out the threshold for a burn rate of 14.4. Say why the rule ANDs a 1-hour window with a 5-minute window, and what reset time is.
5. Your service now has three instances. Rewrite the p95 expression so it is correct, and say what goes wrong if you average per-instance quantiles or forget `le`.
6. Write the two expressions that detect a dead service, and say which failure each one catches that the other does not. Add the third check for a service that is alive but idle.
7. Describe how an alert with `severity="page"` travels through the Alertmanager route tree, grouping, inhibition and a webhook. Say what a silence does.
8. Name four agent-specific signals beyond latency, errors and cost. For each, say which field or label it comes from.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Google SRE Book: Monitoring Distributed Systems — https://sre.google/sre-book/monitoring-distributed-systems/
- Prometheus: Alerting practices — https://prometheus.io/docs/practices/alerting/
- Prometheus: Alerting rules — https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
- Prometheus: Query functions — https://prometheus.io/docs/prometheus/latest/querying/functions/
- Prometheus: Getting started — https://prometheus.io/docs/prometheus/latest/getting_started/
- Prometheus: Download — https://prometheus.io/download/
- Alertmanager: Overview — https://prometheus.io/docs/alerting/latest/overview/
- Alertmanager: Configuration — https://prometheus.io/docs/alerting/latest/configuration/ (the brief read only the first 100,000 of 111,593 characters)
- Prometheus Python client: Counter — https://prometheus.github.io/client_python/instrumenting/counter/
- Prometheus Python client: Histogram — https://prometheus.github.io/client_python/instrumenting/histogram/
- Prometheus Python client: HTTP exporter — https://prometheus.github.io/client_python/exporting/http/
- Prometheus Python client: Labels — https://prometheus.github.io/client_python/instrumenting/labels/
- Prometheus: Querying basics — https://prometheus.io/docs/prometheus/latest/querying/basics/
- Prometheus: Querying operators — https://prometheus.io/docs/prometheus/latest/querying/operators/
- Using the Messages API — https://platform.claude.com/docs/en/build-with-claude/working-with-messages
- Topic 13.7 lesson (platform: Cloud Run) — ../13.7-deploy-agent-service/lesson.md
- prometheus-client on PyPI — https://pypi.org/project/prometheus-client/
- Monitoring (Claude Code) — https://code.claude.com/docs/en/monitoring-usage (the brief read only the first 100,000 of 183,752 characters)
- Claude API errors — https://platform.claude.com/docs/en/api/errors
- Usage and Cost API — https://platform.claude.com/docs/en/manage-claude/usage-cost-api
- Models overview — https://platform.claude.com/docs/en/about-claude/models/overview

**Added 2026-11, deepening: further sources**

- SRE Workbook: Alerting on SLOs — https://sre.google/workbook/alerting-on-slos/
- Prometheus: Histograms and summaries — https://prometheus.io/docs/practices/histograms/
- Prometheus: Native histograms spec — https://prometheus.io/docs/specs/native_histograms/ (read to character 100000 of 155683)
- Prometheus: Recording rules — https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/
- Prometheus: Unit testing rules — https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/
- Prometheus: Naming practices — https://prometheus.io/docs/practices/naming/
- Prometheus: Jobs and instances — https://prometheus.io/docs/concepts/jobs_instances/
- Prometheus: Feature flags (exemplars) — https://prometheus.io/docs/prometheus/latest/feature_flags/
- Prometheus: OpenTelemetry guide — https://prometheus.io/docs/guides/opentelemetry/
- Alertmanager: concepts — https://prometheus.io/docs/alerting/latest/alertmanager/
- Alertmanager README (start command, port 9093, `alerting` example, `amtool silence add`) — https://github.com/prometheus/alertmanager
- Prometheus: Configuration (`alerting`, `sample_limit`, label limits) — https://prometheus.io/docs/prometheus/latest/configuration/configuration/ (read to character 100000 of 237421)
- Prometheus Python client: Gauge — https://prometheus.github.io/client_python/instrumenting/gauge/
- Prompt caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Handling stop reasons — https://platform.claude.com/docs/en/api/handling-stop-reasons
- Agent SDK: how the agent loop works — https://code.claude.com/docs/en/agent-sdk/agent-loop
- Handle tool calls (`tool_result`, `is_error`) — https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Cloud Run monitoring — https://docs.cloud.google.com/run/docs/monitoring
- Cloud Run managed Prometheus sidecar — https://docs.cloud.google.com/run/docs/monitoring-managed-prometheus-sidecar
- Google Cloud metrics list (Cloud Run types) — https://docs.cloud.google.com/monitoring/api/metrics_gcp_p_z
- Grafana: Prometheus data source — https://grafana.com/docs/grafana/latest/datasources/prometheus/configure/
- Grafana: Docker install — https://grafana.com/docs/grafana/latest/setup-grafana/installation/docker/
- Grafana: Get started with Prometheus — https://grafana.com/docs/grafana/latest/getting-started/get-started-grafana-prometheus/
- OpenTelemetry GenAI metrics — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md (old page: https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-metrics/)
- Langfuse online evaluation — https://langfuse.com/docs/evaluation/get-started/online.md

**Not verified — check in the lab before relying on it**

- No code or configuration in this lesson was run by the content team. (A separate code check on 2026-11-27 ran the Part 1 service: it served `/metrics` on a free port. Its only failure was port 8000 already in use on the test machine. PromQL and YAML were not run.)
- The error-ratio expression divides one `rate()` by another, and the `sum(rate(...)) / sum(rate(...))` form. The `sum`, `by` and matcher syntax is documented, but there is no docs example of arithmetic between two series. The same applies to the recording-rule divisions and the minimum-traffic condition in Part 4.
- The exact YAML of the docs' own alert rule sample. The `prometheus.yml` layout was assembled from field names.
- The address of the Prometheus alerts view, and whether Prometheus reads the service's metrics at `/metrics` without extra configuration.
- The silence form fields, silence matcher syntax, start and end times, creator and comment, expiry behaviour, `amtool` flags beyond `silence add alertname=Test_Alert`, and the last 11593 characters of the Alertmanager configuration page. (The `alerting` block and start command are now sourced from the README, Part 6a, but were not run.)
- The Prometheus configuration page's own `static_configs` example for `alertmanagers`, a `metric_relabel_configs` `drop` example, and what exactly `scrape_samples_scraped` and `scrape_series_added` count.
- Whether `promtool test rules` passes when `exp_annotations` is left out, how `{{ $value }}` is formatted in the expanded annotation (`0.5` is our expectation), and where `promtool` is installed from.
- The tool-call counter and the per-request cost and token queries are content-team construction. The tool-use page defines no metric or query. How to count server-tool errors, and the `tool_use_id` wiring in a full loop, were not verified.
- How the SDK object exposes `usage` in Python, and how to read the API error type from an SDK exception.
- Whether `claude_code.cost.usage` is a counter, its exact name in Prometheus form, and whether the Claude Code Prometheus exporter converts delta to cumulative temporality.
- The cache-write price multiplier (not in the brief) and the Anthropic pricing page. Prices are from the models overview table.
- The Usage and Cost Analytics API was not opened.
- The exact Docker image name for Prometheus, and the OSS Grafana `docker run` line (a substitution) and its default login.
- Grafana panel-building steps, provisioning and Grafana-managed alerts.
- Google Cloud Monitoring alerting-policy steps, IAM or ingress effects on the sidecar and OTLP path, and the sidecar's `limits` field.
- OpenTelemetry GenAI token metrics (`gen_ai.client.inference.usage.*`).
- User-feedback monitoring, and any Anthropic source on sampled online evals. Sampled evals are verified only for Langfuse.
- A working exemplar example and Grafana exemplar-to-trace steps. The page does not say OpenMetrics format is required.
