# 13.8 Production monitoring: cheat sheet

**What it is:** metrics, dashboards and alert rules that tell a person when a deployed agent's error rate, latency or cost goes wrong. Prometheus is the lesson's tool.

## 1. Key terms

| Term | Meaning |
|---|---|
| Metric | A number about the system, measured repeatedly over time. |
| Dashboard | Page of graphs; a person must look at it (understanding). |
| Alert | Rule that watches a metric and notifies someone; works at 3 a.m. |
| Golden signals | Latency, traffic, errors, saturation. Agents add a fifth: cost (content team's addition). |
| Symptom / cause | Symptom = what the user feels. Cause = what is broken inside. Alert on symptoms. |
| Page | An alert that interrupts a person now. Must be actionable. |
| Scraping | Prometheus reads each target's metrics page on `scrape_interval`. |
| Counter | Metric that only goes up (requests, errors, dollars). |
| `rate()` / `increase()` | Per-second average rise over a window / total rise over a window. |
| Histogram | Buckets of observations: `_bucket{le=}`, `_sum`, `_count`. Needed for percentiles. |
| p95 | Value 95% of requests are at or below. |
| Label | Key-value tag on a metric (e.g. `error_type`). Keep values few. |
| Alerting rule | Named PromQL condition checked every `evaluation_interval`. |
| Pending / Firing | Condition true but `for` not met / held for whole `for`. |
| Alertmanager | Separate program: groups, silences, routes, notifies. Optional to see an alert fire. |
| Dead-man check | Alert on "no requests" or "no scrapes". |
| Metamonitoring | Confirming the monitoring system itself works. |

## 2. How it works

```text
Users -> Agent service (counters + histogram, metrics page :8000)
Prometheus (:9090) --scrape every 15s--> service
Prometheus --evaluate rules every 15s--> pending -> firing
   (optional) -> Alertmanager (group, silence, route) -> person on call
fault starts | inactive | PENDING <-- for: 1m --> | FIRING | fixed -> inactive
```

1. Request arrives; `REQUESTS.inc()` (count before anything can fail).
2. Run is timed into the histogram; failure raises `ERRORS`; success adds dollar cost to `COST`.
3. `start_http_server(8000)` publishes the numbers.
4. Prometheus scrapes and stores them with timestamps.
5. Each rule `expr` is evaluated; true means pending, held for `for` means firing.
6. State is stored as `ALERTS{alertname=..., alertstate=...}` = 1.
7. If configured, Alertmanager groups and notifies (`group_wait` 30s, `group_interval` 5m, `repeat_interval` 4h).
8. Fault fixed: alert stops next evaluation, or after `keep_firing_for`.

Delay = scrape interval + `rate()` window filling + evaluation interval + `for` + `group_wait`. Shorter = faster and noisier; longer = calmer and slower.

## 3. Syntax and commands

```bash
pip install prometheus-client
./prometheus --config.file=prometheus.yml    # UI http://localhost:9090
```

```python
REQUESTS = Counter('requests_total', 'Agent requests handled', namespace='agent')
LATENCY = Histogram('request_duration_seconds', 'Agent request latency',
                    namespace='agent', buckets=[.5, 1, 2, 5, 10, 20, 30, 60, 120])
REQUESTS.inc()
with LATENCY.time(): ...
COST.inc(tokens_in * PRICE_IN + tokens_out * PRICE_OUT)
start_http_server(8000)   # metrics at http://localhost:8000/metrics
```

```yaml
global: {scrape_interval: 15s, evaluation_interval: 15s}
rule_files: [agent_alerts.yml]
scrape_configs:
  - job_name: agent
    static_configs:
      - targets: ['localhost:8000']
```

```yaml
- alert: AgentHighErrorRatio
  expr: rate(agent_errors_total[2m]) / rate(agent_requests_total[2m]) > 0.1
  for: 1m
  labels: {severity: page}
  annotations:
    summary: "Agent error ratio is {{ $value }} (limit 0.1)"
    first_check: "Was there a release? Then read failed traces (topic 13.9)."
```

```text
histogram_quantile(0.95, rate(agent_request_duration_seconds_bucket[2m])) > 5
increase(agent_cost_usd_total[1h]) > 2                 # cost rule, no for, severity: ticket
sum(rate(agent_errors_total[2m])) / sum(rate(agent_requests_total[2m])) > 0.1   # labelled
sum by (error_type) (rate(agent_errors_total[5m]))     # one line per type
agent_errors_total{error_type="overloaded_error"}      # matchers: = != =~ !~
ALERTS                                                 # what is pending/firing
```

Rule fields: `alert`, `expr`, `for`, `keep_firing_for`, `labels`, `annotations`. Templates: `{{ $value }}`, `{{ $labels.<name> }}`.
Agent built-in metrics: `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `OTEL_METRICS_EXPORTER=prometheus`, scraped at `http://localhost:9464/metrics`; `claude_code.cost.usage`, `claude_code.token.usage` (read exact names from the metrics page).
Fault toggles in the demo: file `FAULT_ERROR` (every run fails), file `FAULT_SLOW` (every run 8 s).

## 4. Decision rules

- Use a **ratio** (errors / requests) when alerting on errors, not a raw count: raw counts track traffic. (Content team's advice.)
- Use **p95 via `histogram_quantile`** for latency, not the average: the average hides the slow tail.
- Use **`for`** when you want slack for blips, not when you need instant firing (without it the alert flaps). (Content team's advice.)
- Use **`rate()`** for alerting on counters; `increase()` only where "dollars in the last hour" must compare to a budget (docs call it human-readable).
- Page on **user-visible symptoms at one point in the stack**; not on causes already covered by a symptom alert.
- Make it a **ticket or graph**, not a page, when there is nothing to do (cost is `ticket` in the lesson).
- Alert on your **own cost counter**; use the **Usage and Cost API** to reconcile daily, not to alert (cost is daily only, needs Admin key). (Content team's advice.)
- Use a hard provider spend limit as a brake, not a warning: users then see 400/429 errors. (Content team's advice.)
- Do not use a metric alert to judge answer quality: use evaluation (module 9). Metrics say that, not why: use traces (13.9).
- Skip a full alerting stack for a script run by hand now and then. (Content team's judgement.)

## 5. Common mistakes

- Raw count alert ("errors > 10") -> alert on errors / requests over a window.
- No `for`, alert flaps -> add `for`, consider `keep_firing_for`.
- Default histogram buckets (stop at 10 s) -> pass `buckets=[...]` past your slowest normal run.
- Alerting on `_sum / _count` average -> use `histogram_quantile`.
- `rate()` on non-counters, or `sum` before `rate` -> `rate()` first, then combine.
- Unbounded labels (user ID, prompt text) -> small fixed sets; detail goes in traces.
- Label named `le` -> reserved; pick another name.
- Query empty because `_total` missing -> copy series names from `/metrics`.
- Alert never seen firing -> plant a fault, watch pending, firing, `ALERTS`, then resolve.
- Lesson values left in production -> use longer windows and `for` (docs sample uses 5m and 10m); write down why.
- Dead service looks healthy -> add a dead-man check and metamonitoring.
- All error types treated alike -> label by `error_type`; keep spend-cap 429 a separate alert.
- Waiting on the daily cost report -> alert on your own counter.
- Notification says only "HighErrorRate" -> add `annotations` with value and `first_check`.

## 6. Numbers and limits

- Default histogram buckets `.005` to `10.0` plus `+Inf` (client-histogram page).
- p95 in the top bucket returns the second-highest bucket's bound; no `+Inf` top bucket or no observations -> `NaN` (functions page).
- Lesson values: scrape/evaluation 15s, `rate` window 2m, `for: 1m`, error limit 0.1, p95 limit 5 s, cost budget $2/h. Lesson values, not production.
- SDK retries up to 2 times (3 attempts); no retry for errors mid-stream after a 200 (errors page).
- Error types: 400 `invalid_request_error`, 401 `authentication_error`, 429 `rate_limit_error`, 500 `api_error`, 504 `timeout_error`, 529 `overloaded_error` (529 = provider side; 400 = probably your bug).
- Alertmanager defaults: `group_wait` 30s, `group_interval` 5m, `repeat_interval` 4h (config page).
- Usage and Cost API: usage buckets `1m`/`1h`/`1d`, cost `1d` only, data typically within 5 minutes, Admin key `sk-ant-admin01-...` (usage-cost page).
- Cache reads cost 10% of base input price (5% on Opus 5.5 and Sonnet 5.5), so a no-cache estimate runs high (models page).
- Haiku 5.5 from $0.10 in / $0.50 out per million tokens (models page; check pricing before hard-coding).
- `prometheus-client` 0.26.0, Python 3.9+. Prometheus 3.16.0 latest, 3.13.5 LTS (checked 2026-11-25).

## 7. Interview one-liners

- **What do you alert on?** Symptoms: error ratio, p95 latency, cost per window. Prove each rule by planting a fault and watching it fire; each page actionable with a `first_check` annotation (content team's advice).
- **Why a cost alert?** A bug that makes the agent loop longer shows up as a bill, not as an error, so cost gets its own alert (content team's advice). Cost alerting is Emerging.
- **p95 alert never fires but users say it is slow?** Check buckets (default pins p95 at 10), average vs quantile, series name, window/`for`; run the `expr` in the query box.
- **Failure to notification?** Counter, scrape, rule evaluation, `rate()` window, `for` (pending then firing), Alertmanager `group_wait`, notify. Prometheus decides; Alertmanager routes.
- **How do you know alerts work?** Plant a fault, watch pending then firing, check `ALERTS`, watch it resolve; add dead-man and meta-monitoring checks.

## 7b. Added 2026-11, deepening

**SLO and burn rate** (sre.google/workbook/alerting-on-slos/)
- SLI = good events / total events. Error budget fraction = `1 - SLO` (0.001 for 99.9%). Burn rate 1 = budget used exactly by window end.
- Threshold = burn rate x budget fraction, e.g. `14.4*0.001`. Rule = (long AND short) per tier, tiers ORed.
- 99.9% table: page 1h/5m burn 14.4 (2%); page 6h/30m burn 6 (5%); ticket 3d/6h burn 1 (10%). Short window = 1/12 of long. 1h-only alert resets in 58 min.
- Needs traffic: add a minimum-request condition. Pick a looser SLO for an agent (provider 529s count against you).

**Histograms and rules**
- Multi-instance p95: `histogram_quantile(0.95, sum by (le) (rate(x_bucket[5m])))`. Never average quantiles. `le` must be in `by`; `sum()` around `rate()`.
- Native histograms: stable since Prometheus v3.8.0; `scrape_native_histograms` explicit (v4 default true); query drops `_bucket` and `le`. Python client not on the supported list (Go, Java, Rust): stay on classic.
- Recording rule: `record:` + `expr:`; `promtool check rules f.yml` (0 ok, 1 error); `SIGHUP` reloads rule files (only if all well-formed).
- Test: `./promtool test rules test.yml` (`input_series` `values: '0+10x40'`, `alert_rule_test`, `exp_alerts: []` = nothing fires).
- Cardinality: every unique label combination is a series. Names: base units, plural unit suffix, counters end `_total`.

**Dead-man and saturation**
- `up == 0` (target exists, scrape fails) AND `absent(up{job="agent"})` (target gone). Add zero-traffic rule for alive-but-idle.
- `Gauge.track_inprogress()` = in-flight runs. Cloud Run: `run.googleapis.com/` `request_count`, `request_latencies` (ms), `container/instance_count`, `container/cpu/utilizations`, `container/memory/utilizations`, `container/max_request_concurrencies`.

**Agent signals**
- Total input = `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. Both cache fields 0 = not cached. Cache read costs 10% of input (5% on Opus 5.5, Sonnet 5.5).
- Hit rate (ours) = read / (read + creation + input). 529 share (ours) = overloaded / all errors.
- `stop_reason`: `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn`, `refusal`, `model_context_window_exceeded`.
- `ResultMessage.subtype`: `success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries`. Fields `total_cost_usd`, `usage`, `model_usage` optional in Python. Budget cap can overshoot.
- Claude Code events (logs, not metrics): `claude_code.tool_result` (`success`, `error_type`), `claude_code.api_request`, `claude_code.api_error` (`attempt`, `status_code`).
- OTel GenAI `gen_ai.invoke_agent.*` metrics: status Development, names may change.
- Tool-call error rate (own service; counter and query are ours): `agent_tool_calls_total{tool, outcome}`; `sum by (tool) (rate(agent_tool_calls_total{outcome="error"}[5m])) / sum by (tool) (rate(agent_tool_calls_total[5m]))`. A failed tool sends `tool_result` with `is_error: true` and does not raise; the model reads it and may retry, so limit retries. Server tools send no `is_error` (handle-tool-calls page).
- Per request (ours): USD `sum(rate(agent_cost_usd_total[1h])) / sum(rate(agent_requests_total[1h]))`; input tokens `sum(rate(agent_input_tokens_total[1h])) / sum(rate(agent_requests_total[1h]))`. Flat while traffic moves = more traffic; rising = dearer requests.

**Alertmanager**
- Route: `receiver`, `group_by` (`...` = no grouping), `matchers`, `continue` (default false), `routes`, `group_wait` 30s, `group_interval` 5m, `repeat_interval` 4h.
- Inhibit: `source_matchers`, `target_matchers`, `equal`; target muted while source fires; avoid alerts that match both sides (page recommends it; special case: such an alert cannot be inhibited by alerts that also match both sides, including itself, but it is harder to reason about).
- Child route for pages: `severity=~"page|critical"` (dead-service alert `AgentTargetDown` is `critical` so it is not both source and target; the route must still match it).
- Wire-up: `prometheus.yml` `alerting: alertmanagers: - static_configs: - targets: [localhost:9093]`; start `./alertmanager --config.file=alertmanager.yml`; UI and API port 9093 (README).
- Silences set in the web UI (matchers by label, time-boxed; fields and expiry not verified; README has `amtool silence add alertname=Test_Alert`). Inhibition and `mute_time_intervals` live in config; a silence is a run-time decision. Webhook: `url`, `send_resolved` (default true), JSON with `alerts` array. Slack `send_resolved` default false.

**Cardinality**
- A `user_id` label on a 12-series histogram: 1,000 users = 12,000 series (our arithmetic). Measure with `scrape_samples_scraped`, `scrape_series_added`.
- `sample_limit`, `label_limit`, label length limits (default 0 = off): exceeded means the whole scrape is failed (so `up` is 0). `target_limit` marks targets failed. Fix at source; `drop` relabelling not verified.

**Push vs scrape**
- Prometheus OTLP receiver: `--web.enable-otlp-receiver`, path `/api/v1/otlp/v1/metrics`; unique `service.instance.id` per instance; cumulative by default; dots become underscores (`UnderscoreEscapingWithSuffixes`).
- Exemplars: `--enable-feature=exemplar-storage`.

**Hosted and dashboards**
- Cloud Run managed Prometheus sidecar: container `collector`, image `...cloud-run-gmp-sidecar:1.2.0`, scrape default port 8080 `/metrics` every 30s, `roles/monitoring.metricWriter`, use instance-based billing (CPU throttling breaks scrapes), launch-stage ALPHA.
- Grafana data source URL `http://localhost:9090`; in a container use `http://host.docker.internal:9090`.
- Online quality (Langfuse, vendor): rule = filters + sampling rate + evaluators; lower sampling to cut judge cost. Use ticket severity.

**Also:** `and` keeps the left-hand value, so in the fast-burn rule `{{ $value }}` is the 1h ratio. Unit test `exp_labels` omit `alertname`; list every annotation in `exp_annotations`. SLO window is 30 days (stated on the Workbook page).

**Not verified:** Cloud Monitoring alert-policy steps, Grafana panel steps, silence form fields and expiry, `amtool` flags beyond one example, `drop` relabelling, user-feedback monitoring, Claude Code metric names after conversion.

## 8. Links

- SRE Workbook, alerting on SLOs: https://sre.google/workbook/alerting-on-slos/
- Histograms and summaries: https://prometheus.io/docs/practices/histograms/
- Recording rules: https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/
- Unit testing rules: https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/
- Alertmanager configuration: https://prometheus.io/docs/alerting/latest/configuration/
- Cloud Run monitoring: https://docs.cloud.google.com/run/docs/monitoring

- Alerting rules (fields, `for`, states, `ALERTS`): https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
- Query functions (`rate`, `increase`, `histogram_quantile`): https://prometheus.io/docs/prometheus/latest/querying/functions/
- Alerting practices (symptoms, slack, metamonitoring): https://prometheus.io/docs/practices/alerting/

## 9. Maturity labels and code status

- **Maturity labels:** metrics, dashboards, threshold alerts on errors/latency/traffic = **Established**. Cost and token-spend alerting = **Emerging** (Usage and Cost API labelled legacy; `claude_code.*` is Claude Code telemetry). Agent SDK tracing as a monitoring input = **Experimental**. Added: SLOs, burn-rate alerts, recording rules, Alertmanager routing = **Established**; native histograms, Cloud Run Prometheus sidecar, online judge sampling = **Emerging**; OTel GenAI metrics = **Experimental**.
- **Code status:** all lesson code is a learning prototype, "Not run by the content team", verify it in the lab.
