# 9.5 Observability: structured logs, traces, metrics, and tracing tools

**Outcome:** you can add tracing to an agent so any failed run can be followed from request to cause.

**Maturity:** three labels apply, one per layer.

- The OpenTelemetry ideas (traces, spans, metrics, logs, OTLP) are **Established**. (OpenTelemetry is the standard; spans are units of work, section 3.3; OTLP is the wire format, section 3.4.) They are a widely used standard.
- Tracing in the Claude Agent SDK is **Experimental**. The docs call it beta and say "Span names and attributes may change between releases." It needs a beta switch to turn on. Metrics and log events are not marked beta on the page the brief read. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- Agent tracing tools such as Langfuse with an OpenInference instrumentor are **Emerging**. This label is the content team's judgement; the tool's release history was not checked.
- (added 2026-11) The OpenTelemetry **GenAI semantic conventions** are **Experimental**. Every file the brief opened is marked "Development" (not stable), so names can change. ([genai-status](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md)) Sending OTLP traces straight to Langfuse is **Emerging**. This is the content team's judgement; no release history was checked.
- (added 2026-11, deepening) (Terms in this bullet are defined in sections 3.12 to 3.14: `tail_sampling` is Collector-side sampling that sees the whole trace; `redaction` is a Collector processor that masks attributes; W3C trace context is the standard header that carries a trace ID between programs.) Sampling, metrics instruments, W3C trace context, log correlation and Collector processors are OpenTelemetry core ideas and are **Established**. Collector `tail_sampling` is beta for traces, `redaction` is beta for traces (alpha for logs and metrics), and `batch` is deprecated, all per their READMEs. The GenAI metrics, events, exception and MCP conventions are **Experimental** (status "Development"). The tracing-tool landscape (LangSmith, Phoenix, Braintrust, Datadog, Honeycomb) is **Emerging**, the content team's judgement; prices and endpoints change. ([sampling](https://opentelemetry.io/docs/concepts/sampling/), [tail-sampling-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md), [redaction-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md), [batch-readme](https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/batchprocessor/README.md))

**Cost note:** every run in this topic calls the model, so it costs API credit. A hosted tracing backend may need an account. This lesson uses a local collector as the no-account route. (A **collector** is a program you run that receives telemetry and shows or forwards it. Section 3.4 defines it fully.)

**Language note:** this lesson uses Python. One TypeScript difference is called out because it causes a real bug.

---

## 1. Why this matters

**In the job description**

- **R8** — "Monitor agents in production, debug failures, and drive continuous improvement." You cannot debug a failure you cannot see. This lesson gives you the record that shows where a run went wrong.
- **P2** — "Experience with evaluation frameworks, LLM observability, and tracing tools." This lesson covers the observability and tracing part: OpenTelemetry (the telemetry standard, section 3.4), the SDK's built-in export, and one third-party tracing tool.

**In real systems**

When an agent runs in production, you need to see four things: which tools it called, how long each model request took, how many tokens it spent, and where failures occurred. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

An agent run is not one step. It is a chain of model requests and tool calls, and the model decides the chain. When a user says "it failed", the final answer alone does not tell you which link broke. A trace does.

Later topics build on this one: 10.7 (audit logging), 12.2 (Project 3 build, which requires tracing), 13.8 (production alerts) and 13.9 (diagnosing a planted failure from traces alone). Keep your code.

---

## 2. Prerequisites

- **6.2 Custom tools, MCP servers and hooks inside an SDK agent.** You can run an SDK agent with `query()` and `ClaudeAgentOptions`. You can write a custom tool with `@tool`, wrap it with `create_sdk_mcp_server`, and approve it in `allowed_tools`. You wrote a hook that logs each tool call as one JSON line, joined by `tool_use_id`.

Through 6.2's own prerequisites you also know environment variables (1.6) and async Python (1.4). Nothing else is assumed.

Setup for this topic:

- Python 3.10 or later and `claude-agent-sdk` (`pip install claude-agent-sdk` or `uv add claude-agent-sdk`), with `ANTHROPIC_API_KEY` set. ([pypi](https://pypi.org/project/claude-agent-sdk/))
- For your own spans: `pip install opentelemetry-api opentelemetry-sdk`. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/))
- **Docker** (not one of the listed prerequisites). The lab's main route runs a local OpenTelemetry Collector in a Docker container. If you cannot use Docker, the fallback is a hosted OTLP backend, which may need an account (see section 3.4 for what a backend is). The lab names the exact fallback steps.
- A place to send telemetry: any OTLP collector (defined in section 3.4). The docs name a local option: an OpenTelemetry Collector run from a Docker image, using the collector's `debug` exporter ("Prior to v0.86.0 use `logging` instead of `debug`"). ([otel-start](https://opentelemetry.io/docs/languages/python/getting-started/)) The docs' quick start shows `docker run -p 127.0.0.1:4317:4317 -p 127.0.0.1:4318:4318 -p 127.0.0.1:55679:55679 otel/opentelemetry-collector:0.166.0`. Port 4317 is OTLP over gRPC, 4318 is OTLP over HTTP, and 55679 is a debug web page. ([otel-collector](https://opentelemetry.io/docs/collector/quick-start/)) The collector's config file is passed with `--config` (a file path or URI). ([otel-collector-config](https://opentelemetry.io/docs/collector/configuration/)) The exact config file and mount path in the lab are the content team's composition, not a docs quote.
- For your own spans to reach the collector: `pip install opentelemetry-exporter-otlp-proto-http`. ([otel-exporters](https://opentelemetry.io/docs/languages/python/exporters/))
- (added 2026-11, deepening) For log correlation in section 5, Part 5: `pip install opentelemetry-instrumentation-logging`, and set `OTEL_PYTHON_LOG_CORRELATION=true`. ([otel-logging](https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html)) Sampling and metrics for your own code need only `opentelemetry-sdk`, which you already have. ([otel-sampling-py](https://opentelemetry-python.readthedocs.io/en/latest/sdk/trace.sampling.html))
- (added 2026-11, deepening) For the sampling and redaction processors in section 5, Part 6: the `tail_sampling` README says it is "Distributed in the contrib and k8s distributions". The plain `otel/opentelemetry-collector` image from the quick start may not contain them. This was not verified, so check the image's component list. ([tail-sampling-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Telemetry and the three signals

**Telemetry** is data a program emits about what it did, so that someone outside the program can inspect it later. **Observability** is the ability to answer questions about a running system from that data.

There are three kinds of telemetry, called **signals**. A useful way to hold them apart is by the question each one answers. (This framing is the content team's teaching advice.)

| Signal | Question it answers | In the Agent SDK |
|---|---|---|
| **Log** | What happened? | Structured records for each prompt, API request, API error and tool result. |
| **Metric** | How much, and how often? | Counters for tokens, cost, sessions, lines of code and tool decisions. |
| **Trace** | Why did this one run behave this way? | Spans (units of work, section 3.3) for each interaction, model request, tool call and hook. |

The right-hand column is from [sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability).

This lesson's outcome is "follow a failed run from request to cause". That is a trace question. So traces get the most space.

### 3.2 Structured logs

A **structured log** is a log line that a program can parse, not free text for a person to read. The usual form is one JSON object per line. You already wrote one in 6.2: the `tool_calls.jsonl` file. (The one-object-per-line form is the content team's advice.)

The key habit: put a shared ID in every line, such as a run ID or the trace ID. Then log lines can be joined to each other and to a trace. (Content team's advice.)

### 3.3 Trace and span

A **trace** is "the big picture of what happens when a request is made". ([otel-traces](https://opentelemetry.io/docs/concepts/signals/traces/))

A **span** is one unit of work. Spans are the building blocks of traces. ([otel-traces](https://opentelemetry.io/docs/concepts/signals/traces/))

So one agent run is one trace. Each model request and each tool call inside it is a span.

Each span carries these things. ([otel-traces](https://opentelemetry.io/docs/concepts/signals/traces/))

- **Span context**: the trace ID, the span ID, trace flags and trace state. The trace ID is the same for every span in one trace. That shared ID is what ties them together.
- **Attributes**: key-value metadata, such as a tool name or a duration.
- **Span events**: "a structured log message (or annotation) on a Span".
- **Status**: `Unset` means it finished without error. `Error` means an error occurred. `Ok` means the developer explicitly marked it error-free, which is not required.
- **Kind**: Client, Server, Internal (the default), Producer or Consumer.

A span with no parent is the **root span**. Every other span has a parent. So a trace is a tree. ([otel-traces](https://opentelemetry.io/docs/concepts/signals/traces/))

### 3.4 OpenTelemetry, OTLP and the collector

**OpenTelemetry** is the standard this lesson uses for traces, metrics and logs. **OTLP** (OpenTelemetry Protocol) is the wire format telemetry is sent in. A **backend** is where telemetry ends up: a hosted platform, or a **collector** you run yourself that receives OTLP. An **exporter** is the part of a program that sends telemetry out. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

The Agent SDK exports traces, metrics and log events to any backend that accepts OTLP. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

### 3.5 Who actually produces the telemetry

This is the fact most people get wrong.

The SDK runs the Claude Code CLI as a **child process** (a second program started by yours). "The SDK does not produce telemetry of its own." The CLI has OpenTelemetry built in and exports directly to your collector. The SDK only passes configuration to it, as environment variables. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

So you turn tracing on with environment variables, not with Python calls.

### 3.6 The switches

Telemetry is off until you set `CLAUDE_CODE_ENABLE_TELEMETRY=1` and choose at least one exporter. Each signal has its own switch, and they are independent. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

| Variable | What it does |
|---|---|
| `CLAUDE_CODE_ENABLE_TELEMETRY=1` | Master switch. |
| `OTEL_METRICS_EXPORTER` | Turns on metrics. |
| `OTEL_LOGS_EXPORTER` | Turns on log events. |
| `OTEL_TRACES_EXPORTER` plus `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` | Turns on traces (beta). |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | Transport, `http/protobuf` in the SDK example. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Where to send, for example `http://collector.example.com:4318`. |
| `OTEL_EXPORTER_OTLP_HEADERS` | Headers, such as an authorisation token. |

Source: [sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability).

### 3.7 The spans the agent emits

With the beta switch on, the CLI emits these spans. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

| Span name | One span per |
|---|---|
| `claude_code.interaction` | One turn, from prompt to response. |
| `claude_code.llm_request` | Each Claude API call (model, latency, token counts). |
| `claude_code.tool` | Each tool call. |
| `claude_code.tool.blocked_on_user` | Child of `tool`: the wait for a permission decision. |
| `claude_code.tool.execution` | Child of `tool`: the tool actually running. |
| `claude_code.hook` | Each hook execution. Needs `ENABLE_BETA_TRACING_DETAILED=1` and `BETA_TRACING_ENDPOINT`, which change where logs and traces go. |

### 3.8 Linking the agent's trace to your own request

Your application usually does work before it calls the agent: it receives a request from a user. You want one trace that starts at that request.

If an OpenTelemetry span is active in your code when you call `query()`, the SDK injects two environment variables, `TRACEPARENT` and `TRACESTATE`, into the child process. The agent's `claude_code.interaction` span then becomes a child of your span. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

That is how "request" and "cause" end up in one tree.

### 3.9 Semantic conventions and the GenAI names (added 2026-11)

So far we used the span names the Claude Code CLI chose: `claude_code.interaction` and so on. Those names belong to one product. Other tools use other names. A **semantic convention** is a shared agreement on span names and attribute names, so that different tools describe the same thing the same way. (This definition is the content team's plain-English gloss.)

OpenTelemetry has a set of these for generative AI, called the **GenAI conventions**. They now live in the repository `open-telemetry/semantic-conventions-genai`. It covers spans, metrics and events for GenAI clients, MCP and provider-specific cases, and it "extends the OpenTelemetry Semantic Conventions". ([genai-repo](https://github.com/open-telemetry/semantic-conventions-genai)) The old page under `opentelemetry.io/docs/specs/semconv/gen-ai/` only points to that repository. ([genai-repo](https://github.com/open-telemetry/semantic-conventions-genai))

**Status warning.** Every file the brief opened is marked **Development**, which means not stable. Names may change. ([genai-status](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md))

The key attribute is `gen_ai.operation.name`. Its well-known values include: ([genai-spans](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-spans.md))

| Value | Meaning |
|---|---|
| `chat` | Chat completion (a model call). |
| `execute_tool` | Executes a tool. |
| `invoke_agent` | Runs an agent. |
| `invoke_workflow`, `create_agent`, `plan` | Workflow, agent creation and planning operations. |

There are more values, such as embeddings, retrieval and memory operations. We do not need them here.

The SDK does not use these span names. It does mirror a few attributes under `gen_ai.*` names (section 3.10 lists them), but the brief found no `gen_ai.operation.name` on SDK spans. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

### 3.10 The three GenAI spans an agent run needs (added 2026-11)

**Model-call span.** Name: `{gen_ai.operation.name} {gen_ai.request.model}`. Kind: `CLIENT` is recommended (`INTERNAL` for in-process models). Required attributes: `gen_ai.operation.name` and `gen_ai.provider.name`. Conditionally required: `error.type` (if the operation ended in error) and `gen_ai.request.model` (if available). Recommended: `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.id`, `gen_ai.response.model`, `gen_ai.response.finish_reasons`. ([genai-inference](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/client-inference.md); the brief read the first 100,000 of 141,459 characters)

For Anthropic, `gen_ai.provider.name` MUST be `anthropic`. Anthropic reports cache reads and writes separately. So `gen_ai.usage.input_tokens` equals Anthropic's `input_tokens` plus `gen_ai.usage.cache_read.input_tokens` plus `gen_ai.usage.cache_write.input_tokens`. ([genai-anthropic](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/anthropic.md))

**Agent span (`invoke_agent`, internal variant).** Name: `{gen_ai.operation.name} {gen_ai.agent.name}`, or just `{gen_ai.operation.name}` if there is no agent name. Kind: `INTERNAL`. Required: `gen_ai.operation.name`. Conditionally required: `error.type`, `gen_ai.agent.name`, `gen_ai.agent.description`, and `gen_ai.conversation.id` (only when readily available). ([genai-agent](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md)) The separate remote-agent (client) span is covered in section 3.16.

**Tool span (`execute_tool`).** Name: `execute_tool {gen_ai.tool.name}`. Kind: `INTERNAL`. Required: `gen_ai.operation.name` (should be `execute_tool`) and `gen_ai.tool.name`. Conditionally required, among others: `error.type`, `gen_ai.tool.call.id` (only if the model or provider supplied one), `gen_ai.agent.name` (when applicable) and `gen_ai.conversation.id` (if available). Recommended, among others: `gen_ai.tool.type` with values `function`, `extension` or `datastore`, and `gen_ai.tool.description`. The page also defines refinements not listed here. Opt-in and sensitive: `gen_ai.tool.call.arguments` and `gen_ai.tool.call.result` (the result only if execution succeeded). ([genai-tool](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/execute-tool.md))

**Errors.** Span status follows the OpenTelemetry "Recording Errors" guidance. `error.type` "should match the provider or client error code, the exception name, or another low-cardinality identifier". The fallback value is `_OTHER`. On an agent span, a `gen_ai.response.finish_reasons` value of `error` means generation ended abnormally. ([genai-agent](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md))

**Content is off by default.** The opt-in content attributes are `gen_ai.input.messages`, `gen_ai.output.messages`, `gen_ai.system_instructions` and `gen_ai.tool.definitions`. The environment variable `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` takes `NO_CONTENT` (default), `SPAN_ONLY`, `EVENT_ONLY` or `SPAN_AND_EVENT`. Unrecognised values fall back to `NO_CONTENT`. The page warns that outputs likely contain personal data and tool definitions may be sensitive. ([genai-spans](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-spans.md))

**Important partial overlap.** The Agent SDK's spans (section 3.7) use `claude_code.*` span names, but they also mirror a few attributes under `gen_ai.*` names. The Monitoring page lists these, each labelled "OpenTelemetry GenAI semantic convention": on `claude_code.llm_request`, `gen_ai.system` ("Always `anthropic`"), `gen_ai.request.model` (same value as `model`), `gen_ai.response.id` (same value as `request_id`) and `gen_ai.response.finish_reasons` (same value as `stop_reason`, wrapped in a string array); and `gen_ai.tool.call.id` (same value as `tool_use_id`) on both `claude_code.tool` and `claude_code.tool.execution`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage)) As far as the first 100,000 of 183,752 characters of that page show, it lists no `gen_ai.operation.name` and no `gen_ai.usage.*` attribute. So expect some `gen_ai.*` attributes in a trace from section 5, Parts 1 to 3, but no GenAI span names such as `invoke_agent` or `chat`. Note the name difference: the Monitoring page uses `gen_ai.system`, while the GenAI repository files the brief opened use `gen_ai.provider.name`. How the two relate was not checked.

The team's teaching advice: learn the GenAI names as a vocabulary, where `invoke_agent` contains `chat` and `execute_tool` spans. Then map the SDK's spans onto them by hand. That mapping is the content team's conclusion, not a documented equivalence. You build it in section 5, Part 4.

### 3.11 Metrics in depth (added 2026-11, deepening)

Section 3.1 gave metrics one table row. Here is the mechanism.

**What the SDK emits.** The Monitoring page lists these metric names. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

| Metric | Unit or meaning |
|---|---|
| `claude_code.session.count` | Sessions started. |
| `claude_code.lines_of_code.count` | Lines of code changed. |
| `claude_code.pull_request.count` | Pull requests. |
| `claude_code.commit.count` | Commits. |
| `claude_code.cost.usage` | USD. |
| `claude_code.token.usage` | Tokens. |
| `claude_code.code_edit_tool.decision` | Code-edit tool decisions. |
| `claude_code.active_time.total` | Seconds. |

The Monitoring page's metrics table does **not** say which are counters or histograms. The SDK observability page calls the metrics "counters" in general terms (section 3.1). Lab step 17 has you check this. When `prometheus` is the only exporter in `OTEL_METRICS_EXPORTER`, the USD, tokens and seconds units are left out so the scrape stays valid Prometheus text. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

`claude_code.token.usage` has an attribute `type` with the values `input` (this excludes cache reads and writes), `output`, `cacheRead` and `cacheCreation` (five-minute and one-hour cache writes together). It also has `model` (for example `claude-sonnet-5`), `query_source`, `speed` (`fast` in fast mode) and `effort`. Note that `claude_code.api_request` is documented only as a log event (with `duration_ms`, `cost_usd`, `input_tokens`), not as a metric. So per-request latency is not a metric on the SDK. You read it from spans or events. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

**Instrument types.** An **instrument** is the object in your code that records a measurement. OpenTelemetry defines these. ([otel-metrics](https://opentelemetry.io/docs/concepts/signals/metrics/))

| Instrument | Meaning as stated |
|---|---|
| Counter | "only ever goes up". |
| Asynchronous Counter | Collected once per export. |
| UpDownCounter | Can go down. |
| Asynchronous UpDownCounter | For example a queue size. |
| Gauge | "current value at the time it is read". |
| Asynchronous Gauge | The same, read once per export. |
| Histogram | "client-side aggregation of values, such as request latencies". |

**Views** can include or exclude instruments, change the aggregation and change the reported attributes. ([otel-metrics](https://opentelemetry.io/docs/concepts/signals/metrics/))

**Histograms and buckets.** A histogram carries a count, a sum and optional explicit **bucket boundaries**, which are the cut points that sort values into ranges. A boundary's upper bound is inclusive and its lower bound is exclusive. An `ExponentialHistogram` instead places boundaries at powers of base 2^(2^-scale). A larger `scale` gives more precision. ([otel-data-model](https://opentelemetry.io/docs/specs/otel/metrics/data-model/)) Why use a histogram for latency? The Google SRE book says to distinguish the latency of successful requests from the latency of failed requests. It also says averages hide the tail: "the 99th percentile of one backend can easily become the median response of your frontend". It recommends latency histograms over means. ([sre-book](https://sre.google/sre-book/monitoring-distributed-systems/))

**Temporality.** Temporality is how successive data points relate. **Cumulative** means "successive data points repeat the starting timestamp". The sender must remember all previous measurements. It is common in Prometheus. **Delta** means "successive data points advance the starting timestamp", with non-overlapping intervals. It is common in StatsD and "enables sampling and supports shifting the cost of cardinality outside of the process". ([otel-data-model](https://opentelemetry.io/docs/specs/otel/metrics/data-model/)) For the Claude Code metrics, `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE` defaults to `delta`. The page says to set `cumulative` "if your backend expects cumulative temporality". ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

**The four golden signals** from the SRE book are latency ("The time it takes to service a request"), traffic, errors and saturation. ([sre-book](https://sre.google/sre-book/monitoring-distributed-systems/)) Mapping these onto an agent (request rate, error rate, duration p95, tokens per run, tool calls per run) is the content team's advice. The thresholds are team choices and not from any page. The rate, errors and duration triple is often called RED. No page in the brief defines it, so treat the name as the content team's shorthand.

**GenAI metrics.** The GenAI conventions define these metrics. All are Development status and all are histograms. ([genai-metrics](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md))

| Metric | Unit | Note |
|---|---|---|
| `gen_ai.client.operation.duration` | s | Not to be reported for inference, embeddings, execute tool, invoke agent or retrieval, which have their own metrics. |
| `gen_ai.server.request.duration` | s | |
| `gen_ai.server.time_per_output_token` | s | After the first token. |
| `gen_ai.server.time_to_first_token` | s | |
| `gen_ai.invoke_agent.duration` | s | Buckets 0.1 to 86400. |
| `gen_ai.invoke_agent.inference_calls` | `{inference_call}` | Buckets 1, 2, 4, ... 128. Each logical inference counts once, regardless of retries. Sub-agent calls count on their own invocations. |
| `gen_ai.invoke_agent.tool_calls` | `{tool_call}` | Same buckets. Client-side tools only. Provider-side tools such as built-in web search are excluded. |

The duration buckets for the request and client metrics are [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60]. Do not apply this list to the two token-timing metrics, which use finer buckets. `gen_ai.server.time_per_output_token` uses [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1]. `gen_ai.server.time_to_first_token` uses [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]. Failed calls are counted: `inference_calls` and `tool_calls` include failed ones, and both should report `0` when an invocation that can issue such calls issued none. That makes them usable for error-focused alerting (content team's inference). ([genai-metrics](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md)) The token metric `gen_ai.client.inference.operation.input_tokens` is a Histogram with unit `{token}` and 14 buckets from 1 to 67,108,864. It requires `gen_ai.operation.name` and `gen_ai.provider.name`. The brief did not read the output-token section. ([genai-token-metrics](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-token-metrics.md))

**Not verified:** whether the SDK's `claude_code.*` metrics map onto these GenAI metric names. The brief did not check.

### 3.12 Trace sampling (added 2026-11, deepening)

**Sampling** means keeping only some traces. You do it because storing every trace costs money. The risk is that you drop the one trace you needed.

**Head sampling** decides "as early as possible". The common form is consistent probability sampling: the decision comes from the trace ID and a percentage (for example 5%), so whole traces are kept or dropped together. Its limit is stated plainly: "it is not possible to make a sampling decision based on data in the entire trace". So it cannot guarantee that error traces are kept. ([sampling](https://opentelemetry.io/docs/concepts/sampling/))

**Tail sampling** decides using "all or most of the spans within the trace". You can always keep traces with an error, sample on overall latency, sample on attribute values, or use different rates per service. The stated downsides: it is hard to implement, hard to operate (it is stateful and may need dozens or hundreds of nodes), and often vendor-specific. You can combine it with head sampling first to protect the pipeline. ([sampling](https://opentelemetry.io/docs/concepts/sampling/))

**SDK mechanics.** In the SDK, a `ShouldSample` step runs before the span exists. It sees the parent context, trace ID, span name, kind, initial attributes and links. It returns one of three decisions. `DROP` means not recording. `RECORD_ONLY` means recording, with the `Sampled` flag not set. `RECORD_AND_SAMPLE` means recording and sampled. `TraceIdRatioBased` must ignore the parent's sampled flag and be deterministic. The default sampler is `ParentBased(root=AlwaysOn)`. ([otel-sdk-spec](https://opentelemetry.io/docs/specs/otel/trace/sdk/)) Because a sampler sees only what exists at span creation, "adding attributes at span creation is preferred". ([otel-api-spec](https://opentelemetry.io/docs/specs/otel/trace/api/))

**Environment variables.** `OTEL_TRACES_SAMPLER` defaults to `parentbased_always_on`. Its values are `always_on`, `always_off`, `traceidratio`, `parentbased_always_on`, `parentbased_always_off` and `parentbased_traceidratio` (the spec table also lists `parentbased_jaeger_remote`, `jaeger_remote` and `xray`). `OTEL_TRACES_SAMPLER_ARG` takes 0.0 to 1.0 (default 1.0) and applies to the ratio samplers. ([otel-env](https://opentelemetry.io/docs/specs/otel/configuration/sdk-environment-variables/), [otel-sampling-py](https://opentelemetry-python.readthedocs.io/en/latest/sdk/trace.sampling.html))

**Python.** `TracerProvider(sampler=sampler)`. The classes are `ALWAYS_ON`, `ALWAYS_OFF`, `TraceIdRatioBased(rate)`, `ParentBased(root, remote_parent_sampled, remote_parent_not_sampled, local_parent_sampled, local_parent_not_sampled)`, `DEFAULT_ON` and `DEFAULT_OFF`. ([otel-sampling-py](https://opentelemetry-python.readthedocs.io/en/latest/sdk/trace.sampling.html))

**Collector `tail_sampling` processor.** Keys: `policies` (required), `decision_wait` (default 30s), `num_traces` (default 50000) and `expected_new_traces_per_sec` (default 0). Policy types: `always_sample`, `latency`, `status_code`, `probabilistic`, `string_attribute`, `and` and `composite`. "All spans for a given trace MUST be received by the same collector instance for effective sampling decisions". The README recommends two collector layers, with the load balancing exporter first. ([tail-sampling-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))

**Cost trade-off.** Tail sampling holds traces in memory (`num_traces`, `decision_wait`). Head sampling is cheap but may drop the failing run. ([sampling](https://opentelemetry.io/docs/concepts/sampling/)) The conclusion for this course is the content team's: a head sampler such as `TraceIdRatioBased(0.1)` can drop the failing run. So for "follow any failed run", sample 100% at lab scale, or use tail sampling keyed on error status.

**Not verified:** whether the Claude Code CLI child process honours `OTEL_TRACES_SAMPLER` or an inbound sampled flag. The Monitoring page's traces section lists only `OTEL_TRACES_EXPORTER`, the endpoint, the protocol, headers and `OTEL_TRACES_EXPORT_INTERVAL`. A sampler you set in Python applies only to your own spans. ([monitoring](https://code.claude.com/docs/en/monitoring-usage), [otel-sampling-py](https://opentelemetry-python.readthedocs.io/en/latest/sdk/trace.sampling.html))

### 3.13 Structured logs in Python, with trace IDs inside (added 2026-11, deepening)

Section 3.2 said to put a shared ID in every log line. For your own code you can have OpenTelemetry add the IDs for you.

- Package `opentelemetry-instrumentation-logging`. Enable it with `LoggingInstrumentor().instrument(set_logging_format=True)`. Passing `inject_trace_context=True` adds the fields without changing the log format. ([otel-logging](https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html))
- It adds these fields to each `LogRecord`: `otelSpanID`, `otelTraceID`, `otelServiceName` and `otelTraceSampled`. ([otel-logging](https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html))
- The environment variable `OTEL_PYTHON_LOG_CORRELATION` must be `true` (default `false`) to enable injection. `OTEL_PYTHON_LOG_FORMAT` sets a custom format. A `log_hook(span: Span, record: LogRecord)` runs when a record is created. ([otel-logging](https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html))
- The OpenTelemetry logs SDK has `LoggerProvider`, `BatchLogRecordProcessor`, `ConsoleLogRecordExporter`, `set_logger_provider(provider)` and `LoggingHandler(level=logging.INFO, logger_provider=provider)`, attached through the standard `logging` module. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/)) With `ConsoleLogRecordExporter` the records are printed to the console. To send them over OTLP you swap in an `OTLPLogExporter`. The Python API docs list it at `opentelemetry.exporter.otlp.proto.http._log_exporter.OTLPLogExporter` (HTTP/protobuf) and `opentelemetry.exporter.otlp.proto.grpc._log_exporter.OTLPLogExporter` (gRPC), with a JSON-over-HTTP variant at `opentelemetry.exporter.otlp.json.http._log_exporter.OTLPLogExporter`. The packages are `opentelemetry-exporter-otlp-proto-http` and `opentelemetry-exporter-otlp-proto-grpc`. ([otel-python-otlp](https://opentelemetry-python.readthedocs.io/en/latest/exporter/otlp/otlp.html), [otel-exporters](https://opentelemetry.io/docs/languages/python/exporters/)) Unverified: no page shows `BatchLogRecordProcessor` paired with `OTLPLogExporter`, and the exporters how-to page has no logs sample. The pairing is the content team's reading, so confirm it in the lab.
- The standard-library way to add your own fields (such as a run ID) is a `logging.Filter`. It "can modify the `LogRecords` ... including adding additional attributes which can then be output using a suitable format string". Store the run ID in a `contextvars` variable. It "works for both `threading` and `asyncio` processing needs" and "may thus be generally preferable to thread-locals". ([py-logging-cookbook](https://docs.python.org/3/howto/logging-cookbook.html))
- The cookbook's own JSON structured-logging section could not be read (the page was cut off). So the lesson gives the mechanism (filter plus context variable) and not a JSON formatter recipe. In 6.2 you already wrote `json.dumps` lines by hand. That still works.

The join keys between your logs and the SDK's events are `trace_id` and `span_id` (when `TRACEPARENT` is set) and `prompt.id`. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability), [monitoring](https://code.claude.com/docs/en/monitoring-usage))

### 3.14 Context propagation beyond TRACEPARENT (added 2026-11, deepening)

**Context propagation** means carrying the trace identity across a boundary: a process, a network call or a queue. Section 3.8 showed one case. Here is the format and the other cases.

**The `traceparent` format** (W3C Trace Context). It is `version-trace-id-parent-id-trace-flags`, in lowercase hex. The version is 2 characters (`ff` is forbidden). The trace-id is 32 characters (all zeros is invalid). The parent-id is 16 characters (all zeros is invalid). The trace-flags are 2 characters. A version `00` header is 55 characters in all. ([w3c-trace-context](https://www.w3.org/TR/trace-context/))

```text
00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
```

That is the spec's sampled example. A not-sampled header ends in `-00`. The sampled flag is the least significant bit, so test that bit and do not compare the whole header ending to `-01`. Other flag bits may also be set: a lab run with opentelemetry-sdk 1.45.2 produced a sampled root span whose header ended in `-03` (a code-check observation dated 2026-11-27, recorded in resources.md fact 74b, not a docs claim). In W3C Trace Context Level 2, `01` is the sampled flag (the least significant bit) and `02` is the `random-trace-id` flag (the second least significant bit), so `03` sets both. ([w3c-trace-context-2](https://www.w3.org/TR/trace-context-2/)) Check the length (55) and the lowest bit, for example `int(flags, 16) & 1 == 1`. If the trace-id or parent-id is invalid, vendors must ignore the header. ([w3c-trace-context](https://www.w3.org/TR/trace-context/))

**`tracestate`** is a comma-separated list of `key=value` pairs, with at most 32 list-members. Vendors should propagate at least 512 characters. Truncation removes whole entries (those over 128 characters first, then from the end). If `traceparent` fails to parse, do not parse `tracestate`. OpenTelemetry keeps its own values in one `ot` entry (for example `ot=th:c` means 25% sampling and `ot=th:0` means 100%), at most 256 characters. ([w3c-trace-context](https://www.w3.org/TR/trace-context/), [otel-tracestate](https://opentelemetry.io/docs/specs/otel/trace/tracestate-handling/))

**Baggage** is "Contextual information that is passed between signals". It is a key-value store that is "unassociated with attributes on spans, metrics, or logs" unless you copy values in. Some languages have Baggage Span Processors for that. Security warning: baggage goes out in most outgoing requests, is visible in HTTP headers, and has no integrity checks. So never put a secret in baggage. ([otel-baggage](https://opentelemetry.io/docs/concepts/signals/baggage/))

**Propagators in Python.** The defaults are W3C Trace Context and W3C Baggage. `OTEL_PROPAGATORS` takes a comma list (`tracecontext`, `baggage`, `b3`, `none`), and the environment variable overrides code. In code: `set_global_textmap(B3Format())`. Manual propagation uses `TraceContextTextMapPropagator().inject(headers, ctx)` and `.extract(carrier=carrier)`, `W3CBaggagePropagator()`, and `tracer.start_span("name", context=ctx2)`. Framework instrumentation (Flask, Django, Celery) propagates automatically and is the recommended route for HTTP and queue boundaries. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/), [otel-propagation](https://opentelemetry.io/docs/languages/python/propagation/)) The `opentelemetry.propagate.inject/extract` helpers and the behaviour of context across `asyncio` tasks are not on those pages. They were not verified. Check them in the lab if you need them.

**Span links.** "Links exist so that you can associate one span with one or more spans, implying a causal relationship". Use a link when parent-child does not fit. Example: a queued task that runs asynchronously gets its own trace and links back to the span that queued it. A Link holds a SpanContext plus zero or more attributes, and may point to the same trace or a different one. In Python: `link = trace.Link(ctx)`, with `ctx = trace.get_current_span().get_span_context()`, then `tracer.start_as_current_span("span-2", links=[link])`. ([otel-traces](https://opentelemetry.io/docs/concepts/signals/traces/), [otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/))

**Span kind.** `SpanKind` "clarifies the relationship between Spans that are correlated via parent/child relationships or span links". `INTERNAL` is the default. ([otel-api-spec](https://opentelemetry.io/docs/specs/otel/trace/api/))

**MCP.** The GenAI conventions (Development status) say to inject trace context into the MCP request's `params._meta` property bag. The keys are `traceparent`, `tracestate` and `baggage`, written unprefixed. The server uses the context extracted from `params._meta` as the parent of the MCP server span. The client span has kind `CLIENT` and the server span has kind `SERVER`. The span name is `{mcp.method.name} {target}` (or just `{mcp.method.name}`), and `mcp.method.name` is required. The metrics are `mcp.client.operation.duration`, `mcp.server.operation.duration`, `mcp.client.session.duration` and `mcp.server.session.duration`. The brief read 100,000 of 113,626 characters of that page. ([genai-mcp](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/mcp.md)) Whether the Claude Code CLI writes `params._meta` on its MCP calls was not checked.

### 3.15 Cardinality and attribute hygiene (added 2026-11, deepening)

**Cardinality** is "the number of unique attribute combinations reported" for a metric. ([otel-metrics](https://opentelemetry.io/docs/concepts/signals/metrics/))

- **Metrics have a hard limit.** The default is 2000 combinations per metric stream (a View can change it). Past that, measurements fold into one overflow point marked `otel.metric.overflow=true`. Values are kept, attributes are dropped, and "any query that filters or groups by an attribute on an overflowed metric undercounts". Cumulative temporality keeps overflowing until restart. Delta resets each cycle. ([otel-metrics](https://opentelemetry.io/docs/concepts/signals/metrics/))
- **The SDK has switches.** `OTEL_METRICS_INCLUDE_SESSION_ID` (default `true`), `OTEL_METRICS_INCLUDE_VERSION` (default `false`) and `OTEL_METRICS_INCLUDE_ACCOUNT_UUID` (default `true`). The page says: "Lower cardinality generally means better performance and lower storage costs but less granular data for analysis." Each custom resource-attribute key becomes a label on every metric series. So a high-cardinality value there (such as a per-request ID) raises storage cost. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
- **Span names must be general.** They "SHOULD be the most general string that identifies a (statistically) interesting class of Spans". High-cardinality names are called not good. "Generality SHOULD be prioritized over human-readability". Put the variable part (user, run ID) in attributes. ([otel-api-spec](https://opentelemetry.io/docs/specs/otel/trace/api/))
- **Attribute limits.** `OTEL_ATTRIBUTE_COUNT_LIMIT` defaults to 128. `OTEL_SPAN_ATTRIBUTE_VALUE_LENGTH_LIMIT` defaults to "no limit". The Claude CLI separately caps `tool.output` at 60 KB. Lowering `OTEL_LOGRECORD_ATTRIBUTE_COUNT_LIMIT` makes the SDK drop the last-set attributes first on `tool_decision` events: `parent_agent_id`, `agent_id`, `request_id`, `permission_mode`, `classifier_category`, `classifier_verdict`. ([otel-env](https://opentelemetry.io/docs/specs/otel/configuration/sdk-environment-variables/), [monitoring](https://code.claude.com/docs/en/monitoring-usage))
- **The hard cardinality limit and overflow apply to metrics.** On traces, attribute values may be high-cardinality (a run ID is fine), but span names and `error.type` should not be. `error.type`: "should match the provider or client error code, the exception name, or another low-cardinality identifier". `gen_ai.evaluation.score.label` should be low-cardinality too. ([genai-events](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-events.md), [genai-agent](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md))
- The rule of thumb for this course is the content team's advice: `run_id`, `session.id` and `prompt.id` go in span attributes or log fields, never in metric labels or span names.

### 3.16 GenAI events, exceptions and the remote-agent span (added 2026-11, deepening)

**Evaluation event.** `gen_ai.evaluation.result` (Development, Recommended) records a quality score. Attributes: `gen_ai.evaluation.name` (required, for example `Relevance`), `gen_ai.evaluation.score.value` (a double), `gen_ai.evaluation.score.label` (a string such as `pass`, low-cardinality), `gen_ai.evaluation.explanation`, `gen_ai.response.id` and `error.type`. "This event SHOULD be parented to GenAI operation span being evaluated when possible". If you have no span ID, set `gen_ai.response.id`. In the part the brief read, this was the only event that page defines. ([genai-events](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-events.md))

**Exception event.** The name MUST be `gen_ai.client.operation.exception`. Severity SHOULD be WARN (13). Attributes: `exception.message` and `exception.type` (each is conditionally required when the other is absent) and `exception.stacktrace` (recommended). The message "may contain sensitive information". The event applies to client operations other than inference, embeddings, agent invocation or response fetching. The page does not discuss streams, partial failures or `error.type`. ([genai-exceptions](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-exceptions.md))

**Remote agent client span.** For an agent service outside the current process, the span is `gen_ai.client.invoke_agent`. Its name is `invoke_agent {gen_ai.agent.name}`. Its kind SHOULD be `CLIENT`. It is Recommended and Development status. "For local agent invocations, refer to the `gen_ai.invoke_agent.internal` span." The matching metric is `gen_ai.client.invoke_agent.duration` (Histogram, seconds). ([genai-invoke-agent-client](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/client-invoke-agent.md)) So the `invoke_agent` span in section 3.10 is the local (INTERNAL) variant. Use this client variant when your code calls an agent over a network.

**Content as events.** Capturing inputs and outputs as events is controlled by `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` (`EVENT_ONLY` or `SPAN_AND_EVENT`). `gen_ai.client.inference.operation.details` is not defined on the events page. Inference events may live on the client-inference page, which was not confirmed. ([genai-events](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-events.md))

**What else exists.** The `docs/gen-ai/` folder lists `a2a.md`, `anthropic.md`, `aws-bedrock.md`, `azure-ai-inference.md`, `client-embeddings.md`, `client-inference.md`, `client-invoke-agent.md`, `execute-tool.md`, `gen-ai-agent-spans.md`, `gen-ai-events.md`, `gen-ai-exceptions.md`, `gen-ai-metrics.md`, `gen-ai-realtime.md`, `gen-ai-spans.md`, `gen-ai-token-metrics.md`, `mcp.md`, `openai.md`, `retrieval.md` and a `non-normative` directory. The page notes more may exist. ([genai-folder](https://github.com/open-telemetry/semantic-conventions-genai/tree/main/docs/gen-ai))

### 3.17 Linking evaluation to traces (added 2026-11, deepening)

Observability tells you what a run did. **Evaluation** (the rest of module 9) tells you whether it was good. Joining them lets you filter traces by quality.

- **Online and offline.** Langfuse defines online evaluation as evaluation on live traces ("measure quality on production data and track trends over time"). Offline means running the application on a predefined dataset before shipping. Its page maps "Automatically score live production traces" to LLM-as-a-Judge, decision-model evaluators and scores via API or SDK, and "Collect feedback from your end users" to User Feedback. The page does not explain how to configure a judge. ([langfuse-eval](https://langfuse.com/docs/evaluation/overview))
- **Scores on a trace.** Python SDK: `langfuse.create_score(name=..., value=..., trace_id=..., observation_id=..., data_type=..., comment=..., score_id=..., config_id=..., session_id=...)`. Types are NUMERIC, CATEGORICAL, BOOLEAN and TEXT. BOOLEAN needs `data_type`. Otherwise numeric values infer NUMERIC. `score_id` can act as an idempotency key. Inside a `start_as_current_observation` block use `span.score(...)`, `span.score_trace(...)`, `langfuse.score_current_span(...)` or `langfuse.score_current_trace(...)`. ([langfuse-scores](https://langfuse.com/docs/evaluation/evaluation-methods/scores-via-sdk))
- **From a trace to an eval task.** `langfuse.create_dataset_item(dataset_name=..., input=..., expected_output=..., source_trace_id=..., source_observation_id=...)` links a dataset item to a production trace. In the UI, use "+ Add to dataset" on an observation (it prefills the input, and the output becomes the expected output), or do it in batch from the Observations table, Actions, Add to dataset. ([langfuse-datasets](https://langfuse.com/docs/evaluation/experiments/datasets))
- **Vendor-neutral.** The OpenTelemetry way is the `gen_ai.evaluation.result` event in section 3.16.
- Content team's advice: use one score name per judge, and put the judge model and version in the comment, so scores stay comparable over time.

### 3.18 Redaction, retention and access (added 2026-11, deepening)

- **Start from the principle.** "OpenTelemetry collects telemetry data, but it can't determine what data is sensitive in your specific context on its own". Review telemetry from instrumentation libraries too. "Avoid collecting personal information unless absolutely necessary". The page covers Collector-side redaction only, not SDK-side. ([otel-sensitive](https://opentelemetry.io/docs/security/handling-sensitive-data/))
- **Hashing is weak for small IDs.** A hashed small predictable ID "may not provide the level of anonymization you need". Truncate or group instead: the year of a date, an email domain, the first three IPv4 octets. ([otel-sensitive](https://opentelemetry.io/docs/security/handling-sensitive-data/))
- **Redact in the Collector** with the `attributes`, `filter`, `redaction` and `transform` processors (section 4 lists the keys). ([otel-sensitive](https://opentelemetry.io/docs/security/handling-sensitive-data/), [redaction-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md))
- **Redact in the tool, too.** Langfuse's `Langfuse(mask=masking_function)` takes `def masking_function(*, data: Any, **kwargs: Any) -> Any`. This is the legacy route and covers only data set through Langfuse SDK APIs, not raw OTel attributes from third-party instrumentation. The recommended `mask_otel_spans` runs at export time on raw OTel attributes. For a pure OTel setup, mask in a span processor or centrally in the Collector. `filter` drops whole spans. ([langfuse-masking](https://langfuse.com/docs/observability/features/masking))
- **Retention is a vendor feature.** On Langfuse, "Data access" is how many days of history you can view (30 days Hobby, 90 Core, 3 years Pro and Enterprise). "Data retention" is a separate opt-in on Pro and Enterprise that permanently deletes data after a custom period. A Teams add-on adds SSO, SSO enforcement and fine-grained RBAC (role-based access control). Datadog notes that some Agent Observability data is also written to APM traces, so restricted datasets may be needed. ([langfuse-pricing](https://langfuse.com/pricing), [datadog-otel](https://docs.datadoghq.com/llm_observability/instrument/otel_instrumentation/))
- **On the Claude Code side.** Content flags stay off by default. `tool_parameters` appear on SDK events only with `OTEL_LOG_TOOL_DETAILS=1`, and `classifier_category` and `tool_parameters` need that flag. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
- **Not covered by the pages read:** the OTel sensitive-data page says nothing on retention or access control, and Langfuse RBAC details beyond the pricing page were not read. Treat retention periods and who can open traces as a policy you set with your security team. (Content team's advice.)

---

## 4. Architecture and execution flow

### Diagram: where telemetry comes from and where it goes

```mermaid
flowchart LR
    A[Your Python program<br/>your own span: handle_request] -- "env vars: switches, endpoint,<br/>TRACEPARENT, TRACESTATE" --> B[Claude Code CLI<br/>child process<br/>OpenTelemetry built in]
    B -- "OTLP: traces, metrics, log events" --> C[Collector or hosted backend]
    A -. "your own spans, through your own exporter" .-> C
    B -- "messages on standard output" --> A
```

Note the bottom arrow. Standard output is the channel the CLI uses to send messages to the SDK. That is why telemetry must not be printed there (see section 8, mistake 1). ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

### Diagram: the span tree of one run

```text
handle_request                      <- your span (root). attribute: request.id
└── claude_code.interaction         <- one turn, prompt to response
    ├── claude_code.llm_request     <- model call 1: model, duration_ms, tokens, success
    ├── claude_code.tool            <- tool_name, duration_ms, tool_use_id
    │   ├── claude_code.tool.blocked_on_user   <- decision, source
    │   └── claude_code.tool.execution         <- success, error, error_class
    └── claude_code.llm_request     <- model call 2
```

Each user prompt starts a `claude_code.interaction`. The `llm_request`, `tool` and `hook` spans are its children. Without your own span, `claude_code.interaction` is the root. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

A subagent's `llm_request` and `tool` spans nest under the parent agent's `claude_code.tool` span. So a whole delegation chain is one trace. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

### What happens inside, step by step

1. **Your program starts a span** for the incoming request. This is optional but it is what links the run to the request. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/))
2. **You call `query()`.** The SDK starts the CLI as a child process and passes the configuration as environment variables. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
3. **The SDK injects `TRACEPARENT` and `TRACESTATE`** because a span is active. If you set `TRACEPARENT` yourself in `options.env`, the automatic injection is skipped. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
4. **The CLI reads the switches.** If `CLAUDE_CODE_ENABLE_TELEMETRY` is not `1`, or no exporter is chosen, nothing is emitted. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
5. **The CLI opens a `claude_code.interaction` span** for the prompt, as a child of your span. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
6. **Each model request becomes a `claude_code.llm_request` span.** Its attributes include `model`, `duration_ms`, `ttft_ms`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_creation_tokens`, `request_id`, `attempt`, `success`, `status_code`, `error`, `error_class` and `stop_reason`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
7. **Each tool call becomes a `claude_code.tool` span** with `tool_name`, `duration_ms`, `result_tokens` and `tool_use_id`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
8. **Under it, `claude_code.tool.blocked_on_user` records the permission wait.** Its `decision` is `accept`, `reject` or `cancelled`, and it has a `source`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
9. **Then `claude_code.tool.execution` records the run itself,** with `duration_ms`, `success`, `error`, `error_class` and `tool_use_id`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
10. **Log events are emitted alongside**, if the logs exporter is on: `claude_code.user_prompt`, `claude_code.api_request`, `claude_code.api_error`, `claude_code.tool_result` and `claude_code.tool_decision`. When `TRACEPARENT` is set, these records carry the same `trace_id` and `span_id`, so they can be joined to spans. ([monitoring](https://code.claude.com/docs/en/monitoring-usage), [sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
11. **The CLI does not send each item at once.** It collects them in a batch and exports on an interval. The defaults are every 5 seconds for traces and logs, and every 60 seconds for metrics. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
12. **On a clean exit the CLI flushes the batch,** within a short timeout. A killed process loses whatever was still in the buffer. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
13. **If the export fails, the agent still runs.** The endpoint may be unreachable or may reject the data. The telemetry is dropped and no error is raised. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

### How to follow a failed run from request to cause

The attribute names come from the docs. The order of the steps is the content team's method.

1. **Start from the request.** Get the request ID from your structured log or from the user's report. Find the root span that carries it as an attribute.
2. **Open that trace.** Go down to `claude_code.interaction`.
3. **Check the model requests.** On each `claude_code.llm_request`, read `success`, `status_code`, `error`, `error_class`, `attempt` and `stop_reason`. A failed API call shows here. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
4. **Check the tool calls.** On each `claude_code.tool.execution`, read `success`, `error` and `error_class`. Know what you will see by default. `error` is only a category string, such as `Error:ENOENT` or `ShellError`. The full error message appears in `error` only when `OTEL_LOG_TOOL_DETAILS` is set (use synthetic data only). `error_class` is the category in identifier form, and it needs Claude Code v2.1.268 or later. The span has no `tool_name`. That is on the parent `claude_code.tool` span, and both spans carry the same `tool_use_id`, so join on it. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
5. **Check permission.** On `claude_code.tool.blocked_on_user`, read `decision`. A `cancelled` decision is the case to look for first. A rejected call produces no `tool_result` log event. ([monitoring](https://code.claude.com/docs/en/monitoring-usage)) The docs opened did not say outright that a `reject` means the tool never ran, so confirm that in the lab.
6. **Check time.** Compare `duration_ms` across spans to find the slow step. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
7. **Pull the matching log events.** Join on `trace_id` and `span_id`. Three more IDs help: `prompt.id` links every event from one user prompt, `tool_use_id` links a tool's records, and `request_id` links an API request's records. ([monitoring](https://code.claude.com/docs/en/monitoring-usage), [sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

To see several `query()` calls from one session as one timeline, filter on `session.id`. Spans carry it by default. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

### Sending the same trace to a tracing tool (added 2026-11)

The CLI speaks OTLP. A tracing tool such as Langfuse also receives OTLP. So the flow has one change: the endpoint points at the tool, and a header carries the login. ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started))

```mermaid
flowchart LR
    A[Your program<br/>handle_request span] --> B[Claude Code CLI<br/>claude_code.* spans]
    B -- "OTLP over HTTP, Basic auth header" --> L[Langfuse<br/>/api/public/otel]
    B -. "or via your Collector, otlphttp/langfuse exporter" .-> L
```

1. **The CLI is configured for HTTP.** Set `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`. Langfuse accepts HTTP/JSON and HTTP/protobuf. "gRPC is not supported yet". ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started), [sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
2. **The endpoint points at Langfuse.** EU cloud: `https://cloud.langfuse.com/api/public/otel`. US cloud: `https://us.cloud.langfuse.com/api/public/otel`. Local self-hosted (v3.22.0 or later): `http://localhost:3000/api/public/otel`. ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started))
3. **The login is HTTP Basic.** The string is base64 of `pk-lf-...:sk-lf-...` (public key, colon, secret key). The headers are `Authorization=Basic ${AUTH_STRING},x-langfuse-ingestion-version=4`. Without the version header, directly ingested data can take up to 10 minutes to appear. ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started))
4. **Langfuse maps GenAI attributes it recognises.** `gen_ai.prompt` becomes input and `gen_ai.completion` becomes output. `gen_ai.request.model` and `gen_ai.response.model` become the model. `gen_ai.usage.*` becomes usage. `gen_ai.conversation.id` becomes the session ID. `gen_ai.tool.call.arguments` and `gen_ai.tool.call.result` are the input and output fallback for tool spans. The observation type can be inferred from `gen_ai.operation.name`. `langfuse.*` attributes take precedence. ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started)) This was read through a summary, not verbatim.
5. **The open question.** The SDK's spans carry `claude_code.*` names and mostly `claude_code` attributes, plus a few `gen_ai.*` mirrors (`gen_ai.request.model`, `gen_ai.tool.call.id` and others, see section 3.10) but no `gen_ai.operation.name` that the brief found. Whether Langfuse shows them well, or mislabels them, was not tested. Whether the CLI's exporter works against Langfuse unmodified was also not tested. Find out in the lab. If Langfuse rejects or mislabels them, fall back to the instrumentor route (section 6) or to a local Collector. (The fallback advice is the content team's.)
6. **A Collector can sit in between.** It can forward with an `otlphttp/langfuse` exporter. ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started))

**Hand-mapping table to complete in the lab (the left and middle columns are sourced; the right column is the content team's conclusion, not documented).**

| SDK span (section 3.7) | GenAI name (section 3.10) | Check in the lab |
|---|---|---|
| `claude_code.interaction` | `invoke_agent` (internal, `INTERNAL`) | Does it have a parent-child shape like `invoke_agent`? |
| `claude_code.llm_request` | `chat {model}` | The model is documented as mirrored in `gen_ai.request.model`. Are token counts there as `gen_ai.usage.*`, or only as `claude_code` attributes? |
| `claude_code.tool` and `.tool.execution` | `execute_tool {tool name}` | Which of the two is the better match? `tool_name` is on the parent only. |

### Inside the Collector: processing before export (added 2026-11, deepening)

A Collector is more than a viewer. Between the receiver and the exporter it can run **processors**, which change, filter or sample telemetry. This is where memory protection, redaction and tail sampling live.

```mermaid
flowchart LR
    R[otlp receiver] --> M[memory_limiter] --> D[redaction] --> T[tail_sampling]
    T --> E1[debug exporter]
    T --> E2[otlphttp/langfuse exporter]
```

How it works:

1. **Declaring is not enabling.** A processor does nothing until you list it under `service.pipelines.<signal>.processors`. "The order of the processors in a pipeline determines the order of the processing operations". Each pipeline gets its own instance of a processor. ([otel-collector-config](https://opentelemetry.io/docs/collector/configuration/))
2. **A pipeline can have several exporters.** `exporters: [a, b]` sends the same data to two backends (fan-out). **Connectors** act as an exporter in one pipeline and a receiver in another, and can "summarize consumed data, replicate it, or route it". ([otel-collector-config](https://opentelemetry.io/docs/collector/configuration/))
3. **`memory_limiter` goes first.** Keys: `check_interval` (required, the README recommends 1 second), `limit_mib` (hard limit), `spike_limit_mib` (default 20% of `limit_mib`; the soft limit is the limit minus the spike), `limit_percentage` and `spike_limit_percentage`. Over the soft limit it returns non-permanent errors and refuses data. Over the hard limit it also forces garbage collection. Data is lost if the upstream does not retry. Putting it first lets backpressure reach the receivers. ([memory-limiter-readme](https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/memorylimiterprocessor/README.md))
4. **`batch` is deprecated.** Its README marks the `batch` processor (keys `send_batch_size` default 8192, `send_batch_max_size` default 0, `timeout` default 200ms, `metadata_keys`) as deprecated for traces, metrics and logs (date shown 2026-11-24). The alternatives are exporter-level `sending_queue.batch` or the `queue_batch` processor. The README says batching should come after `memory_limiter` and any sampling processors. The configuration page does not list `batch` as a processor. Older tutorials still show it. ([batch-readme](https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/batchprocessor/README.md))
5. **`redaction` removes sensitive data.** It deletes attributes not in `allowed_keys` (an empty list removes all). Other keys: `allow_all_keys`, `ignored_keys`, `blocked_key_patterns` (regex on keys; values are masked), `blocked_values` (regex on values), `allowed_values` (wins over blocked), `hash_function` (`md5`, `sha1`, `sha3`, `hmac-sha256`, `hmac-sha512`; `md5` and `sha1` are rejected in FIPS mode) and `summary` (`debug` gives counts and names, `info` gives counts, `silent`). ([redaction-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md))
6. **Other scrubbing processors.** `attributes` (`insert`, `delete`, `hash`), `filter` (OTTL conditions; "drops entire spans or metrics"), `transform` (regex rewrite), `resource`, `probabilistic_sampler` and `span`. ([otel-collector-config](https://opentelemetry.io/docs/collector/configuration/), [otel-sensitive](https://opentelemetry.io/docs/security/handling-sensitive-data/))
7. **`tail_sampling`** (section 3.12) belongs after `memory_limiter`. All spans of one trace must reach the same Collector instance.

On the SDK side, the batch span processor has its own defaults: `OTEL_BSP_SCHEDULE_DELAY` 5000 ms, `OTEL_BSP_EXPORT_TIMEOUT` 30000 ms, `OTEL_BSP_MAX_QUEUE_SIZE` 2048 and `OTEL_BSP_MAX_EXPORT_BATCH_SIZE` 512. A full queue is the reason to size it. What the SDK does when the queue is full is not stated on the page read. ([otel-env](https://opentelemetry.io/docs/specs/otel/configuration/sdk-environment-variables/))

---

## 5. Small working example

Seven short parts (Parts 4 to 7 are optional extensions). Run each one before you add the next, so that a failure points to one cause. (That order is the content team's advice.)

### Part 1 — the telemetry configuration (learning prototype)

Save as `otel_env.py`.

```python
OTEL_ENV = {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    # Required for traces, which are in beta. Metrics and log events do not need this.
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    # Choose an exporter per signal. Use otlp for the SDK, never console.
    "OTEL_TRACES_EXPORTER": "otlp",
    "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp",
    # Standard OTLP transport configuration.
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "http://localhost:4318",  # placeholder: your collector
    # Name this service so its telemetry can be told apart.
    "OTEL_SERVICE_NAME": "support-agent",
    # Short script: export every second instead of every 5 s / 60 s.
    "OTEL_TRACES_EXPORT_INTERVAL": "1000",
    "OTEL_LOGS_EXPORT_INTERVAL": "1000",
    "OTEL_METRIC_EXPORT_INTERVAL": "1000",
    # Show exporter errors on stderr instead of dropping them silently.
    "CLAUDE_CODE_OTEL_DIAG_STDERR": "1",
}
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' example in [sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability). What we changed: the endpoint is a local placeholder instead of `http://collector.example.com:4318`; the `OTEL_EXPORTER_OTLP_HEADERS` line (`"Authorization=Bearer your-token"`) is removed; and the last six entries are added. Each added variable is documented on that page. The address `http://localhost:4318` is our assumption for a local collector. The brief does not confirm it. Use the address your collector actually listens on.

**What each important part does**

- `CLAUDE_CODE_ENABLE_TELEMETRY` is the master switch. Without it nothing is emitted. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA` is the extra switch that traces need. Leave it out and you get metrics and log events but no spans. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- The three `..._EXPORTER` lines choose `otlp` for each signal. They are independent, so you can turn on only what you need. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- `OTEL_EXPORTER_OTLP_ENDPOINT` says where to send. For a hosted backend, put its address here and add the `OTEL_EXPORTER_OTLP_HEADERS` line back with your token. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- `OTEL_SERVICE_NAME` replaces the default `service.name`, which is `claude-code`. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- The three `..._EXPORT_INTERVAL` lines are in milliseconds. A short script can finish before the default interval passes, and data is lost. A one-second interval reduces that. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- `CLAUDE_CODE_OTEL_DIAG_STDERR` makes exporter errors visible. It needs Claude Code v2.1.179 or later. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- Every value is a string, including `"1"` and `"1000"`, because environment variables are strings.

### Part 2 — first traced run (learning prototype)

Save as `first_trace.py`, next to `otel_env.py`. Start your collector first.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions
from otel_env import OTEL_ENV


def show_stderr(line):
    print("CLI STDERR:", line)


async def main():
    options = ClaudeAgentOptions(env=OTEL_ENV, stderr=show_stderr)
    async for message in query(
        prompt="List the files in this directory", options=options
    ):
        print(message)


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the same docs example in [sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability). What we changed: the configuration moved to `otel_env.py`, and the `stderr` callback was added. The Python reference lists `stderr: Callable[[str], None] | None = None` on `ClaudeAgentOptions`: a callback that takes one `str` (a line of CLI stderr) and returns `None`. `env` is "merged on top of the inherited process environment". ([python-ref](https://code.claude.com/docs/en/agent-sdk/python)) The page gives no usage example, so `show_stderr` is our own function.

**What each important part does**

- `ClaudeAgentOptions(env=OTEL_ENV)` passes the variables to the CLI child process for this call. In Python, `env` is merged on top of the environment your program inherited. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- The `stderr` callback prints anything the CLI writes to standard error. With `CLAUDE_CODE_OTEL_DIAG_STDERR=1`, that includes exporter errors. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- Nothing in this file creates a span. The CLI does that. Your code only configured it. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**What to look for in the collector:** a `claude_code.interaction` span, with `claude_code.llm_request` and `claude_code.tool` spans under it. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

### Part 3 — a parent span, and a planted failure to trace (learning prototype)

This part has two short files. The first holds a tool that always fails, so you have a failure to find. The second adds your own span around the run. The lesson sends your own spans to the same collector as the agent's, so you see one tree.

Save the first as `orders_server.py`.

```python
from typing import Any
from claude_agent_sdk import tool, create_sdk_mcp_server


@tool("lookup_order", "Look up an order by its ID", {"order_id": str})
async def lookup_order(args: dict[str, Any]) -> dict[str, Any]:
    return {"content": [{"type": "text", "text": "Order service timed out"}],
            "is_error": True}  # planted failure


orders = create_sdk_mcp_server(name="orders", version="1.0.0", tools=[lookup_order])
```

Not run by the content team — you will run and verify it in the lab.

Label: learning prototype. Save the second as `traced_request.py`.

```python
import asyncio, json, uuid
from opentelemetry import trace
from opentelemetry.trace import Status, StatusCode
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage
from otel_env import OTEL_ENV
from orders_server import orders

provider = TracerProvider()
provider.add_span_processor(BatchSpanProcessor(
    OTLPSpanExporter(endpoint="http://localhost:4318/v1/traces")))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("support.app")


async def handle_request(prompt: str):
    request_id = str(uuid.uuid4())
    options = ClaudeAgentOptions(env=OTEL_ENV, mcp_servers={"orders": orders},
                                 allowed_tools=["mcp__orders__lookup_order"])
    with tracer.start_as_current_span("handle_request") as span:
        span.set_attribute("request.id", request_id)
        try:
            async for message in query(prompt=prompt, options=options):
                if isinstance(message, ResultMessage):
                    print(json.dumps({"event": "run_finished",
                                      "request_id": request_id,
                                      "subtype": message.subtype}))
        except Exception as ex:
            span.record_exception(ex)
            span.set_status(Status(StatusCode.ERROR))
            raise


asyncio.run(handle_request("What is the status of order 1234?"))
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team from documented pieces. The tracer setup and the span calls are from [otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/). The OTLP exporter import and constructor are from [otel-exporters](https://opentelemetry.io/docs/languages/python/exporters/). The tool, `create_sdk_mcp_server` and `allowed_tools` are from the custom-tools and Python reference pages ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools), [python-ref](https://code.claude.com/docs/en/agent-sdk/python)). The combined scripts are ours, not docs samples. The tool name, the server name `orders` and the `request.id` attribute are made up for this lesson. The endpoint `http://localhost:4318/v1/traces` is our inference: the docs page uses the placeholder `<traces-endpoint>/v1/traces`, and port 4318 is OTLP over HTTP.

**What each important part does**

- `@tool(name, description, input_schema)` turns an async handler into a custom tool. The handler takes `args: dict` and returns a dict with a `content` list. `"is_error": True` is optional and signals failure. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools), [python-ref](https://code.claude.com/docs/en/agent-sdk/python))
- `create_sdk_mcp_server(name, version, tools)` wraps tools in an in-process server, which runs inside your application. ([python-ref](https://code.claude.com/docs/en/agent-sdk/python))
- `mcp_servers={"orders": orders}` registers it. `allowed_tools=["mcp__orders__lookup_order"]` pre-approves the tool. The name pattern is `mcp__{server_name}__{tool_name}`, where the server name is the key in `mcp_servers`. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
- `ResultMessage` is the final message. Its `subtype` is `"success"` or one of the `error_*` values. `is_error` can be true even on `"success"`. ([python-ref](https://code.claude.com/docs/en/agent-sdk/python))
- `TracerProvider`, `BatchSpanProcessor` and `OTLPSpanExporter` set up tracing for your own code. The exporter sends your spans over OTLP HTTP to the same collector the agent uses. Now `handle_request` and the agent's spans arrive in one place, in one tree. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/), [otel-exporters](https://opentelemetry.io/docs/languages/python/exporters/))
- The docs example imports `OTLPSpanExporter` from `opentelemetry.exporter.otlp.proto.http.trace_exporter`. That needs `pip install opentelemetry-exporter-otlp-proto-http`. ([otel-exporters](https://opentelemetry.io/docs/languages/python/exporters/))
- `trace.get_tracer("support.app")` gives you a tracer, the object that creates spans. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/))
- `lookup_order` returns `"is_error": True` every time. This is the planted failure. You will find it from the trace, not from the code. (The exercise idea is the content team's.)
- `tracer.start_as_current_span("handle_request")` opens a span and makes it the active one. Because it is active when `query()` is called, the SDK injects `TRACEPARENT` and `TRACESTATE`, and `claude_code.interaction` becomes its child. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/), [sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- `span.set_attribute("request.id", request_id)` puts your own ID on the root span. That is the handle you search for later. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/))
- The `print(json.dumps({...}))` line is a structured log: one JSON object on one line, carrying the same `request_id`. (Content team's advice.)
- In the `except` block, `span.record_exception(ex)` attaches the exception to the span, and `span.set_status(Status(StatusCode.ERROR))` marks the span as failed. The docs recommend doing both together. `Status` and `StatusCode` come from `opentelemetry.trace`. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/))
- Note what that `except` block covers: your program crashing. A tool handler error does not stop the agent loop. The in-process server catches an uncaught exception and returns it as an error result. Returning `is_error` lets you write the message Claude reads. Either way, Claude can retry, try another tool or explain. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools)) So your own span will not be marked `Error` by the planted failure. You have to look inside the agent's spans.

**What to look for**

1. In your console: the `run_finished` log line, with the request ID. In the collector: the `handle_request` span with the same `request.id`.
2. In the collector: the tree under `handle_request`, which contains `claude_code.interaction`. Go to the `claude_code.tool` span for `lookup_order`, then to its `claude_code.tool.execution` child. Read `success`, `error` and `error_class`. By default `error` is a category, not the text "Order service timed out". The full message appears only with `OTEL_LOG_TOOL_DETAILS=1` (synthetic data only), and `error_class` needs Claude Code v2.1.268 or later. A category on a default setup means the setup works. ([monitoring](https://code.claude.com/docs/en/monitoring-usage)) That `success` will be false for an `is_error` return is expected, but confirm it in the lab.
3. If log events are on: the `claude_code.tool_result` event with the same `tool_use_id`. It has `tool_name`, `success`, `duration_ms` and `error_type`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

**What this prototype does not do**

- It does not confirm whether `success` is false on `claude_code.tool.execution` when a tool returns `is_error`. That is what the team expects. No page opened says how it looks, or whether an uncaught exception looks the same in the trace. Both become error results, so the real question is whether the two look alike. Check it in the lab.
- The batch processor sends spans on an interval. Whether a very short script exits before your span is sent was not confirmed. Check in the lab.
- It turns on no content flags, so the trace holds no prompt text and no tool output. See section 6.

### Part 4 — send the same run to Langfuse, then map the names (added 2026-11) (learning prototype)

Save as `langfuse_env.py`. Use it instead of `OTEL_ENV` in `first_trace.py` or `traced_request.py`. You need a Langfuse project (cloud, or self-hosted v3.22.0+) and its two keys. Plans and prices are in section 6 (read once, 2026-11-27). ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started))

```python
import base64, os
from otel_env import OTEL_ENV

auth = base64.b64encode(
    f"{os.environ['LANGFUSE_PUBLIC_KEY']}:{os.environ['LANGFUSE_SECRET_KEY']}".encode()
).decode()

LANGFUSE_ENV = {
    **OTEL_ENV,
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",  # Langfuse has no gRPC
    "OTEL_EXPORTER_OTLP_ENDPOINT": "https://cloud.langfuse.com/api/public/otel",  # EU
    "OTEL_EXPORTER_OTLP_HEADERS": (
        f"Authorization=Basic {auth},x-langfuse-ingestion-version=4"
    ),
}
# GenAI content capture stays at its default, NO_CONTENT. Do not set it here.
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code F (bash, in the brief) and the SDK example. What we changed: we rewrote the bash `base64` step in Python, and merged it over `OTEL_ENV`. The brief says the values came through the fetch tool and are not verbatim page code. The base64 call is our own composition. Use the endpoint for your region or `http://localhost:3000/api/public/otel` for a local instance. Note that `OTEL_ENV` also turns on metrics and log exporters. Whether Langfuse accepts those signals was not checked. If it complains, remove them from the dict.

**What each important part does**

- `base64(pk:sk)` builds the Basic-auth string Langfuse expects. ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started))
- The headers line carries the login and the `x-langfuse-ingestion-version=4` header, which avoids the up-to-10-minute delay. ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started))
- `**OTEL_ENV` keeps the beta switch for traces. Without it, no spans exist to send. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- Your own `handle_request` span still goes to the exporter in `traced_request.py`, which points at `localhost:4318`. To see one tree in Langfuse, you would have to point that exporter at Langfuse too. That is not covered by the brief. Treat it as a lab question.

**What to do in the lab**

1. Run the planted-failure script with `LANGFUSE_ENV`. Open the trace in Langfuse.
2. Fill in the hand-mapping table from section 4. Write down which `claude_code.*` span lines up with which GenAI name, and which attributes are missing.
3. Say whether the failed tool shows up as a failure in Langfuse. How a tool failure appears was not confirmed even in the collector. See section 5, Part 3.

### Part 5 — logs with trace IDs, a sampler and a latency histogram in your own code (added 2026-11, deepening) (learning prototype)

Save as `own_signals.py`. Needs `opentelemetry-instrumentation-logging` and `OTEL_PYTHON_LOG_CORRELATION=true`.

```python
import logging
from opentelemetry import trace, metrics
from opentelemetry.instrumentation.logging import LoggingInstrumentor
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.sampling import ParentBased, TraceIdRatioBased

LoggingInstrumentor().instrument(set_logging_format=True)

# Keep 10% of root traces. Child spans follow their parent's decision.
provider = TracerProvider(sampler=ParentBased(root=TraceIdRatioBased(0.1)))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("support.app")

meter = metrics.get_meter("support.app")
latency = meter.create_histogram(
    "agent.run.duration", unit="s", description="Agent run time")

with tracer.start_as_current_span("handle_request"):
    logging.warning("run finished")          # record gets otelTraceID, otelSpanID
    latency.record(2.4, {"outcome": "error"})  # low-cardinality label
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code G in the brief. What we changed: joined three page snippets; the import lines `opentelemetry.instrumentation.logging` and `opentelemetry.sdk.trace.sampling` are our assumption from the package and class names and were not shown on the pages; the metric name, the value 2.4 and the `outcome` attribute are ours; the `logging.warning` call is added. No meter provider is set, so the histogram uses the API's default no-op behaviour and exports nothing (an inference, not a docs quote). The point is the shape of the calls.

**What each important part does**

- `LoggingInstrumentor().instrument(set_logging_format=True)` adds `otelTraceID`, `otelSpanID`, `otelServiceName` and `otelTraceSampled` to each log record. ([otel-logging](https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html))
- `ParentBased(root=TraceIdRatioBased(0.1))` keeps about 10% of new traces and lets child spans follow their parent. This is head sampling. It would drop about 90% of failing runs too. See section 3.12. ([otel-sampling-py](https://opentelemetry-python.readthedocs.io/en/latest/sdk/trace.sampling.html))
- `create_histogram(name, unit, description)` and `record(amount, attributes)` are the documented signatures. The `outcome` label has two values, so cardinality stays tiny. ([otel-metrics-py](https://opentelemetry-python.readthedocs.io/en/latest/api/metrics.html))
- A sampler applies to your spans only. It does not control the CLI's `claude_code.*` spans (section 3.12).

**What to look for:** the log line should contain the trace and span IDs of `handle_request`. If the span was sampled out, the IDs are still on the record, but no matching trace is stored. That is the sampling trade-off in one line. (The last sentence is our reasoning from the sampler description, so confirm in the lab.)

### Part 6 — a Collector pipeline with limits, redaction, tail sampling and two backends (added 2026-11, deepening) (learning prototype)

Save as `collector-config.yaml`. Pass it with `--config`. The image must contain these contrib components (section 2).

```yaml
receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318
processors:
  memory_limiter:
    check_interval: 1s
    limit_mib: 4000
    spike_limit_mib: 800
  redaction:
    allow_all_keys: true
    blocked_key_patterns: [".*token.*", ".*api_key.*"]
    summary: info
  tail_sampling:
    decision_wait: 30s
    policies:
      - name: keep-errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: keep-some
        type: probabilistic
        probabilistic: { sampling_percentage: 10 }
exporters:
  debug:
  otlphttp/langfuse:
    endpoint: https://cloud.langfuse.com/api/public/otel
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, redaction, tail_sampling]
      exporters: [debug, otlphttp/langfuse]
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's composition, not a page sample. The `memory_limiter` values are the README example. The `redaction` keys are from the README, but `allow_all_keys: true` and the pattern list are our choice. The `status_code` policy shape is from the README. The `probabilistic` policy block and its `sampling_percentage` key were **not** shown in the text the brief read, so that is our assumption. The `otlphttp/langfuse` name is from the Langfuse page; its `Authorization` header (section 4) is omitted here and must be added. `batch` is left out on purpose because it is deprecated.

**What each important part does**

- `processors: [memory_limiter, redaction, tail_sampling]` is the order of work. Listing them here is what turns them on. `memory_limiter` is first. ([otel-collector-config](https://opentelemetry.io/docs/collector/configuration/), [memory-limiter-readme](https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/memorylimiterprocessor/README.md))
- `blocked_key_patterns` masks values of keys that match a regex. `summary: info` logs counts of what was masked. ([redaction-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md))
- `status_code` with `ERROR` keeps every trace that has an error span. This is what head sampling cannot promise. Read the catch below. ([tail-sampling-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))
- `exporters: [debug, otlphttp/langfuse]` sends the same traces to the debug output and to Langfuse. ([otel-collector-config](https://opentelemetry.io/docs/collector/configuration/))
- **The catch from section 5, Part 3:** your own `handle_request` span stays `Unset` when a tool fails, because tool errors do not stop the agent loop. Whether the SDK's tool-failure span carries status `Error` was not confirmed. If it does not, a `status_code: ERROR` policy will not keep that run. You would need a different policy, such as `string_attribute` on an attribute you set. This is our reasoning, not documented. Confirm in the lab.

### Part 7 — score a trace and make a dataset item (added 2026-11, deepening) (learning prototype)

```python
langfuse.create_score(
    name="correctness", value=0.9, trace_id="trace_id_here",
    observation_id="observation_id_here",  # optional
    data_type="NUMERIC", comment="Factually correct",
)
langfuse.create_dataset_item(
    dataset_name="<dataset_name>",
    input={"text": "hello world"},
    expected_output={"text": "hello world"},
    source_trace_id="<trace_id>",
    source_observation_id="<observation_id>",
)
```

Not run by the content team — you will run and verify it in the lab.

Source: [langfuse-scores](https://langfuse.com/docs/evaluation/evaluation-methods/scores-via-sdk) and [langfuse-datasets](https://langfuse.com/docs/evaluation/experiments/datasets), joined from two page snippets, values unchanged. It assumes a `langfuse` client object already exists (`pip install langfuse` and the `LANGFUSE_*` keys). The first call attaches a score to a trace. The second turns a trace into a dataset item, so a production failure becomes a regression test. ([langfuse-scores](https://langfuse.com/docs/evaluation/evaluation-methods/scores-via-sdk), [langfuse-datasets](https://langfuse.com/docs/evaluation/experiments/datasets))

---

## 6. Real-world use

**Where the configuration lives**

Production systems set these variables in the process environment, not per call. The docs recommend this: every `query()` then picks them up. Per-call `env` is for when one call needs something different. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**Tagging every signal**

`OTEL_RESOURCE_ATTRIBUTES` adds labels to every span, metric and event, for example `service.version=1.4.0,deployment.environment=production`. With `OTEL_SERVICE_NAME`, this lets you filter by service, release and environment. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**Per-user attribution**

A service that runs the agent for many users puts `enduser.id=...,tenant.id=...` in `OTEL_RESOURCE_ATTRIBUTES` for each `query()` call. The values must be percent-encoded (`quote` in Python), which means rewriting reserved characters as `%` plus a hex code, for example a space as `%20`. This is needed because commas, spaces and equals signs are reserved characters there. The events `tool_decision`, `tool_result`, `mcp_server_connection` and `permission_mode_changed` then form a per-user audit trail. Topic 10.7 builds on this. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**Sensitive data**

By default telemetry is structural: durations, model names, tool names and token counts. Content is not recorded. Four flags opt in to content. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

| Flag | What it adds |
|---|---|
| `OTEL_LOG_USER_PROMPTS=1` | Prompt text. |
| `OTEL_LOG_TOOL_DETAILS=1` | Tool arguments, such as paths and shell commands. |
| `OTEL_LOG_TOOL_CONTENT=1` | A `tool.output` span event with file contents, Bash output and MCP results. Truncated at 60 KB. Needs tracing on. |
| `OTEL_LOG_RAW_API_BODIES` | Full request and response JSON. Can include the whole conversation. Implies consent to all the others. |

The docs say to leave these unset unless your pipeline is approved to store the data. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability)) In exercises, keep them off with real data and use synthetic data when you turn one on. (Content team's advice.)

**Who may turn telemetry on**

A repository cannot enable telemetry by itself. OTEL exporter variables in `.claude/settings.json` and `.claude/settings.local.json` are ignored. Use managed settings, the shell, or `~/.claude/settings.json`. Also avoid putting collector tokens in shared environment variables. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

**Checking that data arrives**

Because export errors are silent, a production service turns on `CLAUDE_CODE_OTEL_DIAG_STDERR=1` and reads the SDK's stderr. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**A tracing tool on top**

Langfuse is a third-party tracing tool, available as a cloud service or self-hosted. It traces the Agent SDK through an instrumentor. Each tool call and model completion becomes an OpenTelemetry span. ([langfuse](https://langfuse.com/integrations/frameworks/claude-agent-sdk))

```python
from openinference.instrumentation.claude_agent_sdk import ClaudeAgentSDKInstrumentor

ClaudeAgentSDKInstrumentor().instrument()
```

Not run by the content team — you will run and verify it in the lab.

Label: **learning prototype**. Source: [langfuse](https://langfuse.com/integrations/frameworks/claude-agent-sdk), unchanged. This is only the load-bearing call, not a full program.

- The instrumentation must run before your agent code. ([langfuse](https://langfuse.com/integrations/frameworks/claude-agent-sdk))
- Install: `pip install langfuse claude-agent-sdk openinference-instrumentation-claude-agent-sdk`. It needs `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL` and `ANTHROPIC_API_KEY`, and a Langfuse Cloud project or a self-hosted instance. Plans and prices are in the tool table below (The tracing-tool landscape). ([langfuse](https://langfuse.com/integrations/frameworks/claude-agent-sdk))

**Two routes into Langfuse (added 2026-11)**

You now have two ways to a tracing tool. (1) The OpenInference instrumentor above, which wraps the SDK from inside your program. (2) Direct OTLP: the CLI exports to `/api/public/otel` with a Basic-auth header, with or without a Collector between. ([langfuse](https://langfuse.com/integrations/frameworks/claude-agent-sdk), [langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started)) A Collector in the middle is common because it lets you change the destination without touching the application. (This reason is the content team's advice, not from the docs.) The brief did not test route 2 with the SDK's `claude_code.*` spans.

**Why conventions matter in production (added 2026-11)**

If every tool names spans in its own way, a dashboard written for one breaks on another. GenAI names such as `invoke_agent`, `chat` and `execute_tool` are the shared vocabulary. Because they are in Development status, treat any query built on them like a query built on beta SDK names: pin versions and re-check on upgrade. ([genai-status](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md)) Leave `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` at `NO_CONTENT` unless your pipeline is approved to store prompts and outputs. ([genai-spans](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-spans.md))

**Alerting (expanded 2026-11, deepening)**

What the docs give you: the Monitoring page has only brief multi-team mentions ("Set up alerts for specific teams", "Create team-specific dashboards") and no alert rules. No page the brief opened gives alert thresholds for agents. ([monitoring](https://code.claude.com/docs/en/monitoring-usage)) So the rules below are the content team's advice, not from the docs.

- Alert on rates and percentiles, not single failures: request rate, error rate, duration histogram p95, tokens per run, and tool calls per run (the GenAI metric `gen_ai.invoke_agent.tool_calls` is the shaped version). Thresholds are your choice.
- Measure failed-request latency separately from successful-request latency (section 3.11).
- Keep run IDs out of metric labels (section 3.15).
- Alert rules, burn rates and Alertmanager belong to topic 13.8. This lesson stops at producing the signals.

**The tracing-tool landscape (added 2026-11, deepening)**

Langfuse is one of several tools. All of these were read on 2026-11-27 through a fetch tool, so treat details as a snapshot. Prices and endpoints change. Pricing for tools other than Langfuse was not checked.

| Tool | How it ingests OTLP | Facts from its docs |
|---|---|---|
| Langfuse | `/api/public/otel`, Basic auth, HTTP only. | Open source; "you can self-host it for free". Cloud: Hobby free (50k units a month, 30 days data access, 2 users), Core $29 a month (100k units, 90 days), Pro $199 a month (100k units, 3 years), Enterprise $2,499 a month. Overage $8 per 100k units on paid plans. ([langfuse-pricing](https://langfuse.com/pricing)) |
| LangSmith | Base URL is the LangSmith API URL plus `/otel`, for example `https://api.smith.langchain.com/otel`. Do not add `/v1/traces`. Header `x-api-key`. | `Langsmith-Agent-Id` and `Langsmith-Agent-Environment` ("Send both headers or neither"). The older `Langsmith-Project` header is rejected with a 400 when combined with the agent headers. Env `LANGSMITH_OTEL_ENABLED`, `LANGSMITH_OTEL_ONLY`. Package `langsmith[otel]`. It has tables mapping `gen_ai.*` attributes, some marked deprecated. ([langsmith-otel](https://docs.langchain.com/langsmith/trace-with-opentelemetry)) |
| Arize Phoenix | Python `register(project_name=..., protocol="http/protobuf", auto_instrument=True)`. | "built on top of OpenTelemetry and is powered by OpenInference instrumentation". License: Elastic License 2.0. Run locally with `pip install arize-phoenix` then `phoenix serve` (or `uvx arize-phoenix serve`). The default port is not stated. ([phoenix-repo](https://github.com/Arize-ai/phoenix), [phoenix-tracing](https://arize.com/docs/phoenix/get-started/get-started-tracing)) |
| Braintrust | Endpoint `https://api.braintrust.dev/otel` (EU `https://api-eu.braintrust.dev/otel`). Headers `Authorization=Bearer <key>, x-bt-parent=project_id:<id>`. | Python `pip install "braintrust[otel]"` with `BraintrustSpanProcessor` from `braintrust.otel`. TypeScript `@braintrust/otel`. The page does not name the GenAI conventions. It converts LLM calls into `LLM` spans (option `filterAISpans`). ([braintrust-otel](https://docs.braintrust.dev/integrations/sdk-integrations/opentelemetry)) |
| Datadog LLM Observability | `OTEL_EXPORTER_OTLP_TRACES_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`. Headers `dd-api-key`, `dd-otlp-source=llmobs`, `DD-LLMObs-Enabled=true`. | Traces must follow "OpenTelemetry 1.37+ semantic conventions for generative AI" or supported OpenInference conventions. `dd-otlp-source=llmobs` identifies the source but "doesn't enable conversion". **Eligibility:** "You must enable conversion for a trace to be eligible", and the trace needs at least one span with a listed attribute (`gen_ai.operation.name`, `gen_ai.provider.name`, the deprecated `gen_ai.system`, or a non-empty `openinference.span.kind`, `langfuse.observation.type` or `tfy.span_type`) or, for Claude traces, a span name starting with `claude_code.`. **Kept spans:** in a qualifying trace Datadog "keeps only spans that have `gen_ai.*` attributes or a non-empty `openinference.span.kind`" (spans with a non-empty `langfuse.observation.type` or `tfy.span_type` are also kept); "It drops all other spans." Expect a 3 to 5 minute delay. Span-kind inference for Claude Code "requires enablement for your organization" (Datadog support). ([datadog-otel](https://docs.datadoghq.com/llm_observability/instrument/otel_instrumentation/)) |
| Honeycomb | General OTLP backend. US `https://api.honeycomb.io`, EU `https://api.eu1.honeycomb.io`, gRPC `api.honeycomb.io:443`. Header `x-honeycomb-team=your-api-key`. | `x-honeycomb-dataset` only for Honeycomb Classic. Protocols: gRPC, HTTP/protobuf, HTTP/JSON. The page describes no LLM-specific features, so none are claimed. ([honeycomb-otel](https://docs.honeycomb.io/send-data/opentelemetry/)) |

The Datadog row matters for this lesson. A trace with `claude_code.*` span names qualifies, and the SDK's `llm_request`, `tool` and `tool.execution` spans carry `gen_ai.*` mirror attributes (section 3.10), so they should be kept. `claude_code.interaction` and your own `handle_request` span have no `gen_ai.*` attribute, so they may be dropped. That would leave the tree without its root and your request ID. The content team's idea (untested): put `gen_ai.*` attributes, for example `gen_ai.operation.name=invoke_agent`, on your own root span so it is kept. Both the conclusion and the fix are untested; nothing was run against Datadog. Honeycomb is described as a general OTLP backend, and Datadog and Langfuse both interpret GenAI attributes. How any of these display `claude_code.*` spans was not tested.

**Putting it together (added 2026-11, deepening)**

A production shape the content team suggests, built only from pieces above: your app sets a `handle_request` span and logs with trace IDs (3.13). The CLI exports to a Collector. The Collector limits memory, redacts, tail-samples on errors and fans out to a trace tool (section 4). Scores from an online judge are attached to traces (3.17). Retention and access are set in the vendor (3.18). The ordering and the choice of pieces are advice, not a documented reference design.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Tracing is beta.** Span names and attributes may change between releases. Do not hard-code them deep in dashboards without a plan to update. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **Export failures are silent.** The agent runs and the data is dropped. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **Short-lived runs can lose data.** Export happens on an interval, the exit flush has a short timeout, and a killed process loses its buffer. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **A default trace shows where, not what.** It is structural. It tells you which tool failed and how long it took. It does not hold the prompt or the tool output unless you opt in. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **Hook spans need extra setup.** `claude_code.hook` needs `ENABLE_BETA_TRACING_DETAILED=1` and `BETA_TRACING_ENDPOINT`, and these change where logs and traces go. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **Trace linking has a narrow scope.** Only Agent SDK runs and `claude -p` runs honor an inbound `TRACEPARENT`. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **Some attributes need newer versions.** `error_class` on `claude_code.tool.execution` needs Claude Code v2.1.268 or later. The full error text on that span needs `OTEL_LOG_TOOL_DETAILS`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
- **Older versions join less.** Before Claude Code v2.1.212, event records emitted outside an active span had no `trace_id` or `span_id`. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **TypeScript differs.** There, `options.env` REPLACES the inherited environment. You must spread `...process.env` into it, or the child loses everything else. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **(added 2026-11) GenAI conventions are not stable.** Every file opened is marked Development. ([genai-status](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md))
- **(added 2026-11) The SDK only partly uses them.** Its span names are `claude_code.*`. It mirrors a few attributes under `gen_ai.*` names, but the brief found no `gen_ai.operation.name` or `gen_ai.usage.*` (first 100,000 characters only), so the mapping is by hand. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
- **(added 2026-11) Langfuse needs HTTP.** gRPC is not supported yet. Direct ingestion without the version header can take up to 10 minutes to show data. ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started))
- **(added 2026-11) Gaps in the brief.** The rest of `client-inference.md` was not read (the first 100,000 of 141,459 characters were). `OTEL_SEMCONV_STABILITY_OPT_IN` is named by Datadog (`gen_ai_latest_experimental`) for older frameworks; its effect on the Claude CLI was not checked. ([datadog-otel](https://docs.datadoghq.com/llm_observability/instrument/otel_instrumentation/)) (`client-invoke-agent.md`, `gen-ai-events.md`, `gen-ai-exceptions.md` and Langfuse pricing were read in the deepening pass; see sections 3.16 and 6.)
- **(added 2026-11, deepening) Head sampling can drop the failing run.** It cannot guarantee error traces are kept. ([sampling](https://opentelemetry.io/docs/concepts/sampling/))
- **(added 2026-11, deepening) Tail sampling is costly to run.** It is stateful, hard to operate, and needs every span of a trace on the same Collector instance. ([sampling](https://opentelemetry.io/docs/concepts/sampling/), [tail-sampling-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))
- **(added 2026-11, deepening) Sampling control over the CLI is unknown.** Whether the CLI honours `OTEL_TRACES_SAMPLER` is not stated on any page read.
- **(added 2026-11, deepening) Metrics overflow silently.** Past the default 2000 attribute combinations per metric, attributes are dropped and grouped queries undercount. ([otel-metrics](https://opentelemetry.io/docs/concepts/signals/metrics/))
- **(added 2026-11, deepening) Baggage has no integrity checks** and travels in headers. ([otel-baggage](https://opentelemetry.io/docs/concepts/signals/baggage/))
- **(added 2026-11, deepening) Collector components change.** `batch` is deprecated; `tail_sampling` is beta; `redaction` is beta for traces and alpha for logs and metrics; the `tail_sampling` and `redaction` processors are in the contrib distribution. ([batch-readme](https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/batchprocessor/README.md), [redaction-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md))
- **(added 2026-11, deepening) Backends may drop your root span.** In a qualifying trace (Claude traces qualify through `claude_code.` span names), Datadog keeps only spans with `gen_ai.*` attributes and drops the rest. So `claude_code.interaction` and your own `handle_request` span may be dropped, while the SDK's model and tool spans should be kept. This conclusion is untested. Span-kind inference for Claude Code needs Datadog to enable it for your organization. ([datadog-otel](https://docs.datadoghq.com/llm_observability/instrument/otel_instrumentation/))
- **(added 2026-11, deepening) The SDK emits no per-request latency metric.** `claude_code.api_request` is documented as an event only. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

**Alternatives**

| Approach | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| SDK OpenTelemetry export (this lesson) | Spans, metrics and log events from the CLI, to any OTLP backend. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability)) | Traces are beta. You need a collector or a backend. | Experimental (traces) |
| Your own hook log (6.2) | One JSON line per tool call, in a file you control. | Covers only what your hook writes. No tree, no timing of model requests unless you build it. (Content team's comparison.) | Emerging (SDK hooks) |
| Manual spans in your code | Spans for the work your program does around the agent. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/)) | You write and maintain them. | Established |
| Langfuse with the OpenInference instrumentor | A trace viewer, cloud or self-hosted. ([langfuse](https://langfuse.com/integrations/frameworks/claude-agent-sdk)) | A third-party dependency. Needs an account or a self-hosted instance. Free self-hosting; paid cloud plans in section 6. | Emerging |
| (added 2026-11) Direct OTLP to Langfuse | The CLI's spans in a trace viewer, no instrumentor. ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started)) | HTTP only. Untested with `claude_code.*` spans. Needs a project and keys. | Emerging |
| (added 2026-11) GenAI semantic conventions | A shared vocabulary for spans and attributes. ([genai-repo](https://github.com/open-telemetry/semantic-conventions-genai)) | Development status. The SDK emits only a few `gen_ai.*` attributes, not the span names. | Experimental |
| (added 2026-11, deepening) LangSmith, Arize Phoenix, Braintrust, Datadog, Honeycomb | Other OTLP-fed tracing tools (table in section 6). | Each has its own endpoint, headers and licence. In a qualifying trace, Datadog keeps only spans with `gen_ai.*` attributes (or a few listed vendor attributes) and drops the rest (section 6). Phoenix is ELv2 licensed. Pricing other than Langfuse not checked. | Emerging |
| (added 2026-11, deepening) Collector with tail sampling and redaction | Keep error traces, scrub data, fan out to several backends (section 4). | Stateful, contrib components, you run it. | Established (core), beta components |

These combine. A common shape is the first and third together, as in Part 3.

**When not to use it**

- Do not turn on content flags when your pipeline is not approved to store that data. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- Do not use the `console` exporter through the SDK. It breaks the message channel. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))
- Do not rely on traces as your only record for a run that may be killed. The buffer can be lost. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability)) Keep a structured log line of your own as well. (Content team's advice.)
- Do not use a trace to answer "how often". That is a metric question. One trace is one run. (Content team's framing.)
- (added 2026-11, deepening) Do not use a low head-sampling rate if you need every failed run. Use 100% at small scale or tail sampling on errors. ([sampling](https://opentelemetry.io/docs/concepts/sampling/))
- (added 2026-11, deepening) Do not run tail sampling for a small system. It is stateful and hard to operate. ([sampling](https://opentelemetry.io/docs/concepts/sampling/))
- (added 2026-11, deepening) Do not put secrets or personal data in baggage. ([otel-baggage](https://opentelemetry.io/docs/concepts/signals/baggage/))

---

## 8. Common mistakes

**1. Setting the `console` exporter through the SDK**

- *How to spot it:* an exporter variable is set to `console` in the env you pass to the SDK.
- *How to fix it:* use `otlp`. The console exporter writes to standard output, which the SDK uses as its message channel. To inspect locally, point `OTEL_EXPORTER_OTLP_ENDPOINT` at a local OpenTelemetry Collector. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**2. Metrics and logs arrive, but no spans**

- *How to spot it:* the collector shows events and counters, and no `claude_code.*` spans.
- *How to fix it:* set both `OTEL_TRACES_EXPORTER` and `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`. Traces need the beta switch. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**3. Nothing arrives at all, and no error**

- *How to spot it:* the agent works normally and the collector stays empty.
- *How to fix it:* check `CLAUDE_CODE_ENABLE_TELEMETRY=1` and that at least one exporter is chosen. Then set `CLAUDE_CODE_OTEL_DIAG_STDERR=1` and read stderr, because an unreachable or rejecting endpoint fails silently. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**4. A short script loses its telemetry**

- *How to spot it:* long runs show up, quick ones do not. Or the process was killed.
- *How to fix it:* lower `OTEL_TRACES_EXPORT_INTERVAL`, `OTEL_LOGS_EXPORT_INTERVAL` and `OTEL_METRIC_EXPORT_INTERVAL` (milliseconds), and let the process exit cleanly. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**5. Putting the telemetry settings in the repository**

- *How to spot it:* OTEL variables sit in `.claude/settings.json` or `.claude/settings.local.json`, and nothing is exported.
- *How to fix it:* those files are ignored for exporter variables. Use the shell, managed settings or `~/.claude/settings.json`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

**6. The agent's trace is not attached to your request span**

- *How to spot it:* `claude_code.interaction` is a root span in its own trace.
- *How to fix it:* make sure a span is active at the moment you call `query()`, so the call sits inside the `with tracer.start_as_current_span(...)` block. Also check that you did not set `TRACEPARENT` yourself in `env`, which skips the automatic injection. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**7. In TypeScript, the agent breaks after you add `env`**

- *How to spot it:* the child process is missing variables it had before, such as the API key.
- *How to fix it:* spread `...process.env` into `options.env`. In TypeScript it replaces the inherited environment. In Python it is merged. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**8. Reading only your own span's status**

- *How to spot it:* your root span is not marked `Error`, so you conclude the run was fine, yet the user got a wrong answer.
- *How to fix it:* a tool handler error does not stop the agent loop. It becomes an error result and Claude carries on. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools)) So your own span stays `Unset`. Read `success` and `error` on `claude_code.tool.execution` and on `claude_code.llm_request`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage)) That `success` is false for an `is_error` return is expected, not confirmed. Confirm it in the lab. Remember `error` is only a category unless `OTEL_LOG_TOOL_DETAILS` is set.

**9. Marking a failure without recording it**

- *How to spot it:* a span has status `Error` and no detail about why. Or an exception is recorded and the status is still `Unset`, which means "finished without error".
- *How to fix it:* call `span.record_exception(ex)` together with `span.set_status(Status(StatusCode.ERROR))`. ([otel-python](https://opentelemetry.io/docs/languages/python/instrumentation/), [otel-traces](https://opentelemetry.io/docs/concepts/signals/traces/))

**10. Turning on content flags to "see more"**

- *How to spot it:* prompts, shell commands or file contents appear in your telemetry backend.
- *How to fix it:* unset `OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT` and `OTEL_LOG_RAW_API_BODIES` unless the pipeline is approved to store that data. Remember that the last one implies all the others. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**11. Unencoded values in `OTEL_RESOURCE_ATTRIBUTES`**

- *How to spot it:* a user or tenant label is cut short or split, because its value held a comma, a space or an equals sign.
- *How to fix it:* percent-encode each value, with `quote` in Python. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**12. Logs that cannot be joined to anything**

- *How to spot it:* free-text log lines with no ID. You can read them but you cannot find the lines for one run.
- *How to fix it:* write one JSON object per line and include a shared ID in every line. (Content team's advice.) For the SDK's own events, join on `trace_id`, `span_id`, `prompt.id`, `tool_use_id` and `request_id`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage), [sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**13. Building on span names as if they were fixed**

- *How to spot it:* a query or dashboard stops matching after an upgrade.
- *How to fix it:* tracing is beta and names may change between releases. Pin your version and re-check names when you upgrade. ([sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability)) (Pinning is the content team's advice.)

**14. Looking for `invoke_agent` or `chat` span names in an SDK trace (added 2026-11)**

- *How to spot it:* you search for GenAI span names and find only `claude_code.*`. A search for `gen_ai.` does find a few attributes, which is expected.
- *How to fix it:* the SDK uses its own span names. Search for `claude_code.interaction`, `claude_code.llm_request` and `claude_code.tool`, and map them by hand. Only a few attributes are mirrored as `gen_ai.*` (`gen_ai.system`, `gen_ai.request.model`, `gen_ai.response.id`, `gen_ai.response.finish_reasons`, `gen_ai.tool.call.id`). ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

**15. Using gRPC or the wrong auth for Langfuse (added 2026-11)**

- *How to spot it:* nothing arrives in Langfuse, or the stderr diagnostics show a rejected export.
- *How to fix it:* set `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, use the `/api/public/otel` path, and send `Authorization=Basic <base64 of pk:sk>` with `x-langfuse-ingestion-version=4`. Turn on `CLAUDE_CODE_OTEL_DIAG_STDERR=1` to see errors. ([langfuse-otel](https://langfuse.com/docs/opentelemetry/get-started), [sdk-observability](https://code.claude.com/docs/en/agent-sdk/observability))

**16. Switching on GenAI content capture "to see the messages" (added 2026-11)**

- *How to spot it:* `gen_ai.input.messages` or `gen_ai.output.messages` appear in your backend.
- *How to fix it:* set `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` back to `NO_CONTENT`, the default. Outputs likely contain personal data. ([genai-spans](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-spans.md))

**17. Sampling away the run you needed (added 2026-11, deepening)**

- *How to spot it:* a user reports a failure, you have the request ID, and no trace exists for it. Your sampler is `TraceIdRatioBased` or `parentbased_traceidratio` below 1.0.
- *How to fix it:* head sampling cannot see errors, so use 100% while the system is small, or tail-sample with a `status_code` policy for `ERROR`. Keep your structured log line either way. ([sampling](https://opentelemetry.io/docs/concepts/sampling/), [tail-sampling-readme](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))

**18. Run IDs in span names or metric labels (added 2026-11, deepening)**

- *How to spot it:* thousands of distinct span names such as `handle_request abc-123`, or a metric whose series count explodes and shows `otel.metric.overflow=true`.
- *How to fix it:* use a general span name and put the ID in an attribute. Keep metric labels to a few values such as `outcome`. ([otel-api-spec](https://opentelemetry.io/docs/specs/otel/trace/api/), [otel-metrics](https://opentelemetry.io/docs/concepts/signals/metrics/))

**19. A Collector processor that never runs, or runs in the wrong order (added 2026-11, deepening)**

- *How to spot it:* you configured `redaction` but secrets still appear; or the Collector runs out of memory under load.
- *How to fix it:* list each processor under `service.pipelines.<signal>.processors`, put `memory_limiter` first, and do not add the deprecated `batch` processor from an old tutorial. ([otel-collector-config](https://opentelemetry.io/docs/collector/configuration/), [memory-limiter-readme](https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/memorylimiterprocessor/README.md), [batch-readme](https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/batchprocessor/README.md))

**20. Log lines with no trace ID even though you installed the instrumentor (added 2026-11, deepening)**

- *How to spot it:* records lack `otelTraceID` and `otelSpanID`.
- *How to fix it:* confirm `LoggingInstrumentor().instrument(...)` ran before logging, and that `OTEL_PYTHON_LOG_CORRELATION` is `true` (the default is `false`). Log inside an active span. (The last point is our reasoning.) ([otel-logging](https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html))

**21. Reading mean latency, or mixing successful and failed requests (added 2026-11, deepening)**

- *How to spot it:* the average looks fine while users complain about slow runs; or fast failures pull the average down.
- *How to fix it:* use a latency histogram and look at percentiles, and split successful from failed requests. ([sre-book](https://sre.google/sre-book/monitoring-distributed-systems/))

**22. Expecting cumulative values from delta metrics (added 2026-11, deepening)**

- *How to spot it:* a Prometheus-style backend shows counters that do not climb (content team's reasoning).
- *How to fix it:* the SDK defaults to `delta`. Set `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE=cumulative` if your backend expects cumulative. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

**23. Sensitive data in baggage, or hashing a small ID (added 2026-11, deepening)**

- *How to spot it:* user IDs or tokens appear in outgoing HTTP headers; or a hashed ID can be guessed by trying all values.
- *How to fix it:* keep secrets out of baggage. Truncate or group a small predictable value instead of hashing it. ([otel-baggage](https://opentelemetry.io/docs/concepts/signals/baggage/), [otel-sensitive](https://opentelemetry.io/docs/security/handling-sensitive-data/))

**24. Your SDK spans vanish in a GenAI-only backend (added 2026-11, deepening)**

- *How to spot it:* in Datadog LLM Observability the model and tool spans appear, but your `handle_request` root span, its `request.id` and the `claude_code.interaction` span are missing, so the tree has no root. The same run looks complete in Langfuse or a collector.
- *Why it happens:* Datadog has two separate rules. A trace with a span name starting with `claude_code.` qualifies. In a qualifying trace, Datadog "keeps only spans that have `gen_ai.*` attributes or a non-empty `openinference.span.kind`" and "drops all other spans". The SDK's `llm_request`, `tool` and `tool.execution` spans carry `gen_ai.*` mirror attributes (section 3.10), so they should be kept. `claude_code.interaction` and your own `handle_request` span have none, so they are likely dropped. This conclusion is the content team's and is untested. Span-kind inference for Claude Code "requires enablement for your organization" (contact Datadog support). ([datadog-otel](https://docs.datadoghq.com/llm_observability/instrument/otel_instrumentation/))
- *How to fix it:* put `gen_ai.*` attributes on your own root span, for example `gen_ai.operation.name=invoke_agent`, so it is kept. This fix is untested. Do not expect the SDK spans themselves to vanish because `gen_ai.operation.name` is missing: the page does not say that.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your Python program never creates a `claude_code.tool` span, yet one appears in your backend. Which process created it, how did that process learn where to send it, and why must you not choose the `console` exporter for it?
2. A user reports that request `abc-123` gave a wrong answer. Walk from that request ID to the cause. Name each span you open in order, the attributes you read on each, and the IDs you would use to pull the matching log events.
3. You enabled telemetry, the agent runs correctly, and your backend is empty. Give three different causes, and for each one say what you would check or change. Then say what a default trace will not show you even when everything works, and what you would have to consider before changing that.

(added 2026-11) Extension to prompt 2: also name the three GenAI span types (`invoke_agent`, `chat`, `execute_tool`), say which `claude_code.*` span you would map to each, and say why that mapping is your own conclusion and not a documented fact. Extension to prompt 3: add one cause that is specific to sending to Langfuse (protocol, endpoint, or headers), and say what status the GenAI conventions have and what that means for a dashboard you build on them.

(added 2026-11, deepening) Three more prompts. Answer in your own words.

4. Your agent service handles 50 requests a minute. A colleague proposes keeping 5% of traces to save money. Say what head sampling and tail sampling each do, which one can promise to keep a failed run, what the other costs you, and what you do about the fact that nobody knows whether the CLI honours your sampler.
5. A dashboard of tokens per user suddenly shows a flat line and a strange `otel.metric.overflow=true` point. Explain what cardinality is, what overflow did to the data, which labels you would remove, and where the per-user detail should live instead. Then say which temporality the SDK uses by default and when you would change it.
6. Draw the path of one trace ID from a user's HTTP request, through your code, into the CLI, and into a log line. Name the header format and its four parts, the env vars the SDK injects, the log fields that carry the ID, and one thing you must never put in baggage. Then list the Collector processors you would put in front of a trace tool, in order, and why that order.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Observability with OpenTelemetry (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/observability
- Monitoring (Claude Code) — https://code.claude.com/docs/en/monitoring-usage (the brief read only the first 100,000 of 183,752 characters)
- OpenTelemetry: Traces concepts — https://opentelemetry.io/docs/concepts/signals/traces/
- OpenTelemetry Python: Manual instrumentation — https://opentelemetry.io/docs/languages/python/instrumentation/ (the brief saw key lines, not the full setup block)
- OpenTelemetry Python: Getting started — https://opentelemetry.io/docs/languages/python/getting-started/
- Langfuse + Claude Agent SDK — https://langfuse.com/integrations/frameworks/claude-agent-sdk
- claude-agent-sdk on PyPI — https://pypi.org/project/claude-agent-sdk/
- Custom tools (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/custom-tools
- Agent SDK Python reference — https://code.claude.com/docs/en/agent-sdk/python
- OpenTelemetry Python: Exporters — https://opentelemetry.io/docs/languages/python/exporters/
- OpenTelemetry Collector quick start — https://opentelemetry.io/docs/collector/quick-start/
- OpenTelemetry Collector configuration — https://opentelemetry.io/docs/collector/configuration/
- (added 2026-11) GenAI semantic conventions repository — https://github.com/open-telemetry/semantic-conventions-genai
- (added 2026-11) Agent spans (`gen-ai-agent-spans.md`) — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md
- (added 2026-11) Execute tool span (`execute-tool.md`) — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/execute-tool.md
- (added 2026-11) Model-call span (`client-inference.md`) — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/client-inference.md
- (added 2026-11) Anthropic conventions (`anthropic.md`) — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/anthropic.md
- (added 2026-11) GenAI operation names and content capture (`gen-ai-spans.md`) — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-spans.md
- (added 2026-11) Langfuse OpenTelemetry get started — https://langfuse.com/docs/opentelemetry/get-started (read through a fetch summary, not verbatim)
- (added 2026-11, deepening) Sampling — https://opentelemetry.io/docs/concepts/sampling/
- (added 2026-11, deepening) Metrics concepts — https://opentelemetry.io/docs/concepts/signals/metrics/
- (added 2026-11, deepening) Metrics data model — https://opentelemetry.io/docs/specs/otel/metrics/data-model/
- (added 2026-11, deepening) Trace SDK spec — https://opentelemetry.io/docs/specs/otel/trace/sdk/
- (added 2026-11, deepening) Trace API spec — https://opentelemetry.io/docs/specs/otel/trace/api/
- (added 2026-11, deepening) SDK environment variables — https://opentelemetry.io/docs/specs/otel/configuration/sdk-environment-variables/
- (added 2026-11, deepening) Python sampling API — https://opentelemetry-python.readthedocs.io/en/latest/sdk/trace.sampling.html
- (added 2026-11, deepening) Python metrics API — https://opentelemetry-python.readthedocs.io/en/latest/api/metrics.html
- (added 2026-11, deepening) Python logging instrumentation — https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html
- (added 2026-11, deepening) Python OTLP exporters API (log exporter import paths) — https://opentelemetry-python.readthedocs.io/en/latest/exporter/otlp/otlp.html
- (added 2026-11, deepening) Python logging cookbook — https://docs.python.org/3/howto/logging-cookbook.html
- (added 2026-11, deepening) W3C Trace Context — https://www.w3.org/TR/trace-context/ ; Level 2 (flag bits) — https://www.w3.org/TR/trace-context-2/
- (added 2026-11, deepening) Tracestate handling — https://opentelemetry.io/docs/specs/otel/trace/tracestate-handling/
- (added 2026-11, deepening) Baggage — https://opentelemetry.io/docs/concepts/signals/baggage/
- (added 2026-11, deepening) Python propagation — https://opentelemetry.io/docs/languages/python/propagation/
- (added 2026-11, deepening) Handling sensitive data — https://opentelemetry.io/docs/security/handling-sensitive-data/
- (added 2026-11, deepening) Google SRE book, monitoring distributed systems — https://sre.google/sre-book/monitoring-distributed-systems/
- (added 2026-11, deepening) Collector processors: tail sampling — https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md ; redaction — https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md ; memory limiter — https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/memorylimiterprocessor/README.md ; batch — https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/batchprocessor/README.md
- (added 2026-11, deepening) GenAI conventions files: metrics — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md ; token metrics — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-token-metrics.md ; remote agent span — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/client-invoke-agent.md ; events — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-events.md ; exceptions — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-exceptions.md ; MCP — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/mcp.md ; folder — https://github.com/open-telemetry/semantic-conventions-genai/tree/main/docs/gen-ai
- (added 2026-11, deepening) Langfuse pricing — https://langfuse.com/pricing ; scores — https://langfuse.com/docs/evaluation/evaluation-methods/scores-via-sdk ; evaluation overview — https://langfuse.com/docs/evaluation/overview ; datasets — https://langfuse.com/docs/evaluation/experiments/datasets ; masking — https://langfuse.com/docs/observability/features/masking
- (added 2026-11, deepening) Other tools: LangSmith — https://docs.langchain.com/langsmith/trace-with-opentelemetry ; Phoenix — https://github.com/Arize-ai/phoenix and https://arize.com/docs/phoenix/get-started/get-started-tracing ; Braintrust — https://docs.braintrust.dev/integrations/sdk-integrations/opentelemetry ; Datadog — https://docs.datadoghq.com/llm_observability/instrument/otel_instrumentation/ ; Honeycomb — https://docs.honeycomb.io/send-data/opentelemetry/

**Not verified in the brief — check in the lab before relying on it**

- No LIVE code (model, CLI, collector) was run. Some offline checks were run; see code-check.md.
- The collector config file (receiver, `debug` exporter, pipeline) and its mount path are the content team's composition from the docs' component examples, not a docs quote. The address `http://localhost:4318/v1/traces` is inferred from port 4318 being OTLP over HTTP.
- The exporter page was read as key lines, not the full setup block.
- Whether the batch processor sends your span before a short script exits was not confirmed.
- How a tool failure appears on `claude_code.tool.execution` was not confirmed, for either `is_error` or an uncaught exception. Whether the two look the same in the trace is unknown.
- Whether a `reject` decision means the tool never ran was not confirmed. Only rejected calls producing no `tool_result` event is sourced.
- The Python reference and Monitoring pages were read only in part.
- (updated 2026-11, deepening) Metric names are now in section 3.11. Which SDK metrics are counters or histograms was not read.
- The full attribute list of `tool_decision`, and the second half of the Monitoring page, were not read.
- No current model ID was verified. The samples set none and use the SDK default. (The Monitoring page shows `claude-sonnet-5` only as an example `model` value.)
- Langfuse pricing was read on 2026-11-27 (section 6). Pricing for other tools, and current OpenTelemetry Python package versions, were not checked.
- The Part 3 script is assembled by the content team from documented pieces. It is not a docs sample.
- (added 2026-11) The Monitoring page lists six `gen_ai.*` mirror attributes on SDK spans; no page read lists `gen_ai.operation.name` or `gen_ai.usage.*` on them (only 100,000 of 183,752 characters read), and how `gen_ai.system` relates to `gen_ai.provider.name` was not checked. No page confirmed that the CLI exporter ingests cleanly into Langfuse. The `claude_code.*` to GenAI mapping is the content team's conclusion. The Part 4 Python base64 code is our rewrite of bash. Langfuse page content came from a fetch summary. The rest of `client-inference.md` was not read.
- (added 2026-11, deepening) Not verified: whether the Claude CLI honours `OTEL_TRACES_SAMPLER` or an inbound sampled flag; whether `claude_code.*` metrics map onto GenAI metric names; the Collector `probabilistic` policy key names; the `probabilistic_sampler` processor README; `opentelemetry.propagate.inject/extract` and `asyncio` context behaviour; the Python cookbook's JSON logging section; SDK-side queue-full behaviour; Phoenix's default port; pricing of LangSmith, Braintrust, Datadog and Honeycomb; any LLM features of Honeycomb and Braintrust beyond ingestion; the output-token metric and the rest of `mcp.md` and `gen-ai-token-metrics.md`; whether the stock Collector image includes `tail_sampling` and `redaction`; whether the CLI writes `params._meta` on MCP calls; SLO and burn-rate alerting (topic 13.8); Langfuse RBAC details beyond the pricing page; and the last 83,752 characters of the Monitoring page. No code added in this pass was run. Part 5's `import` lines and Part 6's `probabilistic` block are our assumptions.
