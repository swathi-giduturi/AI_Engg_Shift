# 9.5 Cheat sheet: Observability and tracing

**What it is:** Logs, metrics and traces that let you follow a failed agent run from request to cause. The Claude Code CLI (a child process of the SDK) emits OpenTelemetry data. Your code only configures it. All code and commands below are learning prototypes, not run by the content team: verify them in the lab.

**Maturity:** OpenTelemetry ideas = Established. SDK tracing = Experimental (beta; names may change). Langfuse with an instrumentor, and direct OTLP to Langfuse = Emerging. GenAI semantic conventions = Experimental (status "Development").

## 1. Key terms

| Term | Meaning |
|---|---|
| Log | What happened. One JSON object per line, with a shared ID. |
| Metric | How much, how often (tokens, cost, sessions, tool decisions). |
| Trace | Why this one run behaved this way. A tree of spans. |
| Span | One unit of work. Carries span context, attributes, events, status, kind. |
| Root span | A span with no parent. |
| Span status | `Unset` = finished without error. `Error` = error. `Ok` = developer marked error-free (optional). |
| OTLP | OpenTelemetry Protocol, the wire format for telemetry. |
| Collector | A program you run that receives OTLP and shows or forwards it. |
| Exporter | The part of a program that sends telemetry out. |
| `TRACEPARENT` / `TRACESTATE` | Env vars the SDK injects when a span is active, so the agent's span becomes your span's child. |
| Semantic convention | Shared span and attribute names (GenAI: `invoke_agent`, `chat`, `execute_tool`). |

## 2. How it works

```text
handle_request                      <- your span (root), request.id
└── claude_code.interaction         <- one turn
    ├── claude_code.llm_request     <- model, duration_ms, tokens, success
    ├── claude_code.tool            <- tool_name, duration_ms, tool_use_id
    │   ├── claude_code.tool.blocked_on_user   <- decision, source
    │   └── claude_code.tool.execution         <- success, error, error_class
    └── claude_code.llm_request
```

1. Your program starts a span for the request (optional, but it links run to request).
2. `query()` starts the CLI as a child process and passes config as env vars.
3. A span is active, so the SDK injects `TRACEPARENT` and `TRACESTATE`.
4. CLI emits nothing unless `CLAUDE_CODE_ENABLE_TELEMETRY=1` and an exporter is chosen.
5. CLI batches and exports on an interval, then flushes on clean exit.
6. If export fails, the agent still runs and the data is dropped silently.

**Follow a failed run (content team's method):** request ID on root span, open trace, `claude_code.interaction`, each `llm_request` (`success`, `status_code`, `error_class`, `attempt`, `stop_reason`), each `tool.execution` (`success`, `error`, `error_class`; `tool_name` is on the parent `tool`, join on `tool_use_id`), `blocked_on_user` `decision`, compare `duration_ms`, then join log events.

## 3. Syntax and commands

Learning prototype, not run by the content team (verify in the lab). The address `http://localhost:4318` is the content team's assumption for a local collector, not confirmed by the brief: use the address your collector actually listens on. The Langfuse instrumentor snippet and the collector command are also unverified.

Switches (all values are strings):

```python
"CLAUDE_CODE_ENABLE_TELEMETRY": "1",
"CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",   # traces only
"OTEL_TRACES_EXPORTER": "otlp",
"OTEL_METRICS_EXPORTER": "otlp",
"OTEL_LOGS_EXPORTER": "otlp",
"OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
"OTEL_EXPORTER_OTLP_ENDPOINT": "http://localhost:4318",   # assumed local collector address, not confirmed
"OTEL_SERVICE_NAME": "support-agent",
"OTEL_TRACES_EXPORT_INTERVAL": "1000",   # also _LOGS_ and OTEL_METRIC_EXPORT_INTERVAL
"CLAUDE_CODE_OTEL_DIAG_STDERR": "1",     # needs Claude Code v2.1.179+
```

Pass config and see exporter errors:

```python
options = ClaudeAgentOptions(env=OTEL_ENV, stderr=show_stderr)
async for message in query(prompt=..., options=options): ...
```

Your own parent span:

```python
with tracer.start_as_current_span("handle_request") as span:
    span.set_attribute("request.id", request_id)
    try:
        async for message in query(prompt=prompt, options=options): ...
    except Exception as ex:
        span.record_exception(ex)
        span.set_status(Status(StatusCode.ERROR))
```

Own-span exporter (needs `pip install opentelemetry-exporter-otlp-proto-http`):

```python
OTLPSpanExporter(endpoint="http://localhost:4318/v1/traces")   # same assumed address
```

Local collector (4317 gRPC, 4318 HTTP, 55679 debug page; config via `--config`):

```bash
docker run -p 127.0.0.1:4317:4317 -p 127.0.0.1:4318:4318 -p 127.0.0.1:55679:55679 otel/opentelemetry-collector:0.166.0
```

Tagging and per-user attribution (percent-encode values with `quote`):

```text
OTEL_RESOURCE_ATTRIBUTES=service.version=1.4.0,deployment.environment=production
OTEL_RESOURCE_ATTRIBUTES=enduser.id=...,tenant.id=...
```

Langfuse direct OTLP (HTTP only):

```python
"OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
"OTEL_EXPORTER_OTLP_ENDPOINT": "https://cloud.langfuse.com/api/public/otel",  # EU
"OTEL_EXPORTER_OTLP_HEADERS": f"Authorization=Basic {auth},x-langfuse-ingestion-version=4",
# auth = base64("pk-lf-...:sk-lf-..."); US: us.cloud.langfuse.com; local: http://localhost:3000/api/public/otel
```

Langfuse instrumentor route (run before agent code):

```python
from openinference.instrumentation.claude_agent_sdk import ClaudeAgentSDKInstrumentor
ClaudeAgentSDKInstrumentor().instrument()
```

GenAI names (Development status): `invoke_agent {agent name}` (INTERNAL), `chat {model}` (CLIENT, `gen_ai.provider.name` = `anthropic`), `execute_tool {tool name}` (INTERNAL). Content capture: `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` = `NO_CONTENT` (default) | `SPAN_ONLY` | `EVENT_ONLY` | `SPAN_AND_EVENT`.

Hand-mapping (content team's conclusion, not documented): `claude_code.interaction` to `invoke_agent`; `llm_request` to `chat`; `tool` (+ `tool.execution`) to `execute_tool`.

### 3b. Deepening additions (added 2026-11, deepening; all unrun, verify in the lab)

SDK metrics: `claude_code.session.count`, `.lines_of_code.count`, `.pull_request.count`, `.commit.count`, `.cost.usage` (USD), `.token.usage` (`type` = input | output | cacheRead | cacheCreation; plus `model`, `query_source`, `speed`, `effort`), `.code_edit_tool.decision`, `.active_time.total` (s). `api_request` is an event, not a metric. Temporality default `delta`; set `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE=cumulative` if the backend wants it. Cardinality switches: `OTEL_METRICS_INCLUDE_SESSION_ID` (true), `_VERSION` (false), `_ACCOUNT_UUID` (true).

Instruments: Counter (only up), UpDownCounter, Gauge, Histogram (latency). Histogram = count, sum, buckets. Metric cardinality limit 2000 combinations; past it, `otel.metric.overflow=true` and grouped queries undercount.

GenAI histograms: `gen_ai.client.operation.duration`, `gen_ai.server.request.duration`, `gen_ai.server.time_to_first_token`, `gen_ai.server.time_per_output_token`, `gen_ai.invoke_agent.duration`, `.inference_calls`, `.tool_calls`; token metric `gen_ai.client.inference.operation.input_tokens`. Remote agent span: `gen_ai.client.invoke_agent` (CLIENT). Events: `gen_ai.evaluation.result`, `gen_ai.client.operation.exception`.

Sampling: head = early, cheap, cannot keep errors for sure. Tail = sees whole trace, stateful, same Collector instance per trace.

```python
TracerProvider(sampler=ParentBased(root=TraceIdRatioBased(0.1)))   # own spans only
# env: OTEL_TRACES_SAMPLER=parentbased_traceidratio  OTEL_TRACES_SAMPLER_ARG=0.1
```

Log correlation: `LoggingInstrumentor().instrument(set_logging_format=True)` with `OTEL_PYTHON_LOG_CORRELATION=true` adds `otelTraceID`, `otelSpanID`, `otelServiceName`, `otelTraceSampled`.

W3C header: `00-<32 hex trace-id>-<16 hex parent-id>-<2 hex flags>` (55 chars; sampled = lowest flag bit set, so `-01` in the spec example, `-00` not; other bits may be set, a lab run showed `-03`, so test `int(flags, 16) & 1`, not the whole ending). `tracestate`: max 32 entries. Baggage: travels in headers, no integrity check, no secrets. Span links for async or queued work. MCP carries context in `params._meta`.

Collector order: `memory_limiter` first, then `redaction`, then `tail_sampling`. List processors under `service.pipelines.<signal>.processors` or they do not run. `batch` is deprecated. Several exporters per pipeline = fan-out. `tail_sampling` and `redaction` are in the contrib distribution.

Tools (snapshot): Langfuse `/api/public/otel` (Basic auth, HTTP); LangSmith `<api>/otel` + `x-api-key`; Phoenix (ELv2, `phoenix serve`); Braintrust `/otel` + Bearer; Datadog keeps only spans with `gen_ai.*` attributes in a qualifying trace (`claude_code.*` traces qualify) and drops the rest, so add `gen_ai.*` attributes to your own root span (untested); Honeycomb `x-honeycomb-team`. Langfuse Hobby free, Core $29/mo, Pro $199/mo (2026-11-27, may change).

Eval link: `langfuse.create_score(name, value, trace_id, observation_id, data_type)`; `create_dataset_item(..., source_trace_id=...)`.

## 4. Decision rules

- Use a **trace** when asking "why did this run fail". Use a **metric** for "how often" and alerts (error rate, latency percentiles). Use a **log** for "what happened", with a shared ID.
- Use the SDK's OTLP export when you want spans, metrics and log events sent to your own OTLP backend or collector (traces are beta; you need a collector or backend). Use Langfuse when you want a ready trace viewer and accept a third-party dependency, an account or hosting, and unchecked pricing.
- Use a local collector when you want no account. Do not use the `console` exporter through the SDK.
- Use direct OTLP to Langfuse only over HTTP. Untested with `claude_code.*` spans; if it mislabels them, fall back to the instrumentor or a collector.
- Use process env for production config. Use per-call `env` only when one call differs.
- Keep content flags off unless the pipeline is approved to store that data. Use synthetic data when testing them.
- Do not rely on traces alone for runs that may be killed. Keep your own structured log line too.
- Need every failed run? Sample 100% at small scale, or tail-sample on error status. A low head-sampling rate can drop the failing run.
- Run IDs go in span attributes or log fields, never in span names or metric labels.
- Alert on error rate, duration p95, tokens per run, tool calls per run (team advice; rules belong to 13.8).
- Redact in the Collector and keep content flags off at the source. Never put secrets in baggage.

## 5. Common mistakes

- `console` exporter set in SDK env: use `otlp` (console writes to stdout, the SDK's message channel).
- Metrics and logs arrive, no spans: set both `OTEL_TRACES_EXPORTER` and `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`.
- Nothing arrives, no error: check master switch and exporter, then `CLAUDE_CODE_OTEL_DIAG_STDERR=1`.
- Short script loses data: lower the three export intervals, exit cleanly.
- OTEL vars in `.claude/settings.json` or `.claude/settings.local.json`: ignored; use shell, managed settings or `~/.claude/settings.json`.
- `claude_code.interaction` is its own root: call `query()` inside the `with` span block; do not set `TRACEPARENT` in `env`.
- TypeScript: `options.env` replaces the environment; spread `...process.env`. (Python merges.)
- Trusting only your own span's status: tool errors do not raise in your code; read `tool.execution` `success` and `error` (`success` false is expected, not confirmed: confirm in the lab).
- `record_exception` without `set_status`: call both together.
- Content flags on "to see more": unset them (`OTEL_LOG_RAW_API_BODIES` implies all others).
- Unencoded `OTEL_RESOURCE_ATTRIBUTES` values: percent-encode with `quote`.
- Log lines with no ID: one JSON object per line plus a shared ID.
- Hard-coding beta span names: pin the version, re-check on upgrade.
- Searching for `invoke_agent` or `chat` in an SDK trace: search `claude_code.*` and map by hand.
- gRPC or wrong auth to Langfuse: `http/protobuf`, `/api/public/otel`, Basic auth, version header.
- Failing run sampled away: tail-sample on `ERROR` or use 100%.
- High-cardinality labels or span names: keep IDs in attributes; metrics overflow at 2000 combinations.
- Collector processor configured but not listed in the pipeline, or `memory_limiter` not first, or deprecated `batch` added.
- No trace IDs in logs: run `LoggingInstrumentor` and set `OTEL_PYTHON_LOG_CORRELATION=true`.
- Counters flat in Prometheus-style backend (content team's reasoning): SDK default is delta; set cumulative.
- Root and handle_request spans missing in Datadog: spans with no gen_ai.* attribute are dropped; add gen_ai.* attributes to your own root span.

## 6. Numbers and limits

- Export defaults: traces and logs every 5 s, metrics every 60 s (sdk-observability).
- Ports: 4317 OTLP gRPC, 4318 OTLP HTTP, 55679 debug page (otel-collector quick start).
- Langfuse without `x-langfuse-ingestion-version=4`: data can take up to 10 minutes to appear. Self-hosted needs v3.22.0 or later. "gRPC is not supported yet" (langfuse-otel).
- Version gates: `error_class` needs Claude Code v2.1.268+; `CLAUDE_CODE_OTEL_DIAG_STDERR` v2.1.179+; events outside a span had no `trace_id` before v2.1.212 (sdk-observability).
- `OTEL_LOG_TOOL_CONTENT` output truncated at 60 KB (sdk-observability).
- Anthropic token rule: `gen_ai.usage.input_tokens` = `input_tokens` + cache read + cache write (genai-anthropic).
- Sampling defaults: `OTEL_TRACES_SAMPLER` = `parentbased_always_on`; arg 0.0 to 1.0, default 1.0. Tail sampling: `decision_wait` 30s, `num_traces` 50000. SDK batch span processor: delay 5000 ms, queue 2048, batch 512, timeout 30000 ms. Attribute count limit 128.
- Not verified: how a tool failure looks on `tool.execution` (no opened page confirms it; `success` false is only the team's expectation, so check in the lab); whether the CLI honours `OTEL_TRACES_SAMPLER`; whether SDK metrics map to GenAI metric names; which SDK metrics are counters or histograms; pricing of tools other than Langfuse.

## 7. Interview one-liners

- **A user says the answer was wrong. First step?** Take the request ID, find the root span with it, open the trace, then check `llm_request`, `tool.execution`, `blocked_on_user` and `duration_ms`, then join logs on `trace_id`, `span_id`, `tool_use_id`, `request_id`.
- **Logs vs metrics vs traces?** Log: what happened. Metric: how much and how often. Trace: why this one run behaved this way.
- **Backend is empty. What do you check?** Master switch and exporter, the beta switch for spans, stderr diagnostics (export errors are silent), export intervals, and that settings are not in repo files.
- **What belongs in telemetry?** Structure only by default (durations, model and tool names, token counts). Content flags are opt-in and need an approved pipeline.
- **Tracing is beta. How do you build on it?** Keep names in one place, pin the version, re-check on upgrade, and keep your own structured log as a backup.
- **Keep 5% of traces to save money. Good?** Head sampling cannot promise to keep a failed run. Tail sampling can (keep `ERROR` traces) but is stateful and needs all spans on one Collector instance.
- **Why not put the user ID in a metric label?** Cardinality: past 2000 combinations the attributes fold into an overflow point and grouped queries undercount. Put it on spans or logs.
- **Why GenAI conventions if the SDK uses `claude_code.*`?** They are a shared vocabulary (Development status, may change); the SDK mirrors only a few `gen_ai.*` attributes, so the span mapping is your own, undocumented.

## 8. Links

- Agent SDK observability: https://code.claude.com/docs/en/agent-sdk/observability (Essential)
- Claude Code monitoring reference: https://code.claude.com/docs/en/monitoring-usage (Essential)
- Langfuse OpenTelemetry get started: https://langfuse.com/docs/opentelemetry/get-started (Essential)
- OpenTelemetry sampling: https://opentelemetry.io/docs/concepts/sampling/ (Essential)
- OpenTelemetry metrics: https://opentelemetry.io/docs/concepts/signals/metrics/ (Essential)
- GenAI metrics: https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md (Essential)
- Python log correlation: https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html (Essential)
- W3C Trace Context: https://www.w3.org/TR/trace-context/ (Optional)

## 9. Explain it back

Answer in your own words, without looking at the lesson.

1. Your Python program never creates a `claude_code.tool` span, yet one appears in your backend. Which process created it, how did it learn where to send it, and why must you not choose the `console` exporter?
2. Request `abc-123` gave a wrong answer. Walk from the request ID to the cause: each span you open in order, the attributes you read, and the IDs you use to pull log events. Also name the three GenAI span types, which `claude_code.*` span you would map to each, and why that mapping is your own conclusion.
3. Telemetry is on, the agent runs, the backend is empty. Give three causes and what you would check. Say what a default trace will not show, and what to consider before changing that. Add one Langfuse-specific cause, and what status the GenAI conventions have.
4. Compare head and tail sampling for an agent where every failed run must be findable, and say what you still do not know about the CLI.
5. Explain metric cardinality, what overflow does, and where per-user detail should live instead.
6. Trace one ID from the HTTP request to a log line (header format, injected env vars, log fields), and order the Collector processors you would use.
