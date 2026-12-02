# Resource brief: 13.8 Production monitoring: dashboards and alerts on error rate, latency and cost

Outcome: set alerts on error rate, latency and cost for a deployed agent and show one alert firing. Prerequisites: 13.7, 9.5. JD: R8, P2. Brief built 2026-11-25.

Reading note: pages were read through WebFetch (processed text, not raw HTML). The 13.7 folder now exists: its brief (`lessons/13-cicd-and-deployment/13.7-deploy-agent-service/resources.md`, Reading note and Section 2) says the hosted environment is Google Cloud Run (with Docker Compose as the local fallback), and that a Google Cloud project with billing is needed. This brief still uses a vendor-neutral stack (Prometheus metrics plus Prometheus alert rules) that works on any host, including a local run of the 13.7 service, with no account. The "Notes for the content team" section says 13.8 may need a cloud account: say so at the top of the lab and offer the local Prometheus route. The 9.5 brief (OpenTelemetry, `claude_code.*` telemetry) exists in `lessons/09-evaluation-and-observability/9.5-observability-and-tracing/resources.md`; names there are reused.

## 1. Key facts

1. The four golden signals: Latency = "The time it takes to service a request."; Traffic = "A measure of how much demand is being placed on your system..."; Errors = "The rate of requests that fail, either explicitly (e.g., HTTP 500s)" and related failures; Saturation = "How "full" your service is." https://sre.google/sre-book/monitoring-distributed-systems/
2. Monitoring answers two questions: the "what's broken" is the symptom, the "why" is a (possibly intermediate) cause. https://sre.google/sre-book/monitoring-distributed-systems/
3. Good page rules: "Every page should be actionable." "Every page response should require intelligence." Do not alert just because "something seems a bit weird". https://sre.google/sre-book/monitoring-distributed-systems/
4. Prometheus alerting practice: "alert on symptoms rather than causes"; "Allow for slack in alerting to accommodate small blips"; "avoid having pages where there is nothing to do". https://prometheus.io/docs/practices/alerting/
5. For online serving systems: "Typically alert on high latency and error rates as high up in the stack as possible."; "Only page on latency at one point in a stack."; "For error rates, page on user-visible errors." https://prometheus.io/docs/practices/alerting/
6. Metamonitoring (the page's spelling; also written meta-monitoring): the page says it is important to have confidence that monitoring is working, and that alerts are needed to confirm Prometheus servers, Alertmanagers, PushGateways and other monitoring infrastructure are available. It says a blackbox test of the whole alert path (for example PushGateway to Prometheus to Alertmanager to email) is preferable to separate alerts for each component, and that supplementing whitebox monitoring with external blackbox monitoring can catch problems and acts as a fallback if internal systems completely fail. https://prometheus.io/docs/practices/alerting/
7. Prometheus `Counter(name, documentation, labelnames=(), namespace='', subsystem='', unit='', registry=REGISTRY)`; `inc(amount=1, exemplar=None)` (non-negative); `count_exceptions(exception=Exception)` works as decorator or context manager. A `_total` suffix is added when the series is exposed (a name already ending `_total` has it stripped then re-added). https://prometheus.github.io/client_python/instrumenting/counter/
8. Prometheus `Histogram(name, documentation, labelnames=(), namespace='', subsystem='', unit='', registry=REGISTRY, buckets=DEFAULT_BUCKETS)`. Default buckets run `.005` to `10.0` plus `+Inf` (seconds, tuned for web/RPC latency); override with an ascending list e.g. `buckets=[.1, .5, 1, 2, 5]`. `observe(amount)` records one value; `time()` is a decorator or context manager that times a block in seconds. `le` is reserved and cannot be a label name. https://prometheus.github.io/client_python/instrumenting/histogram/
9. A histogram exposes three series: `<name>_bucket{le="<bound>"}` (cumulative counts), `<name>_sum`, `<name>_count`. https://prometheus.github.io/client_python/instrumenting/histogram/
10. `start_http_server(8000)` runs an HTTP server in a daemon thread; the counter page's example comments that metrics are exposed at `http://localhost:8000/metrics`. The HTTP page itself says to visit `http://localhost:8000/`. https://prometheus.github.io/client_python/exporting/http/ and https://prometheus.github.io/client_python/instrumenting/counter/
11. PromQL `rate(v range-vector)` = per-second average rate of increase; use only with counters; best suited for alerting; apply `rate()` before any aggregation, otherwise counter resets from restarts go undetected. `increase()` is for human readability; recording rules should use `rate`. https://prometheus.io/docs/prometheus/latest/querying/functions/
12. `histogram_quantile(φ, b)` computes the φ-quantile (0 ≤ φ ≤ 1) from a classic histogram. Page example: `histogram_quantile(0.9, rate(http_request_duration_seconds_bucket[10m]))`. It interpolates inside the bucket; with no observations it returns `NaN`. The page also says: "If a quantile is located in the highest bucket, the upper bound of the second highest bucket is returned." and "The highest bucket must have an upper bound of +Inf. (Otherwise, NaN is returned.)" and "If b contains fewer than two buckets, NaN is returned." https://prometheus.io/docs/prometheus/latest/querying/functions/
13. Alerting rule fields: `alert` (name), `expr` (condition), `for` (optional; wait this long between first seeing the expression true and firing), `keep_firing_for` (optional; keep firing this long after the condition last held), `labels` (extra labels, e.g. severity), `annotations` (longer informational text). https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
14. Alert states: elements active but not yet past `for` are "pending"; after `for` is satisfied the alert is firing. Without `for`, an alert becomes active on the first evaluation and deactivates on the first evaluation where the condition is not met. https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
15. For pending and firing alerts Prometheus stores `ALERTS{alertname="<alert name>", alertstate="<pending or firing>", <additional alert labels>}`, value `1` while active. You can query `ALERTS` to see what is firing. https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
16. Templating in labels and annotations: `{{ $labels.<labelname> }}` inserts a label value, `{{ $value }}` the evaluated number; `$externalLabels` holds configured external labels. https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
17. Roles: "Alerting rules in Prometheus servers send alerts to an Alertmanager." The Alertmanager "manages those alerts, including silencing, inhibition, aggregation" and sends notifications "via methods such as email, on-call notification systems, and chat platforms." https://prometheus.io/docs/alerting/latest/overview/
18. Alertmanager route settings and defaults: `group_by` (labels used to group alerts); `group_wait` default 30s (wait before first notification for a new group); `group_interval` default 5m (wait before further notifications for an existing group); `repeat_interval` default 4h (wait before repeating the last notification). A `webhook_configs` receiver takes `url` (HTTP POST endpoint; `url` and `url_file` are mutually exclusive). Read only the first 100000 of 111593 characters of this page. https://prometheus.io/docs/alerting/latest/configuration/
19. Prometheus config: `global.scrape_interval` (example 15s), `evaluation_interval` (example 15s, "Evaluate rules every 15 seconds"), `rule_files` lists rule files to load, `scrape_configs` has `job_name` and `static_configs` with `targets`. Run with `./prometheus --config.file=prometheus.yml`; web UI on port 9090. https://prometheus.io/docs/prometheus/latest/getting_started/
20. The agent's own telemetry: Claude Code/Agent SDK can export metrics with `OTEL_METRICS_EXPORTER` values `console`, `otlp`, `prometheus`, `none`; for Prometheus the metrics are "scraped from `http://localhost:9464/metrics`" (set `CLAUDE_CODE_ENABLE_TELEMETRY=1` and `OTEL_METRICS_EXPORTER=prometheus`). Metrics export interval default `OTEL_METRIC_EXPORT_INTERVAL` 60000 ms. https://code.claude.com/docs/en/monitoring-usage
21. Claude Code metric names: `claude_code.cost.usage` ("Cost of the Claude Code session", unit USD, incremented after each API request; attributes include `model`, `query_source`, `speed`, `effort`) and `claude_code.token.usage` (`type` = `input`, `output`, `cacheRead`, `cacheCreation`; `input` excludes cache tokens). With `prometheus` as the only exporter, the units USD/tokens/s are omitted from names to stay valid Prometheus text. Default temporality is `delta`. The page has no alerting example. (Only chars 0-100000 of 183752 read.) https://code.claude.com/docs/en/monitoring-usage
22. Claude API error types by HTTP status: 400 `invalid_request_error` (also returned when an organization or workspace spend limit you set is reached); 401 `authentication_error`; 402 `billing_error`; 403 `permission_error`; 404 `not_found_error`; 409 `conflict_error`; 413 `request_too_large`; 429 `rate_limit_error` (rate limit hit, tier monthly spend cap, or Claude Code workspace spend limit; a tier spend-cap 429 has no `retry-after` header); 500 `api_error` (retry only if `x-should-retry` is not `false`); 504 `timeout_error`; 529 `overloaded_error` (API temporarily overloaded, can occur under high traffic across all users). https://platform.claude.com/docs/en/api/errors
23. The SDK retries a failed request up to two times (three attempts in all) by default; `max_retries` on the client changes it, `0` turns it off. An error can occur mid-stream after a 200 response; the SDK does not retry an error in a stream. https://platform.claude.com/docs/en/api/errors
24. Cost data from Anthropic: the Usage and Cost API (`/v1/organizations/usage_report/messages` and `/v1/organizations/cost_report`) is "a legacy API and remains supported"; new integrations should use the Usage and Cost Analytics API. Needs an Admin API key (`sk-ant-admin01-...`) or other admin credential; workspace API keys do not work; not available to claude.ai Team plan or individual Console accounts without an organization. Data "typically appears within 5 minutes", polling once per minute is supported. Cost endpoint is daily (`1d`) only; usage endpoint buckets `1m`, `1h`, `1d`. https://platform.claude.com/docs/en/manage-claude/usage-cost-api
25. The same page lists partner observability integrations that provide dashboards and alerting for Claude API usage and cost (CloudZero, Datadog, Grafana Cloud, Harness, Honeycomb, Tempo, Vantage), and lists "Budget monitoring: Set up alerts for spending thresholds" as a use case. https://platform.claude.com/docs/en/manage-claude/usage-cost-api
26. Per-model prices (per million tokens, input / output) for cost-per-request maths: Claude Sonnet 5.5 $2 / $10; Opus 5.5 $4 / $20; Haiku 5.5 from $0.10 / from $0.50; Fable 5.2 $8 / $40. Prompt cache reads cost 10% of base input price (5% on Opus 5.5 and Sonnet 5.5). Check the Pricing page before hard-coding. https://platform.claude.com/docs/en/about-claude/models/overview
27. Aggregation: `sum(v)` sums sample values. Syntax: `<aggr-op> [without|by (<label list>)] ([parameter,] <vector expression>)` or `<aggr-op>([parameter,] <vector expression>) [without|by (<label list>)]`. `without` removes the listed labels from the result and keeps the others; `by` "drops labels that are not listed in the `by` clause". Page example: `sum without (instance) (memory_consumption_bytes)`. https://prometheus.io/docs/prometheus/latest/querying/operators/
28. Label matchers in a selector: `=` exactly equal; `!=` not equal; `=~` regex-match; `!~` does not regex-match. Regex matches are fully anchored (`env=~"foo"` is treated as `env=~"^foo$"`). Page examples: `http_requests_total{job="prometheus",group="canary"}`, `http_requests_total{environment=~"staging|testing|development",method!="GET"}`. A range vector selector appends a duration in square brackets, e.g. `http_requests_total{job="prometheus"}[5m]`. https://prometheus.io/docs/prometheus/latest/querying/basics/
29. Python client labels: `c.labels('get', '/').inc()` or `c.labels(method='get', endpoint='/').inc()`; the labels page says "All metrics can have labels, allowing grouping of related time series" and recommends initialising label values by calling `.labels()` alone. The page does NOT say that each distinct label-value combination is its own time series; that sentence in the lesson is the content team's explanation (section 7). https://prometheus.github.io/client_python/instrumenting/labels/
30. Messages API response `usage` object: the docs' example responses show `"usage": {"input_tokens": 12, "output_tokens": 6}` (also `30`/`309` and `1030`/`350` in other examples). Only these two field names were seen on that page; cache-token usage fields were not confirmed on this page (superseded by fact 55, prompt-caching page, which confirms them). https://platform.claude.com/docs/en/build-with-claude/working-with-messages

### 1b. SLIs, SLOs, error budgets and multi-window multi-burn-rate alerting (added 2026-11, deepening)

31. SLI: the SRE Workbook page gives no formal definition but recommends "using SLIs that capture the ratio of good events to total events." SLO: measures "the reliability of your platform, as experienced by your customers." Error budget: "The error budget gives the number of allowed bad events." Burn rate: "how fast, relative to the SLO, the service consumes the error budget"; a burn rate of 1 uses exactly the full budget by the end of the SLO window. The page does state the window: "With an SLO of 99.9% over a time window of 30 days, a constant 0.1% error rate uses exactly all of the error budget." (quoted from the fetch result, which cut the sentence at that point; so 30 days is the page's window, not our inference). Low-traffic services: the page's section "Low-Traffic Services and Error Budget Alerting" lists four options, under these headings (re-checked 2026-11-27): (1) "Generating Artificial Traffic" ("A system can synthesize user activity to check for potential errors and high-latency requests", but it can hide issues that affect only real users); (2) "Combining Services" ("combining their requests into a single higher-level group can detect significant events more precisely", best when they share a failure domain such as a database); (3) "Making Service and Infrastructure Changes" (reduce the user impact of a single failed request, for example require more requests before a failure counts, or lower the impact of one failure via client retries with exponential backoff and jitter, or fallback paths that capture requests for later execution); (4) "Lowering the SLO or Increasing the Window" (a lower SLO such as 99.9% to 99%, or a longer alerting window, pages engineers only for larger sustained outages; "Lowering the SLO does have a downside: it involves a product decision"). A minimum-traffic guard in the alert expression is the content team's own idea, not on the page. https://sre.google/workbook/alerting-on-slos/
32. Recommended parameters for a 99.9% SLO (page Table 5-8): Page: long window 1 hour, short window 5 minutes, burn rate 14.4, 2% of budget consumed. Page: 6 hours / 30 minutes, burn rate 6, 5% consumed. Ticket: 3 days / 6 hours, burn rate 1, 10% consumed. https://sre.google/workbook/alerting-on-slos/
33. Why two windows: the page says to "make the short window 1/12 the duration of the long window." The short window lets the alert stop once errors stop. The page defines reset time as "How long alerts fire after an issue is resolved"; a single 1-hour-window alert has a 58-minute reset time (the page calls it "still too long"); with the short window it ceases about five minutes later. https://sre.google/workbook/alerting-on-slos/
34. The page's Prometheus-style page rule ANDs a long and a short window per tier, ORs the tiers, and compares to `burn_rate * error_budget_fraction` (for a 99.9% SLO, `14.4*0.001`). Its ticket tier uses 24h/2h at 3x and 3d/6h at 1x with `severity: ticket`. See reference code D. https://sre.google/workbook/alerting-on-slos/

### 1c. Histogram correctness, native histograms, cardinality, recording rules (added 2026-11, deepening)

35. Multi-instance correctness: you cannot average summary quantiles (page marks `avg(http_request_duration_seconds{quantile="0.95"}) // BAD!`). For classic histograms aggregate buckets first: `histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))` (page marks it GOOD). https://prometheus.io/docs/practices/histograms/
36. `histogram_quantile` aggregation, from the functions page: "Since the `le` label is required by `histogram_quantile()` to deal with classic histograms, it has to be included in the `by` clause." Per-job form: `histogram_quantile(0.9, sum by (job, le) (rate(http_request_duration_seconds_bucket[10m])))`. Use `sum()` around `rate()`. https://prometheus.io/docs/prometheus/latest/querying/functions/
37. Error control: with a summary you control the error "in the dimension of φ" but cannot aggregate across instances; with a histogram you control the error "in the dimension of the observed value" through the bucket layout. The page says "If you can, use native histograms and prefer them over both classic histograms and summaries." https://prometheus.io/docs/practices/histograms/
38. Native histograms: one sample carries the whole histogram (dynamic, sparse, exponential buckets) instead of one series per bucket. "Starting with v3.8.0, native histograms are supported as a stable feature." Scraping needs `scrape_native_histograms` set explicitly (from v3.9 the old feature flag `--enable-feature=native-histograms` is a no-op); remote write needs `send_native_histograms`; "From v4 on" both default to true. Query form drops `_bucket` and `le`: `histogram_quantile(0.9, sum by (job) (rate(http_request_duration_seconds[10m])))`. https://prometheus.io/docs/specs/native_histograms/ and https://prometheus.io/docs/prometheus/latest/querying/functions/
39. Python client gap: the native-histograms page says that, as of its 2026-06-15 text, the official libraries supporting native histograms are Go, Java and Rust. The Python client is not on that list, so the lab's Python service exposes classic histograms. (Page was read only to character 100000 of 155683.) https://prometheus.io/docs/specs/native_histograms/
40. Recording rules "allow you to precompute frequently needed or computationally expensive expressions." Rule file shape: `groups:` then `- name: example` then `rules:` then `- record: code:prometheus_http_requests_total:sum` with `expr: sum by (code) (prometheus_http_requests_total)`. Names must be valid metric names. Group `interval` defaults to `global.evaluation_interval`; rules in a group run sequentially with the same evaluation time. https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/
41. Rule files reload at runtime on `SIGHUP` to the Prometheus process, applied only if all rule files are well-formed. Check without a server: `promtool check rules /path/to/example.rules.yml` (exit 0 valid, 1 error). The page does not mention a `/-/reload` endpoint. https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/
42. Cardinality: "Do not use labels to store dimensions with high cardinality (many different label values)"; "every unique combination of key-value label pairs represents a new time series, which can dramatically increase the amount of data stored." This also confirms the section-7 claim about label combinations. https://prometheus.io/docs/practices/naming/
43. Naming: use base units (seconds, bytes, not milliseconds), put a unit suffix in plural form, and an accumulating counter has `total` as a suffix; a metric must refer to a single unit. https://prometheus.io/docs/practices/naming/

### 1d. Dead-man alerts, `up`, `absent()`, saturation (added 2026-11, deepening)

44. `up`: Prometheus records it per scrape with labels `job` and `instance`; value `1` "if the instance is healthy, i.e. reachable, or `0` if the scrape failed." Other automatic series: `scrape_duration_seconds`, `scrape_samples_scraped`, `scrape_samples_post_metric_relabeling`, `scrape_series_added`. https://prometheus.io/docs/concepts/jobs_instances/
45. The alerting-rules page's own example is "# Alert for any instance that is unreachable for >5 minutes." with `expr: up == 0`. https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
46. `absent(v instant-vector)` returns an empty vector if `v` has elements and a 1-element vector with value 1 if it has none. Examples: `absent(nonexistent{job="myjob"})` gives `{job="myjob"}`; `absent(sum(nonexistent{job="myjob"}))` gives `{}` (no labels, because the aggregation drops them). `absent_over_time(v range-vector)` is the range form, e.g. `absent_over_time(nonexistent{job="myjob"}[1h])`. https://prometheus.io/docs/prometheus/latest/querying/functions/
47. Why two dead-man forms: `up == 0` fires only when a target exists and fails its scrape; if the target vanishes from `scrape_configs` there is no `up` series, and `up == 0` returns nothing. `absent(up{job="agent"})` covers that case. (This reasoning combines facts 44 to 46; the pages do not state it as a pair. See section 7.)
48. Saturation signals: Python `Gauge` has `track_inprogress()` (increments on entry, decrements on exit; decorator or context manager), `set(value)`, `inc(amount=1)`, `dec(amount=1)`, `set_function(f)`. Signature `Gauge(name, documentation, labelnames=(), namespace='', subsystem='', unit='', registry=REGISTRY, multiprocess_mode='all')`. https://prometheus.github.io/client_python/instrumenting/gauge/
49. Cloud Run platform metrics (types under `run.googleapis.com/`): `request_count` (DELTA INT64, labels `response_code`, `response_code_class`, `route`); `request_latencies` (DELTA DISTRIBUTION, unit ms, same labels); `container/instance_count` (GAUGE, label `state` = active or idle); `container/cpu/utilizations` and `container/memory/utilizations` (DELTA DISTRIBUTION, percent); `container/max_request_concurrencies` (DELTA DISTRIBUTION, peak concurrent requests per instance per minute, label `state`). Monitored resource type for services: `cloud_run_revision`. These are the platform's saturation and golden-signal metrics for a hosted service. https://docs.cloud.google.com/monitoring/api/metrics_gcp_p_z (read in chunks; the lookups were by chunk offsets 100000 to 300000 of 439922 characters) and https://docs.cloud.google.com/run/docs/monitoring

### 1e. Hosted monitoring for the Cloud Run service and dashboards (added 2026-11, deepening)

50. Cloud Run console: Cloud Run page, Services, click the service, Metrics tab; charts show deployment events. Metrics Explorer: Configuration tab, choose Resource type and Metric, then Filter / Group By / Aggregator. Alerting policies: the Cloud Run page gives no steps and points to "Create and manage alerting policies" in the Cloud Monitoring docs (that page was not opened, see section 8). It also recommends alerts on Personalized Service Health events. https://docs.cloud.google.com/run/docs/monitoring
51. Custom metrics on Cloud Run: "deploy a sidecar agent such as OpenTelemetry or Prometheus", or use log-based metrics. "Google Cloud Observability pricing applies," but "there is no charge for metrics on the fully managed version of Cloud Run" (platform metrics). https://docs.cloud.google.com/run/docs/monitoring
52. Managed Prometheus sidecar: add a container named `collector` using image `us-docker.pkg.dev/cloud-ops-agents-artifacts/cloud-run-gmp-sidecar/cloud-run-gmp-sidecar:1.2.0`, add annotation `run.googleapis.com/container-dependencies: '{"collector":["app"]}'`, redeploy with `gcloud run services replace run-service.yaml --region=REGION`. Default scrape config `run-gmp-sidecar`: port `8080`, path `/metrics`, interval `30s`. Custom config: `apiVersion: monitoring.googleapis.com/v1beta`, `kind: RunMonitoring`, stored in Secret Manager and mounted at `/etc/rungmp/`. https://docs.cloud.google.com/run/docs/monitoring-managed-prometheus-sidecar
53. Sidecar prerequisites and limits: enable `run.googleapis.com`, `artifactregistry.googleapis.com`, `monitoring.googleapis.com`, `logging.googleapis.com`; the service account needs `roles/monitoring.metricWriter` (the default Compute Engine account usually has it). Metrics appear in Metrics Explorer in PromQL mode, stored as `prometheus.googleapis.com/<name>/gauge` on resource `prometheus_target`. Scrapes can fail when CPU is throttled at low request volume; the page recommends instance-based billing (always-allocated CPU). Example manifests use `run.googleapis.com/launch-stage: ALPHA`. Metrics are billed by samples ingested. Prometheus-format only (OTLP uses the OpenTelemetry sidecar). https://docs.cloud.google.com/run/docs/monitoring-managed-prometheus-sidecar
54. Grafana: add the Prometheus data source via Connections, Add new connection, search "Prometheus", Add new data source. Server URL for a local Prometheus is `http://localhost:9090`; if Grafana runs in a container, `localhost` is the Grafana container, so use the host name or `http://host.docker.internal:9090`. Scrape interval setting default is `15s` and should match Prometheus. Grafana's OSS image is `grafana/grafana`, default port 3000 (the page shows the Enterprise run command, not this one, see section 2). https://grafana.com/docs/grafana/latest/datasources/prometheus/configure/ and https://grafana.com/docs/grafana/latest/setup-grafana/installation/docker/

### 1f. Agent-specific signals (added 2026-11, deepening)

55. Tokens per request, with caching: `usage` fields are `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`, and a `cache_creation` object with `ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens`. Formula: `total_input_tokens = cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. `input_tokens` counts only tokens after the last cache breakpoint. https://platform.claude.com/docs/en/build-with-claude/prompt-caching (read to char 100000 of 155417). This corrects fact 30's open question about cache fields.
56. Cache hit rate: if both `cache_creation_input_tokens` and `cache_read_input_tokens` are 0 the prompt was not cached; shorter prompts than the model minimum (512 tokens for Sonnet 5.5, Opus 5.5 and Haiku 5.5; 1,024 for Sonnet 5 and Sonnet 4.5; 4,096 for Haiku 4.5) are processed without caching and return no error. Default cache lifetime 5 minutes, refreshed on each hit; `"ttl": "1h"` in `cache_control` costs extra. Hit-rate formula is the content team's (section 7). https://platform.claude.com/docs/en/build-with-claude/prompt-caching
57. `stop_reason` values: `end_turn` (finished naturally), `max_tokens` (hit your `max_tokens`), `stop_sequence` (emitted one of your `stop_sequences`), `tool_use` (Claude is calling a tool your app must run), `pause_turn` (server-tool loop hit its iteration limit, default 10), `refusal` (declined; check `stop_details`, consider a fallback model), `model_context_window_exceeded` (treat as truncated). A counter labelled by `stop_reason` shows truncation and refusal rates. (Page read to char 100000 of 124071.) https://platform.claude.com/docs/en/api/handling-stop-reasons
58. Turns per run and max_turns hits (Agent SDK): `max_turns` / `maxTurns` caps turns (counts each tool-call turn plus one final text-only turn), default no limit. When hit, `ResultMessage.subtype` is `error_max_turns` and there is no `result`. `max_budget_usd` / `maxBudgetUsd` caps spend (default no limit); hit gives `error_max_budget_usd`. Spend can pass the cap by up to the cost of the last response plus still-running subagents; leave headroom. https://code.claude.com/docs/en/agent-sdk/agent-loop
59. `ResultMessage.subtype` values: `success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution` (for example a cancelled request), `error_max_structured_output_retries`. Every subtype carries `total_cost_usd`, `usage`, `num_turns`, `session_id`; in Python `total_cost_usd`, `usage`, `model_usage` are optional (check for `None`). After a crash the cost fields may be zeroed. `usage` covers only the main loop; `model_usage` / `modelUsage` covers the whole tree. A single-shot `query()` raises after yielding an error result, so wrap it in try. https://code.claude.com/docs/en/agent-sdk/agent-loop
60. Tool-call error rate and retries from Claude Code telemetry: event `claude_code.tool_result` has `tool_name`, `success` (`"true"`/`"false"`), `duration_ms`, `error_type`; event `claude_code.api_request` has `model`, `duration_ms`, `cost_usd`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_creation_tokens`, `request_id`; event `claude_code.api_error` has `status_code` (absent for connection failures), `attempt` ("number of attempts made, including the initial request"), `model`, `duration_ms`. These are events (logs), not Prometheus metrics. Metrics list on that page: `claude_code.session.count`, `lines_of_code.count`, `pull_request.count`, `commit.count`, `cost.usage`, `token.usage`, `code_edit_tool.decision`, `active_time.total`. (Page read only to char 100000 of 183752.) https://code.claude.com/docs/en/monitoring-usage
61. 529 share: the API error page names `overloaded_error` for HTTP 529 (fact 22). The share is the content team's ratio (section 7); neither page defines such a metric.
62. OpenTelemetry GenAI agent metrics (status: Development, so names may change): `gen_ai.invoke_agent.duration` (Histogram, `s`, buckets 0.1 up to 86400), `gen_ai.invoke_agent.inference_calls` (Histogram, `{inference_call}`, buckets 1,2,4,...,128), `gen_ai.invoke_agent.tool_calls` (Histogram, `{tool_call}`, same buckets). Client: `gen_ai.client.operation.duration` (Histogram, `s`, buckets 0.01 to 60; the page says do not report it for inference, embeddings, execute tool or invoke agent operations). Server: `gen_ai.server.request.duration`, `gen_ai.server.time_to_first_token`, `gen_ai.server.time_per_output_token`. Token metrics (`gen_ai.client.inference.usage.*`) live in a separate document that was not opened. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md (the old opentelemetry.io page says it is no longer maintained and points to the semantic-conventions-genai repository: https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-metrics/)

### 1g. Online quality monitoring (added 2026-11, deepening)

63. Langfuse online evaluation (a vendor tool, one example of the practice): a rule "defines which incoming observations are scored: filters, sampling rate, and one or more evaluators." Evaluator types: LLM-as-a-Judge, decision-model, code. LLM-as-a-Judge and decision-model evaluators need an LLM connection; code evaluators do not. Before activating, review the last seven days of matching volume and, for LLM-as-a-Judge, "review the estimated cost and lower the sampling rate if needed." New matching observations receive scores as they arrive; you can open one to see the judge's reasoning and chart the score with score analytics or a dashboard. https://langfuse.com/docs/evaluation/get-started/online.md
64. No official Anthropic page on sampled production evals or user-feedback scoring was opened in this run; the user-feedback part is NOT VERIFIED (section 8). The mechanism for judges themselves is in the 9.2 brief.

### 1h. Alertmanager routing, inhibition, silences, notifications (added 2026-11, deepening)

65. Route fields: `receiver`; `group_by` (special value `...` disables aggregation); `matchers` (`match`/`match_re` are deprecated); `continue` (default false; true keeps checking later sibling routes); `routes` (child routes form a tree); `group_wait` 30s; `group_interval` 5m; `repeat_interval` 4h; `mute_time_intervals` and `active_time_intervals` (not inherited from the parent). Matcher operators `=`, `!=`, `=~`, `!~`. https://prometheus.io/docs/alerting/latest/configuration/ (read to char 100000 of 111593)
66. Inhibition: `inhibit_rules` entries have `source_matchers`, `target_matchers`, `equal` (plus a `name`). "An alert matching the target matchers is muted while an alert matching the source matchers exists", provided the `equal` labels carry the same values on both. A missing label and an empty label are treated as the same; if none of the `equal` labels are present, the rule still applies. Self-inhibition (re-checked 2026-11-27): the page says "To prevent an alert from inhibiting itself, an alert that matches both the target and the source side of a rule cannot be inhibited by alerts for which the same is true (including itself)." and "However, we recommend to choose target and source matchers in a way that alerts never match both sides." So matching both sides is a recommendation to avoid, not a prohibition; the documented special case stops such an alert from inhibiting itself. (The first sentence is given in full in the task's fix list; the fetch tool returned its opening words and a paraphrase of the rest, and the second sentence verbatim.) https://prometheus.io/docs/alerting/latest/configuration/
67. Definitions: Grouping "categorizes alerts of similar nature into a single notification." Inhibition is "suppressing notifications for certain alerts if certain other alerts are already firing." Silences "mute alerts for a given time" and "are configured in the web interface of the Alertmanager." Alertmanager supports HA clustering; Prometheus should point to a list of all Alertmanagers rather than load balancing across them. https://prometheus.io/docs/alerting/latest/alertmanager/
68. Receivers: `webhook_configs` has `url` or `url_file` (mutually exclusive), `send_resolved` (default true), `max_alerts`, `timeout`; default JSON body has `version`, `groupKey`, `status`, `receiver`, `groupLabels`, `commonLabels`, `commonAnnotations`, `externalURL`, and an `alerts` array (each with `status`, `labels`, `annotations`, `startsAt`, `endsAt`, `generatorURL`, `fingerprint`). `pagerduty_configs` has `routing_key` / `routing_key_file` (Events API v2) or `service_key` / `service_key_file` (Prometheus integration). `slack_configs` has `api_url` / `api_url_file`, `channel` (required), `send_resolved` (default false), `title`, `text`. https://prometheus.io/docs/alerting/latest/configuration/
69. Test alert rules without waiting: `./promtool test rules test.yml`. A test file has `rule_files`, `evaluation_interval` (default 1m), and `tests` with `interval`, `input_series` (each `series` and `values`), and `alert_rule_test` (`eval_time`, `alertname`, `exp_alerts` with `exp_labels` and `exp_annotations`; an empty `exp_alerts` asserts nothing fires). `values` notation: `a+bxn` expands to `a, a+b, ... a+n*b`; `axn` repeats `a` n+1 times; `_` is a missing sample; `stale` is a stale sample; `1 _x3 stale` becomes `1 _ _ _ stale`. https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/

### 1i. OpenTelemetry push versus scrape, exemplars (added 2026-11, deepening)

70. Push: Prometheus has an OTLP receiver, off by default, enabled with `--web.enable-otlp-receiver`, serving `/api/v1/otlp/v1/metrics`. Sender env vars from the guide: `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT=http://localhost:9090/api/v1/otlp` (the `/v1/metrics` suffix is appended), `OTEL_TRACES_EXPORTER=none`, `OTEL_LOGS_EXPORTER=none`, `OTEL_METRIC_EXPORT_INTERVAL` (default 60 s), `OTEL_SERVICE_NAME`, and `OTEL_RESOURCE_ATTRIBUTES=service.instance.id=...` unique per instance. https://prometheus.io/docs/guides/opentelemetry/
71. OTLP name and temporality handling: setting `otlp.translation_strategy` defaults to `UnderscoreEscapingWithSuffixes` (dots become underscores and type/unit suffixes are added); other values `UnderscoreEscapingWithoutSuffixes`, `NoUTF8EscapingWithSuffixes`, `NoTranslation`. Resource attributes become labels on `target_info`; `job` and `instance` come from `service.name` and `service.instance.id`. Prometheus uses cumulative temporality by default; delta support is experimental behind feature flag `otlp-deltatocumulative`. This resolves the earlier open point about dots becoming underscores. https://prometheus.io/docs/guides/opentelemetry/
72. Scrape (pull) route for the Claude Code exporter is fact 20 (`OTEL_METRICS_EXPORTER=prometheus`, port 9464). Fact 21 says the Claude Code default temporality is `delta`, and the OTLP guide says Prometheus uses cumulative temporality by default (fact 71). Whether the Claude Code Prometheus exporter converts between them is not stated in the parts opened (section 8).
73. Exemplars: "Exemplars are references to data outside of the MetricSet." Enable storage with `--enable-feature=exemplar-storage`. The page says OpenMetrics "introduces the ability for scrape targets to add exemplars to certain metrics" but does not state that the OpenMetrics format is required. The Python `Counter.inc(amount=1, exemplar=None)` accepts an exemplar (fact 7). https://prometheus.io/docs/prometheus/latest/feature_flags/

### 1j. Fix-list additions: `and` semantics, Alertmanager wiring, scrape limits, unit-test labels (added 2026-11-27, deepening)

74. `and` (operators page, same page as fact 27): result consists of "elements of `vector1` for which there are elements in `vector2` with exactly matching label sets." "The metric name and values are carried over from the left-hand side vector." So in `A and B`, the value (and `{{ $value }}` in an alert) is A's value. For `or`: "all original elements (label sets + values) of `vector1`" plus elements of `vector2` without matching label sets in `vector1`. `unless`: elements of `vector1` with no matching element in `vector2`. https://prometheus.io/docs/prometheus/latest/querying/operators/
75. Connect Prometheus to Alertmanager (Alertmanager README example): `alerting:` then `alertmanagers:` then `- static_configs:` then `- targets:` then a list such as `alertmanager1:9093`. The Prometheus configuration page shows only the skeleton `alerting: alert_relabel_configs: [...] alertmanagers: [ - <alertmanager_config> ... ]` ("Alerting specifies settings related to the Alertmanager.") and its read portion has no `static_configs` example for it. README advises listing all Alertmanager instances rather than load balancing. https://github.com/prometheus/alertmanager and https://prometheus.io/docs/prometheus/latest/configuration/configuration/
76. Start Alertmanager (README): `./alertmanager --config.file=<your_file>` (after building from source). Docker option on the README: `docker run --name alertmanager -d -p 127.0.0.1:9093:9093 quay.io/prometheus/alertmanager`. Web UI and API default port 9093 ("reachable at http://localhost:9093/"); cluster listener 9094. https://github.com/prometheus/alertmanager
77. amtool silence example on the README: `amtool silence add alertname=Test_Alert`. The silence matcher fields, times, creator and comment are NOT on that page (see section 8). https://github.com/prometheus/alertmanager
78. Scrape limits (`scrape_config`; all default `0` = no limit): `sample_limit` "Per-scrape limit on the number of scraped samples that will be accepted." If exceeded, "the entire scrape will be treated as failed." `label_limit` (labels per sample), `label_name_length_limit` and `label_value_length_limit` (bytes): same "entire scrape will be treated as failed" wording. `target_limit`: "Prometheus will mark the targets as failed without scraping them." `metric_relabel_configs` is listed as "List of metric relabel configurations."; the portion read (chars 0 to 100000 of 237421) has no `action: drop` example. Use `scrape_samples_scraped` and `scrape_series_added` (fact 44) to measure. https://prometheus.io/docs/prometheus/latest/configuration/configuration/
79. Unit-test expected labels (unit_testing_rules page): "These are the expanded labels and annotations of the expected alert." "labels also include the labels of the sample associated with the alert (same as what you see in `/alerts`, without series `__name__` and `alertname`)". So `alertname` is not written in `exp_labels`. The page's example lists both `exp_labels` (`severity`, `instance`, `job`) and `exp_annotations` (`summary`, `description`) with expanded template text; the page gives no explicit rule on whether omitting annotations passes, so list every annotation. https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/

### 1k. Tool-call errors in your own service (added 2026-12-02, fix round)

80. `tool_result` block fields: `tool_use_id` (the `id` of the `tool_use` block answered), `content` (optional; string or list of content blocks), `is_error` (optional): "Set to `true` if the tool failed or the call was invalid." Step 3 of the page: add a `user` message with one `tool_result` per `tool_use` block "even if the tool failed". https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
81. Failure mode for tool-error monitoring: on a failed client tool the app sends a `tool_result` with `is_error: true`; "Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." Claude "can then call the tool again or tell the user what happened". So a tool error does not raise out of the loop; the model reads it and carries on, which is why the service must count outcomes itself. Page example: `"content": "ConnectionError: the weather service API is not available (HTTP 500)", "is_error": true`. Server tools differ: "you don't send `is_error` results for server tools"; the API returns the error inside the tool's result block. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
82. The page does NOT define any metric, counter or query for tool error rate. A counter such as `agent_tool_calls_total{tool, outcome}` and the ratio `sum by (tool) (rate(agent_tool_calls_total{outcome="error"}[5m])) / sum by (tool) (rate(agent_tool_calls_total[5m]))` are content-team construction on documented PromQL (facts 11, 27); likewise per-request cost `sum(rate(agent_cost_usd_total[1h])) / sum(rate(agent_requests_total[1h]))` and input tokens per request `sum(rate(agent_input_tokens_total[1h])) / sum(rate(agent_requests_total[1h]))`. Metric names are ours (see section 7).

## 2. Setup facts

- Python package for app metrics: `pip install prometheus-client` (version 0.26.0, Python 3.9+). https://pypi.org/project/prometheus-client/
- Prometheus server: download a release, then `tar xvfz prometheus-*.tar.gz`, `cd prometheus-*`, `./prometheus --config.file=prometheus.yml`; UI at http://localhost:9090; data stored in `./data`. https://prometheus.io/docs/prometheus/latest/getting_started/
- Prometheus Docker images live in the `prom/` Docker Hub namespace per the download page; the exact name `prom/prometheus` was not confirmed there. https://prometheus.io/download/
- Alertmanager is optional for the "show one alert firing" outcome: a rule in `rule_files` appears as pending/firing in Prometheus itself (via `ALERTS`). Alertmanager only adds routing, grouping, silencing and notification. https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/ and https://prometheus.io/docs/alerting/latest/overview/
- Model call: `ANTHROPIC_API_KEY`; current model IDs `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-haiku-5-5`, `claude-fable-5-2`. Every real model call costs a little; use Haiku 5.5 or a mock to keep cost low. https://platform.claude.com/docs/en/about-claude/models/overview
- Cost alert via Anthropic data needs an Admin API key in an organization (not a personal Console account), sent in the `x-api-key` header with `anthropic-version: 2026-10-21` as the page's examples show; env var name used in the page's examples: `ANTHROPIC_ADMIN_KEY`. https://platform.claude.com/docs/en/manage-claude/usage-cost-api
- A hosted environment from 13.7 may need a cloud account (content-team note). No-account route: run the agent and Prometheus locally. No account is needed for the Prometheus stack.

### Setup facts added 2026-11, deepening

- Local Alertmanager/Grafana are optional extras. Grafana OSS image `grafana/grafana`, port 3000; the page shows only the Enterprise command, so `docker run -d -p 3000:3000 --name=grafana grafana/grafana` is the fetch tool's substitution, not a verbatim line. Default login not stated on the page opened. https://grafana.com/docs/grafana/latest/setup-grafana/installation/docker/
- Check Prometheus readiness: `curl -s http://localhost:9090/-/ready`. https://grafana.com/docs/grafana/latest/getting-started/get-started-grafana-prometheus/
- Validate and test rules offline with `promtool`: the pages show `promtool check rules <file>` and `./promtool test rules test.yml`. Where `promtool` is installed from is not stated on those pages. https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/ and https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/
- OTLP push to local Prometheus: start with `--web.enable-otlp-receiver`. https://prometheus.io/docs/guides/opentelemetry/
- Cloud Run managed Prometheus sidecar: gcloud CLI, project and region set, four APIs enabled (fact 53), Google Cloud account with billing (13.7 already needs one). https://docs.cloud.google.com/run/docs/monitoring-managed-prometheus-sidecar
- Cloud Run platform metrics need no setup and "there is no charge for metrics on the fully managed version of Cloud Run" per the monitoring page. https://docs.cloud.google.com/run/docs/monitoring
- Claude Agent SDK budget cap enforcement behaviours "require Claude Code v2.1.217 or later". https://code.claude.com/docs/en/agent-sdk/agent-loop

## 3. Reference code

### A. Counters and an HTTP metrics endpoint
Source: https://prometheus.github.io/client_python/instrumenting/counter/

```python
from prometheus_client import Counter, start_http_server

REQUESTS = Counter(
    'requests_total',
    'Total HTTP requests received',
    labelnames=['method', 'status'],
    namespace='myapp',
)
EXCEPTIONS = Counter(
    'exceptions_total',
    'Total unhandled exceptions',
    labelnames=['handler'],
    namespace='myapp',
)

def handle_request(method, handler):
    with EXCEPTIONS.labels(handler=handler).count_exceptions():
        # ... process the request ...
        status = '200'
    REQUESTS.labels(method=method, status=status).inc()

if __name__ == '__main__':
    start_http_server(8000)  # exposes metrics at http://localhost:8000/metrics
    # ... start your application ...
```
Unchanged (as returned by the fetch tool; produces series like `myapp_requests_total{method="GET",status="200"}`).

### B. Latency histogram with a timer
Source: https://prometheus.github.io/client_python/instrumenting/histogram/ (two lines as returned by the fetch tool, joined)

```python
REQUEST_LATENCY = Histogram('request_duration_seconds', 'HTTP request latency', labelnames=['method', 'endpoint'], namespace='myapp', buckets=[.01, .05, .1, .25, .5, 1, 2.5, 5])

with REQUEST_LATENCY.labels(method=method, endpoint=endpoint).time():
    ...
```
Changed: put the two separately listed lines in one block and added `...` as the body of the `with`. Import (`from prometheus_client import Histogram`) not shown on the page text I received. The page's bucket list tops out at 5 s; agent calls are slower, so the lesson must pick its own buckets (see section 7).

### C. Alert rule file (shape from the docs; example rule is illustrative)
Source: https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/

```yaml
groups:
- name: web
  rules:
  - alert: HighErrorRate
    expr: job:http_errors:rate5m > 0.1
    for: 5m
    keep_firing_for: 2m
    labels:
      severity: ticket
    annotations:
      summary: Error rate is elevated
```
Changed: the fetch tool said this is "a similar illustrative rule", not the page's verbatim example (the page's own example is `HighRequestLatency`, group `example`, `expr: job:request_latency_seconds:mean5m{job="myjob"} > 0.5`, `for: 10m`, `keep_firing_for: 5m`, label `severity: page`). The field names and structure are from the page; `job:http_errors:rate5m` is a made-up recording-rule name and the learner must replace it with a real expression. Label values: `page` appears in the docs' example; `severity: ticket` above is the content team's choice, not from the page.

### Reference code added 2026-11, deepening

### D. Multi-window multi-burn-rate page rule (99.9% SLO)
Source: https://sre.google/workbook/alerting-on-slos/

```yaml
expr: (
        job:slo_errors_per_request:ratio_rate1h{job="myjob"} > (14.4*0.001)
      and
        job:slo_errors_per_request:ratio_rate5m{job="myjob"} > (14.4*0.001)
      )
    or
      (
        job:slo_errors_per_request:ratio_rate6h{job="myjob"} > (6*0.001)
      and
        job:slo_errors_per_request:ratio_rate30m{job="myjob"} > (6*0.001)
      )
severity: page
```
Unchanged from the fetch result, which gave `expr` and `severity` only; the page's `severity` is shown as a bare line, so in a real rule file it goes under `labels:`. The `job:slo_errors_per_request:ratio_rate*` names are recording rules the learner must define (see E).

### E. Recording rule file
Source: https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/

```yaml
groups:
  - name: example
    rules:
    - record: code:prometheus_http_requests_total:sum
      expr: sum by (code) (prometheus_http_requests_total)
```
Unchanged.

### F. Aggregated p95 across instances, and the two dead-man expressions
Sources: https://prometheus.io/docs/practices/histograms/ (first line), https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/ (`up == 0`), https://prometheus.io/docs/prometheus/latest/querying/functions/ (`absent` semantics)

```promql
histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))
up == 0
absent(up{job="agent"})
```
Changed: the first line is verbatim. `up == 0` is verbatim from the alerting-rules page. `absent(up{job="agent"})` is the content team's application of the documented `absent(nonexistent{job="myjob"})` pattern; `job="agent"` is a placeholder. For this lab's metric the first line becomes `myapp_request_duration_seconds_bucket` (name from sample B).

### G. Alertmanager config skeleton (content-team construction, not an official sample)
Built only from field names listed on https://prometheus.io/docs/alerting/latest/configuration/ ; the page's own full example was returned only as a description, so no verbatim sample was read.

```yaml
route:
  receiver: default
  group_by: [alertname]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - matchers: ['severity="page"']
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
Changed: this is not copied from a page. Every key is documented; the receiver names, URLs and the AgentDown inhibition are invented for the lesson (source alert renamed from AgentDown to AgentTargetDown to match the lesson and lab). Note: if AgentTargetDown is relabelled `severity: critical` (as the lesson and lab do) so it does not match both sides of the rule, the child route must match both values, for example `severity=~"page|critical"`; this skeleton shows only `severity="page"`. Not run. To see a notification without an account, point the webhook URLs at a small local HTTP listener. The matcher string quoting style (list of quoted strings) follows the page's note to quote matchers at the YAML level.

## 4. Versions

Checked 2026-11-25.
- `prometheus-client` on PyPI: 0.26.0, released July 24, 2026, Python 3.9+. https://pypi.org/project/prometheus-client/
- Prometheus: 3.16.0 latest (listed 2026-11-04); 3.13.5 LTS (listed 2026-10-21). Alertmanager: 0.35.1 latest (listed 2026-11-24). https://prometheus.io/download/
- Claude API: `anthropic-version: 2026-10-21` in the Usage and Cost page examples. https://platform.claude.com/docs/en/manage-claude/usage-cost-api
- Models: see section 2. https://platform.claude.com/docs/en/about-claude/models/overview
- Claude Agent SDK version: see the 9.5 brief (0.2.189 on 2026-11-25); not re-checked here.

### Versions added 2026-11, deepening (checked 2026-11-27)
- Native histograms stable since Prometheus v3.8.0; `scrape_native_histograms` explicit from v3.9; defaults flip to true in v4. https://prometheus.io/docs/specs/native_histograms/
- Cloud Run sidecar image tag `cloud-run-gmp-sidecar:1.2.0` (per the docs sample). https://docs.cloud.google.com/run/docs/monitoring-managed-prometheus-sidecar
- OpenTelemetry GenAI metrics: status Development. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md
- Agent SDK budget cap enforcement: Claude Code v2.1.217 or later. https://code.claude.com/docs/en/agent-sdk/agent-loop
- Prometheus and Alertmanager release numbers in the earlier Versions block were not re-checked on 2026-11-27.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Google SRE Book: Monitoring Distributed Systems | https://sre.google/sre-book/monitoring-distributed-systems/ | Four golden signals, symptoms vs causes, what makes a good page | None | 30 min | Essential |
| Prometheus: Alerting practices | https://prometheus.io/docs/practices/alerting/ | What to alert on, slack, online vs batch | The page above | 10 min | Essential |
| Prometheus: Alerting rules | https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/ | `for`, `keep_firing_for`, labels, annotations, states, `ALERTS`, templating | PromQL basics | 20 min | Essential |
| Prometheus Python client: Counter and Histogram | https://prometheus.github.io/client_python/instrumenting/counter/ and https://prometheus.github.io/client_python/instrumenting/histogram/ | Adding request, error and latency metrics to Python code | Python | 20 min | Essential |
| Prometheus: Querying basics and operators | https://prometheus.io/docs/prometheus/latest/querying/basics/ and https://prometheus.io/docs/prometheus/latest/querying/operators/ | Label matchers (`=`, `!=`, `=~`, `!~`), range selectors `[5m]`, `sum`, `by`, `without` | None | 20 min | Essential |
| Using the Messages API (response `usage`) | https://platform.claude.com/docs/en/build-with-claude/working-with-messages | Example responses with `usage.input_tokens` and `usage.output_tokens` for feeding a cost counter | Anthropic SDK basics | 10 min | Essential |
| Claude API errors | https://platform.claude.com/docs/en/api/errors | Error types per status, retries, spend-limit behaviour | None | 20 min | Essential |
| Usage and Cost API (Claude) | https://platform.claude.com/docs/en/manage-claude/usage-cost-api | Admin-key usage and cost reports, freshness, partner dashboards | Admin API key (org) | 20 min | Optional |

### Resources added 2026-11, deepening

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| SRE Workbook: Alerting on SLOs | https://sre.google/workbook/alerting-on-slos/ | SLI/SLO, error budget, burn rate, multiwindow multi-burn-rate table | Golden signals page | 40 min | Essential |
| Prometheus: Histograms and summaries | https://prometheus.io/docs/practices/histograms/ | Aggregating with `sum by (le)`, bucket choice, native histograms | Histogram basics | 15 min | Essential |
| Prometheus: Recording rules and unit testing rules | https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/ and https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/ | Precompute expressions, `promtool check rules`, `promtool test rules` | Alerting rules page | 20 min | Essential |
| Cloud Run: monitoring and Prometheus sidecar | https://docs.cloud.google.com/run/docs/monitoring and https://docs.cloud.google.com/run/docs/monitoring-managed-prometheus-sidecar | Platform metrics, Metrics tab, sidecar for custom metrics | 13.7 deploy; Google Cloud project | 30 min | Essential if on Cloud Run, else Optional |
| Agent SDK: how the agent loop works | https://code.claude.com/docs/en/agent-sdk/agent-loop | `max_turns`, `max_budget_usd`, `ResultMessage.subtype`, cost fields | Agent SDK basics | 25 min | Essential |
| Alertmanager configuration | https://prometheus.io/docs/alerting/latest/configuration/ | Routes, inhibition, receivers | Alerting rules | 30 min | Optional |
| Claude API: Handle tool calls (added 2026-12-02) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls | `tool_result`, `is_error`, retry caution, server-tool difference | Tool use basics (2.2) | 10 min | Essential |
| Prometheus: OpenTelemetry guide | https://prometheus.io/docs/guides/opentelemetry/ | OTLP push receiver, name translation, temporality | 9.5 OpenTelemetry basics | 15 min | Optional |

## 6. Maturity

- Metrics, dashboards and threshold alerts on error rate, latency and traffic (golden signals, Prometheus-style alert rules): Established (long-standing practice with stable documentation).
- Alerting on LLM cost and per-request token spend: Emerging. The tooling exists (Claude cost metrics, Usage and Cost API, partner integrations) but the Usage and Cost API is labelled legacy in favour of a newer Analytics API, and `claude_code.*` metrics are Claude Code telemetry, not a general agent-service standard. This label is my judgement from those two facts.
- Agent SDK tracing used as a monitoring input: Experimental (beta per the 9.5 brief).

### Maturity added 2026-11, deepening
- SLOs, error budgets, multiwindow burn-rate alerts, recording rules, `sum by (le)` aggregation, Alertmanager routing and inhibition: Established (long-standing documented practice).
- Prometheus native histograms: Emerging. Stable since v3.8.0 per the Prometheus page, but the Python client is not among the libraries listed as supporting them.
- OpenTelemetry GenAI metrics (`gen_ai.invoke_agent.*` and others): Experimental. The page status is Development and names may change. Prometheus OTLP delta temporality is also experimental per its guide.
- Online LLM-judge sampling on production traffic: Emerging (vendor-specific tooling; no Anthropic page opened).
- Cloud Run managed Prometheus sidecar: Emerging; the docs' example manifests use `launch-stage: ALPHA`.

## 7. Team advice, not from the docs

- Alert on symptoms the user sees: error ratio, p95 latency, spend per hour, not on single failures. Use a ratio (`errors / requests` over 5 minutes), not a raw count, so traffic changes do not trigger it.
- Count errors by the Claude API error type (for example label `error_type="rate_limit_error"`) so a 529 spike (provider side) is not confused with a 400 from your own bug. Treat a 429 spend-cap and a 429 rate limit as different alerts.
- Agent runs take seconds to minutes: set histogram buckets to match (for example up to 60 s or more) or the p95 will pin at the top bucket.
- Cost metric: have the service compute USD per request from the token counts the API returns and the price table, expose it as a Counter, and alert on `increase(...[1h])` over a budget. Use the Admin-API cost report only as a daily reconciliation, because it is daily and org-level. Feed the counter from `usage.input_tokens` and `usage.output_tokens` (fact 30); check cache fields separately.
- Content team's explanation, not a page claim: each distinct combination of label values is its own time series (so cardinality grows with label combinations). Also: the 20-second-fault timing depends on the `rate()` window; a `rate(...[2m])` window keeps failures in the result for about the window length after they stop, so the time the condition holds is the burst plus the window, and this stacks with `for:`.
- A Prometheus restart loads a changed rule file and is the simple lab route. Rule files also reload at runtime on `SIGHUP` (fact 41, recording-rules page). This brief does not cover reloading `prometheus.yml` itself.
- To show an alert firing on demand, use a planted fault: a toggle that makes the tool or model call fail or sleep, set `for: 1m` and a short rate window for the lesson, then restore realistic values and explain why. Show the alert in the Prometheus UI Alerts page, then the `ALERTS` query. Then show it resolving.
- Keep label cardinality low: never label a metric by user ID, prompt, or request ID.
- Add one dead-man check: an alert on "no requests or no scrapes", otherwise a dead service looks healthy.
- Every alert gets an annotation naming the first thing to check (feeds 13.9 runbooks).
- Dashboard: one row per golden signal plus cost per hour; keep to what an on-call person needs.
- Do not send prompt text or personal data to metrics; labels are visible to everyone with dashboard access.

### Team advice added 2026-11, deepening (content-team judgement, not page claims)
- SLO choice for an agent: define the SLI as good events over total events where "good" = HTTP 2xx and a `ResultMessage.subtype == "success"`, with latency under a threshold. A 99.9% target is the SRE page's worked example; pick a looser target for an LLM agent, because the provider's own 529s count against you.
- Burn rate arithmetic: the error budget fraction is `1 - SLO` (0.001 for 99.9%). Alert threshold = burn rate times that fraction (14.4 * 0.001). Teach one tier first (1h and 5m), then add the others.
- Burn-rate alerts need traffic. At low request volume one failure can exceed the threshold; pair with a minimum-request condition, and say so in the lab.
- Dead-man: use both `up == 0` and `absent(up{job=...})`, because the first returns nothing once the target disappears from config (reasoning from facts 44 to 46). Also alert on `absent` or zero rate of `myapp_requests_total` to catch a live but idle service.
- Cache hit rate formula (ours): `rate(cache_read_tokens_total[1h]) / (rate(cache_read_tokens_total[1h]) + rate(cache_creation_tokens_total[1h]) + rate(input_tokens_total[1h]))`, using the fact 55 formula. Counters named by us.
- 529 share (ours): `sum(rate(errors_total{error_type="overloaded_error"}[5m])) / sum(rate(errors_total[5m]))`.
- Cost per request: compute USD in the service from `usage`, increment a Counter, and also record `ResultMessage.total_cost_usd` for Agent SDK runs. Do not use the Claude Code `claude_code.cost.usage` metric as the service's cost source unless the service really runs Claude Code.
- On Cloud Run use platform metrics (`request_count` by `response_code_class`, `request_latencies`) for the outer golden signals and a sidecar or OTLP for agent metrics. Because the sidecar scrape can fail when CPU is throttled, run the lab with instance-based billing or min instances (as the page recommends) and verify an `up`-equivalent exists.
- Online quality: sample a small fraction of production runs for judge scoring, store the score as a metric (a gauge or histogram) and alert on a rolling mean dropping. Alerts on judge scores are noisy; ticket severity, not page.
- Alertmanager: page only on `severity="page"`; use inhibition so a dead-service alert suppresses latency and error alerts for the same `job`. Treat silences as time-boxed and record who set them.
- Grafana is optional for the outcome ("show one alert firing"); the Prometheus UI is enough. If shown, build one row per golden signal plus cost per hour.
- Native histograms: mention, do not build on them in the lab, since the Python client page set shows classic histograms only.

## 8. Could not verify

- Cloud Run: the monitoring and sidecar pages were opened (facts 49 to 53); still unopened is the Cloud Monitoring "Create and manage alerting policies" page. No Grafana Cloud, Datadog or CloudWatch pages were opened either.
- The exact verbatim YAML from the Prometheus alerting-rules page (the fetch tool paraphrased it); the exact `prom/prometheus` Docker image name; whether the Prometheus UI path for alerts is `/alerts` (not read on any page opened).
- Alertmanager page: last 11593 of 111593 characters not read. Monitoring (Claude Code) page: only chars 0-100000 of 183752 read; the Prometheus exporter port note and metric names come from that portion.
- Whether `claude_code.cost.usage` is a counter or histogram (page does not state the instrument type) and its exact name after Prometheus conversion (dots become underscores is an assumption; not stated).
- Cache-related `usage` field names: not on the Messages API pages opened, but superseded by fact 55 (prompt-caching page), which confirms them. Still unopened: the Usage and Cost Analytics API (`/v1/organizations/analytics/cost`, mentioned only in a search summary; not opened).
- Anthropic pricing page was not opened; prices come from the Models overview table.

### Could not verify, added 2026-11, deepening
- Cloud Monitoring "Create and manage alerting policies" page (steps, MQL/PromQL conditions, notification channels) was not opened; no Cloud Run alert-policy click path or `gcloud` command is verified.
- Grafana: dashboard-from-PromQL steps, default login and provisioning were not on the pages opened; Grafana-managed alert rules not verified. The OSS `docker run` line is a substitution.
- Alertmanager: the page's full example config was returned only as a description, and its last 11593 characters were not read; only the one-line `amtool silence add alertname=Test_Alert` on the README (fact 77) is verified; silence matcher, start/end, creator and comment fields and the web UI form were not read on any page (the overview page says only that silences are set in the web interface). Prometheus configuration page: read only chars 0 to 100000 of 237421; the `<alertmanager_config>` field list and `<relabel_config>` drop example were not read.
- Native histograms page read only to character 100000 of 155683; Python support is inferred from the three listed libraries (Go, Java, Rust) as of the page's 2026-06-15 text.
- OpenTelemetry GenAI token metrics (`gen_ai.client.inference.usage.*`) document not opened. A search summary claimed a rename of client metrics; the opened metrics page says it describes no renamed metrics. Spec still Development.
- Claude Code monitoring page: temporality setting and whether the Prometheus exporter converts delta to cumulative, and any Prometheus metric-name conversion for `claude_code.cost.usage`, were not read.
- User-feedback (thumbs up/down) monitoring: no official source opened. Sampled online evals are verified only for Langfuse (a vendor), not for Anthropic.
- Exemplars: the Prometheus feature-flag page does not say the OpenMetrics format is required; Grafana trace-link steps not read. A working exemplar example was not opened.
- Cloud Run IAM or ingress effects on the Prometheus sidecar and OTLP path were not opened.
- Cardinality limits for the Cloud Run sidecar (`limits` field) contents were not read.
