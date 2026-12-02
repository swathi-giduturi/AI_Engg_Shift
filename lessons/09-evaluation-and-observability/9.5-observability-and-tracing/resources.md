# Resource brief: 9.5 Observability: structured logs, traces, metrics, and tracing tools

Outcome: add tracing to an agent so any failed run can be followed from request to cause. Prerequisite: 6.2. JD: R8, P2. Brief built 2026-11-25; fix pass 2026-11-26 (facts 42, 45, 48-50 and section 8 updated).

Reading note: pages were read through WebFetch (processed text). The SDK observability page was read in full. The Monitoring page was read only for characters 0-100000 of 183752 (see section 8). TOPICS.md line 147 has a "Notes for the content team" item that names 9.5: "Tracing tool in 9.5. Do not name a tool until the Resource Researcher has verified it." Langfuse is named because its integration page and OTLP get-started page were opened; the five other tools in facts 91-95 were named only after their pages were opened. The general notes about model cost, accounts and spending limits also apply (any model call has a small cost; say so at the top of the lab). The 6.2 lesson folder had only a resources.md when this was written, so no 6.2 lesson names are used.

## 1. Key facts

1. Why: in production you need to see which tools the agent called, how long each model request took, how many tokens were spent, and where failures occurred. https://code.claude.com/docs/en/agent-sdk/observability
2. The Agent SDK exports OpenTelemetry traces, metrics and log events to any backend that accepts OTLP (OpenTelemetry Protocol): a hosted platform or a self-hosted collector. https://code.claude.com/docs/en/agent-sdk/observability
3. How it flows: the SDK runs the Claude Code CLI as a child process. "The SDK does not produce telemetry of its own." The CLI has OpenTelemetry built in and exports directly to your collector; the SDK only passes configuration as environment variables. https://code.claude.com/docs/en/agent-sdk/observability
4. Config goes in two places: process environment (recommended for production; every `query()` picks it up) or per-call `ClaudeAgentOptions.env` (Python, merged on top of the inherited environment) / `options.env` (TypeScript, REPLACES the inherited environment, so spread `...process.env`). https://code.claude.com/docs/en/agent-sdk/observability
5. Three independent signals, each with its own switch. Metrics = counters for tokens, cost, sessions, lines of code, tool decisions (`OTEL_METRICS_EXPORTER`). Log events = structured records per prompt, API request, API error, tool result (`OTEL_LOGS_EXPORTER`). Traces = spans per interaction, model request, tool call, hook; beta (`OTEL_TRACES_EXPORTER` plus `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`). https://code.claude.com/docs/en/agent-sdk/observability
6. Telemetry is off until `CLAUDE_CODE_ENABLE_TELEMETRY=1` is set and at least one exporter chosen. Standard OTLP transport variables: `OTEL_EXPORTER_OTLP_PROTOCOL` (`http/protobuf` in the SDK example), `OTEL_EXPORTER_OTLP_ENDPOINT` (e.g. `http://collector.example.com:4318`), `OTEL_EXPORTER_OTLP_HEADERS`. https://code.claude.com/docs/en/agent-sdk/observability
7. Do not set the `console` exporter through the SDK: it writes to standard output, which the SDK uses as its message channel. To inspect locally, point `OTEL_EXPORTER_OTLP_ENDPOINT` at a local OpenTelemetry Collector. https://code.claude.com/docs/en/agent-sdk/observability
8. Export errors are silent: if the endpoint is unreachable or rejects data, the agent still runs and the telemetry is dropped. To see exporter errors set `CLAUDE_CODE_OTEL_DIAG_STDERR=1` and read them via the SDK `stderr` callback (Python) / `stderr` option (TS); needs Claude Code v2.1.179+. https://code.claude.com/docs/en/agent-sdk/observability
9. Short-lived runs can lose data: the CLI batches and exports on an interval; flush on clean exit is bounded by a short timeout; a killed process loses the buffer. Defaults: metrics every 60 s, traces and logs every 5 s. Lower with `OTEL_METRIC_EXPORT_INTERVAL`, `OTEL_LOGS_EXPORT_INTERVAL`, `OTEL_TRACES_EXPORT_INTERVAL` (ms, e.g. `"1000"`). https://code.claude.com/docs/en/agent-sdk/observability
10. Span names with `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`: `claude_code.interaction` = one turn, prompt to response; `claude_code.llm_request` = each Claude API call (model, latency, token counts); `claude_code.tool` = each tool call, with children `claude_code.tool.blocked_on_user` (permission wait) and `claude_code.tool.execution` (the run itself); `claude_code.hook` = each hook execution (needs `ENABLE_BETA_TRACING_DETAILED=1` and `BETA_TRACING_ENDPOINT`, which change where logs and traces go). https://code.claude.com/docs/en/agent-sdk/observability
11. Hierarchy: each user prompt starts a root `claude_code.interaction`; `llm_request`, `tool`, `hook` are its children. A subagent's `llm_request` and `tool` spans nest under the parent's `claude_code.tool` span, so the delegation chain is one trace. https://code.claude.com/docs/en/monitoring-usage
12. Selected span attributes. `claude_code.llm_request`: `model`, `duration_ms`, `ttft_ms`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_creation_tokens`, `request_id`, `attempt`, `success`, `status_code`, `error`, `error_class`, `stop_reason`. `claude_code.tool`: `tool_name`, `duration_ms`, `result_tokens`, `tool_use_id`. `claude_code.tool.execution`: `duration_ms`, `success`, `error`, `error_class`, `tool_use_id`. `claude_code.tool.blocked_on_user`: `decision` (`accept`, `reject`, `cancelled`), `source`. Caveats on `claude_code.tool.execution` (re-opened 2026-11-26): `error` is an "Error category string when execution failed, such as `Error:ENOENT` or `ShellError`" and contains the full error message instead only when `OTEL_LOG_TOOL_DETAILS` is set; `error_class` is the category in identifier form (e.g. `Error_ENOENT`, `ShellError`), is not gated by `OTEL_LOG_TOOL_DETAILS`, and "Requires Claude Code v2.1.268 or later"; the span has no `tool_name` (that is on the parent `claude_code.tool` span); both spans carry the same `tool_use_id`, so join on it. https://code.claude.com/docs/en/monitoring-usage
13. Spans carry `session.id` by default; filter on it to see several `query()` calls in one session as one timeline (omitted if `OTEL_METRICS_INCLUDE_SESSION_ID` is set to a falsy value). https://code.claude.com/docs/en/agent-sdk/observability
14. Tracing is beta: "Span names and attributes may change between releases." https://code.claude.com/docs/en/agent-sdk/observability
15. Linking to your app: if an OpenTelemetry span is active when you call `query()`, the SDK injects `TRACEPARENT` and `TRACESTATE` into the child environment, so `claude_code.interaction` becomes a child of your span. Setting `TRACEPARENT` yourself in `options.env` skips auto-injection. Only Agent SDK and `claude -p` runs honor inbound `TRACEPARENT`. https://code.claude.com/docs/en/agent-sdk/observability
16. Event log records carry the same `trace_id` and `span_id` when `TRACEPARENT` is set, so events can be joined to spans. Before v2.1.212, event records emitted outside an active span had no `trace_id`/`span_id`. https://code.claude.com/docs/en/agent-sdk/observability
17. Log events (via the logs exporter): `claude_code.user_prompt`, `claude_code.tool_result` (`tool_name`, `tool_use_id`, `success`, `duration_ms`, `error_type` = category string, not gated; `error` = full message only when `OTEL_LOG_TOOL_DETAILS=1`; no `error_class` on this event; `decision_type` is always "accept" because "Rejected calls don't produce a tool result"), `claude_code.api_request` (`model`, `cost_usd`, tokens, `request_id`), `claude_code.api_error` (`model`, `error`, `status_code`, `attempt`, `request_id`), `claude_code.tool_decision` (`decision` accept/reject, `source`). https://code.claude.com/docs/en/monitoring-usage
18. `prompt.id` is a UUID v4 linking every event from one user prompt; filter on it to see the prompt, its API requests and tool results together. Correlation also uses `tool_use_id` and `request_id`. https://code.claude.com/docs/en/monitoring-usage
19. Tagging: `service.name` defaults to `claude-code`. Override with `OTEL_SERVICE_NAME` and add `OTEL_RESOURCE_ATTRIBUTES` (e.g. `service.version=1.4.0,deployment.environment=production`); applied to every span, metric and event. https://code.claude.com/docs/en/agent-sdk/observability
20. Per-user attribution: put `enduser.id=...,tenant.id=...` in `OTEL_RESOURCE_ATTRIBUTES` per `query()` call; percent-encode values (`quote` in Python), since commas, spaces and equals signs are reserved. Events `tool_decision`, `tool_result`, `mcp_server_connection`, `permission_mode_changed` then form a per-user audit trail. https://code.claude.com/docs/en/agent-sdk/observability
21. Sensitive data: telemetry is structural by default (durations, model names, tool names, token counts); content is not recorded. Opt-in flags: `OTEL_LOG_USER_PROMPTS=1` (prompt text), `OTEL_LOG_TOOL_DETAILS=1` (tool arguments such as paths and shell commands), `OTEL_LOG_TOOL_CONTENT=1` (`tool.output` span event with file contents, Bash output, MCP results; truncated at 60 KB; needs tracing on), `OTEL_LOG_RAW_API_BODIES` (full request/response JSON, can include whole conversation; implies consent to all the others). Leave unset unless your pipeline is approved to store the data. https://code.claude.com/docs/en/agent-sdk/observability
22. Repository config cannot enable telemetry: OTEL exporter variables in `.claude/settings.json` and `.claude/settings.local.json` are ignored; use managed settings, shell, or `~/.claude/settings.json`. Avoid putting collector tokens in shared environment variables. https://code.claude.com/docs/en/monitoring-usage
23. OpenTelemetry concepts: a trace is "the big picture of what happens when a request is made"; a span is a unit of work and the building block of traces; span context holds trace ID, span ID, trace flags, trace state; a span with no parent is the root span; attributes are key-value metadata; a span event is "a structured log message (or annotation) on a Span". https://opentelemetry.io/docs/concepts/signals/traces/
24. Span status: `Unset` = finished without error; `Error` = an error occurred; `Ok` = explicitly marked error-free by the developer (not required). Span kinds: Client, Server, Internal (default), Producer, Consumer. https://opentelemetry.io/docs/concepts/signals/traces/
25. Manual spans in your own code (Python): `trace.get_tracer(name)`, `tracer.start_as_current_span("name")`, `span.set_attribute(k, v)`, `span.add_event(msg)`, `span.record_exception(ex)`, `span.set_status(Status(StatusCode.ERROR))` (`Status`, `StatusCode` from `opentelemetry.trace`). The page recommends recording the exception together with setting status. https://opentelemetry.io/docs/languages/python/instrumentation/
26. Third-party route: Langfuse (cloud or self-hosted) traces the Agent SDK via `ClaudeAgentSDKInstrumentor().instrument()` from `openinference.instrumentation.claude_agent_sdk`; each tool call and model completion becomes an OpenTelemetry span. Instrumentation must run before your agent code. https://langfuse.com/integrations/frameworks/claude-agent-sdk

27. Custom tool (Python): `@tool(name, description, input_schema, annotations=None)` decorates an async handler that takes `args: dict` and must return a dict with `content` (required list of blocks such as `{"type": "text", "text": ...}`); `"is_error": True` is optional and signals failure. Signature: `def tool(name: str, description: str, input_schema: type | dict[str, Any], annotations: ToolAnnotations | None = None)`. https://code.claude.com/docs/en/agent-sdk/custom-tools and https://code.claude.com/docs/en/agent-sdk/python
28. `create_sdk_mcp_server(name: str, version: str = "1.0.0", tools: list[SdkMcpTool[Any]] | None = None) -> McpSdkServerConfig` wraps tools in an in-process MCP server (runs inside your application, not a separate process). https://code.claude.com/docs/en/agent-sdk/python
29. Register and pre-approve: pass `ClaudeAgentOptions(mcp_servers={"weather": weather_server}, allowed_tools=["mcp__weather__get_temperature"])`. The name convention is `mcp__{server_name}__{tool_name}`, where server_name is the key in `mcp_servers`; the wildcard `mcp__weather__*` covers every tool on the server. https://code.claude.com/docs/en/agent-sdk/custom-tools
30. `ResultMessage` is the final message; `subtype` is one of `"success"`, `"error_during_execution"`, `"error_max_turns"`, `"error_max_budget_usd"`, `"error_max_structured_output_retries"`. `is_error` is `True` on every `error_*` subtype, and can also be `True` on `subtype="success"` (check `stop_reason`: `"refusal"`, `"tool_deferred_unavailable"`, or other). https://code.claude.com/docs/en/agent-sdk/python
31. Tool errors do not stop the loop: "A handler error doesn't stop the agent loop. The SDK's in-process MCP server catches uncaught exceptions and returns them as error results." An uncaught exception reaches Claude as the raw exception message and the loop continues; returning `"is_error": True` (Python) lets you compose the message Claude reads. In both cases Claude can retry, try another tool or explain. https://code.claude.com/docs/en/agent-sdk/custom-tools
32. Whether a tool failure (uncaught exception vs `is_error`) appears as `success=false` on `claude_code.tool.execution`, or looks identical in the trace, is NOT stated by any page opened; confirm in the lab. (Own gap, see section 8.)
33. `stderr` option on `ClaudeAgentOptions`: `stderr: Callable[[str], None] | None = None`, "Callback function for stderr output from CLI"; the callback takes one `str` (a line of CLI stderr) and returns `None`. The page gives no usage example. `env: dict[str, str]` is "merged on top of the inherited process environment". https://code.claude.com/docs/en/agent-sdk/python
34. Collector facts: `docker run -p 127.0.0.1:4317:4317 -p 127.0.0.1:4318:4318 -p 127.0.0.1:55679:55679 otel/opentelemetry-collector:0.166.0` (4317 = OTLP gRPC, 4318 = OTLP HTTP, 55679 = ZPages debug UI). The Collector config file defaults to `/etc/<otel-directory>/config.yaml`; the `--config` flag takes a file path or config URI. https://opentelemetry.io/docs/collector/quick-start/ and https://opentelemetry.io/docs/collector/configuration/

### 1b. Key facts: OpenTelemetry GenAI semantic conventions and Langfuse as the tracing tool (added 2026-11)

Reading note: the old page https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-spans/ now only says the GenAI conventions moved to https://github.com/open-telemetry/semantic-conventions-genai (opened 2026-11-26). The facts below come from that repo's `docs/gen-ai/` files, read as raw markdown (base: https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/).

35. The GenAI conventions live in `open-telemetry/semantic-conventions-genai`; its README says it provides conventions for spans, metrics and events for GenAI clients, MCP and provider-specific conventions, and "extends the OpenTelemetry Semantic Conventions". Folders: `docs/` (human-readable), `model/` (YAML), `reference/`. https://github.com/open-telemetry/semantic-conventions-genai
36. Status of every file opened (`client-inference.md`, `gen-ai-agent-spans.md`, `execute-tool.md`, `anthropic.md`, `gen-ai-spans.md`): Development (not stable). https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md
37. `gen_ai.operation.name` well-known values (from `gen-ai-spans.md`): `chat` = chat completion; `text_completion` = legacy completions; `embeddings` = embeddings; `generate_content` = multimodal generation; `fetch_response` = fetch a prior response by ID, no inference; `realtime_inference` = generation in a realtime session; `retrieval` = retrieval pipeline returning documents; `execute_tool` = executes a tool; `create_agent`, `invoke_agent`, `invoke_workflow`, `invoke_runner`, `plan` = agent, workflow, runner, planning operations; memory operations (`create_memory_store`, `delete_memory_store`, `create_memory`, `update_memory`, `upsert_memory`, `search_memory`, `delete_memory`); `user_speech` = recording of user speech. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-spans.md
38. Model-call (inference) span: name `{gen_ai.operation.name} {gen_ai.request.model}`; kind `CLIENT` recommended (`INTERNAL` for in-process models). Required: `gen_ai.operation.name`, `gen_ai.provider.name`. Conditionally required: `error.type` (if the operation ended in error), `gen_ai.request.model` (if available). Recommended: `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.id`, `gen_ai.response.model`, `gen_ai.response.finish_reasons`. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/client-inference.md (first 100000 of 141459 characters read)
39. Anthropic: `gen_ai.provider.name` is `anthropic` (MUST be set). Anthropic reports cache reads/writes separately, so `gen_ai.usage.input_tokens` = Anthropic `input_tokens` + `gen_ai.usage.cache_read.input_tokens` + `gen_ai.usage.cache_write.input_tokens`. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/anthropic.md
40. `invoke_agent` span (internal variant): name `{gen_ai.operation.name} {gen_ai.agent.name}` (just `{gen_ai.operation.name}` if no agent name); kind `INTERNAL`; required `gen_ai.operation.name`; conditionally required `error.type`, `gen_ai.agent.name`, `gen_ai.agent.description`, `gen_ai.conversation.id` (only when readily available). The operation may also be `invoke_workflow` or `invoke_{framework_entrypoint}`. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md
41. `create_agent` span: name `create_agent {gen_ai.agent.name}`, kind `CLIENT`; required `gen_ai.operation.name` and `gen_ai.provider.name`. Page also lists a separate "invoke agent client span" (file `client-invoke-agent.md` exists; not opened) (opened in the deepening pass; see fact 60). https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md
42. `execute_tool` span: name `execute_tool {gen_ai.tool.name}`; kind `INTERNAL`. Required `gen_ai.operation.name` (should be `execute_tool`) and `gen_ai.tool.name`. Conditionally required `error.type`; `gen_ai.tool.call.id` (only if the model/provider supplied one), and also, as the page's table shows (re-opened 2026-11-26), `gen_ai.agent.name` (when applicable) and `gen_ai.conversation.id` (if available). Recommended `gen_ai.tool.type` with values `function`, `extension`, `datastore`, and also `gen_ai.tool.description` (if available). The page defines further refinements not listed here. Opt-in and sensitive: `gen_ai.tool.call.arguments`, `gen_ai.tool.call.result` (result only if execution succeeded). https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/execute-tool.md
43. Errors: span status follows the OpenTelemetry Recording Errors guidance. `error.type` "should match the provider or client error code, the exception name, or another low-cardinality identifier"; fallback value `_OTHER`. On an agent span `gen_ai.response.finish_reasons` value `error` means generation ended abnormally. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md
44. Content is not captured by default. Opt-in content attributes: `gen_ai.input.messages`, `gen_ai.output.messages`, `gen_ai.system_instructions`, `gen_ai.tool.definitions` (plus `_ref` variants on agent spans). Env var `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` with values `NO_CONTENT` (default), `SPAN_ONLY`, `EVENT_ONLY`, `SPAN_AND_EVENT`; unrecognised values fall back to `NO_CONTENT`. The page warns outputs likely contain PII and tool definitions may be sensitive. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-spans.md
45. Langfuse (tracing tool, named because its pages were opened) receives OTLP traces at `/api/public/otel`: EU `https://cloud.langfuse.com/api/public/otel`, US `https://us.cloud.langfuse.com/api/public/otel`, local (v3.22.0 or later) `http://localhost:3000/api/public/otel`. Other regions also exist on the page (Japan `https://jp.cloud.langfuse.com/api/public/otel`, HIPAA `https://hipaa.cloud.langfuse.com/api/public/otel`; page re-opened 2026-11-26); they are left out of the lesson and exercise on purpose. The page also gives a per-signal traces URL: the base URL with `/v1/traces` appended. Transport: HTTP/JSON and HTTP/protobuf; "gRPC is not supported yet". https://langfuse.com/docs/opentelemetry/get-started
46. Langfuse auth: HTTP Basic, `AUTH_STRING` = base64 of `pk-lf-...:sk-lf-...` (`echo -n "pk-lf-...:sk-lf-..." | base64`); headers `Authorization=Basic ${AUTH_STRING},x-langfuse-ingestion-version=4`. Without the version header, directly ingested data can take up to 10 minutes to appear. https://langfuse.com/docs/opentelemetry/get-started
47. Langfuse maps GenAI attributes: `gen_ai.prompt` to input, `gen_ai.completion` to output, `gen_ai.request.model`/`gen_ai.response.model` to model, `gen_ai.usage.*` to usage, `gen_ai.conversation.id` to sessionId, `gen_ai.tool.call.arguments`/`gen_ai.tool.call.result` as input/output fallback for tool spans; observation type can be inferred from `gen_ai.operation.name`. `langfuse.*` attributes take precedence. https://langfuse.com/docs/opentelemetry/get-started
48. Conflict to flag (reworded in fix pass 2026-11-26): the Claude Agent SDK spans in facts 10-12 use `claude_code.*` span names, mirror a few attributes under `gen_ai.*` names (fact 49), and, as far as the first 100,000 characters of the Monitoring page show, do not carry `gen_ai.operation.name` or any `gen_ai.usage.*` attribute, and no GenAI span names such as `invoke_agent` or `chat`. The span-to-span mapping is the lesson's job (own conclusion, see section 7). https://code.claude.com/docs/en/monitoring-usage and https://code.claude.com/docs/en/agent-sdk/observability
49. `gen_ai.*` mirror attributes on SDK spans (Monitoring page, re-opened 2026-11-26, characters 0-100000 of 183752). Each is labelled "OpenTelemetry GenAI semantic convention". On `claude_code.llm_request`: `gen_ai.system` ("Always `anthropic`"), `gen_ai.request.model` (same value as `model`), `gen_ai.response.id` (same value as `request_id`), `gen_ai.response.finish_reasons` (same value as `stop_reason`, wrapped in a string array). On both `claude_code.tool` and `claude_code.tool.execution`: `gen_ai.tool.call.id` (same value as `tool_use_id`). The page also names `gen_ai.request.attempt` as a span event (not an attribute) on `claude_code.llm_request`, one per retry attempt. No `gen_ai.operation.name` and no `gen_ai.usage.*` were seen in the part read; the remaining 83752 characters were not read. Relationship check: the page uses `gen_ai.system`, while the GenAI repo files opened (fact 38, 39) use `gen_ai.provider.name`. I did NOT check how the two names relate (for example whether `gen_ai.system` is an older name); do not claim they are equal. https://code.claude.com/docs/en/monitoring-usage
50. `OTEL_EXPORTER_OTLP_PROTOCOL` valid values on the Monitoring page: `grpc`, `http/json`, `http/protobuf`. The page says the default is `http/protobuf` for a valid `http://` or `https://` endpoint, and that for a gRPC endpoint such as `http://localhost:4317` you set `grpc` explicitly; the `http/protobuf` default requires Claude Code v2.1.323 or later (as returned by the fetch tool). https://code.claude.com/docs/en/monitoring-usage

### 1c. Key facts: deepening pass (added 2026-11, deepening)

Reading note (2026-11-27): every page below was opened with WebFetch (processed text, not verbatim). The Monitoring page (https://code.claude.com/docs/en/monitoring-usage) was again read only for characters 0-100000 of 183752; a second read from offset 100000 returned only the tool-decision and safety-event attributes, not metrics or sampling text.

#### Metrics as a signal (added 2026-11, deepening)

51. SDK metric names (Monitoring page metrics table; name, description, unit): `claude_code.session.count` (sessions started), `claude_code.lines_of_code.count`, `claude_code.pull_request.count`, `claude_code.commit.count`, `claude_code.cost.usage` (USD), `claude_code.token.usage` (tokens), `claude_code.code_edit_tool.decision`, `claude_code.active_time.total` (s). The page text read does NOT state which are counters or histograms. When `prometheus` is the only exporter in `OTEL_METRICS_EXPORTER`, the USD, tokens and s units are omitted so the scrape stays valid Prometheus text. https://code.claude.com/docs/en/monitoring-usage
52. `claude_code.token.usage` attributes: `type` = `input` (excludes cache reads and writes), `output`, `cacheRead`, `cacheCreation` (five-minute and one-hour cache writes together); `model` (e.g. `claude-sonnet-5`); `query_source`; `speed` (`fast` when fast mode); `effort`. `claude_code.api_request` is documented only as an event (with `duration_ms`, `cost_usd`, `input_tokens`), not as a metric. https://code.claude.com/docs/en/monitoring-usage
53. Temporality: `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE` defaults to `delta` ("Set to `cumulative` if your backend expects cumulative temporality"). Cardinality switches: `OTEL_METRICS_INCLUDE_SESSION_ID` (default `true`), `OTEL_METRICS_INCLUDE_VERSION` (default `false`), `OTEL_METRICS_INCLUDE_ACCOUNT_UUID` (default `true`). Page: "Lower cardinality generally means better performance and lower storage costs but less granular data for analysis." Each custom resource-attribute key becomes a label on every metric series, so high-cardinality values raise storage cost. https://code.claude.com/docs/en/monitoring-usage
54. OTel instrument types (meaning as stated): Counter ("only ever goes up"); Asynchronous Counter (collected once per export); UpDownCounter (can go down); Asynchronous UpDownCounter (e.g. queue size); Gauge ("current value at the time it is read"); Asynchronous Gauge; Histogram ("client-side aggregation of values, such as request latencies"). Views can include or exclude instruments, change aggregation and change reported attributes. https://opentelemetry.io/docs/concepts/signals/metrics/
55. Temporality (data model): cumulative = "successive data points repeat the starting timestamp" (sender must remember all previous measurements; common in Prometheus). Delta = "successive data points advance the starting timestamp" (non-overlapping intervals; common in StatsD; "enables sampling and supports shifting the cost of cardinality outside of the process"). Histograms carry count, sum and optional explicit bucket boundaries (upper bound inclusive, lower exclusive); ExponentialHistogram uses bucket boundaries at powers of base 2^(2^-scale), larger `scale` = more precision. https://opentelemetry.io/docs/specs/otel/metrics/data-model/
56. Cardinality limit: "The cardinality of a metric is the number of unique attribute combinations reported for it." Default limit 2000 combinations per metric stream (a View can override). Past it, measurements fold into one overflow point marked `otel.metric.overflow=true`; values are kept, attributes dropped, and "any query that filters or groups by an attribute on an overflowed metric undercounts". Cumulative temporality keeps overflowing until restart; delta resets each cycle. https://opentelemetry.io/docs/concepts/signals/metrics/
57. Python metric API signatures: `meter.create_counter(name, unit='', description='')`; `meter.create_up_down_counter(...)`; `meter.create_gauge(...)`; `meter.create_histogram(name, unit='', description='', *, explicit_bucket_boundaries_advisory=None)`; `Histogram.record(amount, attributes=None, context=None)`. Meter setup lines from the instrumentation page: `metrics.set_meter_provider(provider)`, `meter = metrics.get_meter("my.meter.name")`, counter use `work_counter.add(1, {"work.type": ...})`. https://opentelemetry-python.readthedocs.io/en/latest/api/metrics.html and https://opentelemetry.io/docs/languages/python/instrumentation/
58. GenAI metrics (all Development; all histograms) in `gen-ai-metrics.md`: `gen_ai.client.operation.duration` (s; not to be reported for inference, embeddings, execute tool, invoke agent or retrieval, which have their own metrics), `gen_ai.server.request.duration` (s), `gen_ai.server.time_per_output_token` (s; after the first token), `gen_ai.server.time_to_first_token` (s), `gen_ai.invoke_agent.duration` (s, buckets 0.1 to 86400), `gen_ai.invoke_agent.inference_calls` (`{inference_call}`, buckets 1,2,4,...,128; counts each logical inference once regardless of retries; sub-agent calls counted on their own invocations), `gen_ai.invoke_agent.tool_calls` (`{tool_call}`, same buckets; client-side tools only, provider-side tools such as built-in web search excluded). Duration buckets for request/client metrics: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60]. Finer buckets (re-opened 2026-11-27): `gen_ai.server.time_per_output_token` [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1]; `gen_ai.server.time_to_first_token` [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]. Failed calls are counted: `inference_calls` = "only the inference calls the invocation itself issued including failed ones"; `tool_calls` = "only the tool calls the invocation itself triggers including failed ones". Both "SHOULD report `0` when an invocation that can issue" such calls "issued none". https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md
59. Token metric: `gen_ai.client.inference.operation.input_tokens` is a Histogram, unit `{token}`, status Development, buckets [1, 4, 16, 64, 256, 1024, 4096, 16384, 65536, 262144, 1048576, 4194304, 16777216, 67108864]; required `gen_ai.operation.name`, `gen_ai.provider.name`. The output-tokens section was not read (page cut at 100000 of 121947 characters). https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-token-metrics.md
60. Remote agent client span and metric: span `gen_ai.client.invoke_agent` (name `invoke_agent {gen_ai.agent.name}`, kind SHOULD be `CLIENT`, Recommended, Development) for an agent service outside the current process; "For local agent invocations, refer to the `gen_ai.invoke_agent.internal` span." Metric `gen_ai.client.invoke_agent.duration` (Histogram, s). https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/client-invoke-agent.md
61. Golden signals (Google SRE book): latency ("The time it takes to service a request"), traffic, errors, saturation. "It's important to distinguish between the latency of successful requests and the latency of failed requests." Averages hide the tail ("the 99th percentile of one backend can easily become the median response of your frontend"); the page recommends latency histograms over means. https://sre.google/sre-book/monitoring-distributed-systems/
62. Alerting (shallow bullet): the Monitoring page has only brief multi-team mentions ("Set up alerts for specific teams", "Create team-specific dashboards") and no alert rules. No page opened gives alert thresholds for agents. Alert rules, burn rates and Alertmanager belong to 13.8 (own note, section 7). https://code.claude.com/docs/en/monitoring-usage

#### Trace sampling (added 2026-11, deepening)

63. Head sampling decides "as early as possible"; common form is consistent probability sampling from the trace ID and a percentage (e.g. 5%), so whole traces are kept or dropped. Limit: "it is not possible to make a sampling decision based on data in the entire trace"; it cannot guarantee error traces are kept. https://opentelemetry.io/docs/concepts/sampling/
64. Tail sampling decides using "all or most of the spans within the trace": always keep traces with an error, sample on overall latency, on attribute values, or at different rates per service. Downsides stated: hard to implement, hard to operate (stateful, possibly dozens or hundreds of nodes), often vendor-specific. Can be combined with head sampling first to protect the pipeline. https://opentelemetry.io/docs/concepts/sampling/
65. SDK sampling mechanics: `ShouldSample` runs before the span exists using parent context, trace ID, span name, kind, initial attributes and links. Decisions: `DROP` (not recording), `RECORD_ONLY` (recording, `Sampled` flag not set), `RECORD_AND_SAMPLE`. `TraceIdRatioBased` must ignore the parent sampled flag and be deterministic; default sampler is `ParentBased(root=AlwaysOn)`. https://opentelemetry.io/docs/specs/otel/trace/sdk/ Span-creation attributes matter because samplers only see what exists at creation: "adding attributes at span creation is preferred". https://opentelemetry.io/docs/specs/otel/trace/api/
66. Env vars: `OTEL_TRACES_SAMPLER` default `parentbased_always_on`; values `always_on`, `always_off`, `traceidratio`, `parentbased_always_on`, `parentbased_always_off`, `parentbased_traceidratio` (plus `parentbased_jaeger_remote`, `jaeger_remote`, `xray` in the spec table); `OTEL_TRACES_SAMPLER_ARG` (0.0 to 1.0, default 1.0, applies to the ratio samplers). https://opentelemetry.io/docs/specs/otel/configuration/sdk-environment-variables/ and https://opentelemetry-python.readthedocs.io/en/latest/sdk/trace.sampling.html
67. Python: `TracerProvider(sampler=sampler)`; classes `ALWAYS_ON`, `ALWAYS_OFF`, `TraceIdRatioBased(rate)`, `ParentBased(root, remote_parent_sampled, remote_parent_not_sampled, local_parent_sampled, local_parent_not_sampled)`, `DEFAULT_ON`, `DEFAULT_OFF`. https://opentelemetry-python.readthedocs.io/en/latest/sdk/trace.sampling.html Applies only to YOUR spans; whether the Claude Code CLI child process honours `OTEL_TRACES_SAMPLER` is not stated on any page read (Monitoring traces section lists only `OTEL_TRACES_EXPORTER`, endpoint, protocol, headers, `OTEL_TRACES_EXPORT_INTERVAL`).
68. Collector `tail_sampling` processor (beta for traces; contrib distribution): keys `policies` (required), `decision_wait` (default 30s), `num_traces` (default 50000), `expected_new_traces_per_sec` (default 0); policy types `always_sample`, `latency`, `status_code`, `probabilistic`, `string_attribute`, `and`, `composite`. "All spans for a given trace MUST be received by the same collector instance for effective sampling decisions"; it recommends two collector layers with the load balancing exporter first. https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md
69. Cost trade-off stated by the pages: tail sampling needs stateful components holding traces in memory (`num_traces`, `decision_wait`), head sampling is cheap but may drop the failing run. Whether a probabilistic sampler would drop a failed agent run is my conclusion (section 7). https://opentelemetry.io/docs/concepts/sampling/

#### Structured logging and log-trace correlation (added 2026-11, deepening)

70. Package `opentelemetry-instrumentation-logging`; enable with `LoggingInstrumentor().instrument(set_logging_format=True)`; `inject_trace_context=True` adds fields without changing the format. Fields added to each `LogRecord`: `otelSpanID`, `otelTraceID`, `otelServiceName`, `otelTraceSampled`. Env: `OTEL_PYTHON_LOG_CORRELATION` must be `true` (default `false`) to enable injection; `OTEL_PYTHON_LOG_FORMAT` sets a custom format; `log_hook(span: Span, record: LogRecord)` runs when a record is created. https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html
71. OTel Python logs SDK pieces: `LoggerProvider`, `BatchLogRecordProcessor`, `ConsoleLogRecordExporter`, `set_logger_provider(provider)`, `LoggingHandler(level=logging.INFO, logger_provider=provider)` attached through the `logging` module. https://opentelemetry.io/docs/languages/python/instrumentation/
71b. OTLP log exporter (opened 2026-11-27): the Python API docs list class `OTLPLogExporter` at `opentelemetry.exporter.otlp.proto.http._log_exporter.OTLPLogExporter` (HTTP/protobuf) and `opentelemetry.exporter.otlp.proto.grpc._log_exporter.OTLPLogExporter` (gRPC); a JSON-over-HTTP variant is at `opentelemetry.exporter.otlp.json.http._log_exporter.OTLPLogExporter`. The exporters how-to page (https://opentelemetry.io/docs/languages/python/exporters/) names pip packages `opentelemetry-exporter-otlp-proto-http` and `opentelemetry-exporter-otlp-proto-grpc` but shows only trace and metric exporter imports and no logs sample; so `ConsoleLogRecordExporter` (fact 71) prints, and sending logs over OTLP means swapping in `OTLPLogExporter` (the pairing with `BatchLogRecordProcessor` is not shown on either page; own reading). https://opentelemetry-python.readthedocs.io/en/latest/exporter/otlp/otlp.html
72. Stdlib mechanism for own fields: a `logging.Filter` "can modify the `LogRecords` ... including adding additional attributes which can then be output using a suitable format string"; `contextvars` "works for both `threading` and `asyncio` processing needs" and "may thus be generally preferable to thread-locals". The cookbook's own structured-logging (JSON) section was NOT readable (page cut at 100000 of 182205 characters). https://docs.python.org/3/howto/logging-cookbook.html
73. Event records from the Claude CLI carry `trace_id`/`span_id` when `TRACEPARENT` is set (fact 16) and `prompt.id` (fact 18); these are the join keys between your app logs and SDK events.

#### Context propagation beyond TRACEPARENT (added 2026-11, deepening)

74. W3C `traceparent` = `version-trace-id-parent-id-trace-flags`, lowercase hex: version 2 chars (`ff` forbidden), trace-id 32 chars (all zeros invalid), parent-id 16 chars (all zeros invalid), trace-flags 2 chars; total 55 characters for version `00`. Example sampled: `00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01`; not sampled ends `-00`. Sampled flag = least significant bit. Invalid trace-id or parent-id: vendors must ignore the header. https://www.w3.org/TR/trace-context/
74b. Trace-flags bits, Trace Context Level 2 (opened 2026-11-27): `01` = sampled flag, "the least significant bit (right-most), denotes that the caller may have recorded trace data"; `02` = `random-trace-id` flag, "The second least significant bit of the trace-flags field denotes the `random-trace-id` flag"; `03` sets both bits. https://www.w3.org/TR/trace-context-2/ Code-check observation dated 2026-11-27 (from `code-check.md` in this topic folder, not from a docs page): a lab run with opentelemetry-sdk 1.45.2 produced a sampled root span whose header ended in `-03`, consistent with both flags set.
75. `tracestate`: comma-separated `key=value` list, max 32 list-members; vendors should propagate at least 512 characters; truncation removes whole entries (over 128 characters first, then from the end); if `traceparent` fails to parse, do not parse `tracestate`. OTel keeps its values in one `ot` entry (e.g. `ot=th:c` = 25% sampling, `ot=th:0` = 100%), max 256 characters. https://www.w3.org/TR/trace-context/ and https://opentelemetry.io/docs/specs/otel/trace/tracestate-handling/
76. Baggage is "Contextual information that is passed between signals", a key-value store "unassociated with attributes on spans, metrics, or logs" unless you copy values in (some languages have Baggage Span Processors). Security: baggage goes out in most outgoing requests, is visible in HTTP headers, and has no integrity checks. https://opentelemetry.io/docs/concepts/signals/baggage/
77. Python propagators: defaults are W3C Trace Context and W3C Baggage; `OTEL_PROPAGATORS` (comma list: `tracecontext`, `baggage`, `b3`, `none`); env var overrides code; `set_global_textmap(B3Format())`. Manual propagation shown with `TraceContextTextMapPropagator().inject(headers, ctx)` / `.extract(carrier=carrier)`, `W3CBaggagePropagator()`, and `tracer.start_span("name", context=ctx2)`; framework instrumentation (Flask, Django, Celery) propagates automatically and is recommended. https://opentelemetry.io/docs/languages/python/instrumentation/ and https://opentelemetry.io/docs/languages/python/propagation/ The `opentelemetry.propagate.inject/extract` helpers and asyncio behaviour are not on these pages (not verified).
78. Span links: "Links exist so that you can associate one span with one or more spans, implying a causal relationship"; used when parent-child does not fit, e.g. a queued task that runs asynchronously gets its own trace and links back. A Link holds a SpanContext plus zero or more attributes, same or different trace. Python: `link = trace.Link(ctx)` with `ctx = trace.get_current_span().get_span_context()`, then `tracer.start_as_current_span("span-2", links=[link])`. https://opentelemetry.io/docs/concepts/signals/traces/ and https://opentelemetry.io/docs/languages/python/instrumentation/
79. MCP trace context (GenAI conventions, Development): inject into the MCP request `params._meta` property bag; keys `traceparent`, `tracestate`, `baggage` written unprefixed; server uses context extracted from `params._meta` as parent of the MCP server span. Spans: client kind `CLIENT`, server kind `SERVER`, name `{mcp.method.name} {target}` (or `{mcp.method.name}`); required `mcp.method.name`; metrics `mcp.client.operation.duration`, `mcp.server.operation.duration`, `mcp.client.session.duration`, `mcp.server.session.duration`. Page cut at 100000 of 113626 characters. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/mcp.md
80. Span kind: `SpanKind` "clarifies the relationship between Spans that are correlated via parent/child relationships or span links"; INTERNAL is the default. https://opentelemetry.io/docs/specs/otel/trace/api/

#### Collector processing (added 2026-11, deepening)

81. Configuring a processor does not enable it: list it under `service.pipelines.<signal>.processors`; "The order of the processors in a pipeline determines the order of the processing operations". A pipeline takes a list of exporters (multi-backend fan-out, e.g. `exporters: [a, b]`); each pipeline gets its own instance of a processor. Connectors act as exporter in one pipeline and receiver in another and can "summarize consumed data, replicate it, or route it". https://opentelemetry.io/docs/collector/configuration/
82. `memory_limiter`: keys `check_interval` (required, README recommends 1 second), `limit_mib` (hard limit), `spike_limit_mib` (default 20% of `limit_mib`; soft limit = limit minus spike), `limit_percentage`, `spike_limit_percentage`. Put it FIRST in a pipeline so backpressure reaches receivers. Over the soft limit it returns non-permanent errors and refuses data; over the hard limit it also forces garbage collection; data is lost if the upstream does not retry. https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/memorylimiterprocessor/README.md
83. `batch` processor (keys `send_batch_size` default 8192, `send_batch_max_size` default 0, `timeout` default 200ms, `metadata_keys`) is DEPRECATED for traces, metrics and logs per its README (date shown 2026-11-24); alternatives are exporter-level `sending_queue.batch` or the `queue_batch` processor. README says batching should come after `memory_limiter` and sampling processors. The configuration page does not list `batch` as a processor. https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/batchprocessor/README.md
84. `redaction` processor (alpha for logs and metrics, beta for traces): deletes attributes not in `allowed_keys` (empty list removes all), `allow_all_keys`, `ignored_keys`, `blocked_key_patterns` (regex on keys, values masked), `blocked_values` (regex on values), `allowed_values` (wins over blocked), `hash_function` (md5, sha1, sha3, hmac-sha256, hmac-sha512; md5 and sha1 rejected in FIPS mode), `summary` = `debug` (counts and names), `info` (counts), `silent`. https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md
85. Other scrubbing processors (configuration page and sensitive-data page): `attributes` (`insert`, `delete`, `hash`), `filter` (OTTL conditions; "drops entire spans or metrics"), `transform` (regex rewrite), `resource`, `probabilistic_sampler`, `span`. https://opentelemetry.io/docs/collector/configuration/ and https://opentelemetry.io/docs/security/handling-sensitive-data/
86. SDK batch span processor defaults: `OTEL_BSP_SCHEDULE_DELAY` 5000 ms, `OTEL_BSP_EXPORT_TIMEOUT` 30000 ms, `OTEL_BSP_MAX_QUEUE_SIZE` 2048, `OTEL_BSP_MAX_EXPORT_BATCH_SIZE` 512. Failure mode: a full queue is the reason to size it (what the SDK does when the queue is full is not stated on the page read). https://opentelemetry.io/docs/specs/otel/configuration/sdk-environment-variables/

#### Cardinality and attribute hygiene (added 2026-11, deepening)

87. Span names: "SHOULD be the most general string that identifies a (statistically) interesting class of Spans"; high-cardinality names are called not good; "Generality SHOULD be prioritized over human-readability". Put the variable part (user, run id) in attributes. https://opentelemetry.io/docs/specs/otel/trace/api/
88. Attribute limits: `OTEL_ATTRIBUTE_COUNT_LIMIT` default 128; `OTEL_SPAN_ATTRIBUTE_VALUE_LENGTH_LIMIT` default "no limit"; the Claude CLI separately caps `tool.output` at 60 KB (fact 21) and lowering `OTEL_LOGRECORD_ATTRIBUTE_COUNT_LIMIT` makes the SDK drop last-set attributes first on `tool_decision` events (`parent_agent_id`, `agent_id`, `request_id`, `permission_mode`, `classifier_category`, `classifier_verdict`). https://opentelemetry.io/docs/specs/otel/configuration/sdk-environment-variables/ and https://code.claude.com/docs/en/monitoring-usage
89. Cardinality applies to metrics (fact 56), not to trace attributes; `error.type` should be low-cardinality: "should match the provider or client error code, the exception name, or another low-cardinality identifier" (fact 43). `gen_ai.evaluation.score.label` should be low cardinality. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-events.md

#### Tracing-tool landscape (added 2026-11, deepening)

90. Langfuse: open source, "you can self-host it for free"; cloud plans on the pricing page (read 2026-11-27): Hobby free (50k units/month, 30 days data access, 2 users), Core $29/month (100k units, 90 days), Pro $199/month (100k, 3 years), Enterprise $2,499/month; overage $8 per 100k units on paid plans; prices can change. https://langfuse.com/pricing
91. LangSmith: OTLP base URL is the LangSmith API URL plus `/otel` (e.g. `https://api.smith.langchain.com/otel`, "do not include" `/v1/traces`); header `x-api-key`; `Langsmith-Agent-Id` and `Langsmith-Agent-Environment` ("Send both headers or neither"); legacy `Langsmith-Project` is rejected with 400 when combined with the agent headers; env `LANGSMITH_OTEL_ENABLED`, `LANGSMITH_OTEL_ONLY`; package `langsmith[otel]`; has tables mapping `gen_ai.*` attributes (some usage attributes marked deprecated). https://docs.langchain.com/langsmith/trace-with-opentelemetry
92. Arize Phoenix: "built on top of OpenTelemetry and is powered by OpenInference instrumentation"; license Elastic License 2.0 (ELv2); run locally `pip install arize-phoenix` then `phoenix serve` (or `uvx arize-phoenix serve`); Python quickstart `pip install -U arize-phoenix-otel openai openinference-instrumentation-openai` and `register(project_name=..., protocol="http/protobuf", auto_instrument=True)`. Default port not stated (a link suggests 6006; inference only). https://github.com/Arize-ai/phoenix and https://arize.com/docs/phoenix/get-started/get-started-tracing
93. Braintrust: OTel endpoint `https://api.braintrust.dev/otel` (EU `https://api-eu.braintrust.dev/otel`); headers `Authorization=Bearer <key>, x-bt-parent=project_id:<id>`; Python `pip install "braintrust[otel]"` with `BraintrustSpanProcessor` from `braintrust.otel`; TypeScript `@braintrust/otel`; page does not mention GenAI semantic conventions by name (it converts LLM calls into `LLM` spans, option `filterAISpans`). https://docs.braintrust.dev/integrations/sdk-integrations/opentelemetry
94. Datadog LLM Observability: traces must follow "OpenTelemetry 1.37+ semantic conventions for generative AI" or supported OpenInference conventions; env `OTEL_EXPORTER_OTLP_TRACES_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, headers `dd-api-key`, `dd-otlp-source=llmobs` (identifies source but "doesn't enable conversion"), `DD-LLMObs-Enabled=true`; 3-5 minute delay. `OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental` (re-opened 2026-11-27): the page says "If your framework previously supported a pre-1.37 OpenTelemetry specification version, you also need to set" it, uses it for `strands-agents`, and the troubleshooting section says to confirm it is set "if your library requires it". The page does not mention the Claude CLI in this context; its effect there is unchecked. Two separate rules (page re-opened 2026-11-27). (a) Trace eligibility: "You must enable conversion for a trace to be eligible", and the trace must contain at least one span with `gen_ai.operation.name`, `gen_ai.provider.name`, the deprecated `gen_ai.system`, or a non-empty `openinference.span.kind`, `langfuse.observation.type` or `tfy.span_type`; Claude traces also qualify if they match any of: a span name starting with `claude_code.`, instrumentation scope `com.anthropic.claude-platform`, or a scope starting with `com.anthropic.sdk.` plus a non-empty suffix. (b) Kept spans: in a qualifying trace Datadog "keeps only spans that have `gen_ai.*` attributes or a non-empty `openinference.span.kind`" (spans with a non-empty `langfuse.observation.type` or `tfy.span_type` are also kept); "It drops all other spans." Claude Code is named only as a legacy format: "Agent Observability can infer span kinds for some legacy span formats", and "This inference requires enablement for your organization" (contact Datadog support). The page does NOT say that a missing `gen_ai.operation.name` makes SDK spans vanish. Correction: an earlier version of this fact said it did; that was wrong. UNTESTED own conclusion (not from the page): a trace with `claude_code.*` spans qualifies (fact 49: `llm_request`, `tool`, `tool.execution` carry `gen_ai.*` mirror attributes, so those should be kept), but `claude_code.interaction` and your own `handle_request` span have no `gen_ai.*` attribute, so they may be dropped, leaving the tree without its root and request ID; putting `gen_ai.*` attributes (e.g. `gen_ai.operation.name=invoke_agent`) on your own root span should keep it. Not run against Datadog. https://docs.datadoghq.com/llm_observability/instrument/otel_instrumentation/
95. Honeycomb: general OTLP backend; endpoints `https://api.honeycomb.io` (US), `https://api.eu1.honeycomb.io` (EU), gRPC `api.honeycomb.io:443`; header `x-honeycomb-team=your-api-key`; `x-honeycomb-dataset` only for Honeycomb Classic; protocols gRPC, HTTP/protobuf, HTTP/JSON. https://docs.honeycomb.io/send-data/opentelemetry/ (the page does not describe LLM-specific features; none are claimed here)

#### Linking evaluation to observability (added 2026-11, deepening)

96. OTel GenAI event `gen_ai.evaluation.result` (Development, Recommended): attributes `gen_ai.evaluation.name` (required, e.g. `Relevance`), `gen_ai.evaluation.score.value` (double), `gen_ai.evaluation.score.label` (string, e.g. `pass`, low cardinality), `gen_ai.evaluation.explanation`, `gen_ai.response.id`, `error.type`. "This event SHOULD be parented to GenAI operation span being evaluated when possible"; if no span ID, set `gen_ai.response.id`. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-events.md
97. Langfuse scores (Python SDK): `langfuse.create_score(name=..., value=..., trace_id=..., observation_id=..., data_type=..., comment=..., score_id=..., config_id=..., session_id=...)`; types NUMERIC, CATEGORICAL, BOOLEAN, TEXT (BOOLEAN needs `data_type`; otherwise numeric values infer NUMERIC); `score_id` can act as an idempotency key; inside a `start_as_current_observation` block use `span.score(...)`, `span.score_trace(...)`, `langfuse.score_current_span(...)`, `langfuse.score_current_trace(...)`. https://langfuse.com/docs/evaluation/evaluation-methods/scores-via-sdk
98. Online vs offline: Langfuse says online = evaluation on live traces ("measure quality on production data and track trends over time"); offline = run the application on a predefined dataset before shipping; it maps "Automatically score live production traces" to LLM-as-a-Judge, decision-model evaluators and scores via API/SDK, and "Collect feedback from your end users" to User Feedback. The page does not explain how to configure a judge. https://langfuse.com/docs/evaluation/overview
99. Trace to eval task: `langfuse.create_dataset_item(dataset_name=..., input=..., expected_output=..., source_trace_id=..., source_observation_id=...)` links an item to a production trace; UI route "+ Add to dataset" on an observation (prefills input, output becomes expected output) or batch via Observations table, Actions, Add to dataset. https://langfuse.com/docs/evaluation/experiments/datasets

#### GenAI events and exception conventions (added 2026-11, deepening)

100. `gen-ai-exceptions.md` (Development): exception event name MUST be `gen_ai.client.operation.exception`; severity SHOULD be WARN (13); attributes `exception.message` and `exception.type` (each conditionally required when the other is absent), `exception.stacktrace` recommended; message "may contain sensitive information"; the event applies to client operations other than inference, embeddings, agent invocation or response fetching, and the page does not discuss streams or partial failures or `error.type`. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-exceptions.md
101. `gen-ai-events.md` defines only `gen_ai.evaluation.result` in the part read; `gen_ai.client.inference.operation.details` is NOT defined there (inference events live in the client-inference page, not confirmed). Content capture of inputs and outputs as events is controlled by `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` (`EVENT_ONLY` or `SPAN_AND_EVENT`). https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-events.md
102. The `docs/gen-ai/` folder lists (page notes more may exist): `a2a.md`, `anthropic.md`, `aws-bedrock.md`, `azure-ai-inference.md`, `client-embeddings.md`, `client-inference.md`, `client-invoke-agent.md`, `execute-tool.md`, `gen-ai-agent-spans.md`, `gen-ai-events.md`, `gen-ai-exceptions.md`, `gen-ai-metrics.md`, `gen-ai-realtime.md`, `gen-ai-spans.md`, `gen-ai-token-metrics.md`, `mcp.md`, `openai.md`, `retrieval.md`, plus a `non-normative` directory. https://github.com/open-telemetry/semantic-conventions-genai/tree/main/docs/gen-ai

#### Retention, access control and PII policy for telemetry (added 2026-11, deepening)

103. OTel sensitive-data page: "OpenTelemetry collects telemetry data, but it can't determine what data is sensitive in your specific context on its own"; review telemetry from instrumentation libraries too; "Avoid collecting personal information unless absolutely necessary"; redact in the Collector with `attribute`, `filter`, `redaction`, `transform` processors (the page covers Collector side only, not SDK-side); hashing a small predictable ID "may not provide the level of anonymization you need"; truncate or group instead (year of a date, email domain, first three IPv4 octets). The page does not cover retention or access control. https://opentelemetry.io/docs/security/handling-sensitive-data/
104. Langfuse masking: `Langfuse(mask=masking_function)` with `def masking_function(*, data: Any, **kwargs: Any) -> Any` (legacy; covers only data set through Langfuse SDK APIs, not raw OTel attributes from third-party instrumentation); recommended `mask_otel_spans` runs at export time on raw OTel attributes; for pure OTel setups mask in a span processor or centrally in the Collector (attributes, redaction, transform; filter drops whole spans). https://langfuse.com/docs/observability/features/masking
105. Retention is a vendor feature: on Langfuse "Data access" is how many days of history you can view (30 days Hobby, 90 Core, 3 years Pro/Enterprise) and "Data retention" is a separate opt-in on Pro and Enterprise that permanently deletes data after a custom period; the Teams add-on adds SSO, SSO enforcement and fine-grained RBAC. Datadog notes some Agent Observability data is also written to APM traces so restricted datasets may be needed. https://langfuse.com/pricing and https://docs.datadoghq.com/llm_observability/instrument/otel_instrumentation/
106. Claude Code side: content flags stay off by default (fact 21); SDK events include `tool_parameters` only with `OTEL_LOG_TOOL_DETAILS=1`; `classifier_category` and `tool_parameters` need that flag. https://code.claude.com/docs/en/monitoring-usage

## 2. Setup facts

- Python 3.10+ for `claude-agent-sdk`. https://pypi.org/project/claude-agent-sdk/
- Install: `pip install claude-agent-sdk` (or `uv add claude-agent-sdk`). Needs `ANTHROPIC_API_KEY`; each run calls the model and costs API credit. (Install and key facts as in the 6.2 brief, from https://code.claude.com/docs/en/agent-sdk/quickstart; not re-opened in this run.)
- Env vars to turn on tracing: `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`, `OTEL_TRACES_EXPORTER=otlp`, `OTEL_LOGS_EXPORTER=otlp`, `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_EXPORTER_OTLP_ENDPOINT`. https://code.claude.com/docs/en/monitoring-usage
- A backend is needed: any OTLP collector. Local option named in docs: a local OpenTelemetry Collector run from the `otel/opentelemetry-collector:latest` Docker image (collector `debug` exporter; "Prior to v0.86.0 use `logging` instead of `debug`"). https://opentelemetry.io/docs/languages/python/getting-started/
- Your own spans (optional): `pip install opentelemetry-api opentelemetry-sdk`. https://opentelemetry.io/docs/languages/python/instrumentation/
- OTLP exporter for your own spans: `pip install opentelemetry-exporter-otlp-proto-http` (HTTP exporter; opened 2026-11-26). https://opentelemetry.io/docs/languages/python/exporters/ (an earlier brief entry said `opentelemetry-exporter-otlp`; that was from the getting-started page and was not re-checked)
- Langfuse route: `pip install langfuse claude-agent-sdk openinference-instrumentation-claude-agent-sdk`; env vars `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL`, `ANTHROPIC_API_KEY`; needs a Langfuse Cloud project or a self-hosted instance (pricing not checked; superseded: Langfuse pricing read 2026-11-27, fact 90). https://langfuse.com/integrations/frameworks/claude-agent-sdk
- The Langfuse page's sample uses model `claude-sonnet-4-5-20250929`; no current model ID was verified in this run (see section 8).

### Setup facts (added 2026-11)

- Langfuse OTLP route: needs a Langfuse project (cloud, or self-hosted v3.22.0+ at `http://localhost:3000`) and its public/secret keys; env vars `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_EXPORTER_OTLP_HEADERS` as in fact 46. Pricing not checked (superseded: Langfuse pricing read 2026-11-27, fact 90). https://langfuse.com/docs/opentelemetry/get-started
- Langfuse needs HTTP, not gRPC: set `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf` for the SDK (the protocol variable is from the SDK page, https://code.claude.com/docs/en/agent-sdk/observability). A Collector can forward with an `otlphttp/langfuse` exporter (https://langfuse.com/docs/opentelemetry/get-started).
- Content capture for GenAI instrumentations: `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` (fact 44). Leave at default for exercises.

### Setup facts (added 2026-11, deepening)

- Log correlation: `pip install opentelemetry-instrumentation-logging`; set `OTEL_PYTHON_LOG_CORRELATION=true`. https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html
- Sampling and metrics for your own code need `opentelemetry-sdk` (already listed above); no extra package. https://opentelemetry-python.readthedocs.io/en/latest/sdk/trace.sampling.html
- Tail sampling and redaction processors live in the Collector contrib distribution (the tail sampling README says "Distributed in the contrib and k8s distributions"); the plain `otel/opentelemetry-collector` image used in the quick start may not include them (not verified; check the image's component list). https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md
- Optional tools, each needing an account or local install: Arize Phoenix local (`pip install arize-phoenix`, `phoenix serve`, ELv2 license, no account) https://github.com/Arize-ai/phoenix ; LangSmith (`langsmith[otel]`, API key) https://docs.langchain.com/langsmith/trace-with-opentelemetry ; Braintrust (`braintrust[otel]`, API key) https://docs.braintrust.dev/integrations/sdk-integrations/opentelemetry ; Datadog and Honeycomb need paid-or-trial accounts (pricing not checked).
- Langfuse scoring/datasets: `pip install langfuse` and the same `LANGFUSE_*` keys as above. https://langfuse.com/docs/evaluation/evaluation-methods/scores-via-sdk
- Current model ID: the Monitoring page shows `claude-sonnet-5` as an example `model` attribute value (page example, not a model-list check). https://code.claude.com/docs/en/monitoring-usage

## 3. Reference code

### A. Enable OTLP telemetry from the SDK
Source: https://code.claude.com/docs/en/agent-sdk/observability

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions

OTEL_ENV = {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    # Required for traces, which are in beta. Metrics and log events do not need this.
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    # Choose an exporter per signal. Use otlp for the SDK; see the Note below.
    "OTEL_TRACES_EXPORTER": "otlp",
    "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp",
    # Standard OTLP transport configuration.
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "http://collector.example.com:4318",
    "OTEL_EXPORTER_OTLP_HEADERS": "Authorization=Bearer your-token",
}


async def main():
    options = ClaudeAgentOptions(env=OTEL_ENV)
    async for message in query(
        prompt="List the files in this directory", options=options
    ):
        print(message)


asyncio.run(main())
```
Unchanged.

### B. Manual tracer setup and span calls
Source: https://opentelemetry.io/docs/languages/python/instrumentation/ (key lines as returned by the fetch tool; the page's full block is longer)

```python
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import (
    BatchSpanProcessor,
    ConsoleSpanExporter,
)
provider = TracerProvider()
processor = BatchSpanProcessor(ConsoleSpanExporter())
provider.add_span_processor(processor)
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("my.tracer.name")

with tracer.start_as_current_span("span-name") as span:
    span.set_attribute("operation.name", "Saying hello!")
    span.add_event("Gonna try it!")
    # on failure:
    # span.record_exception(ex)
    # span.set_status(Status(StatusCode.ERROR))
```
Changed: joined the setup lines and the separately listed span-call lines into one block; the `with` block wrapper and comments are mine, assembled from the page's listed calls (`current_span` renamed `span`). `Status`/`StatusCode` import not shown. Note: `ConsoleSpanExporter` here runs in YOUR process, which is fine; the console warning in fact 7 is about the SDK's CLI child process only.

### C. Langfuse instrumentation of an SDK agent
Source: https://langfuse.com/integrations/frameworks/claude-agent-sdk

```python
from openinference.instrumentation.claude_agent_sdk import ClaudeAgentSDKInstrumentor

ClaudeAgentSDKInstrumentor().instrument()
```
Unchanged (the page's full sample, with a weather tool and `ClaudeSDKClient`, was read but only this call is the load-bearing part).

### D. OTLP span exporter for your own spans (replaces ConsoleSpanExporter in B)
Source: https://opentelemetry.io/docs/languages/python/exporters/ (key lines as returned by the fetch tool, not the full block)

```python
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

processor = BatchSpanProcessor(OTLPSpanExporter(endpoint="<traces-endpoint>/v1/traces"))
tracerProvider.add_span_processor(processor)
trace.set_tracer_provider(tracerProvider)
```
Changed: none of the lines are altered, but the page's `tracerProvider = TracerProvider(resource=resource)` line is omitted and the block is assembled from key lines. For a local collector the endpoint would be `http://localhost:4318/v1/traces` (my inference from port 4318 = OTLP HTTP; the page uses the placeholder `<traces-endpoint>`).

### E. Custom tool, in-process server, and call
Sources: https://code.claude.com/docs/en/agent-sdk/custom-tools and https://code.claude.com/docs/en/agent-sdk/python

```python
@tool(
    "fetch_data",
    "Fetch data from an API",
    {"endpoint": str},
)
async def fetch_data(args: dict[str, Any]) -> dict[str, Any]:
    ...
    return {
        "content": [{"type": "text", "text": "API error: 500"}],
        "is_error": True,
    }

weather_server = create_sdk_mcp_server(name="weather", version="1.0.0", tools=[get_temperature])

options = ClaudeAgentOptions(
    mcp_servers={"weather": weather_server},
    allowed_tools=["mcp__weather__get_temperature"],
)
async for message in query(prompt="...", options=options):
    if isinstance(message, ResultMessage) and message.subtype == "success":
        print(message.result)
```
Changed: assembled from three snippets on the custom-tools page (error handling, server creation, call); handler body replaced with `...` and the error text shortened; `prompt` shortened. Imports: `from claude_agent_sdk import tool, create_sdk_mcp_server, query, ClaudeAgentOptions, ResultMessage`.

### F. Send OTLP traces to Langfuse (added 2026-11)
Source: https://langfuse.com/docs/opentelemetry/get-started (values as returned by the fetch tool, not verbatim page code)

```bash
echo -n "pk-lf-...:sk-lf-..." | base64
export OTEL_EXPORTER_OTLP_ENDPOINT="https://cloud.langfuse.com/api/public/otel"
export OTEL_EXPORTER_OTLP_HEADERS="Authorization=Basic ${AUTH_STRING},x-langfuse-ingestion-version=4"
```
Changed: I joined the three items into one block and set the endpoint to the EU value; `AUTH_STRING` is the output of the first line. Combine with the SDK's `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf` (sample A). Whether the CLI's exporter works against Langfuse unmodified was NOT tested; see section 8.

### G. Log correlation, sampler and histogram in your own code (added 2026-11, deepening)
Sources: https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html ; https://opentelemetry-python.readthedocs.io/en/latest/sdk/trace.sampling.html ; https://opentelemetry-python.readthedocs.io/en/latest/api/metrics.html

```python
from opentelemetry.instrumentation.logging import LoggingInstrumentor
LoggingInstrumentor().instrument(set_logging_format=True)   # adds otelTraceID, otelSpanID to records

from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.sampling import ParentBased, TraceIdRatioBased
provider = TracerProvider(sampler=ParentBased(root=TraceIdRatioBased(0.1)))

from opentelemetry import metrics
meter = metrics.get_meter("my.meter.name")
latency = meter.create_histogram("agent.run.duration", unit="s", description="Agent run time")
latency.record(2.4, {"outcome": "error"})
```
Changed: assembled from three pages' listed calls; the import lines (`opentelemetry.instrumentation.logging`, `opentelemetry.sdk.trace.sampling`) are my assumption from the package and class names and were not shown on the pages; metric name `agent.run.duration`, the value 2.4 and the `outcome` attribute are mine. Not run.

### H. Collector pipeline with memory limiter, redaction, tail sampling and two backends (added 2026-11, deepening)
Sources: key names from https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/memorylimiterprocessor/README.md , https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md , https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md , https://opentelemetry.io/docs/collector/configuration/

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
Changed: this is my composition, not a page sample. `memory_limiter` values are the README example; `redaction` keys are from the README example but `allow_all_keys: true` and the pattern list are my choice; the `status_code` policy shape is from the README's "Rule 5"; the `probabilistic` policy block and `sampling_percentage` key were NOT shown in the text I read (my assumption); `otlphttp/langfuse` exporter name comes from the Langfuse page (headers omitted; Langfuse needs the Authorization header from fact 46); `batch` is deliberately left out because it is deprecated (fact 83). Not run; the receiving collector image must contain these contrib components.

### I. Score a trace and turn it into a dataset item (added 2026-11, deepening)
Sources: https://langfuse.com/docs/evaluation/evaluation-methods/scores-via-sdk ; https://langfuse.com/docs/evaluation/experiments/datasets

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
Changed: joined two page snippets into one block; trimmed other lines; values unchanged. Not run.

## 4. Versions

Checked 2026-11-27 (deepening pass): no new SDK versions were looked up; Collector processor READMEs and GenAI conventions were read from `main`, so they can change. The `batch` processor README shows a deprecation date of 2026-11-24. Langfuse prices above were read 2026-11-27.

Checked 2026-11-25.
- `claude-agent-sdk` on PyPI: 0.2.189, released November 25, 2026; Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- Version gates stated in the observability page: `CLAUDE_CODE_OTEL_DIAG_STDERR` needs Claude Code v2.1.179+; event `trace_id`/`span_id` outside spans fixed in v2.1.212; `CLAUDE_CODE_OTEL_CONTENT_MAX_LENGTH` needs v2.1.214+; MCP/WebFetch/WebSearch content in `tool.output` needs v2.1.283+. https://code.claude.com/docs/en/agent-sdk/observability
- Version gate on the Monitoring page: `error_class` on `claude_code.tool.execution` needs Claude Code v2.1.268 or later. The full `error` text on that span needs `OTEL_LOG_TOOL_DETAILS` set (no version gate stated). https://code.claude.com/docs/en/monitoring-usage
- Collector image shown in the quick start: `otel/opentelemetry-collector:0.166.0` (docs example, opened 2026-11-26). https://opentelemetry.io/docs/collector/quick-start/
- OpenTelemetry Python: docs show unpinned installs; sample output shows `telemetry.sdk.version` 1.17.0 (docs sample, not a current-version claim). https://opentelemetry.io/docs/languages/python/getting-started/

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Observability with OpenTelemetry (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/observability | Enabling export, span names, linking traces, tagging, sensitive-data flags | 6.2, basic env vars | 30 min | Essential |
| Monitoring (Claude Code) | https://code.claude.com/docs/en/monitoring-usage | Full trace/event/attribute reference, `prompt.id`, privacy | The page above | 30 min (first half read) | Essential |
| OpenTelemetry: Traces concepts | https://opentelemetry.io/docs/concepts/signals/traces/ | Trace, span, context, status, kind | None | 15 min | Essential |
| OpenTelemetry Python: Manual instrumentation | https://opentelemetry.io/docs/languages/python/instrumentation/ | Tracer setup, spans, attributes, events, exceptions | Python | 25 min | Essential |
| Langfuse + Claude Agent SDK | https://langfuse.com/integrations/frameworks/claude-agent-sdk | Hosted or self-hosted trace viewer via instrumentor | Langfuse account or self-host | 30 min | Optional |
| OpenTelemetry Python getting started | https://opentelemetry.io/docs/languages/python/getting-started/ | Auto-instrument, console exporter, local collector image | Python | 20 min | Optional |

Added 2026-11:

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| GenAI semantic conventions repo | https://github.com/open-telemetry/semantic-conventions-genai | Home of the conventions; `docs/gen-ai/` file list | OTel traces concepts | 10 min | Essential |
| Agent spans (`gen-ai-agent-spans.md`) | https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-agent-spans.md | `create_agent`, `invoke_agent`, errors, content attributes | Above | 15 min | Essential |
| Execute tool span (`execute-tool.md`) | https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/execute-tool.md | `execute_tool` name, kind, attributes | Above | 5 min | Essential |
| Model-call span (`client-inference.md`) and Anthropic (`anthropic.md`) | https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/client-inference.md | `chat` span attributes, tokens; Anthropic token rule | Above | 20 min | Optional |
| Langfuse: OpenTelemetry get started | https://langfuse.com/docs/opentelemetry/get-started | OTLP endpoint, auth, `gen_ai.*` mapping | Langfuse account or self-host | 20 min | Essential |

Added 2026-11 (deepening):

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| OpenTelemetry: Sampling | https://opentelemetry.io/docs/concepts/sampling/ | Head vs tail sampling, trade-offs | Traces concepts | 15 min | Essential |
| OpenTelemetry: Metrics concepts and data model | https://opentelemetry.io/docs/concepts/signals/metrics/ | Instrument types, cardinality limit, views; temporality at https://opentelemetry.io/docs/specs/otel/metrics/data-model/ | None | 25 min | Essential |
| GenAI metrics (`gen-ai-metrics.md`) | https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md | Seven GenAI histograms and buckets | Metrics concepts | 15 min | Essential |
| W3C Trace Context | https://www.w3.org/TR/trace-context/ | `traceparent` and `tracestate` format | None | 20 min | Optional |
| Collector processors: memory_limiter, redaction, tail_sampling READMEs | https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md | Redaction keys; sibling READMEs linked in facts 68, 82, 83 | Collector quick start | 30 min | Optional |
| Python logging correlation | https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/logging/logging.html | `LoggingInstrumentor`, injected fields | Python logging | 10 min | Essential |
| Langfuse scores and datasets | https://langfuse.com/docs/evaluation/evaluation-methods/scores-via-sdk | Attach scores to traces; trace to dataset item (datasets page in fact 99) | Langfuse project | 20 min | Optional |
| Tool docs: LangSmith, Phoenix, Braintrust, Datadog, Honeycomb | https://docs.langchain.com/langsmith/trace-with-opentelemetry | Ingestion endpoints and headers; other URLs in facts 91-95 | OTLP basics | 10 min each | Optional |

## 6. Maturity

- OpenTelemetry concepts (traces, spans, metrics, logs, OTLP): Established (widely used standard; docs here are stable).
- Claude Agent SDK tracing: Experimental. The docs call tracing "in beta" and warn names and attributes may change; it needs `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`. Metrics and log events are not marked beta on the page read.
- Agent-specific tracing tools such as Langfuse with an OpenInference instrumentor: Emerging (third-party; I did not check its release history, so this label is my judgement).

- (added 2026-11) OpenTelemetry GenAI semantic conventions: Experimental. Every file opened is marked Development, so names can change. Langfuse OTLP ingestion: Emerging (my judgement; docs are current but I checked no release history).

- (added 2026-11, deepening) Sampling, metrics, W3C context, log correlation, Collector processors: Established (OTel core). Collector `redaction` processor: alpha for logs and metrics, beta for traces per its README. `tail_sampling`: beta for traces. Collector `batch` processor: deprecated (fact 83). GenAI metrics, events, MCP conventions: Experimental (Development). Tracing-tool landscape: Emerging; prices and endpoints change (my judgement).

## 7. Team advice, not from the docs

- (added 2026-11, deepening) Own conclusions: (a) a head sampler such as `TraceIdRatioBased(0.1)` can drop the failing run, so for "follow any failed run" either sample 100% at lab scale or use tail sampling keyed on error status; the pages say head sampling cannot guarantee error traces. (b) Alert on these signals: request rate, error rate, duration histogram p95, plus tokens per run and tool calls per run (`gen_ai.invoke_agent.tool_calls`); thresholds are team choices. (c) Keep `run_id`, `session.id`, `prompt.id` as attributes or log fields, never in metric labels or span names. (d) Redact once, in the Collector, and also keep content flags off at the source. (e) Datadog keeps only spans with `gen_ai.*` attributes (fact 94), so to keep your own root span add `gen_ai.*` attributes such as `gen_ai.operation.name=invoke_agent` to it; untested. (f) Use a score name per judge and put the judge model/version in the comment so scores stay comparable. (g) Delta temporality suits push to a backend; use cumulative for Prometheus scraping (follows from facts 53 and 55, not stated for Claude Code).

- (added 2026-11-27, review fixes) Own inferences, not stated by any page: (a) the GenAI metrics in fact 58 are said to count failed calls, which makes them usable for error-focused alerting; that use is the content team's inference. (b) A symptom of a delta-versus-cumulative mismatch (fact 53, 55) such as counters that do not climb in a backend that expects cumulative data is the content team's reasoning; the pages give only the definitions and the `cumulative` setting.
- (added 2026-11) Teach the GenAI names as a vocabulary (`invoke_agent` > `chat` / `execute_tool`) and have the learner map the SDK's `claude_code.interaction`, `claude_code.llm_request`, `claude_code.tool` onto them by hand. That mapping is my conclusion, not a documented equivalence.
- (added 2026-11) If Langfuse rejects or mislabels the SDK's `claude_code.*` spans, fall back to the Langfuse instrumentor route (sample C) or the local Collector.

- Teach three questions first: what happened (log), how long and how often (metric), why this run failed (trace). Use traces for the "request to cause" outcome.
- Structured logs: one JSON object per line with a shared `run_id` or the trace ID, so logs join to traces. The learner's own code can log `session.id`/`prompt.id` values read from the telemetry.
- Add a manual parent span per request (with `request.id` attribute) in the learner's app, so the SDK-propagated `TRACEPARENT` ties the whole agent run under it.
- Debug exercise idea: plant a failing tool (raises, or returns `is_error`) and have the learner find it from the trace alone, then check `claude_code.tool.execution` `success`/`error`.
- Keep prompt and tool-content flags off in exercises with real data; use synthetic data when turning them on.
- Offer a no-account fallback: a local OpenTelemetry Collector with the debug exporter, since a hosted backend may need signup.
- Alert on error rate and latency percentiles, not single failures (links to later CI/CD alerts topics).

## 8. Could not verify

- (added 2026-11) `client-invoke-agent.md`, `gen-ai-events.md`, `gen-ai-exceptions.md` and the remaining 41459 characters of `client-inference.md` were not read in the 2026-11 pass; the first three files were read 2026-11-27, see facts 60, 96, 100-101 (the rest of `client-inference.md` stays unread). `gen-ai-spans.md` as returned described mainly fetch-response spans. Corrected 2026-11-26: the Monitoring page DOES list six `gen_ai.*` mirror attributes on SDK spans (fact 49); no opened page lists `gen_ai.operation.name`, `gen_ai.usage.*` or GenAI span names on SDK spans (only the first 100,000 of 183,752 characters were read), and the `gen_ai.system` vs `gen_ai.provider.name` relationship was not checked. No page confirmed that the CLI exporter ingests cleanly into Langfuse; test in the lab. Langfuse pricing: since read 2026-11-27, fact 90. `OTEL_SEMCONV_STABILITY_OPT_IN`: named by Datadog (`gen_ai_latest_experimental`) for older frameworks, fact 94; its effect on the Claude CLI is unchecked. Langfuse page content came through the fetch tool's summary, not verbatim.

- The Monitoring page was read only to character 100000 of 183752; the full `tool_decision` attribute list, metric names and the remaining sections were not read (metric names since read, see facts 51-52).
- A current Claude model ID was not looked up in this run; the Langfuse sample's `claude-sonnet-4-5-20250929` is just what that page shows.
- (Langfuse pricing since read 2026-11-27, fact 90.) Current versions of the OpenTelemetry Python packages were not checked.
- Updated 2026-11-27: the metric names are now in facts 51-52 (names, units and `token.usage` attributes only). Still not read: which SDK metrics are counters or histograms, metric attributes beyond `token.usage`, and the final 83752 characters of the Monitoring page.
- (added 2026-11, deepening) Not verified: whether the Claude CLI honours `OTEL_TRACES_SAMPLER` or an inbound sampled flag; whether Anthropic's `claude_code.*` metrics map onto GenAI metric names; Collector `probabilistic` policy key names; the `probabilistic_sampler` processor README; `opentelemetry.propagate.inject/extract` and asyncio context behaviour in OTel Python (propagation and context pages gave nothing; context page 404); Python cookbook structured-logging section (page cut); SDK-side queue-full behaviour; Phoenix default port; LangSmith, Braintrust, Datadog, Honeycomb pricing; Honeycomb and Braintrust LLM features beyond ingestion; output-tokens metric and the remaining `mcp.md` and `gen-ai-token-metrics.md` text; whether the stock `otel/opentelemetry-collector` image includes `tail_sampling` and `redaction`; SLO/burn-rate alerting (13.8); Langfuse RBAC details beyond the pricing page.
- (2026-11-27 review fixes) The Python exporters how-to page has no OTLP logs sample; the `BatchLogRecordProcessor` plus `OTLPLogExporter` pairing is not shown on any page opened.
- The OpenTelemetry instrumentation page was returned as key lines (the fetch tool shortened it); the exact full setup block was not seen verbatim.
- Hook-event names and `PostToolUse` details come from the 6.2 brief, not re-opened here.
- Fix pass 2026-11-26: the custom-tools page was read in full; the Python reference and Monitoring pages were read only to character 100000 (of 165705 and 183752). Neither opened page says how a tool failure (uncaught exception or `is_error`) appears on `claude_code.tool.execution` (`success`, `error`); not verified, confirm in the lab. Also not stated: that a `reject` decision means the tool never ran (only that rejected calls produce no `tool_result` event, and `cancelled` was sourced earlier).
- The Collector configuration page gives no complete minimal config and no Docker mount example. The config below is my composition from its component examples, not a quote: `receivers: otlp: protocols: http: endpoint: 0.0.0.0:4318`, `exporters: debug:`, `service: pipelines: traces: receivers: [otlp], exporters: [debug]`. The page notes the Collector defaults to `localhost` and that `0.0.0.0` is used "as a convenience". Keep a "not from the docs" caveat in the lab for the config and mount path.
- The OTLP exporter page was returned as key lines; the full setup block (including `resource`) was not seen verbatim. The page's package name (`opentelemetry-exporter-otlp-proto-http`) differs from the earlier getting-started entry (`opentelemetry-exporter-otlp`); use the exporters page.
