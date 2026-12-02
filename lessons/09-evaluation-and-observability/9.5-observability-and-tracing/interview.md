# 9.5 Interview questions — observability and tracing

Five questions an interviewer may ask for an agent engineering role, plus a sixth added 2026-11 and five senior-level questions (7 to 11) added 2026-11, deepening. They map to JD lines R8 (monitor agents in production, debug failures, drive continuous improvement) and P2 (evaluation frameworks, LLM observability and tracing tools).

**How to use this file.** Answer each aloud in under two minutes, or in writing in under 150 words, before you read the notes. Use your own lab and exercise as the example: "in my diagnoser I ..." is stronger than a general statement.

---

## Question 1 — A user says the agent gave a wrong answer. How do you find out what happened?

**A strong answer contains**

- Start from the request ID, found on a root span your own app created (for example `request.id` on `handle_request`) or in a structured log line.
- Open that trace and go down to `claude_code.interaction`.
- Check each `claude_code.llm_request` (`success`, `status_code`, `error`, `attempt`, `stop_reason`), then each `claude_code.tool.execution` (`success`, `error`, `error_class`), with `tool_name` from the parent `claude_code.tool`. Then `blocked_on_user` for a `reject` or `cancelled` decision. Then compare `duration_ms`.
- Join the matching log events on `trace_id`, `span_id`, `prompt.id`, `tool_use_id` or `request_id`.
- Know the default limits: `error` is a category unless `OTEL_LOG_TOOL_DETAILS=1` is set, and `error_class` needs Claude Code v2.1.268+.
- Say that a tool error handled inside the agent does not raise in your code, so your own span can look healthy.
- An example from your own diagnoser or lab.

**A common weak answer**

"I'd read the logs and rerun it." This has no starting handle, no order, and no mention that a rerun may behave differently because the model decides the chain.

---

## Question 2 — What are logs, metrics and traces, and when do you use each for an agent?

**A strong answer contains**

- Log: what happened. Structured records per prompt, API request, API error and tool result.
- Metric: how much, how often. Counters for tokens, cost, sessions and tool decisions. Use for rates and trends, and later for alerts.
- Trace: why this one run behaved as it did. A tree of spans: interaction, model requests, tool calls.
- They are separate switches, so you turn on what you need.
- Logs become joinable when each line is one JSON object with a shared ID.
- A trace cannot answer "how often"; alert on error rate and latency percentiles, not single failures. (Content team's advice, covered in later topics.)

**A common weak answer**

"They're all just logging at different levels." This misses that the signals answer different questions and have different shapes.

---

## Question 3 — You turned tracing on and the backend is empty. What do you check?

**A strong answer contains**

- Is `CLAUDE_CODE_ENABLE_TELEMETRY=1` set and an exporter chosen? Without them nothing is emitted.
- For missing spans only: `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` as well as `OTEL_TRACES_EXPORTER`.
- Export errors are silent. Set `CLAUDE_CODE_OTEL_DIAG_STDERR=1` and read the SDK's stderr to see an unreachable or rejecting endpoint.
- Short runs lose data: lower the export intervals and exit cleanly.
- Settings in `.claude/settings.json` or `.claude/settings.local.json` are ignored for exporter variables.
- No `console` exporter through the SDK.
- Ordered, evidence-first: change one thing at a time.

**A common weak answer**

"Check the endpoint URL." One cause out of five, with no mention of the silent failure mode or of how to make errors visible.

---

## Question 4 — What data should and should not end up in your telemetry?

**A strong answer contains**

- By default telemetry is structural: durations, model names, tool names and token counts. No content.
- Four opt-in flags add content: prompt text, tool arguments, tool output and raw API bodies. The last implies all the others.
- Leave them unset unless the pipeline is approved to store that data. Use synthetic data when testing them.
- Per-user IDs are useful for an audit trail and are personal data. Percent-encode attribute values.
- Do not put collector tokens in shared environment variables, and never put a key in a file.
- A repo cannot switch telemetry on by itself; use managed settings, the shell or `~/.claude/settings.json`.
- An example: your config builder that refuses `OTEL_LOG_*` keys.

**A common weak answer**

"Log everything so debugging is easy." It ignores privacy and storage approval. A second weak answer says only "don't log the API key" and never mentions prompts or tool output.

---

## Question 5 — Tracing in the SDK is beta. How do you build on it responsibly, and when would you use a tool like Langfuse?

**A strong answer contains**

- Be honest about maturity: OpenTelemetry ideas are established, SDK tracing is experimental, Langfuse with an instrumentor is emerging.
- Span names and attributes may change between releases. Keep names in one place, pin the version, re-check on upgrade.
- Keep your own structured log line as well, because a killed process can lose the trace buffer.
- Link your own request span to the agent's by having a span active when you call `query()`, so the SDK injects `TRACEPARENT`.
- Langfuse: a trace viewer (cloud or self-hosted) through `ClaudeAgentSDKInstrumentor().instrument()`, run before your agent code. Trade-off: a third-party dependency, an account or hosting, and pricing to check.
- Trade-off stated plainly: the SDK's OTLP export keeps data in your own backend with no extra dependency, while a hosted tool gives a viewer with less setup.

**A common weak answer**

"Just use Langfuse, it does it all", or "never use beta features". Neither names a trade-off, and neither shows that the candidate knows what could break on an upgrade.

---

## Question 6 (added 2026-11) — What are the OpenTelemetry GenAI semantic conventions, and how would you use them with an agent whose SDK uses its own span names?

**A strong answer contains**

- A semantic convention is a shared agreement on span and attribute names so different tools describe the same thing the same way. The GenAI ones live in `open-telemetry/semantic-conventions-genai`.
- The key attribute is `gen_ai.operation.name`: `invoke_agent`, `chat`, `execute_tool` are the three an agent run needs. Names: `invoke_agent {agent name}`, `chat {model}`, `execute_tool {tool name}`.
- Status is Development (not stable), so names may change. Pin versions, keep names in one place, re-check on upgrade.
- The Claude Agent SDK uses `claude_code.*` span names and mirrors only a few attributes under `gen_ai.*` names (such as `gen_ai.request.model` and `gen_ai.tool.call.id`); the part of the Monitoring page that was read shows no `gen_ai.operation.name` or `gen_ai.usage.*`. So you translate span names by hand and say plainly that the mapping is your own, not documented.
- Anthropic specifics: `gen_ai.provider.name` is `anthropic`, and the input-token count includes cache reads and writes.
- Content (messages, tool arguments and results) is off by default, and `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` stays `NO_CONTENT` unless the pipeline is approved.
- Sending to a tool such as Langfuse: OTLP over HTTP only, `/api/public/otel`, Basic auth, the ingestion-version header. State that you tested whether it shows the spans well, with an example from your lab step 12 or exercise Part E.

**A common weak answer**

"It's a standard, so I just turn it on and every tool understands my traces." It ignores that the SDK emits only a few `gen_ai.*` attributes and none of the GenAI span names, that the status is Development, and that content capture is a privacy decision.

---

## Question 7 (added 2026-11, deepening, senior) — Your agent service handles 50 requests a minute and tracing storage is expensive. Design the sampling.

**A strong answer contains**

- Name the goal first: any failed run must be followable, so the question is how to cut cost without dropping failures.
- Head sampling decides "as early as possible", often from the trace ID and a percentage, so whole traces are kept or dropped. It is cheap but cannot see the outcome ("not possible to make a sampling decision based on data in the entire trace"), so it drops failed runs at the same rate as healthy ones.
- Tail sampling decides from all or most of the spans: keep every error trace, sample on latency or an attribute, different rates per service. Costs stated by the docs: hard to implement, stateful (holds traces in memory: `num_traces`, `decision_wait`), hard to operate, often vendor-specific. All spans of a trace must reach the same Collector instance, so the README recommends two layers with a load-balancing exporter first.
- The combination: head sampling first to protect the pipeline, tail sampling after. Or, at 50 requests a minute, sample 100% and revisit when cost demands it.
- Put `tail_sampling` after `memory_limiter` in the pipeline.
- The honest unknowns: the Claude CLI's spans may not honour an `OTEL_TRACES_SAMPLER` you set (not documented), and whether a failed tool sets span status `ERROR` is not confirmed. A rule keyed on status may miss the failed run, so key on an attribute you set yourself if needed (untested advice), and verify with a count, as in lab step 18.
- A safety net: keep one structured log line per run with the request ID, so a failure is findable even when its trace was sampled out.
- Example: lab step 13 showed about 10 of 100 failed traces kept by a 10% head sampler.

**A common weak answer**

"Sample 10% of traces." It does not say what happens to the failed runs, does not mention tail sampling or its costs, and never says how you would verify that failures are kept.

---

## Question 8 (added 2026-11, deepening, senior) — Which metrics would you emit for an agent service, and what can go wrong with them?

**A strong answer contains**

- The question each signal answers: metrics are for how much and how often (rates, totals, percentiles), not for one run. Use traces for why one run failed.
- What the SDK already emits: `claude_code.session.count`, `claude_code.token.usage` (with `type` input, output, cacheRead, cacheCreation, and `model`), `claude_code.cost.usage`, `claude_code.active_time.total` and others. Per-request latency is not a metric on the SDK: `claude_code.api_request` is documented as an event, so latency comes from spans or events, or from your own histogram.
- Instrument choice: Counter for things that only go up, Histogram for latency ("client-side aggregation of values"), UpDownCounter or Gauge for current values. Use a histogram and read percentiles, because averages hide the tail. Keep successful and failed request latency apart.
- The golden signals mapped to an agent (content team's advice): request rate, error rate, duration p95, tokens per run, tool calls per run (GenAI metric `gen_ai.invoke_agent.tool_calls`). Alert thresholds, burn rates and Alertmanager are topic 13.8.
- Cardinality: the default limit of 2000 combinations per metric stream, then an overflow point and silent undercounting. Run ID, session ID and user ID never go in metric labels. Each custom resource attribute key becomes a label on every series.
- Temporality: the SDK defaults to delta. Set cumulative if the backend expects it (Prometheus style).
- What you do not know: whether the `claude_code.*` metrics map onto the GenAI metric names (not checked), and which of them are counters or histograms (not stated on the pages read).
- Example: your lab step 16 (mean 2.45 s against a 30 s tail) or the `safe_metric_attributes` function.

**A common weak answer**

"Track average latency and the number of errors." It names no instrument, hides the tail behind an average, and ignores cardinality, so the first per-user label breaks the dashboard.

---

## Question 9 (added 2026-11, deepening, senior) — A request crosses an HTTP service, a queue and an MCP server before it reaches the agent. How do you keep it one trace, and where does it break?

**A strong answer contains**

- The mechanism: context propagation. The W3C `traceparent` header: `version-trace-id-parent-id-trace-flags`, lowercase hex, 55 characters for version `00`; all-zero IDs and version `ff` are invalid and the header is ignored. The sampled flag is the least significant bit. `tracestate` carries vendor data (at most 32 members; if `traceparent` fails to parse, do not parse `tracestate`).
- In Python the default propagators are W3C Trace Context and W3C Baggage; `OTEL_PROPAGATORS` can change them. Framework instrumentation (Flask, Django, Celery) propagates automatically and is the recommended route. Manual `inject` and `extract` for custom boundaries.
- The agent boundary: with a span active at `query()` the SDK injects `TRACEPARENT` and `TRACESTATE` into the child environment. Setting `TRACEPARENT` yourself skips the injection. Only Agent SDK and `claude -p` runs honour inbound `TRACEPARENT`.
- The queue: a task that runs later on its own trace should link back with a span link ("implying a causal relationship"), which can point to another trace. A parent-child edge is for work that is part of the request.
- MCP: the GenAI conventions (Development status) put trace context in `params._meta` with unprefixed `traceparent`, `tracestate` and `baggage` keys, and the server uses it as the parent of its span. Whether the Claude CLI writes `params._meta` on its MCP calls is not checked.
- Baggage: it travels in headers, is visible and has no integrity check, so never put a secret or personal data in it.
- Where it breaks: a span not active at the call, a manual `TRACEPARENT` set in `env`, a hop that does not forward headers, an invalid header, a sampler that drops the root. Symptom: the agent's `claude_code.interaction` is a root in a separate trace.
- Not verified: how context moves across `asyncio` tasks in the OpenTelemetry Python pages read. Say you would write a small test (as in lab step 15).
- Example: your lab step 15 and the debug task's fault 2.

**A common weak answer**

"Pass a request ID around." A request ID is useful in logs but does not link spans in a tool. The answer misses the header format, the SDK's injection rule, links for queues and the baggage risk.

---

## Question 10 (added 2026-11, deepening, senior) — Set the policy for what telemetry may contain, who may read it, and how long it lives.

**A strong answer contains**

- Start from the principle: OpenTelemetry cannot decide what is sensitive in your context. Review what instrumentation libraries emit, and "avoid collecting personal information unless absolutely necessary".
- Source controls: by default SDK telemetry is structural. The four opt-in flags (`OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT`, `OTEL_LOG_RAW_API_BODIES`, the last implying the others) and GenAI content capture (`OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT`, default `NO_CONTENT`) stay off unless the pipeline is approved. Repository settings files cannot turn telemetry on.
- Central control: redact in the Collector (`redaction`, `attributes`, `transform`, `filter`; `filter` drops whole spans), once, for everything that passes. Name the `redaction` keys you would use (`blocked_key_patterns`, `blocked_values`, `allowed_keys`). Remember processor order and that the processors are beta or alpha.
- Tool-side control: Langfuse masking (`mask_otel_spans` at export time on raw OTel attributes; the older `mask=` function covers only data set through its SDK).
- Hashing is weak for small predictable IDs. Truncate or group (an email domain, the year of a date) instead.
- Retention and access are vendor features and your policy: on Langfuse, "data access" (30 days, 90 days, 3 years by plan) is separate from opt-in "data retention" that deletes data after a period, and fine-grained RBAC is an add-on. The OTel sensitive-data page does not cover retention or access, so say it is a decision with the security team.
- Per-user attribution (`enduser.id`, `tenant.id`) is useful for audit and is personal data: who reads it?
- The weak spots you admit: patterns miss formats (a card number with spaces), exception messages may contain sensitive data, and redaction in your own app is a second line, not the first.
- Example: your `build_otel_env` that refuses `OTEL_LOG_*`, and your `redact` function.

**A common weak answer**

"Don't log secrets." It covers one item. There is no mention of prompts and tool output, content flags, central redaction, retention, or who can read the traces.

---

## Question 11 (added 2026-11, deepening, senior) — Compare tracing tools for an agent built on the Claude Agent SDK. How would you choose, and how do you connect evaluation to traces?

**A strong answer contains**

- Start from what the SDK emits: OTLP traces, metrics and events with `claude_code.*` span names and only a few `gen_ai.*` attributes (no `gen_ai.operation.name` found), so a backend's handling of those spans is the thing to test.
- Langfuse: open source and self-hostable for free; cloud plans exist (a free Hobby tier with 30 days of data access; paid tiers with longer access; prices change, so check). OTLP over HTTP only at `/api/public/otel`, Basic auth, ingestion-version header; maps `gen_ai.*` attributes it recognises.
- Others, from their docs, as a snapshot: LangSmith (OTLP base URL plus `/otel`, `x-api-key`), Arize Phoenix (built on OpenTelemetry and OpenInference, Elastic License 2.0, runs locally), Braintrust (OTLP endpoint with a Bearer key, `braintrust[otel]`), Datadog LLM Observability (keeps only spans with `gen_ai.*` attributes in a qualifying trace; Claude Code (`claude_code.*`) traces qualify; span-kind inference for Claude Code needs Datadog to enable it for your organization), Honeycomb (a general OTLP backend, no LLM features claimed).
- Selection criteria: licence and self-hosting, data residency and who may read traces, retention, cost model and volume, how it treats non-GenAI span names, vendor lock-in (OTLP in and a Collector in the middle keep the exit open).
- A route that bridges names: your own `invoke_agent` parent span carrying GenAI attributes (untested idea, say so).
- Evaluation joined to traces: online evaluation scores live traces (LLM-as-judge, user feedback); offline runs a dataset before shipping. Langfuse `create_score` attaches a score to a trace or observation with a data type; `create_dataset_item` with `source_trace_id` turns a production failure into a test case. Vendor-neutral: the `gen_ai.evaluation.result` event, parented to the evaluated span, or with `gen_ai.response.id`. Name one score per judge and put the judge model and version in the comment so scores stay comparable.
- State what you did not verify: pricing of tools other than Langfuse, and how each tool displays `claude_code.*` spans.
- Example: your lab steps 12 and 19 and your `evaluation_event` function.

**A common weak answer**

"Use Langfuse, everyone does." Or a list of vendor names with no criteria. It says nothing about how the SDK's spans are treated by each backend, about cost and data residency, or how scores and traces are joined.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
