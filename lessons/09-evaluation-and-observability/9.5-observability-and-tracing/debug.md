Not run by the content team: if a check fails, check the code against the lesson and the official docs listed in resources.md.

# 9.5 Debug task — a traced request that does not trace properly

**Time:** about 40 minutes, plus about 20 minutes for Bonus fault B (added 2026-11, deepening).

**Cost:** the empty-prompt check at the end is free (no model call). The other two checks run the agent a few times: a very small API cost.

You need the lab setup: your virtual environment, the local collector from lab step 1 running, and `ANTHROPIC_API_KEY` set in your shell (never in a file).

## The code

Save as `support_app.py`. It looks right and it runs. Three things in it are wrong.

```python
import asyncio, json, uuid
from typing import Any
from opentelemetry import trace
from opentelemetry.trace import Status, StatusCode
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor, ConsoleSpanExporter
from claude_agent_sdk import (
    tool, create_sdk_mcp_server, query, ClaudeAgentOptions, ResultMessage,
)

OTEL_ENV = {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    "OTEL_TRACES_EXPORTER": "otlp",
    "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp",
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "http://localhost:4318",
    "OTEL_SERVICE_NAME": "support-agent",
    "OTEL_TRACES_EXPORT_INTERVAL": "1000",
    "OTEL_LOGS_EXPORT_INTERVAL": "1000",
    "OTEL_METRIC_EXPORT_INTERVAL": "1000",
    "CLAUDE_CODE_OTEL_DIAG_STDERR": "1",
}

provider = TracerProvider()
provider.add_span_processor(BatchSpanProcessor(ConsoleSpanExporter()))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("support.app")


@tool("lookup_order", "Look up an order by its ID", {"order_id": str})
async def lookup_order(args: dict[str, Any]) -> dict[str, Any]:
    return {"content": [{"type": "text", "text": "Order service timed out"}],
            "is_error": True}


orders = create_sdk_mcp_server(name="orders", version="1.0.0", tools=[lookup_order])


async def handle_request(prompt: str):
    request_id = str(uuid.uuid4())
    options = ClaudeAgentOptions(env=OTEL_ENV, mcp_servers={"orders": orders},
                                 allowed_tools=["mcp__orders__lookup_order"])
    with tracer.start_as_current_span("handle_request") as span:
        span.set_attribute("request.id", request_id)
        try:
            if not prompt.strip():
                raise ValueError("empty prompt")
        except ValueError as ex:
            span.record_exception(ex)
            print(json.dumps({"event": "rejected", "request_id": request_id,
                              "reason": str(ex)}))
            return None

    async for message in query(prompt=prompt, options=options):
        if isinstance(message, ResultMessage):
            print(json.dumps({"event": "run_finished",
                              "request_id": request_id,
                              "subtype": message.subtype}))
    return request_id


if __name__ == "__main__":
    asyncio.run(handle_request("What is the status of order 1234?"))
```

## Symptoms

Report these to yourself as a bug ticket. Reproduce each one before you fix anything.

1. **No spans in the collector.** Run `python support_app.py` and wait five seconds. The agent answers normally. The collector shows log records and metric data points from `support-agent`, and no span whose name starts with `claude_code.`.

2. **The agent's work is in a different trace from the request.** On a day when you do see agent spans (after you have dealt with symptom 1), the `claude_code.interaction` span has no parent, and its trace ID is not the trace ID printed for `handle_request` in your console. You cannot get from a request ID to the agent's spans.

3. **A rejected request looks healthy in your own trace.** Change the last line to `asyncio.run(handle_request(""))` and run it. The `rejected` log line appears, but a trace search for failed spans does not find the rejected request.

## Your job

Find the cause of each symptom, from the symptom and the lesson, then fix it. Before changing code, write one line per symptom: where you looked, what you saw, and what you think the cause is.

## How to check your fixes

- Symptom 1 fixed: after a run, the collector shows `claude_code.interaction` and `claude_code.llm_request` spans.
- Symptom 2 fixed: the trace ID on `handle_request` in your console equals the trace ID on `claude_code.interaction` in the collector (compare the hex digits; the format may differ).
- Symptom 3 fixed: with an empty prompt, the console span shows status `ERROR` and still shows the exception event, and the function still returns `None` without calling the model.
- After all three: a normal run still prints the `run_finished` line with the request ID, and the empty-prompt run makes no API call.

## Bonus fault (added 2026-11) — a separate snippet

This is not part of `support_app.py`. It is a config for sending the same run to Langfuse. It has one fault. Read it, write one line on the cause, and fix it. No model call is needed.

```python
import base64, os

auth = base64.b64encode(
    f"{os.environ['LANGFUSE_PUBLIC_KEY']}:{os.environ['LANGFUSE_SECRET_KEY']}".encode()
).decode()

bonus_env = {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    "OTEL_TRACES_EXPORTER": "otlp",
    "OTEL_EXPORTER_OTLP_PROTOCOL": "grpc",  # valid value per the Monitoring page (grpc, http/json, http/protobuf)
    "OTEL_EXPORTER_OTLP_ENDPOINT": "https://cloud.langfuse.com/api/public/otel",
    "OTEL_EXPORTER_OTLP_HEADERS": f"Authorization=Basic {auth},x-langfuse-ingestion-version=4",
    "CLAUDE_CODE_OTEL_DIAG_STDERR": "1",
}
```

**Symptom:** the agent runs normally and the Langfuse Traces page stays empty, even after waiting well past ten minutes. The `CLI STDERR:` output (if your Claude Code is v2.1.179 or later) shows export errors.

## Bonus fault B (added 2026-11, deepening) — sampling and metrics, fully offline

This is a separate script. It makes no model call, needs no collector and no API key, and costs nothing. It needs only `opentelemetry-sdk`, which you installed for the lab. It uses `InMemorySpanExporter` and `InMemoryMetricReader`, two SDK helper classes that are not listed in `resources.md` (if an import fails, check the current SDK docs). Save as `sampling_debug.py` and run `python sampling_debug.py`.

```python
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.sdk.trace.sampling import TraceIdRatioBased
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import InMemoryMetricReader
from opentelemetry.trace import Status, StatusCode

exporter = InMemorySpanExporter()
provider = TracerProvider(sampler=TraceIdRatioBased(0.1))
provider.add_span_processor(SimpleSpanProcessor(exporter))
tracer = provider.get_tracer("support.app")

reader = InMemoryMetricReader()
meter = MeterProvider(metric_readers=[reader]).get_meter("support.app")
runs = meter.create_counter("agent.runs", description="Agent runs")

failed_ids = set()
for i in range(500):
    run_id = f"run-{i}"
    failed = i % 25 == 0  # 20 failing runs
    with tracer.start_as_current_span(f"handle_request {run_id}") as span:
        span.set_attribute("request.id", run_id)
        if failed:
            span.set_status(Status(StatusCode.ERROR))
            failed_ids.add(run_id)
    runs.add(1, {"run_id": run_id, "outcome": "error" if failed else "ok"})

finished = exporter.get_finished_spans()
stored = {s.attributes["request.id"] for s in finished}
points = reader.get_metrics_data().resource_metrics[0].scope_metrics[0].metrics[0].data.data_points
print("failed runs:", len(failed_ids))
print("failed runs with a stored trace:", len(failed_ids & stored))
print("distinct span names:", len({s.name for s in finished}))
print("metric series:", len(points))
```

**Symptoms** (the script has three faults, each one visible in one of the four printed lines)

1. A user reports that request `run-250` failed. You have its ID from the log, and there is no trace for it. Run the script a few times: the line `failed runs with a stored trace` is usually a small number, such as 0 to 6, never the 20 you expect, and it changes from run to run.
2. In a backend that lists span names, the span list is a long column of names that all look different. The line `distinct span names` prints roughly the number of stored traces (about 50), not a small number.
3. The line `metric series` prints `500`. You expected a number you could count on one hand, because the dashboard only needs "how many runs ended in each outcome".

**Your job:** for each symptom, write one line on where you looked, what you saw and the cause, then fix it. Nothing here raises an error. After your fixes the four lines should show that all 20 failed runs have a stored trace and the other two numbers are tiny. Then answer: at 50 requests a minute, would your fix to symptom 1 still be what you ship? What would you use instead, and what do you still not know about the agent's own spans?

---

Then read `solution.md`. Compare your one-line causes with the reasoning there, not only the fixes.
