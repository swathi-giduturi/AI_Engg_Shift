# 9.5 Quiz — self-check

10 questions, easy to hard, plus 3 added 2026-11 (questions 11 to 13) and 6 added 2026-11, deepening (questions 14 to 19). Answer on paper first, then check the answers at the end. No code runs here.

---

**1.** Name the three signals and the question each one answers.

**2.** True or false: your Python program creates the `claude_code.tool` spans you see in the collector. Explain in one sentence.

**3.** What three settings must be in place before the SDK run exports any spans?

**4.** Which exporter value must you never set in the env you pass to the SDK, and why?

**5.** A quick script finishes, and its telemetry never shows up, though longer runs do. Give the cause and the setting you would change.

**6.** What is a root span? In the span tree of one agent run with your own `handle_request` span, which span is the root, and which span is the first child of it from the agent?

**7.** You pass `env={...}` to `ClaudeAgentOptions` in Python and in TypeScript. Describe the difference in what happens to the variables your program already had.

**8.** Your own `handle_request` span has status `Unset` and the user got a wrong answer because a tool returned `is_error`. Where do you look next, what do you expect to see there by default, and why did your own span not show the failure?

**9.** A span shows the exception event attached but its status is `Unset`. What does `Unset` mean, what went wrong in the code, and what is the fix?

**10.** `claude_code.interaction` appears as a root span in a separate trace from your `handle_request` span. Give the two causes the lesson lists. Then say why a team that hard-codes `claude_code.*` names in dashboards should also pin its SDK version.

**11. (added 2026-11)** Name the three GenAI span types an agent run needs, the span name pattern for each, and which `claude_code.*` span you would map each one to. Is that mapping documented?

**12. (added 2026-11)** A `claude_code.llm_request` span shows `input_tokens` 10, `cache_read_tokens` 100 and `cache_creation_tokens` 5. What should `gen_ai.usage.input_tokens` be on the matching GenAI span, and why? What must `gen_ai.provider.name` be?

**13. (added 2026-11)** You point the SDK at Langfuse and nothing arrives. Name three settings you would check. Then say what status the GenAI conventions have and what that means for a dashboard built on their names.

**14. (added 2026-11, deepening)** Your service keeps 10% of traces with `ParentBased(root=TraceIdRatioBased(0.1))`. A user's request failed and no trace exists for it. Explain why in terms of when the sampler decides. Give one fix in your own code or config and one in the Collector, and one cost or risk of each.

**15. (added 2026-11, deepening)** A tokens-per-user dashboard goes flat and a data point marked `otel.metric.overflow=true` appears. Define cardinality, give the default limit, say what overflow did to the data, and name one label that is safe and one that is not.

**16. (added 2026-11, deepening)** Read `00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01`. Name its four parts, its length, and whether the trace is sampled. What does a receiver do with the same header if the parent-id is sixteen zeros? What changes if the header ends in `-00`?

**17. (added 2026-11, deepening)** What is the default temporality of the Claude Code metrics, what does it mean, and what symptom do you see in a backend that expects the other kind? How do you fix it?

**18. (added 2026-11, deepening)** A teammate configures the `redaction` processor under `processors:` in a Collector file, but secrets still reach the backend, and under load the Collector runs out of memory. Give the likely cause of the first problem, where `memory_limiter` belongs and why, and why you should not copy a `batch` processor from an older tutorial.

**19. (added 2026-11, deepening)** Your LLM judge scores a run 0.4 with the label `fail`. Which OpenTelemetry GenAI event carries this, which attribute is required, what should the event be parented to, and what do you set if you have no span ID? Why should the label be low-cardinality, and where does the judge's explanation go?

---

## Answers

1. Log: what happened? Metric: how much and how often? Trace: why did this one run behave this way?

2. False. The Claude Code CLI, started as a child process by the SDK, creates and exports them. The SDK "does not produce telemetry of its own"; it only passes configuration as environment variables.

3. Three things: the master switch `CLAUDE_CODE_ENABLE_TELEMETRY=1`, a traces exporter (`OTEL_TRACES_EXPORTER=otlp`), and the beta switch `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`.

4. `console`. It writes to standard output, which the SDK uses as its message channel. Point `OTEL_EXPORTER_OTLP_ENDPOINT` at a local collector to inspect telemetry instead.

5. The CLI batches and exports on an interval (defaults: traces and logs every 5 s, metrics every 60 s), the flush on exit is bounded by a short timeout, and a killed process loses the buffer. Lower the export intervals, such as `OTEL_TRACES_EXPORT_INTERVAL` to `"1000"`, and let the process exit cleanly.

6. A root span has no parent. It is `handle_request`, your span. The first agent span under it is `claude_code.interaction`.

7. Python: `env` is merged on top of the inherited environment. TypeScript: `options.env` replaces the inherited environment, so you must spread `...process.env` into it or the child loses things such as the API key.

8. Look inside the agent's spans: `claude_code.tool.execution` (`success`, `error`, `error_class`), the parent `claude_code.tool` for `tool_name` (join on `tool_use_id`), and the `claude_code.llm_request` spans. Expected, but confirm it in the lab: `success` is false on the execution span. By default `error` is only a category, not the full message (that needs `OTEL_LOG_TOOL_DETAILS=1`), and `error_class` needs Claude Code v2.1.268+. Your own span did not show the failure because the tool returned an error result instead of raising. Nothing raised in your code, and the model read the error and carried on. (An uncaught exception in a handler is also turned into an error result, so both ways of failing leave your span clean.)

9. `Unset` means the span finished without error. The code called `record_exception` but not `set_status(Status(StatusCode.ERROR))`. Call both together.

10. Either no span was active when `query()` ran (the call is outside the `with start_as_current_span` block), or you set `TRACEPARENT` yourself in `env`, which skips the automatic injection. Tracing is beta, and span names and attributes may change between releases, so a query or dashboard can stop matching after an upgrade. Pinning the version, and re-checking names when you upgrade, is the content team's advice.

11. (added 2026-11) Agent span: `invoke_agent {agent name}` (just `invoke_agent` with no agent name), kind `INTERNAL`, mapped by hand to `claude_code.interaction`. Model-call span: `{operation} {model}`, so `chat {model}`, kind `CLIENT`, mapped to `claude_code.llm_request`. Tool span: `execute_tool {tool name}`, kind `INTERNAL`, mapped to `claude_code.tool` (which has `tool_name`) with `claude_code.tool.execution` as its child. The mapping is not documented. The SDK spans keep `claude_code.*` names and mirror only a few attributes under `gen_ai.*` names (`gen_ai.system`, `gen_ai.request.model`, `gen_ai.response.id`, `gen_ai.response.finish_reasons`, `gen_ai.tool.call.id`), with no `gen_ai.operation.name` or `gen_ai.usage.*` found in the part of the Monitoring page that was read. So the span-to-span mapping is the content team's conclusion.

12. (added 2026-11) 115. Anthropic reports cache reads and writes separately from `input_tokens`, so the GenAI input count is `input_tokens` plus the cache read count plus the cache write count: 10 + 100 + 5. (Treating `cache_creation_tokens` as the cache-write count is an inference.) `gen_ai.provider.name` MUST be `anthropic`.

13. (added 2026-11) Any three of: `OTEL_EXPORTER_OTLP_PROTOCOL` is `http/protobuf` (Langfuse has no gRPC); the endpoint ends in `/api/public/otel` for your region; the header is `Authorization=Basic <base64 of pk:sk>`; `x-langfuse-ingestion-version=4` is present (without it, data can take up to 10 minutes to appear); `CLAUDE_CODE_OTEL_DIAG_STDERR=1` with the stderr callback to see rejected exports. The GenAI conventions are Development status (not stable), so names may change. Treat a dashboard built on them like one built on beta SDK names: pin versions and re-check on upgrade.

14. (added 2026-11, deepening) A head sampler decides when the root span is created, before the run has an outcome, so it cannot know the run will fail. The sampling page says "it is not possible to make a sampling decision based on data in the entire trace", so about 90% of failed traces are dropped like the healthy ones. Fix in code: sample 100% (`ALWAYS_ON`) while the system is small. Risk: storage cost grows with volume. Fix in the Collector: the `tail_sampling` processor with a `status_code` policy for `ERROR`, which decides from the whole trace. Risk: it is stateful (holds traces in memory for `decision_wait`), harder to operate, needs every span of a trace on the same Collector instance, and only works if the failure shows up as span status `ERROR`. (Whether the SDK's tool span is `ERROR` on a tool failure is not confirmed; your own root span stays `Unset`.) Also keep a structured log line per run, so the request can be found even if the trace was sampled out.

15. (added 2026-11, deepening) Cardinality is the number of unique attribute combinations reported for a metric. The default limit is 2000 combinations per metric stream. Past it, measurements fold into one overflow point marked `otel.metric.overflow=true`: the values are kept, the attributes are dropped, and any query that filters or groups by an attribute on that metric undercounts. Safe: a label with a few values, such as `outcome` or `model`. Not safe: `run_id`, `session.id`, `prompt.id` or a user ID. Those go on spans or log fields. (The per-user detail belongs there.)

16. (added 2026-11, deepening) `version` (`00`), `trace-id` (32 lowercase hex characters), `parent-id` (16 lowercase hex characters), `trace-flags` (2 hex characters, here `01`). The length is 55 for version `00`. Sampled: yes, because the least significant bit of the flags is set. With an all-zero parent-id the header is invalid, so receivers must ignore it (and a receiver that cannot parse `traceparent` must not parse `tracestate`): the next service starts a new trace, which looks like "the agent is in another trace". With `-00` the trace is not sampled (flag bit clear).

17. (added 2026-11, deepening) `delta`: successive data points cover non-overlapping intervals (the start timestamp advances), which is common in StatsD and "enables sampling and supports shifting the cost of cardinality outside of the process". A backend that expects cumulative values (common in Prometheus) will show counters that do not climb (content team's reasoning). Set `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE=cumulative`. (Using delta for push to a backend and cumulative for Prometheus scraping is the content team's advice, not stated for Claude Code.)

18. (added 2026-11, deepening) Declaring a processor does not enable it. It must be listed under `service.pipelines.<signal>.processors`, and the order there is the order of processing. The `redaction` processor was probably declared but not listed in the traces pipeline. `memory_limiter` goes first so that, when memory is high, it refuses data and back-pressure reaches the receivers; over the soft limit it returns non-permanent errors, over the hard limit it also forces garbage collection, and data is lost if the upstream does not retry. The `batch` processor is deprecated for traces, metrics and logs per its README (date shown 2026-11-24); the alternatives are exporter-level `sending_queue.batch` or the `queue_batch` processor, and batching belongs after `memory_limiter` and the sampling processors. Older tutorials still show `batch`.

19. (added 2026-11, deepening) The `gen_ai.evaluation.result` event (Development status). `gen_ai.evaluation.name` is required (for example `Relevance`). The score goes in `gen_ai.evaluation.score.value` (a double, 0.4) and the label in `gen_ai.evaluation.score.label` (`fail`). It should be parented to the GenAI operation span being evaluated when possible. If you have no span ID, set `gen_ai.response.id`. The label should be low-cardinality, so that you can group and count by it. The judge's reasoning, a long free-text string, goes in `gen_ai.evaluation.explanation`.
